/* =============================================================================
 * PAGE — Living Expenses (views/living-expenses.html?app=…&c=…)
 * BRD §15.5.2 Expenses · SF-41 (screen), SF-42 (payroll deductions)
 * -----------------------------------------------------------------------------
 * Regular monthly expenses of one individual customer of the open application.
 * The payroll deductions added on Employment Details are listed here as
 * "From Employment" and can be edited here too (one list); living costs
 * (rent, household, utilities …) are added here (OQ-59: loan repayments go
 * on Debt). No line is required (OQ-61).
 * Disposable Income = considered income − considered deductions − the
 * customer's debt instalments (LOS_DEBT.affordability, OQ-60).
 * Data: LOS_APP.capture() (saved record or demo data) → LOS_INCOME.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/expenses.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, IC = window.LOS_INCOME, DB = window.LOS_DEBT;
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
    $("#lxCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  function showNature() {
    var n = rec && rec.employment.nature;
    $("#lxNature").val(n ? t("bi.emp." + n) : t("inc.noEmployment"));
  }

  function totals() {
    if (!rec) return;
    var lines = grid.lines;
    var living = IC.totals(IC.living(lines)), payroll = IC.totals(IC.payroll(lines)), all = IC.totals(lines);
    var debt = applicants[idx].debt;
    var aff = DB.affordability({ income: IC.totals(rec.incomes).considered, living: all.considered, instalments: debt ? debt.totals.instalments : 0 });
    $("[data-lx-total=living]").text(money(living.considered));
    $("[data-lx-total=payroll]").text(money(payroll.considered));
    $("[data-lx-total=considered]").text(money(all.considered));
    $("[data-lx-total=disposable]").text(money(aff.net));
  }

  function loadCustomer(i) {
    idx = i;
    var a = applicants[i];
    $("#lxCustomer").val(String(i));
    $("#lxCustomerName").val(a.name);
    var corporate = a.category !== "individual";
    $("#lxBody").prop("hidden", corporate);
    $("#lxSave, #lxSaveTop").prop("disabled", corporate);
    $("#lxEmpLink").prop("hidden", corporate);
    $("#lxCorporate").prop("hidden", !corporate).html(corporate
      ? '<div class="los-alert los-alert--info mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(a.name) + "</strong> " +
        '<span data-i18n="lx.corporateNote">' + esc(t("lx.corporateNote")) + "</span></div></div>"
      : "");

    rec = A.capture(v, i) || IC.blank();
    grid.setLines(rec.deductions);
    showNature();
    totals();

    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#lxEmpLink").attr("href", "employment-details.html" + q);
    $("#lxBack").attr("href", "debt-details.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "living-expenses.html" + q);
    if (flow) flow.refresh();
  }

  // opts.quiet: no toast (Mark Completed shows its own) · returns true when saved.
  // No line is required (OQ-61), so a draft saves the same way.
  function save(opts) {
    opts = opts || {};
    if (!individual(idx)) return false;
    rec.deductions = grid.lines;
    IC.store.save(v.appId, idx, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("lx.title"), message: t("lx.saved").replace("{name}", applicants[idx].name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#lxForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#lxAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    fillCustomers();

    grid = LOS.finGrid($("#lxLines"), {
      id: "lxLine", kind: "expense", title: "lx.title", sourceColumn: true,
      types: IC.LIVING_TYPES, payrollTypes: IC.DEDUCTION_TYPES,
      lines: [], onChange: totals
    });

    loadCustomer(idx);

    $("#lxCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#lxForm").on("submit", function (e) { e.preventDefault(); save(); });

    // Previous / Next and Mark Completed (SF-46): per individual customer
    flow = LOS.sectionFlow({
      section: "customer.living", top: $("#lxSaveTop"), bottom: $("#lxSave"), complete: true,
      save: save, state: function () { return grid.lines; }, customer: function () { return idx; }, applies: individual,
      customers: function () { return applicants.filter(function (a) { return a.category === "individual"; }).length; },
      picker: $("#lxCustomer")
    });

    $(document).on("los:languagechange", function () { fillCustomers(); if (flow) flow.render(); showNature(); totals(); });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
