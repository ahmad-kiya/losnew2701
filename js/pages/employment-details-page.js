/* =============================================================================
 * PAGE — Employment Details (views/employment-details.html?app=…&c=…)
 * BRD §15.4.3 · SF-24 (screen), SF-25 (income / deduction lines), SF-27 (region-pack fields; India: UAN)
 * -----------------------------------------------------------------------------
 * One employment per customer of the open application. Customer Type picks
 * the customer (c = index in LOS_APP.summary().applicants). Nature of
 * Employment decides which fields show (LOS_INCOME.rules). Income lines added
 * here are marked "From Employment" and also list on Income Details.
 * Data: LOS_APP.capture() (saved record or demo data) → LOS_INCOME.store.
 * Replace with GET / PUT /api/applications/{appNo}/customers/{id}/employment.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, IC = window.LOS_INCOME;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return A.fmt.money(n); };

  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  // Employment fields kept in the record ↔ form control ids
  var FIELDS = {
    nature: "empNature", primarySource: "empPrimarySource", employer: "empEmployer", position: "empPosition",
    empType: "empType", doj: "empDoj", dor: "empDor", sector: "empSector", occupation: "empOccupation",
    industry: "empIndustry", experience: "empExperience", address: "empAddress", phone: "empPhone",
    email: "empEmail", uan: "empUan", permit: "empPermit", licence: "empLicence"
  };

  var v, applicants, idx = 0, rec, incGrid, dedGrid, flow;
  function individual(i) { return !!applicants[i] && applicants[i].category === "individual"; }

  /** What counts as an unsaved change (section flow): the fields and the lines */
  function state() {
    var o = {};
    Object.keys(FIELDS).forEach(function (k) { o[k] = String($("#" + FIELDS[k]).val() || ""); });
    return { f: o, inc: incGrid.lines, ded: dedGrid.lines };
  }

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function isoToday() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* ------------------------------------------------------------ Options */
  function options($sel, codes, prefix) {
    var cur = $sel.val();
    $sel.html('<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" + codes.map(function (c) {
      return '<option value="' + esc(c) + '" data-i18n="' + prefix + c + '">' + esc(t(prefix + c)) + "</option>";
    }).join(""));
    if (cur) $sel.val(cur);
  }

  function fillLists() {
    options($("#empNature"), IC.NATURES, "bi.emp.");
    options($("#empType"), IC.EMP_TYPES, "emp.type.");
    options($("#empSector"), IC.SECTORS, "emp.sector.");
    options($("#empOccupation"), IC.OCCUPATIONS, "emp.occ.");
    options($("#empIndustry"), IC.INDUSTRIES, "emp.ind.");
    $("#empEmployerList").html(IC.region().employers.map(function (e) { return '<option value="' + esc(e.name) + '">'; }).join(""));
    $("#empRegionName").attr("data-i18n", IC.region().nameKey).text(t(IC.region().nameKey));
  }

  function fillCustomers() {
    $("#empCustomer").html(applicants.map(function (a, i) {
      return '<option value="' + i + '">' + esc(t(ROLE_KEY[a.role]) + " · " + a.name) + "</option>";
    }).join("")).val(String(idx));
  }

  /* ---------------------------------------------------- Visibility rules */
  function applyRules() {
    var nature = $("#empNature").val();
    var r = IC.rules(nature, { product: v.lead.product });
    LOS.toggleFields($("[data-emp-group=employer]"), r.employer);
    LOS.toggleFields($("[data-emp-group=occupation]"), r.occupation);
    LOS.toggleFields($("[data-emp-group=income]"), r.income);
    LOS.toggleFields($("[data-emp-group=deductions]"), r.deductions);
    // Region pack fields: the panel first (it enables everything inside), then each field
    var anyRegion = Object.keys(r.region).some(function (k) { return r.region[k]; });
    LOS.toggleFields($("#empRegion"), anyRegion);
    $("[data-region-field]").each(function () { LOS.toggleFields($(this), !!r.region[$(this).data("region-field")]); });
    $("#empNoWork").prop("hidden", !nature || r.occupation);
    // Experience: from the Date of Employment when there is one, typed in otherwise
    $("#empExperience").prop("readonly", r.experienceCalc);
    $("#empExperienceHelp").prop("hidden", !r.experienceCalc);
    syncExperience();
    // Income lines stay in the record when hidden; the totals follow what shows
    totals();
  }

  function syncExperience() {
    if (!$("#empExperience").prop("readonly")) return;
    var y = IC.experience($("#empDoj").val());
    $("#empExperience").val(y === null ? "" : y);
  }

  /* ---------------------------------------------------- Employer Master */
  function syncEmployer(fill) {
    var em = IC.employer($("#empEmployer").val());
    var $mou = $("#empMou");
    if (em) {
      $mou.html(em.mou
        ? '<span class="los-status los-status--success">' + esc(t("emp.mou").replace("{pct}", em.surcharge)) + "</span>"
        : '<span class="los-status los-status--plain">' + esc(t("emp.noMou")) + "</span>");
      if (fill) {
        // Employer Master fills what is still empty
        [["empSector", em.sector], ["empIndustry", em.industry], ["empAddress", em.address], ["empPhone", em.phone], ["empEmail", em.email]].forEach(function (p) {
          var $c = $("#" + p[0]);
          if (!$c.val()) $c.val(p[1]).trigger("change");
        });
      }
    } else {
      $mou.text($("#empEmployer").val().trim() ? t("emp.notInMaster") : "");
    }
  }

  /* --------------------------------------------------------------- Totals */
  function totals() {
    var r = IC.rules($("#empNature").val(), { product: v.lead.product });
    var inc = r.income ? incGrid.totals() : { gross: 0, considered: 0 };
    var ded = r.deductions ? dedGrid.totals() : { gross: 0, considered: 0 };
    $("[data-emp-total=gross]").text(money(inc.gross));
    $("[data-emp-total=considered]").text(money(inc.considered));
    $("[data-emp-total=deductions]").text(money(ded.considered));
    $("[data-emp-total=net]").text(money(Math.round((inc.considered - ded.considered) * 100) / 100));
  }

  /* ------------------------------------------------------------ Customer */
  function loadCustomer(i) {
    idx = i;
    var a = applicants[i];
    $("#empCustomer").val(String(i));
    $("#empCustomerName").val(a.name);
    var corporate = a.category !== "individual";
    $("#empBody").prop("hidden", corporate);
    $("#empSave, #empSaveTop").prop("disabled", corporate);
    $("#empCorporate").prop("hidden", !corporate).html(corporate
      ? '<div class="los-alert los-alert--info mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(a.name) + "</strong> " +
        '<span data-i18n="emp.corporateNote">' + esc(t("emp.corporateNote")) + "</span></div></div>"
      : "");

    rec = A.capture(v, i) || IC.blank();
    var e = rec.employment;
    Object.keys(FIELDS).forEach(function (k) { $("#" + FIELDS[k]).val(e[k] === null || e[k] === undefined ? "" : String(e[k])); });
    $("#empForm .los-field--error").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
    incGrid.setLines(rec.incomes);
    dedGrid.setLines(rec.deductions);
    syncEmployer(false);
    applyRules();
    var q = "?app=" + encodeURIComponent(v.appId) + "&c=" + i;
    $("#empNoWorkLink").attr("href", "income-details.html" + q);
    if (window.history.replaceState) window.history.replaceState(null, "", "employment-details.html" + q);
    if (flow) flow.refresh();
  }

  /* ----------------------------------------------------------------- Save */
  // opts.quiet: no toast (Mark Completed shows its own) · opts.draft: keep what
  // was entered without the checks (Save in the unsaved-changes dialog) · returns true when saved
  function save(opts) {
    opts = opts || {};
    if (!individual(idx)) return false;
    var $form = $("#empForm");
    LOS.fieldError($("#empDoj"), "");
    LOS.fieldError($("#empDor"), "");
    var ok = opts.draft || LOS.validate($form.find("[data-emp-check]"));
    var d = IC.checkDates($("#empDoj").val(), $("#empDor").val());
    if (!opts.draft && !$("#empDoj").prop("disabled")) {
      if (LOS.fieldError($("#empDoj"), d.doj)) ok = false;
      if (LOS.fieldError($("#empDor"), d.dor)) ok = false;
    }
    if (!ok) {
      LOS.formSections.reveal($form);
      LOS.toast({ type: "error", title: t("emp.title"), message: t("pd.fixErrors") });
      return false;
    }
    var r = IC.rules($("#empNature").val(), { product: v.lead.product });
    if (!opts.draft && r.income && !incGrid.visible().length) {
      LOS.toast({ type: "error", title: t("emp.title"), message: t("emp.needIncome") });
      $("#empIncType").trigger("focus");
      return false;
    }
    // Hidden (disabled) fields are not kept
    Object.keys(FIELDS).forEach(function (k) {
      var $c = $("#" + FIELDS[k]);
      rec.employment[k] = $c.prop("disabled") ? "" : String($c.val() || "").trim();
    });
    if (rec.employment.experience !== "") rec.employment.experience = Number(rec.employment.experience);
    // Natures without employment income drop the payroll deductions and the
    // "From Employment" lines (income and living expenses entered on Income /
    // Living Expenses stay)
    if (!r.deductions) rec.deductions = IC.living(rec.deductions);
    rec.incomes = r.income ? incGrid.lines : incGrid.lines.filter(function (l) { return l.src !== "emp"; });
    IC.store.save(v.appId, idx, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("emp.title"), message: t("emp.saved").replace("{name}", applicants[idx].name) });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#empForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#empAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    idx = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);

    $("#empDoj").attr("max", isoToday());
    fillLists();
    fillCustomers();

    incGrid = LOS.finGrid($("#empIncome"), {
      id: "empInc", kind: "income", title: "emp.title", src: "emp",
      types: IC.INCOME_TYPES.filter(function (x) { return x.emp; }).map(function (x) { return x.code; }),
      show: function (l) { return l.src === "emp"; },
      lines: [], onChange: totals
    });
    dedGrid = LOS.finGrid($("#empDeductions"), {
      id: "empDed", kind: "deduction", title: "emp.title", types: IC.DEDUCTION_TYPES, lines: [], onChange: totals,
      // Living expenses share the list; they are shown on Living Expenses only
      show: function (l) { return l.src !== "exp"; }
    });

    loadCustomer(idx);

    // Previous / Next and Mark Completed (SF-34, SF-35): per individual customer
    flow = LOS.sectionFlow({
      section: "customer.employment", top: $("#empSaveTop"), bottom: $("#empSave"), complete: true,
      save: save, state: state, customer: function () { return idx; }, applies: individual,
      customers: function () { return applicants.filter(function (a) { return a.category === "individual"; }).length; },
      picker: $("#empCustomer")
    });

    $("#empCustomer").on("change", function () { loadCustomer(parseInt(this.value, 10) || 0); });
    $("#empNature").on("change", applyRules);
    $("#empDoj").on("change input", function () {
      $("#empDor").attr("min", this.value || null);
      syncExperience();
    });
    $("#empEmployer").on("change", function () { syncEmployer(true); }).on("input", function () { syncEmployer(false); });
    $("#empForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      fillLists();
      fillCustomers();
      if (flow) flow.render();
      syncEmployer(false);
      totals();
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
