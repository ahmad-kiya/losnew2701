/* =============================================================================
 * PAGE — Policy Review › Policy Exception (views/policy-exception.html?app=…)
 * BRD §15.9.4.2 (Exception Details) · SF-110 · OQ-117
 * -----------------------------------------------------------------------------
 * Exceptions raised by Deviate on Policy Check and by a High credit score are
 * listed automatically; others are added here from the Policy Rule Master
 * (Customer, Policy Type, Policy; Dimension, Sub-Dimension and Level of
 * Authority come from the rule). Edit (Decide) sets the Policy Status:
 * Pending / Recommended / Approved / Rejected / Waived. Roles are shown, not
 * enforced (OQ-15): a decision below the rule's level is kept with a warning.
 * While any exception is open the stage shows as Deviated; Credit Assessment
 * cannot approve while one is open or rejected (SF-116).
 * Data: LOS_APP.policy(v).exceptions → LOS_POLICY.store.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, P = window.LOS_POLICY, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var TONE = { pending: "warning", recommended: "info", approved: "success", rejected: "danger", waived: "plain" };

  var v, rec, applicants, dt, flow, deciding = null;

  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function user() { return window.LOS_LEAD.currentUser(); }
  function ruleText(code) {
    var r = P.rule(code);
    if (!r) return code;
    var s = t("pol.crit." + code), vars = r.vars({ minNws: "", maxIdr: "" });
    Object.keys(vars).forEach(function (k) { s = s.replace("{" + k + "}", k === "max" && r.unit === "money" ? A.fmt.money(vars[k]) : String(vars[k])); });
    return (code === "SCORE" ? "" : code + " · ") + s;
  }

  /* ---------------------------------------------------------- Raise form */
  var FIELDS = [
    { name: "custType", key: "ins.custType", type: "select", req: true, prefix: "pi.",
      codes: function () { return ["primary", "coApplicant", "guarantor"].filter(function (r) { return applicants.some(function (a) { return a.role === r; }); }); } },
    { name: "custName", key: "ins.custName", type: "select", req: true, text: function (c) { return c; },
      codes: function (vals) { return applicants.filter(function (a) { return a.role === vals.custType; }).map(function (a) { return a.name; }); } },
    { name: "policyType", key: "pol.type", type: "select", req: true, codes: P.TYPES, prefix: "pol.type." },
    { name: "code", key: "pex.policy", type: "select", req: true, col: "col-md-6 col-xl-6", text: ruleText,
      codes: function (vals) { return P.RULES.filter(function (r) { return !vals.policyType || r.type === vals.policyType; }).map(function (r) { return r.code; }); } },
    { name: "dim", key: "pol.dim", type: "ro", compute: function (vals) { var r = P.rule(vals.code); return r ? t("pol.dim." + r.dim) : ""; } },
    { name: "sub", key: "pol.subDim", type: "ro", compute: function (vals) { var r = P.rule(vals.code); return r ? t("pol.sub." + r.sub) : ""; } },
    { name: "level", key: "pol.level", type: "ro", compute: function (vals) { var r = P.rule(vals.code); return r ? r.level + " · " + t("pol.lvl." + r.level) : ""; } }
  ];
  function $f(n) { return $("#pexF_" + n); }
  function values() {
    var o = {};
    FIELDS.forEach(function (f) { if (f.type !== "ro") o[f.name] = String($f(f.name).val() || "").trim(); });
    o.remarks = String($("#pexF_remarks").val() || "").trim();
    return o;
  }
  function sync(changed) {
    var vals = values();
    FIELDS.forEach(function (f) {
      if (f.name === "custName" && (!changed || changed === "custType") || f.name === "code" && (!changed || changed === "policyType")) {
        var cur = $f(f.name).val(), codes = f.codes(vals);
        $f(f.name).html(RE.optionsHtml(f, vals)).val(codes.indexOf(cur) > -1 ? cur : codes.length === 1 && f.name === "custName" ? codes[0] : "");
        vals[f.name] = $f(f.name).val() || "";
      }
    });
    FIELDS.forEach(function (f) { if (f.type === "ro") $f(f.name).val(f.compute(vals)); });
  }
  function buildForm() {
    $("#pexFields").html(FIELDS.map(function (f) { return RE.fieldHtml(f, "pexF"); }).join("") +
      '<div class="col-12" data-field="remarks"><div class="los-field"><label class="los-field__label" for="pexF_remarks"><span data-i18n="pex.remarks">' + esc(t("pex.remarks")) +
      '</span><span class="los-field__req">*</span></label><textarea class="los-field__control" id="pexF_remarks" name="remarks" rows="2" maxlength="500" required></textarea>' +
      '<div class="los-field__meta"><span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div></div></div>");
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#pexFields"));
  }
  function resetForm() {
    $f("custType").val("primary");
    $f("policyType").val("");
    $("#pexF_remarks").val("");
    sync();
    FIELDS.concat([{ name: "remarks" }]).forEach(function (f) { LOS.fieldError($f(f.name), ""); });
  }
  function raise() {
    var x = values();
    var e = P.addException(rec, x, user(), today()), first = null;
    FIELDS.concat([{ name: "remarks" }]).forEach(function (f) {
      var $c = $f(f.name);
      LOS.fieldError($c, e[f.name] || "");
      if (e[f.name]) { $c.closest(".los-field").find(".los-field__error").text(t(e[f.name])); if (!first) first = f.name; }
    });
    if (first) { $f(first).trigger("focus"); return; }
    rec = P.store.save(v.appId, rec);
    var ex = rec.exceptions[rec.exceptions.length - 1];
    resetForm();
    render();
    LOS.toast({ type: "success", title: t("pex.raisedTitle"), message: t("pex.notified").replace("{level}", ex.level + " · " + t("pol.lvl." + ex.level)) });
  }

  /* -------------------------------------------------------------- Grid */
  function render() {
    dt.setData(rec.exceptions.map(function (e, i) {
      var r = P.rule(e.code);
      return { sr: i + 1, id: e.id, custType: e.custType, custName: e.custName || DASH, policyType: r ? r.type : "", policy: ruleText(e.code),
        dim: r ? r.dim : "", level: e.level, source: e.source, status: e.status, raised: e.raisedBy, decided: e.decidedBy, below: e.belowLevel };
    }));
    var open = rec.exceptions.filter(P.isOpen).length, rejected = rec.exceptions.filter(function (e) { return e.status === "rejected"; }).length;
    var html;
    if (!rec.exceptions.length) html = alert("info", "info", t("pex.none"), "data-pex-none");
    else if (open) html = alert("warning", "warning", t("pex.deviated").replace("{n}", open), "data-pex-deviated");
    else if (rejected) html = alert("danger", "error", t("pex.rejected").replace("{n}", rejected), "data-pex-rejected");
    else html = alert("success", "success", t("pex.allDecided"), "data-pex-done");
    $("#pexBanner").html(html);
    $("[data-pex=total]").text(String(rec.exceptions.length));
    $("[data-pex=open]").text(String(open));
    $("[data-pex=approved]").text(String(rec.exceptions.filter(function (e) { return e.status === "approved" || e.status === "waived"; }).length));
    $("[data-pex=rejected]").text(String(rejected));
    if (flow) flow.render();
  }
  function alert(tone, icon, text, attr) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status" ' + attr + '><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(text) + "</span></div></div>";
  }

  /* ------------------------------------------------------------ Decide */
  function openDecide(id, view) {
    var e = rec.exceptions.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    deciding = e;
    var lv = P.userLevel(user());
    var facts = [
      ["ins.custName", e.custName || DASH], ["pex.policy", ruleText(e.code)], ["pol.level", e.level + " · " + t("pol.lvl." + e.level)],
      ["pex.source", t("pex.src." + e.source)], ["pex.remarks", e.remarks || DASH],
      ["pex.raised", (e.raisedBy || DASH) + " · " + (e.raisedAt ? A.fmt.date(e.raisedAt) : DASH)],
      ["pex.decided", e.decidedBy ? e.decidedBy + " · " + A.fmt.date(e.decidedAt) + (e.decisionRemarks ? " · " + e.decisionRemarks : "") : DASH]
    ];
    $("#pexDecideFacts").html(facts.map(function (f) { return "<div class=\"app-facts__item\"><dt>" + esc(t(f[0])) + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }).join(""));
    $("#pexDecideEdit").prop("hidden", !!view);
    $("#pexDecideOk").prop("hidden", !!view);
    $("#pexDecideTitle").text(t(view ? "pex.viewTitle" : "pex.decideTitle"));
    $("#pexStatus").html(P.STATUS.map(function (s) { return '<option value="' + s + '">' + esc(t("pex.st." + s)) + "</option>"; }).join("")).val(e.status);
    $("#pexDecisionRemarks").val(e.decisionRemarks || "");
    LOS.fieldError($("#pexDecisionRemarks"), "");
    var below = P.belowLevel(user(), e.level);
    $("#pexLevelNote").attr("class", "small mb-2 " + (below ? "text-danger" : "text-body-secondary"))
      .text(t(below ? "pex.belowLevel" : "pex.atLevel").replace("{user}", user()).replace("{mine}", lv || t("pex.noLevel")).replace("{level}", e.level));
    window.bootstrap.Modal.getOrCreateInstance("#pexDecideModal").show();
  }
  function decide(ev) {
    ev.preventDefault();
    if (!deciding) return;
    var err = P.decide(rec, deciding.id, $("#pexStatus").val(), $("#pexDecisionRemarks").val(), user(), today());
    if (err.decisionRemarks) {
      LOS.fieldError($("#pexDecisionRemarks"), err.decisionRemarks);
      $("#pexDecisionRemarks").closest(".los-field").find(".los-field__error").text(t(err.decisionRemarks));
      $("#pexDecisionRemarks").trigger("focus");
      return;
    }
    rec = P.store.save(v.appId, rec);
    window.bootstrap.Modal.getOrCreateInstance("#pexDecideModal").hide();
    render();
    LOS.toast({ type: "success", title: t("app.nav.policyException"), message: t("pex.decidedMsg").replace("{status}", t("pex.st." + $("#pexStatus").val())) });
  }

  function save(opts) {
    opts = opts || {};
    if (opts.complete && rec.exceptions.some(P.isOpen)) {
      LOS.toast({ type: "error", title: t("app.nav.policyException"), message: t("pol.err.pending") });
      return false;
    }
    rec = P.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.policyException"), message: t("pex.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#pexForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#pexAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    rec = A.policy(v);
    applicants = A.summary(v).applicants;
    $("#pexBack").attr("href", "policy-check.html?app=" + encodeURIComponent(v.appId));
    buildForm();
    resetForm();

    dt = $("#pexGrid").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true },
        { key: "custType", titleKey: "ins.custType", format: function (c) { return t("pi." + c); } },
        { key: "custName", titleKey: "ins.custName" },
        { key: "policyType", titleKey: "pol.type", format: function (x) { return x ? t("pol.type." + x) : DASH; } },
        { key: "policy", titleKey: "pol.criteria" },
        { key: "level", titleKey: "pol.level" },
        { key: "source", titleKey: "pex.source", format: function (s) { return t("pex.src." + s); } },
        { key: "status", titleKey: "pol.status", format: function (s) { return t("pex.st." + s); },
          render: function (s, r) { return pill(TONE[s] || "plain", t("pex.st." + s)) + (r.below ? ' <span class="los-status los-status--danger" title="' + esc(t("pex.belowShort")) + '">!</span>' : ""); } },
        { key: "decided", titleKey: "pex.decidedBy", format: function (x) { return x || DASH; } },
        { key: "id", titleKey: "fin.actions", sortable: false, filter: false,
          render: function (id) {
            return '<div class="los-btn-group"><button type="button" class="los-btn los-btn--secondary los-btn--sm" data-pex-view="' + id + '">' + esc(t("pex.view")) + "</button>" +
              '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-pex-edit="' + id + '">' + esc(t("pex.edit")) + "</button></div>";
          } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "policy-exceptions"
    }).data("losDatatable");
    render();

    $("#pexFields").on("change", "select", function () { LOS.fieldError($(this), ""); sync(this.name); });
    $("#pexFields").on("input", "textarea", function () { LOS.fieldError($(this), ""); });
    $("#pexAdd").on("click", raise);
    $("#pexReset").on("click", resetForm);
    $("#pexGrid").on("click", "[data-pex-edit]", function () { openDecide(Number($(this).attr("data-pex-edit")), false); });
    $("#pexGrid").on("click", "[data-pex-view]", function () { openDecide(Number($(this).attr("data-pex-view")), true); });
    $("#pexDecideForm").on("submit", decide);

    flow = LOS.sectionFlow({
      section: "policy.exception", top: $("#pexSaveTop"), bottom: $("#pexSave"), complete: true,
      save: save, state: function () { return rec.exceptions; }
    });
    $("#pexForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var keep = values();
      buildForm();
      Object.keys(keep).forEach(function (k) { $f(k).val(keep[k]); });
      sync();
      Object.keys(keep).forEach(function (k) { if (keep[k]) $f(k).val(keep[k]); });
      sync("-");
      render();
    });
  });

})(window.jQuery, window);
