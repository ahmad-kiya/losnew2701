/* =============================================================================
 * PAGE — Application Summary (views/app-summary.html?app=11281) · BRD §15.3
 * -----------------------------------------------------------------------------
 * High-level view of the application for the primary applicant and any joint
 * applicant / guarantor: KYC, Credit Risk & Rating, Employment (Individual) or
 * Business Details (Corporate), Address & Contact, Financials and Collateral.
 * Read-only. The application comes from ?app= (or the one last opened);
 * app-data.js has already put it in the summary bar.
 * Data: js/pages/app-data.js (LOS_APP.summary).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var fmt = A.fmt;
  var DASH = "—";

  var GRADE_BOX = { A: "success", B: "info", C: "warning", D: "danger" };

  function val(v) { return v === null || v === undefined || v === "" ? DASH : String(v); }
  function money(n) { return typeof n === "number" ? fmt.money(n) : DASH; }

  /** IDs with Alert for Renew that are expiring or expired (SF-32) */
  function idRenewal(a) {
    var ID = window.LOS_ID;
    if (!ID || !a.idAlerts || !a.idAlerts.length) return "";
    return a.idAlerts.map(function (r) {
      var d = ID.validity(r.expiry);
      return t(d < 0 ? "id.expiredAgo" : "id.expiresIn").replace("{type}", t("lead.idType." + r.type)).replace("{n}", Math.abs(d));
    }).join(" · ");
  }

  function who(a) {
    return '<th scope="row"><span class="app-who">' + esc(a.name) + "<small>" + esc(t("app.role." + a.role)) + "</small></span></th>";
  }

  /** Table with one row per applicant. cols: [[titleKey, fn(applicant) → text, num?]] */
  function applicantTable(applicants, cols) {
    return '<table class="los-table los-table--compact">' +
      '<thead><tr><th scope="col">' + esc(t("as.applicant")) + "</th>" + cols.map(function (c) {
        return "<th scope=\"col\"" + (c[2] ? ' class="is-num"' : "") + ">" + esc(t(c[0])) + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      applicants.map(function (a) {
        return "<tr>" + who(a) + cols.map(function (c) {
          return "<td" + (c[2] ? ' class="is-num"' : "") + ">" + esc(val(c[1](a))) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }

  function render(v) {
    var s = A.summary(v), apps = s.applicants;
    var corporate = v.category !== "individual";

    /* ---- Headline figures */
    $("[data-as-kpi=totalScore]").text(val(s.totalScore));
    $("[data-as-kpi=grade]").text(s.grade ? s.grade : DASH);
    $("[data-as-kpi=totalIncome]").text(money(s.totalIncome));
    $("[data-as-kpi=netIncome]").text(money(s.netIncome));
    $("[data-as-grade-box]").attr("class", "los-info-box los-info-box--" + (GRADE_BOX[s.grade] || "primary"));

    /* ---- Insurance expiry alerts for the Lending Officer (SF-105) */
    var I = window.LOS_INSURANCE, insAl = I && A.insurance ? I.alerts(A.insurance(v).policies) : [];
    $("#asAlerts").html(insAl.length ? '<div class="los-alert los-alert--warning mb-2" role="status" data-as-ins-alerts><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><strong>' + esc(t("ins.alertsTitle")) + ":</strong> " + insAl.map(function (x) {
        var ins = I.insurer(x.policy.company);
        return esc(t("ins.alertLine").replace("{policy}", x.policy.policyNo).replace("{company}", ins ? ins.name : x.policy.company)
          .replace("{when}", x.days < 0 ? t("ins.daysAgo").replace("{n}", -x.days) : t("ins.daysLeft").replace("{n}", x.days)));
      }).join(" · ") + ' <a href="insurance-details.html?app=' + encodeURIComponent(v.appId) + '">' + esc(t("ins.openInsurance")) + "</a></div></div>" : "");

    /* ---- Applicants */
    var others = apps.slice(1);
    $("#asApplicants").html(
      '<div class="app-facts__item"><dt>' + esc(t("as.applicantName")) + "</dt><dd>" + esc(apps[0].name) + "</dd></div>" +
      '<div class="app-facts__item app-facts__item--wide"><dt>' + esc(t("as.otherApplicants")) + "</dt><dd>" +
        (others.length ? others.map(function (a) { return esc(a.name) + " <small>(" + esc(t("app.role." + a.role)) + ")</small>"; }).join(", ") : DASH) +
      "</dd></div>" +
      '<div class="app-facts__item"><dt>' + esc(t("lead.category")) + "</dt><dd>" + esc(t("lead.category." + v.category)) + "</dd></div>" +
      '<div class="app-facts__item"><dt>' + esc(t("ov.loanAmount")) + "</dt><dd>" + esc(fmt.money(v.lead.amount)) + "</dd></div>"
    );

    /* ---- KYC (age / gender / DOB apply to individuals only) */
    $("[data-as-table=kyc]").html(applicantTable(apps, [
      ["as.newTin", function (a) { return a.newTin; }],
      ["as.oldTin", function (a) { return a.oldTin; }],
      ["as.dl", function (a) { return a.dl; }],
      ["as.idRenewal", idRenewal],
      ["as.age", function (a) { return a.age; }, true],
      ["as.gender", function (a) { return a.gender ? t("as.gender." + a.gender) : ""; }],
      ["as.dob", function (a) { return fmt.date(a.dob); }]
    ]));

    /* ---- Credit Risk & Rating: score per applicant; total score + grade (primary) in the footer */
    $("[data-as-table=risk]").html(applicantTable(apps, [
      ["as.score", function (a) { return a.score; }, true]
    ]).replace("</tbody></table>", "</tbody><tfoot>" +
      '<tr><th scope="row">' + esc(t("as.totalScore")) + '</th><td class="is-num">' + esc(val(s.totalScore)) + "</td></tr>" +
      '<tr><th scope="row">' + esc(t("as.grade")) + '</th><td class="is-num">' + esc(s.grade ? t("as.grade." + s.grade) : DASH) + "</td></tr>" +
      "</tfoot></table>"));

    /* ---- Employment (Individual) / Business Details (Corporate) */
    var workKey = corporate ? "as.business" : "as.employment";
    $("#asWorkTitle").attr("data-i18n", workKey).text(t(workKey));
    $("[data-as-table=work]").html(corporate
      ? applicantTable(apps, [
        ["as.legalEntity", function (a) { return a.business && a.business.legalEntity; }],
        ["as.sector", function (a) { return a.business && a.business.sector; }],
        ["as.incorporated", function (a) { return a.business && fmt.date(a.business.incorporated); }],
        ["as.size", function (a) { return a.business && a.business.size; }]
      ])
      : applicantTable(apps, [
        ["as.nature", function (a) { return a.employment && (a.employment.natureCode ? t("bi.emp." + a.employment.natureCode) : a.employment.nature); }],
        ["as.employer", function (a) { return a.employment && a.employment.employer; }],
        ["as.joining", function (a) { return a.employment && fmt.date(a.employment.joining); }],
        ["as.position", function (a) { return a.employment && a.employment.position; }]
      ]));

    /* ---- Address & Contact */
    $("[data-as-table=contact]").html(applicantTable(apps, [
      [corporate ? "as.regAddress" : "as.homeAddress", function (a) { return a.address; }],
      ["as.mobile", function (a) { return a.mobile; }],
      ["as.altNumber", function (a) { return a.alt; }],
      ["lead.email", function (a) { return a.email; }]
    ]));

    /* ---- Financials: application-level figures + income per applicant */
    var fin = [
      ["as.totalIncome", s.totalIncome], ["as.grossExpense", s.grossExpense], ["as.netIncome", s.netIncome],
      ["as.consideredIncome", s.consideredIncome], ["as.consideredExpense", s.consideredExpense],
      ["as.debtInstalments", s.debtInstalments], ["as.debtOutstanding", s.debtOutstanding]
    ];
    $("#asFin").html(fin.map(function (f) {
      return '<div class="app-facts__item"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(money(f[1])) + "</dd></div>";
    }).join(""));
    $("[data-as-table=income]").html(applicantTable(apps, [
      ["as.income", function (a) { return typeof a.income === "number" ? fmt.money(a.income) : ""; }, true]
    ]));

    /* ---- Collateral */
    $("[data-as-table=collateral]").html('<table class="los-table los-table--compact"><thead><tr>' +
      '<th scope="col">' + esc(t("as.collType")) + '</th><th scope="col">' + esc(t("as.collSubType")) + "</th>" +
      '<th scope="col" class="is-num">' + esc(t("as.collAmount")) + '</th><th scope="col" class="is-num">' + esc(t("as.lien")) + "</th></tr></thead><tbody>" +
      (s.collateral.length ? s.collateral.map(function (c) {
        return "<tr><td>" + esc(c.typeCode ? t("ast.type." + c.typeCode) : c.type) + "</td><td>" + esc(c.subTypeCode ? t("ast.sub." + c.subTypeCode) : c.subType) + '</td><td class="is-num">' + esc(fmt.money(c.amount)) +
          '</td><td class="is-num">' + esc(c.lien.toFixed(2)) + "%</td></tr>";
      }).join("") : '<tr><td class="los-table__empty" colspan="4">' + esc(t("as.noCollateral")) + "</td></tr>") +
      "</tbody></table>");
  }

  function notFound(id) {
    $("#asPanels, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
    $("#asAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", id)) + "</strong> " +
      '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var id = A.currentId(), v = A.get(id);
    if (!v) { notFound(id); return; }
    A.remember(v.appId);

    var q = "?app=" + encodeURIComponent(v.appId);
    $("#asCrumbOverview, #asBack").attr("href", "app-overview.html" + q);
    $("#asC360").attr("href", "customer-360.html" + q);
    render(v);

    $(document).on("los:languagechange", function () { render(A.get(v.appId)); });

    // Preliminary: Submit sends the application to Verification (BRD §11).
    // The floating "Submit" action does the same.
    $("#asBackBottom").attr("href", "app-overview.html" + q);
    if (!v.open || v.stageIndex !== 0) return;
    var next = A.STAGES[1];
    $("#asFooter").prop("hidden", false);
    // Policy Check before Verification (SF-116): run it if it has not been run;
    // a failed knock-out allows Decline only; failed rules must be deviated;
    // open exceptions let it go on, marked Deviated
    function policyGate() {
      var P = window.LOS_POLICY;
      if (!P || !A.policy) return true;
      var pr = A.policy(v), pc = "policy-check.html?app=" + encodeURIComponent(v.appId);
      if (!pr.runAt) {
        var d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
        pr = P.store.save(v.appId, P.run(pr, A.creditFacts(v), window.LOS_LEAD.currentUser(), day));
      }
      var ko = P.knockOuts(pr);
      if (ko.length || P.overall(pr) === "reject") {
        var msg = ko.length ? t("as.pol.ko").replace("{rules}", ko.map(function (r) { return r.code + " " + t("pol.sub." + r.sub); }).join(", ")) : t("as.pol.failed");
        $("#asPolicyGate").html('<div class="los-alert los-alert--danger mb-2" role="alert" data-as-policy-gate><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
          '<div class="los-alert__body"><span>' + LOS.util.escapeHtml(msg) + '</span> <a href="' + pc + '">' + LOS.util.escapeHtml(t("as.pol.open")) + "</a></div></div>");
        LOS.toast({ type: "error", title: t("app.nav.policyCheck"), message: msg });
        return false;
      }
      $("#asPolicyGate").html("");
      return true;
    }
    function askSubmit() {
      if (!policyGate()) return;
      var pr = window.LOS_POLICY && A.policy ? A.policy(v) : null;
      $("#asSubmitMsg").text(t("st.submitMsg").replace("{stage}", t("appStage." + next.id)).replace("{user}", next.pool || v.officer) +
        (pr && window.LOS_POLICY.deviated(pr) ? " " + t("as.pol.deviated") : ""));
      window.bootstrap.Modal.getOrCreateInstance("#asSubmitModal").show();
    }
    $("#asSubmit").on("click", askSubmit);
    $(document).on("los:app:action", function (e, action) {
      if (action !== "submit") return;
      e.preventDefault();
      askSubmit();
    });
    $("#asSubmitYes").on("click", function () {
      var after = A.workflow.submit(v.appId, {});
      LOS.flash({ type: "success", title: t("ov.appNo") + " " + v.appId,
        message: t("st.submittedFlash").replace("{stage}", t("appStage." + next.id)).replace("{user}", after.allocatedTo) });
      window.location.href = "app-overview.html" + q;
    });
  });

})(window.jQuery, window);
