/* =============================================================================
 * PAGE — Income Details (views/income-details.html?app=…&c=…)
 * BRD §15.5.1 · SF-26
 * -----------------------------------------------------------------------------
 * All income of one customer of the open application. Lines added on
 * Employment Details show here as "From Employment" and can be edited here
 * too (one list, OQ-45); other income (rental, pension, remittance …) is added
 * here. Total Gross Income Considered = sum of the considered amounts.
 * Saved income feeds the Application Summary and the Debt Burden Ratio at
 * Credit Assessment (LOS_APP.summary).
 * Data: LOS_APP.capture() (saved record or demo data) → LOS_INCOME.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/income.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, IC = window.LOS_INCOME;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var v, applicants, idx = 0, rec, grid, flow;
  function individual(i) { return !!applicants[i] && applicants[i].category === "individual"; }

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function fillCustomers() {
    $("#incCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  function showNature() {
    var n = rec && rec.employment.nature;
    $("#incNature").val(n ? t("bi.emp." + n) : t("inc.noEmployment"));
  }

  function totals() {
    var inc = grid.totals(), ded = IC.totals(rec ? IC.payroll(rec.deductions) : []);
    $("[data-inc-total=gross]").text(money(inc.gross));
    $("[data-inc-total=considered]").text(money(inc.considered));
    $("[data-inc-total=deductions]").text(money(ded.considered));
    $("[data-inc-total=net]").text(money(Math.round((inc.considered - ded.considered) * 100) / 100));
  }

  function loadCustomer(i) {
    idx = i;
    var a = applicants[i];
    $("#incCustomer").val(String(i));
    $("#incCustomerName").val(a.name);
    var corporate = a.category !== "individual";
    $("#incBody").prop("hidden", corporate);
    $("#incSave, #incSaveTop").prop("disabled", corporate);
    $("#incEmpLink").prop("hidden", corporate);
    $("#incCorporate").prop("hidden", !corporate).html(corporate
      ? '<div class="los-alert los-alert--info mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(a.name) + "</strong> " +
        '<span data-i18n="inc.corporateNote">' + esc(t("inc.corporateNote")) + "</span></div></div>"
      : "");

    rec = A.capture(v, i) || IC.blank();
    grid.setLines(rec.incomes);
    showNature();
    totals();

    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#incEmpLink, #incBack").attr("href", "employment-details.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "income-details.html" + q);
    if (flow) flow.refresh();
  }

  // opts.quiet: no toast (Mark Completed shows its own) · opts.draft: no checks
  // (Save in the unsaved-changes dialog) · returns true when saved
  function save(opts) {
    opts = opts || {};
    if (!individual(idx)) return false;
    // A draft (Save in the unsaved-changes dialog) may have no income yet
    if (!opts.draft && !grid.lines.length) {
      LOS.toast({ type: "error", title: t("inc.title"), message: t("inc.needIncome") });
      $("#incLineType").trigger("focus");
      return false;
    }
    rec.incomes = grid.lines;
    IC.store.save(v.appId, idx, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("inc.title"), message: t("inc.saved").replace("{name}", applicants[idx].name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#incForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#incAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    fillCustomers();

    grid = LOS.finGrid($("#incLines"), {
      id: "incLine", kind: "income", title: "inc.title", src: "inc", sourceColumn: true,
      types: IC.INCOME_TYPES.map(function (x) { return x.code; }),
      lines: [], onChange: totals
    });

    loadCustomer(idx);

    $("#incCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#incForm").on("submit", function (e) { e.preventDefault(); save(); });

    // Previous / Next and Mark Completed (SF-34, SF-35): per individual customer
    flow = LOS.sectionFlow({
      section: "customer.income", top: $("#incSaveTop"), bottom: $("#incSave"), complete: true,
      save: save, state: function () { return grid.lines; }, customer: function () { return idx; }, applies: individual,
      customers: function () { return applicants.filter(function (a) { return a.category === "individual"; }).length; },
      picker: $("#incCustomer")
    });

    $(document).on("los:languagechange", function () { fillCustomers(); if (flow) flow.render(); showNature(); totals(); });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
