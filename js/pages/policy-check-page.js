/* =============================================================================
 * PAGE — Policy Review › Policy Check (views/policy-check.html?app=…)
 * BRD §15.8.1 · SF-109 · OQ-113, OQ-116
 * -----------------------------------------------------------------------------
 * Run Policy Check evaluates the Business Policy Rule Master (client overlay
 * sample) on the application's data (LOS_APP.creditFacts). Each rule:
 * Policy Type, Dimension, Sub-Dimension, Criteria, the actual value, Status
 * Pass / Fail / Fail-Deviated / NA; Overall Approve / Reject.
 * Select failed rules → Deviate with a reason: they become Fail-Deviated and
 * an exception is raised on Policy Exception for approval.
 * A failed knock-out rule cannot be deviated: the application is tagged
 * rejected and can only be declined (Decline Application → Rejection Queue).
 * Data: LOS_APP.policy(v) → LOS_POLICY.store.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, P = window.LOS_POLICY;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var TONE = { pass: "success", fail: "danger", failDeviated: "warning", na: "plain" };

  var v, rec, dt, flow;

  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function user() { return window.LOS_LEAD.currentUser(); }

  /** Criteria text with its limits */
  function criteria(r) {
    var s = t("pol.crit." + r.code), vars = r.vars || {};
    Object.keys(vars).forEach(function (k) {
      var x = vars[k];
      s = s.replace("{" + k + "}", x === null || x === undefined ? DASH : k === "max" && r.unit === "money" ? A.fmt.money(x) : String(x));
    });
    return s;
  }
  function valueText(r) {
    var x = r.value;
    if (x === null || x === undefined) return DASH;
    if (r.unit === "pct") return (Math.round(x * 1000) / 10).toFixed(1) + "%";
    if (r.unit === "money") return A.fmt.money(x);
    if (r.unit === "yesNo") return t("ex.yn." + x);
    if (r.unit === "years") return t("pol.years").replace("{n}", Math.round(x * 10) / 10);
    return String(x);
  }

  /* ------------------------------------------------------------- Render */
  function render() {
    var rows = P.rows(rec), ov = P.overall(rec), ko = P.knockOuts(rec);
    dt.setData(rows.map(function (r, i) {
      return { sr: i + 1, code: r.code, type: r.type, dim: r.dim, sub: r.sub, criteria: criteria(r), value: valueText(r),
        knockOut: r.knockOut ? "yes" : "no", level: r.level, status: r.status, reason: r.deviation ? r.deviation.reason : "", can: P.canDeviate(r) };
    }));
    var tone = ov === "approve" ? "success" : ov === "reject" ? "danger" : "info";
    $("#polOverallBox").attr("class", "los-info-box los-info-box--" + (ov === "approve" ? "success" : ov === "reject" ? "danger" : "primary"));
    $("[data-pol=overall]").html(ov ? pill(tone, t("pol.overall." + ov)) : esc(t("pol.notRun")));
    $("[data-pol=pass]").text(String(rows.filter(function (r) { return r.status === "pass"; }).length));
    $("[data-pol=fail]").text(String(rows.filter(function (r) { return r.status === "fail"; }).length));
    $("[data-pol=deviated]").text(String(rows.filter(function (r) { return r.status === "failDeviated"; }).length));
    $("#polMeta").text(rec.runAt ? t("pol.runOn").replace("{date}", A.fmt.date(rec.runAt)).replace("{user}", rec.runBy || DASH) : t("pol.notRunHint"));

    var html = "";
    if (ko.length) {
      html += '<div class="los-alert los-alert--danger mb-2" role="alert" data-pol-ko><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("pol.koTitle")) + "</strong> <span>" +
        esc(t("pol.koText").replace("{rules}", ko.map(function (r) { return r.code + " " + t("pol.sub." + r.sub); }).join(", "))) + "</span>" +
        (v.open && !v.closed ? ' <button type="button" class="los-btn los-btn--danger los-btn--sm ms-2" id="polDecline">' + esc(t("pol.decline")) + "</button>" : "") + "</div></div>";
    } else if (ov === "reject") {
      html += '<div class="los-alert los-alert--warning mb-2" role="status" data-pol-fail><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><span>' + esc(t("pol.failText")) + "</span></div></div>";
    } else if (rec.exceptions.length) {
      html += '<div class="los-alert los-alert--info mb-2" role="status" data-pol-exc><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><span>' + esc(t("pol.excText").replace("{n}", rec.exceptions.length)) + '</span> <a href="policy-exception.html?app=' + encodeURIComponent(v.appId) + '">' +
        esc(t("pol.openExceptions")) + "</a></div></div>";
    }
    $("#polBanner").html(html);
    selection();
    if (flow) flow.render();
  }
  function selected() { return $("#polGrid [data-pol-pick]:checked").map(function () { return this.value; }).get(); }
  function selection() { $("#polDeviate").prop("disabled", !selected().length); }

  /* ------------------------------------------------------------ Actions */
  function runCheck() {
    var $b = $("#polRun").prop("disabled", true);
    $("#polMeta").text(t("pol.running"));
    window.setTimeout(function () {
      rec = P.run(rec, A.creditFacts(v), user(), today());
      rec = P.store.save(v.appId, rec);
      $b.prop("disabled", false);
      render();
      var ov = P.overall(rec);
      LOS.toast({ type: ov === "approve" ? "success" : "warning", title: t("app.nav.policyCheck"), message: t("pol.ran." + ov) });
    }, 300);
  }
  function askDeviate() {
    if (!selected().length) return;
    $("#polReasonText").val("");
    LOS.fieldError($("#polReasonText"), "");
    $("#polReasonHint").text(t("pol.deviateHint").replace("{rules}", selected().join(", ")));
    window.bootstrap.Modal.getOrCreateInstance("#polReasonModal").show();
  }
  function doDeviate(e) {
    e.preventDefault();
    var reason = String($("#polReasonText").val() || "").trim();
    var err = P.deviate(rec, selected(), reason, user(), today(), { custType: "primary", custName: v.name });
    if (err) {
      if (err === "pol.err.reason") { LOS.fieldError($("#polReasonText"), "wiz.required"); $("#polReasonText").trigger("focus"); }
      else LOS.toast({ type: "error", title: t("app.nav.policyCheck"), message: t(err) });
      return;
    }
    rec = P.store.save(v.appId, rec);
    window.bootstrap.Modal.getOrCreateInstance("#polReasonModal").hide();
    render();
    LOS.toast({ type: "success", title: t("pol.deviatedTitle"), message: t("pol.deviatedMsg") });
  }
  function askDecline() {
    $("#polDeclineText").val(t("pol.declineReason").replace("{rules}", P.knockOuts(rec).map(function (r) { return r.code; }).join(", ")));
    window.bootstrap.Modal.getOrCreateInstance("#polDeclineModal").show();
  }
  function doDecline(e) {
    e.preventDefault();
    var reason = String($("#polDeclineText").val() || "").trim();
    if (!reason) { LOS.fieldError($("#polDeclineText"), "wiz.required"); return; }
    A.workflow.decline(v.appId, reason);
    LOS.flash({ type: "success", title: t("ov.appNo") + " " + v.appId, message: t("pol.declined") });
    window.location.href = "app-overview.html?app=" + encodeURIComponent(v.appId);
  }

  function save(opts) {
    opts = opts || {};
    if (opts.complete && P.overall(rec) !== "approve") {
      LOS.toast({ type: "error", title: t("app.nav.policyCheck"), message: t(rec.runAt ? "pol.err.notApproved" : "pol.err.notRun") });
      return false;
    }
    rec = P.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.policyCheck"), message: t("pol.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#polForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#polAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    rec = A.policy(v);
    $("#polBack").attr("href", "credit-score.html?app=" + encodeURIComponent(v.appId));

    dt = $("#polGrid").losDatatable({
      columns: [
        { key: "code", titleKey: "pol.select", sortable: false, filter: false,
          render: function (c, r) {
            return r.can ? '<input type="checkbox" class="los-check__input" data-pol-pick value="' + esc(c) + '" aria-label="' + esc(t("pol.selectAria").replace("{rule}", c)) + '">' : "";
          } },
        { key: "sr", titleKey: "fin.srNo", num: true },
        { key: "type", titleKey: "pol.type", format: function (x) { return t("pol.type." + x); } },
        { key: "dim", titleKey: "pol.dim", format: function (x) { return t("pol.dim." + x); } },
        { key: "sub", titleKey: "pol.subDim", format: function (x) { return t("pol.sub." + x); } },
        { key: "criteria", titleKey: "pol.criteria" },
        { key: "value", titleKey: "pol.value" },
        { key: "knockOut", titleKey: "pol.knockOut", format: function (x) { return t("ex.yn." + x); },
          render: function (x) { return x === "yes" ? pill("danger", t("ex.yn.yes")) : esc(t("ex.yn.no")); } },
        { key: "level", titleKey: "pol.level" },
        { key: "status", titleKey: "pol.status", format: function (s) { return t("pol.st." + s); }, render: function (s) { return pill(TONE[s] || "plain", t("pol.st." + s)); } },
        { key: "reason", titleKey: "pol.reason", format: function (x) { return x || DASH; } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "policy-check"
    }).data("losDatatable");
    render();

    $("#polRun").on("click", runCheck);
    $("#polGrid").on("change", "[data-pol-pick]", selection);
    $("#polDeviate").on("click", askDeviate);
    $("#polReasonForm").on("submit", doDeviate);
    $("#polBanner").on("click", "#polDecline", askDecline);
    $("#polDeclineForm").on("submit", doDecline);

    flow = LOS.sectionFlow({
      section: "policy.check", top: $("#polSaveTop"), bottom: $("#polSave"), complete: true,
      save: save, state: function () { return [rec.runAt, rec.deviations]; }
    });
    $("#polForm").on("submit", function (e) { e.preventDefault(); save(); });
    $(document).on("los:languagechange", render);
  });

})(window.jQuery, window);
