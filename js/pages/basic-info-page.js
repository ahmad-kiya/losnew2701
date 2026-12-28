/* =============================================================================
 * PAGE — Basic Details (views/basic-info.html)
 * -----------------------------------------------------------------------------
 * Primary applicant's personal, employment, identification, contact, product
 * and referral details, filled from the open application (?app= or the one
 * last opened — js/pages/app-data.js). Long-form behaviour (section nav, panels, Collapse All,
 * placeholders, reveal-first-error): js/components/form-sections.js
 * Shared chrome (summary, section menu, actions): js/components/application.js
 *
 * Quick Info / Eligibility / AML Check run on *saved* data: they are enabled
 * after a successful Save and disabled again as soon as the form changes.
 * Save, AML and the eligibility formula are mocks — wire to the API.
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  var FOIR_LIMIT = 0.5;          // max share of income for all EMIs (indicative)
  var MAX_PHOTO_BYTES = 5 * 1024 * 1024;

  /* ------------------------------------------------------------ Helpers */
  function today() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function parseDate(v) {
    if (!v) return null;
    var p = v.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function isoDate(d) {
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /** Whole years between `from` and today */
  function yearsSince(from) {
    var now = today();
    var y = now.getFullYear() - from.getFullYear();
    if (now.getMonth() < from.getMonth() || (now.getMonth() === from.getMonth() && now.getDate() < from.getDate())) y--;
    return y;
  }

  function fmtNumber(n, digits) {
    return window.LOS_REGION.fmt.number(Number(n), digits ? undefined : 0);
  }

  // jQuery 4 removed $.trim
  function val(id) { return String($("#" + id).val() || "").trim(); }
  function optionText(id) {
    var el = document.getElementById(id);
    return el && el.value ? $(el.options[el.selectedIndex]).text() : "";
  }

  function setFieldError($control, on) {
    $control.closest(".los-field").toggleClass("los-field--error", on);
    $control.attr("aria-invalid", on ? "true" : null);
  }

  /* ---------------------------------------------- Derived / linked fields */
  function syncAge() {
    var dob = parseDate($("#biDob").val());
    $("#biAge").val(dob ? yearsSince(dob) : "");
  }

  function syncEmpYears() {
    var doj = parseDate($("#biDoj").val());
    $("#biEmpYears").val(doj ? yearsSince(doj) : "");
  }

  var companyName = ""; // corporate applicant (no first / family name) → its initials

  function syncInitials() {
    var first = val("biFirstName"), last = val("biFamilyName") || val("biThirdName");
    var initials = ((first.charAt(0) || "") + (last.charAt(0) || "")).toUpperCase() ||
      companyName.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0); }).join("").toUpperCase();
    $("#biInitials").text(initials || "?");
    $("#biAvatar img").attr("alt", (first + " " + last).trim());
  }

  /** Expiry must be after issue (only when both are filled) */
  function checkIdDates() {
    var issue = parseDate($("#biIdIssue").val()), expiry = parseDate($("#biIdExpiry").val());
    var bad = !!(issue && expiry && expiry <= issue);
    setFieldError($("#biIdExpiry"), bad);
    return !bad;
  }

  /* -------------------------------------------------------- Check buttons */
  var $checks;
  function setChecksEnabled(on) { $checks.prop("disabled", !on); }

  /* ------------------------------------------------------------ Quick info */
  /** Primary applicant from the application data (mobile / email: Address Details) */
  function primary() {
    var A = window.LOS_APP, v = A && A.get(A.currentId());
    return v ? A.summary(v).applicants[0] : {};
  }

  function quickInfo() {
    var name = [optionText("biTitle"), val("biFirstName"), val("biMiddleName"), val("biThirdName"), val("biFamilyName")]
      .filter(Boolean).join(" ");
    var rows = [
      ["bi.qi.name", name],
      ["bi.dob", $("#biDob").val() ? val("biDob") + " (" + val("biAge") + ")" : "—"],
      ["bi.gender", optionText("biGender")],
      ["bi.marital", optionText("biMarital")],
      ["bi.mobile", primary().mobile || "—"],
      ["bi.email", primary().email || "—"],
      ["bi.employer", val("biEmployer") + (val("biDesignation") ? " · " + val("biDesignation") : "")],
      ["app.product", val("biProductName") + " · " + val("biSubProduct")],
      ["app.amount", fmtNumber(val("biAmount"))],
      ["bi.tenure", val("biTenure") + " " + t("bi.months")],
      ["bi.income", fmtNumber(val("biIncome"))],
      ["bi.obligations", fmtNumber(val("biObligations"))]
    ];
    $("#biQuickInfoBody").html(rows.map(function (r) {
      return "<dt>" + esc(t(r[0])) + "</dt><dd>" + esc(r[1] || "—") + "</dd>";
    }).join(""));
    window.bootstrap.Modal.getOrCreateInstance("#biQuickInfoModal").show();
  }

  /* ----------------------------------------------------------- Eligibility */
  /** Standard EMI for principal p, annual rate (%) and n months */
  function emi(p, annualRate, n) {
    var r = annualRate / 12 / 100;
    if (!r) return p / n;
    var f = Math.pow(1 + r, n);
    return p * r * f / (f - 1);
  }

  function eligibility() {
    var income = +val("biIncome"), obligations = +val("biObligations");
    var amount = +val("biAmount"), rate = +val("biPricing"), months = +val("biTenure");
    var proposed = emi(amount, rate, months);
    var maxEmi = Math.max(0, income * FOIR_LIMIT - obligations);
    var foir = income ? (obligations + proposed) / income : Infinity;
    var ok = proposed <= maxEmi;

    $("#biEligibilityResult").html(
      '<span class="los-status los-status--' + (ok ? "success" : "danger") + '">' +
        esc(t(ok ? "bi.elig.eligible" : "bi.elig.notEligible")) + "</span>");
    $("#biEligibilityBody").html([
      ["bi.income", fmtNumber(income)],
      ["bi.obligations", fmtNumber(obligations)],
      ["bi.elig.proposedEmi", fmtNumber(proposed)],
      ["bi.elig.maxEmi", fmtNumber(maxEmi)],
      ["bi.elig.foir", isFinite(foir) ? fmtNumber(foir * 100, 1) + "%" : "—"]
    ].map(function (r) { return "<dt>" + esc(t(r[0])) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join(""));
    window.bootstrap.Modal.getOrCreateInstance("#biEligibilityModal").show();
  }

  /* ------------------------------------------------------------------ AML */
  function amlCheck() {
    var $btn = $("#biAml").addClass("is-loading").attr("aria-busy", "true").prop("disabled", true);
    // Mock screening call (POST /api/aml/screen)
    setTimeout(function () {
      $btn.removeClass("is-loading").removeAttr("aria-busy").prop("disabled", false);
      LOS.toast({ type: "success", title: t("bi.aml"), message: t("bi.amlClear") });
    }, 1200);
  }

  /* ---------------------------------------------------------------- Photo */
  function usePhoto(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      LOS.toast({ type: "error", title: t("bi.photo"), message: t("bi.photoType") });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      LOS.toast({ type: "error", title: t("bi.photo"), message: t("bi.photoSize") });
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var $avatar = $("#biAvatar");
      $avatar.find("img").remove();
      $("#biInitials").attr("hidden", true);
      $("<img>").attr({ src: reader.result, alt: (val("biFirstName") + " " + val("biFamilyName")).trim() }).appendTo($avatar);
      if (LOS.application) LOS.application.setAvatar(reader.result); // summary bar shows the new photo too
      LOS.toast({ type: "success", title: t("bi.photo"), message: t("bi.photoDone") });
    };
    reader.readAsDataURL(file);
  }

  /* ------------------------------------------------- Open application */
  // Employment nature in the application data (master text) → form value
  var EMP_NATURE = { "Salaried": "salaried", "Self-Employed": "selfEmployed", "Professional": "professional", "Retired": "retired" };

  /** Fill the form from the open application (?app= or the last opened —
   *  js/pages/app-data.js). Fields without data are cleared so nothing from
   *  another applicant is left behind. */
  function loadApplication() {
    var A = window.LOS_APP;
    var v = A && A.get(A.currentId());
    if (!v) return;
    A.remember(v.appId);

    var l = v.lead, p = A.summary(v).applicants[0], emp = p.employment || {};
    var corporate = v.category !== "individual";
    companyName = corporate ? v.name : "";
    var sc = window.LOS_LEAD.scheme(l.product, l.subProduct, l.scheme);
    function set(id, value) { $("#" + id).val(value === null || value === undefined ? "" : String(value)); }

    // Applicant
    if (corporate) {
      $("#biApplicantType").append('<option value="corporate" data-i18n="lead.category.corporate">' + esc(t("lead.category.corporate")) + "</option>");
      set("biApplicantType", "corporate");
    }
    set("biTitle", corporate ? "" : l.title);
    set("biFirstName", corporate ? "" : l.firstName);
    set("biMiddleName", corporate ? "" : l.middleName);
    set("biThirdName", "");
    set("biFamilyName", corporate ? "" : l.surname);
    set("biDob", corporate ? "" : l.dob);
    set("biResident", l.nationality === "indRes" ? "resident" : l.nationality ? "nonResident" : "");
    set("biNationality", l.nationality === "indRes" ? "IN" : "");
    set("biGender", corporate ? "" : l.gender);
    ["biMarital", "biDependents", "biEducation"].forEach(function (id) { set(id, ""); });

    // Employment
    set("biEmpNature", emp.natureCode || EMP_NATURE[emp.nature] || "");
    set("biDesignation", emp.position);
    set("biEmployer", emp.employer);
    set("biSector", "");
    set("biSubSector", "");
    set("biDoj", emp.joining);

    // Identification: the ID captured on the lead
    $("#biIdType").html(l.idType
      ? '<option value="' + esc(l.idType) + '" data-i18n="lead.idType.' + esc(l.idType) + '">' + esc(t("lead.idType." + l.idType)) + "</option>"
      : '<option value=""></option>');
    set("biIdNumber", l.idNumber);
    // Issue / expiry from Identification Details (SF-33)
    var leadId = (p.ids || []).filter(function (r) { return r.type === l.idType; })[0] || {};
    set("biIdIssue", leadId.issue || "");
    set("biIdExpiry", leadId.expiry || "");

    // Address and contact are captured on Address Details (SF-40)

    // Product
    set("biProductName", v.productName);
    set("biSubProduct", v.subProductName);
    set("biScheme", v.schemeName);
    set("biRateType", sc ? "fixed" : "");
    set("biPricing", sc ? sc.rate : "");
    set("biAmount", l.amount);
    set("biTenure", l.tenure);
    set("biIncome", p.income);
    set("biObligations", "");
    set("biPurpose", "");

    // Referral
    set("biSourcingType", l.source ? t("lead.source." + l.source) : "");
    set("biSourcingStaff", v.officer);

    // Photo: the page starts with initials; the sample photo for the applicant's gender
    // (LOS_APP.photo: male / female) replaces them once loaded. Companies keep the initials.
    var photo = A.photo(p);
    if (photo) $("<img>").attr({ alt: ((l.firstName || "") + " " + (l.surname || "")).trim() }).prop("hidden", true)
      .on("load", function () { $(this).prop("hidden", false); $("#biInitials").prop("hidden", true); })
      .on("error", function () { $(this).remove(); })
      .attr("src", photo)
      .appendTo("#biAvatar");

    // Searchable select shows the new value
    if (LOS.selectSearch) LOS.selectSearch.refresh(document.getElementById("biNationality"));

    // This form covers individuals; corporate business details are another screen
    if (corporate) {
      $("#biForm").before('<div class="los-alert los-alert--info mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(v.name) + "</strong> " +
        '<span data-i18n="bi.corporateNote">' + esc(t("bi.corporateNote")) + "</span></div></div>");
    }
  }

  /* -------------------------------------------------------------- Draft */
  // What was entered is kept per application (LOS_PROGRESS.draft) and put
  // back on the next visit, on top of the data from the lead.
  // Replace with PUT /api/applications/{appNo}/basic-details?draft=true.
  function formValues($form) {
    var o = {};
    $form.find("input[name], select[name], textarea[name]").each(function () {
      if (this.disabled || this.type === "file") return;
      if (this.type === "checkbox" || this.type === "radio") {
        o[this.name] = o[this.name] || [];
        if (this.checked) o[this.name].push(this.value);
      } else {
        o[this.name] = $(this).val();
      }
    });
    return o;
  }

  function restoreDraft($form, saved) {
    $form.find("input[name], select[name], textarea[name]").each(function () {
      if (this.disabled || this.type === "file" || !Object.prototype.hasOwnProperty.call(saved, this.name)) return;
      var val = saved[this.name];
      if (this.type === "checkbox" || this.type === "radio") this.checked = [].concat(val).indexOf(this.value) > -1;
      else $(this).val(val);
    });
    if (LOS.selectSearch) $form.find("select[data-los-select-search]").each(function () { LOS.selectSearch.refresh(this); });
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#biForm");
    // Unknown ?app=: not-found message instead of the form
    if (LOS.appNotFound("#biForm, #biQuickInfo, #biEligibility, #biAml, #biSaveTop, [data-los-panels-toggle]")) return;
    $checks = $("#biQuickInfo, #biEligibility, #biAml");
    var A = window.LOS_APP, P = window.LOS_PROGRESS;
    var appId = A && A.get(A.currentId()) ? A.currentId() : "";

    // Before the derived fields and the "form changed" handler below
    loadApplication();
    var saved = appId && P ? P.draft.get(appId, "basic") : null;
    if (saved) restoreDraft($form, saved);

    // No future birth / joining / issue dates
    var max = isoDate(today());
    $("#biDob, #biDoj, #biIdIssue").attr("max", max);

    syncAge();
    syncEmpYears();
    syncInitials();

    $("#biDob").on("change input", syncAge);
    $("#biDoj").on("change input", syncEmpYears);
    $("#biFirstName, #biThirdName, #biFamilyName").on("input", syncInitials);
    $("#biIdIssue, #biIdExpiry").on("change", function () {
      $("#biIdExpiry").attr("min", $("#biIdIssue").val() || null);
      // After ui.js, which clears a field's error once it has a value
      setTimeout(checkIdDates, 0);
    });

    // Saved data is stale as soon as anything changes
    $form.on("input change", ".los-field__control", function () { setChecksEnabled(false); });

    var flow;
    // opts.quiet: no toast (Mark Completed shows its own) · opts.draft: keep what
    // was entered without the checks (Save in the unsaved-changes dialog) · returns true when saved
    function save(opts) {
      opts = opts || {};
      var ok = opts.draft || LOS.validate($form);
      ok = opts.draft || (checkIdDates() && ok);
      if (!ok) {
        LOS.formSections.reveal($form);
        LOS.toast({ type: "error", title: t("app.nav.basic"), message: t("pd.fixErrors") });
        return false;
      }
      // Mock save (PUT /api/applications/{appNo}/basic-details)
      if (appId && P) P.draft.save(appId, "basic", formValues($form));
      if (!opts.draft) setChecksEnabled(true);
      if (flow) flow.clean();
      if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.basic"), message: t("bi.saved") });
      return true;
    }
    $form.on("submit", function (e) { e.preventDefault(); save(); });

    // Previous / Next and Mark Completed (SF-34, SF-35): one record for the application
    flow = LOS.sectionFlow({
      section: "basic", top: $("#biSaveTop"), bottom: $("#biSave"), complete: true,
      save: save, state: function () { return formValues($form); }
    });
    // Baseline once the controls have settled (searchable selects, date limits …)
    window.setTimeout(function () { flow.refresh(); }, 0);

    $("#biQuickInfo").on("click", quickInfo);
    $("#biEligibility").on("click", eligibility);
    $("#biAml").on("click", amlCheck);

    $("[data-bi-photo]").on("change", function () {
      usePhoto(this.files && this.files[0]);
      this.value = ""; // allow picking the same file again
    });
  });

})(window.jQuery, window, document);
