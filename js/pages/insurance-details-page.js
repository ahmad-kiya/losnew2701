/* =============================================================================
 * PAGE — Insurance › Insurance Info (views/insurance-details.html?app=…)
 * BRD §17.2.4 Insurance Details · SF-103 (screen), SF-104 (payments),
 * SF-105 (coverage, alerts) · OQ-109…112
 * -----------------------------------------------------------------------------
 * Policies of the application's customers and financed collateral: every
 * §17.2.4 field in a record editor (General Insurance Type, Coverage Type and
 * Collateral ID only for General cover). Payment Status is also edited in the
 * grid. The Collateral Coverage grid shows each collateral's policy and status;
 * gate problems and expiry alerts sit above it. Mark Completed needs every
 * collateral that requires cover to have a valid General policy.
 * A quote selected on Quotation arrives as a prefilled form (sessionStorage
 * "los.insurance.prefill").
 * Rules: LOS_INSURANCE (insurance-data.js). Data: LOS_APP.insurance(v) (saved,
 * else demo data) → LOS_INSURANCE.store. Replace with
 * GET / PUT /api/applications/{appNo}/insurance.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, I = window.LOS_INSURANCE, AS = window.LOS_ASSET;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var money = function (n) { return A.fmt.money(n); };
  var TONE = { covered: "success", underInsured: "warning", expiring: "warning", expired: "danger", none: "danger", notRequired: "plain" };
  var PREFILL_KEY = "los.insurance.prefill";

  var v, ctx, applicants, rec, ed, covDt, flow;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }
  function insurerName(c) { var i = I.insurer(c); return i ? i.name : (c || DASH); }
  function assetOf(k) { return ctx.assets.filter(function (a) { return AS.key(a) === k; })[0] || null; }
  function collText(k) { var a = assetOf(k); return a ? k + " · " + t("ast.type." + a.type) : (k || DASH); }
  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function when(d) { return d === null ? "" : d < 0 ? t("ins.daysAgo").replace("{n}", -d) : t("ins.daysLeft").replace("{n}", d); }
  function general(vals) { return vals.insType === "general" || vals.insType === "lifeGeneral"; }

  /* -------------------------------------------------------------- Fields */
  var L = I.LABEL;
  function fields() {
    return [
      { name: "custType", key: "ins.custType", type: "select", req: true, prefix: L.CUST_TYPE,
        codes: function () { return I.CUST_TYPE.filter(function (r) { return applicants.some(function (a) { return a.role === r; }); }); } },
      { name: "custName", key: "ins.custName", type: "select", req: true, dependsOn: "custType", pickOnly: true, text: function (c) { return c; },
        codes: function (vals) { return applicants.filter(function (a) { return a.role === vals.custType; }).map(function (a) { return a.name; }); } },
      { name: "payMode", key: "ins.payMode", type: "select", req: true, codes: I.PAY_MODE, prefix: L.PAY_MODE },
      { name: "insType", key: "ins.insType", type: "select", req: true, codes: I.INS_TYPE, prefix: L.INS_TYPE },
      { name: "genType", key: "ins.genType", type: "select", req: true, codes: I.GEN_TYPE, prefix: L.GEN_TYPE, when: general },
      { name: "company", key: "ins.company", type: "select", req: true, codes: I.region().insurers.map(function (i) { return i.code; }), text: insurerName },
      { name: "policyNo", key: "ins.policyNo", type: "text", req: true, max: 50 },
      { name: "year", key: "ins.year", type: "select", req: true, codes: I.YEARS, text: function (c) { return t("ins.yearN").replace("{n}", c); } },
      { name: "coverage", key: "ins.coverage", type: "select", req: true, codes: I.COVERAGE, prefix: L.COVERAGE, when: general },
      { name: "collateral", key: "ins.collateral", type: "select", req: true, when: general,
        codes: function () { return ctx.assets.map(function (a) { return AS.key(a); }); }, text: collText },
      { name: "startDate", key: "ins.startDate", type: "date", req: true },
      { name: "expiryDate", key: "ins.expiryDate", type: "date", req: true },
      { name: "alert", key: "ins.alert", type: "select", req: true, codes: I.YES_NO, prefix: L.YES_NO },
      { name: "premiumFreq", key: "ins.premiumFreq", type: "select", req: true, codes: I.FREQ, prefix: L.FREQ },
      { name: "premium", key: "ins.premium", type: "num", req: true, step: "0.01", help: "ins.premiumHelp" },
      { name: "sumInsured", key: "ins.sumInsured", type: "num", req: true, step: "0.01" },
      { name: "insAmount", key: "ins.insAmount", type: "num", req: true, step: "0.01" },
      { name: "interestNoted", key: "ins.interestNoted", type: "select", req: true, codes: I.YES_NO, prefix: L.YES_NO },
      { name: "discount", key: "ins.discount", type: "num", step: "0.01" },
      { name: "finalPremium", key: "ins.finalPremium", type: "ro", help: "ins.finalHelp", compute: function (vals) { return vals.premium === "" ? "" : money(I.finalPremium(vals)); } },
      { name: "payStatus", key: "ins.payStatus", type: "select", req: true, codes: I.PAY_STATUS, prefix: L.PAY_STATUS },
      { name: "remarks", key: "ins.remarks", type: "text", max: 500, col: "col-xl-6" }
    ];
  }
  var BLANK = { custType: "primary", payMode: "upfront", year: "1", alert: "yes", premiumFreq: "annually", interestNoted: "yes", discount: "0", payStatus: "pending" };

  /* ------------------------------------------------------------- Render */
  function totals() {
    var tt = I.totals(ed.list);
    $("[data-ins-total=count]").text(String(tt.count));
    $("[data-ins-total=premium]").text(money(tt.premium));
    $("[data-ins-total=upfrontPending]").text(money(tt.upfrontPending));
    $("[data-ins-total=recovery]").text(money(tt.recovery));
  }

  function coverage() {
    var rows = I.coverage(ed.list, ctx, today()).map(function (c, i) {
      return { sr: i + 1, key: c.key, type: c.type, subType: c.subType, value: c.value, required: c.required ? "yes" : "no",
        policy: c.policy ? c.policy.policyNo + " · " + insurerName(c.policy.company) : DASH, expiry: c.policy ? c.policy.expiryDate : "", days: c.days, status: c.status };
    });
    if (covDt) covDt.setData(rows);
    // Before disbursement (SF-107) and Expiry Alert = Yes (SF-105)
    var issues = I.disbursementIssues(ed.list, ctx, today()), al = I.alerts(ed.list, today());
    var html = "";
    if (!ctx.assets.length) html += alertHtml("info", "info", "<span>" + esc(t("ins.noCollateral")) + "</span>");
    html += issues.length
      ? alertHtml("warning", "warning", '<ul class="mb-0 ps-3">' + issues.map(function (k) { return "<li>" + esc(t(k)) + "</li>"; }).join("") + "</ul>")
      : alertHtml("success", "success", "<span>" + esc(t("ins.inOrder")) + "</span>");
    if (al.length) html += alertHtml("warning", "warning", "<strong>" + esc(t("ins.alertsTitle")) + ":</strong> " + al.map(function (x) {
      return esc(t("ins.alertLine").replace("{policy}", x.policy.policyNo).replace("{company}", insurerName(x.policy.company)).replace("{when}", when(x.days)));
    }).join(" · "), "data-ins-expiry");
    $("#insCovAlerts").html(html);
  }
  function alertHtml(tone, icon, body, attr) {
    return '<div class="los-alert los-alert--' + tone + ' mb-2" role="status"' + (attr ? " " + attr : "") + '><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + body + "</div></div>";
  }
  function refresh() { totals(); coverage(); if (flow) flow.render(); }

  /* --------------------------------------------------------------- Save */
  // Mark Completed: every collateral that needs cover has a valid General
  // policy (an Upfront premium may still be pending)
  function save(opts) {
    opts = opts || {};
    if (opts.complete) {
      var issues = I.disbursementIssues(ed.list, ctx, today()).filter(function (k) { return k !== "ins.err.upfrontPending"; });
      if (issues.length) {
        LOS.toast({ type: "error", title: t("app.nav.insuranceInfo"), message: t(issues[0]) });
        return false;
      }
    }
    rec.policies = JSON.parse(JSON.stringify(ed.list));
    rec = I.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.insuranceInfo"), message: t("ins.saved") });
    return true;
  }

  /** A quote selected on Quotation: fill the form (the policy number is still to enter) */
  function takePrefill() {
    var raw = null;
    try { raw = JSON.parse(window.sessionStorage.getItem(PREFILL_KEY) || "null"); window.sessionStorage.removeItem(PREFILL_KEY); } catch (e) { raw = null; }
    if (!raw || raw.appId !== v.appId) return;
    ed.prefill(raw.values);
    $("#insAlerts").html(alertHtml("info", "info", "<span>" + esc(t("ins.quoteLoaded").replace("{insurer}", raw.insurer)) + "</span>", "data-ins-prefill"));
    window.setTimeout(function () { ed.$f("policyNo").trigger("focus"); }, 0);
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#insForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#insAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    ctx = A.insuranceContext(v);
    applicants = A.summary(v).applicants;
    rec = A.insurance(v);
    $("#insBack").attr("href", "insurance-quotation.html?app=" + encodeURIComponent(v.appId));

    covDt = $("#insCovGrid").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "key", titleKey: "ins.collateral" },
        { key: "type", titleKey: "ast.collType", format: function (c) { return c ? t("ast.type." + c) : DASH; } },
        { key: "subType", titleKey: "ast.subType", format: function (c) { return c ? t("ast.sub." + c) : DASH; } },
        { key: "value", titleKey: "ast.value", num: true, format: money },
        { key: "required", titleKey: "ins.required", format: label(L.YES_NO) },
        { key: "policy", titleKey: "ins.policy" },
        { key: "expiry", titleKey: "ins.expiryDate", format: function (d) { return d ? A.fmt.date(d) : DASH; } },
        { key: "status", titleKey: "ins.status", format: label(L.STATUS),
          render: function (s, r) { return pill(TONE[s] || "plain", t(L.STATUS + s)) + (r.days !== null && (s === "expiring" || s === "expired") ? " <small>" + esc(when(r.days)) + "</small>" : ""); } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "insurance-coverage"
    }).data("losDatatable");

    ed = LOS.recordEditor($("#insEditor"), {
      id: "insPol", title: "ins.sec.policies", fields: fields(), blank: BLANK, exportName: "insurance-details",
      check: function (r, list) { return I.check(r, list); },
      row: function (r) {
        return { custName: r.custName, insType: r.insType, company: r.company, policyNo: r.policyNo, collateral: r.collateral,
          expiryDate: r.expiryDate, days: I.validity(r, today()), finalPremium: I.finalPremium(r), payMode: r.payMode, payStatus: r.payStatus };
      },
      columns: [
        { key: "custName", titleKey: "ins.custName" },
        { key: "insType", titleKey: "ins.insType", format: label(L.INS_TYPE) },
        { key: "company", titleKey: "ins.company", format: insurerName },
        { key: "policyNo", titleKey: "ins.policyNo" },
        { key: "collateral", titleKey: "ins.collateral", format: function (k) { return k || DASH; } },
        { key: "expiryDate", titleKey: "ins.expiryDate", format: function (d) { return A.fmt.date(d); },
          render: function (d, r) {
            var s = r.days < 0 ? "expired" : r.days <= I.OVERLAY.expiryDays ? "expiring" : "";
            return esc(A.fmt.date(d)) + (s ? " " + pill(TONE[s], t(L.STATUS + s)) : "");
          } },
        { key: "finalPremium", titleKey: "ins.finalPremium", num: true, format: money },
        { key: "payMode", titleKey: "ins.payMode", format: label(L.PAY_MODE) },
        // Edited in the grid too (SF-104)
        { key: "payStatus", titleKey: "ins.payStatus", format: label(L.PAY_STATUS), edit: { type: "select", required: true, options: I.PAY_STATUS } }
      ],
      onChange: refresh
    });
    ed.setList(rec.policies);
    refresh();
    takePrefill();

    // Expiry follows the start date and the years; sum insured follows the collateral
    $("#insEditor").on("change", "#insPol_startDate, #insPol_year", function () {
      var st = ed.$f("startDate").val(), y = ed.$f("year").val();
      if (st && y) ed.$f("expiryDate").val(I.expiryFor(st, y));
    });
    $("#insEditor").on("change", "#insPol_collateral", function () {
      var a = assetOf($(this).val());
      if (a && !ed.$f("sumInsured").val()) ed.$f("sumInsured").val(String(a.value));
      if (a && !ed.$f("insAmount").val()) ed.$f("insAmount").val(String(a.value));
    });

    flow = LOS.sectionFlow({
      section: "insurance.info", top: $("#insSaveTop"), bottom: $("#insSave"), complete: true,
      save: save, state: function () { return ed.list; }
    });
    $("#insForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      ed.relabel();
      refresh();
    });
  });

})(window.jQuery, window);
