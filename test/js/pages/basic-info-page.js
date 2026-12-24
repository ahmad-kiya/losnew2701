/* =============================================================================
 * PAGE — Basic Details (views/basic-info.html)
 * -----------------------------------------------------------------------------
 * Primary applicant's personal, employment, identification, contact, product
 * and referral details. Long-form behaviour (section nav, panels, Collapse All,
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
    var lang = document.documentElement.lang;
    return Number(n).toLocaleString(lang === "en" ? "en-IN" : lang, { maximumFractionDigits: digits || 0 });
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

  function syncInitials() {
    var first = val("biFirstName"), last = val("biFamilyName") || val("biThirdName");
    var initials = ((first.charAt(0) || "") + (last.charAt(0) || "")).toUpperCase();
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
  function quickInfo() {
    var name = [optionText("biTitle"), val("biFirstName"), val("biMiddleName"), val("biThirdName"), val("biFamilyName")]
      .filter(Boolean).join(" ");
    var rows = [
      ["bi.qi.name", name],
      ["bi.dob", $("#biDob").val() ? val("biDob") + " (" + val("biAge") + ")" : "—"],
      ["bi.gender", optionText("biGender")],
      ["bi.marital", optionText("biMarital")],
      ["bi.mobile", val("biMobile")],
      ["bi.email", val("biEmail")],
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
      window.bootstrap.Modal.getOrCreateInstance("#biPhotoModal").hide();
      LOS.toast({ type: "success", title: t("bi.photo"), message: t("bi.photoDone") });
    };
    reader.readAsDataURL(file);
  }

  /* ------------------------------------------------------------- Location */
  function locate(e) {
    e.preventDefault();
    if (!navigator.geolocation) {
      LOS.toast({ type: "error", title: t("bi.latLng"), message: t("bi.locationError") });
      return;
    }
    navigator.geolocation.getCurrentPosition(function (pos) {
      $("#biLatLng").val(pos.coords.latitude.toFixed(6) + ", " + pos.coords.longitude.toFixed(6)).trigger("change");
    }, function () {
      LOS.toast({ type: "error", title: t("bi.latLng"), message: t("bi.locationError") });
    }, { timeout: 10000 });
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#biForm");
    $checks = $("#biQuickInfo, #biEligibility, #biAml");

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

    $form.on("submit", function (e) {
      e.preventDefault();
      var ok = LOS.validate($form);
      ok = checkIdDates() && ok;
      if (!ok) {
        LOS.formSections.reveal($form);
        LOS.toast({ type: "error", title: t("app.nav.basic"), message: t("pd.fixErrors") });
        return;
      }
      // Mock save (PUT /api/applications/{appNo}/basic-details)
      setChecksEnabled(true);
      LOS.toast({ type: "success", title: t("app.nav.basic"), message: t("bi.saved") });
    });

    $("#biQuickInfo").on("click", quickInfo);
    $("#biEligibility").on("click", eligibility);
    $("#biAml").on("click", amlCheck);

    $("[data-bi-photo]").on("change", function () {
      usePhoto(this.files && this.files[0]);
      this.value = ""; // allow picking the same file again
    });
    $("#biLocate").on("click", locate);
  });

})(window.jQuery, window, document);
