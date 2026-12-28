/* =============================================================================
 * PAGE — Personal Details · customer (views/personal-info-detail.html)
 * -----------------------------------------------------------------------------
 * One customer's personal details, opened from the Personal Details list
 * (personal-info.html?app=…&c=<applicant index>). loadCustomer() fills the
 * form from the open application (js/pages/app-data.js): the primary
 * applicant from the lead, joint applicants / guarantors from the captured
 * application data. Replace with GET /api/applications/{appNo}/customers/{id}.
 * Placeholders / reveal-first-error: js/components/form-sections.js
 * Shared chrome (summary, section menu, actions): js/components/application.js
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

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

  // jQuery 4 removed $.trim
  function val(id) { return String($("#" + id).val() || "").trim(); }

  /* ---------------------------------------------- Derived / linked fields */
  function syncAge() {
    var dob = parseDate($("#pidDob").val());
    $("#pidAge").val(dob ? yearsSince(dob) : "");
  }

  var companyName = "";   // set by loadCustomer() for a corporate applicant
  var isPrimary = false;   // primary applicant: the summary bar shows this customer's photo

  function syncInitials() {
    var first = val("pidFirstName"), last = val("pidFamilyName") || val("pidThirdName");
    if (!first && !last && companyName) {
      var words = companyName.split(/\s+/);
      first = words[0] || "";
      last = words[1] || "";
    }
    var initials = ((first.charAt(0) || "") + (last.charAt(0) || "")).toUpperCase();
    $("#pidInitials").text(initials || "?");
    $("#pidAvatar img").attr("alt", (first + " " + last).trim());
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
      var $avatar = $("#pidAvatar");
      $avatar.find("img").remove();
      $("#pidInitials").attr("hidden", true);
      $("<img>").attr({ src: reader.result, alt: (val("pidFirstName") + " " + val("pidFamilyName")).trim() }).appendTo($avatar);
      if (isPrimary && LOS.application) LOS.application.setAvatar(reader.result); // summary bar shows the primary applicant
      LOS.toast({ type: "success", title: t("bi.photo"), message: t("bi.photoDone") });
    };
    reader.readAsDataURL(file);
  }

  /* ------------------------------------------------- Open application */
  var ROLE_KEY = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var GENDER_TITLE = { male: "mr", female: "ms" };

  function queryParam(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function loadCustomer() {
    var A = window.LOS_APP;
    var v = A && A.get(A.currentId());
    if (!v) return;
    A.remember(v.appId);

    var esc = LOS.util.escapeHtml;
    var applicants = A.summary(v).applicants;
    var i = Math.min(Math.max(parseInt(queryParam("c"), 10) || 0, 0), applicants.length - 1);
    var p = applicants[i], l = v.lead, primary = i === 0;
    var corporate = p.category !== "individual";
    companyName = corporate ? p.name : "";
    function set(id, value) { $("#" + id).val(value === null || value === undefined ? "" : String(value)); }

    // Name and ID: the primary applicant from the lead; others from the application
    var first = "", family = "", title = "", idType = "", idNumber = "";
    if (primary) {
      first = corporate ? "" : l.firstName;
      family = corporate ? "" : l.surname;
      title = corporate ? "" : l.title;
      idType = l.idType;
      idNumber = l.idNumber;
    } else if (!corporate) {
      var parts = String(p.name || "").trim().split(/\s+/);
      family = parts.length > 1 ? parts.pop() : "";
      first = parts.join(" ");
      title = GENDER_TITLE[p.gender] || "";
      idType = p.newTin ? "PAN" : p.dl ? "DL" : "";
      idNumber = p.newTin || p.dl || "";
    }

    $("#pidBorrowerType").html('<option value="' + esc(p.role) + '" data-i18n="' + ROLE_KEY[p.role] + '">' + esc(t(ROLE_KEY[p.role])) + "</option>");
    $("#pidIdType").html(idType
      ? '<option value="' + esc(idType) + '" data-i18n="lead.idType.' + esc(idType) + '">' + esc(t("lead.idType." + idType)) + "</option>"
      : '<option value=""></option>');
    set("pidIdNumber", idNumber);

    set("pidTitle", title);
    set("pidFirstName", first);
    set("pidMiddleName", primary && !corporate ? l.middleName : "");
    set("pidThirdName", "");
    set("pidFamilyName", family);
    set("pidDob", corporate ? "" : p.dob);
    set("pidGender", corporate ? "" : p.gender);
    // Residency / nationality are captured on the lead for the primary applicant only
    set("pidResident", primary && l.nationality ? (l.nationality === "indRes" ? "resident" : "nonResident") : "");
    set("pidNationality", primary && l.nationality === "indRes" ? "IN" : "");
    ["pidMarital", "pidEducation", "pidReligion", "pidLanguage", "pidDependents", "pidCategory", "pidPep"].forEach(function (id) { set(id, ""); });
    // The dedupe search on the lead checked the blacklist (primary applicant)
    set("pidBlacklisted", primary ? (v.cif && v.cif.status === "Blacklisted" ? "yes" : "no") : "");

    var shown = (title ? t("bi.title." + title) + " " : "") + p.name;
    $("#pidCrumbName, #pidTitleName").text(shown);
    $("#pidTitleRole").attr("data-i18n", ROLE_KEY[p.role]).text(t(ROLE_KEY[p.role]));
    document.title = p.name + " · " + document.title.replace(/^.*? · /, "");

    // Photo: the page starts with initials; the sample photo for the customer's gender
    // (LOS_APP.photo: male / female) replaces them once loaded. Companies keep the initials.
    isPrimary = primary;
    var photo = A.photo(p);
    if (photo) $("<img>").attr({ alt: p.name }).prop("hidden", true)
      .on("load", function () { $(this).prop("hidden", false); $("#pidInitials").prop("hidden", true); })
      .on("error", function () { $(this).remove(); })
      .attr("src", photo)
      .appendTo("#pidAvatar");

    // This form covers individuals; a company has a Business Details screen (not built yet)
    if (corporate) {
      $("#pidForm").before('<div class="los-alert los-alert--info mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(p.name) + "</strong> " +
        '<span data-i18n="bi.corporateNote">' + esc(t("bi.corporateNote")) + "</span></div></div>");
    }
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#pidForm");
    // Unknown ?app=: not-found message instead of the form
    if (LOS.appNotFound("#pidForm, .page-header__actions > :not(.page-header__help)")) return;

    loadCustomer();

    $("#pidDob").attr("max", isoDate(today()));   // no future birth dates
    syncAge();
    syncInitials();

    $("#pidDob").on("change input", syncAge);
    $("#pidFirstName, #pidThirdName, #pidFamilyName").on("input", syncInitials);

    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) {
        LOS.formSections.reveal($form);
        LOS.toast({ type: "error", title: t("pi.title"), message: t("pd.fixErrors") });
        return;
      }
      // Mock save (PUT /api/applications/{appNo}/customers/{id})
      LOS.toast({ type: "success", title: t("pi.title"), message: t("pid.saved") });
    });

    $("[data-pid-photo]").on("change", function () {
      usePhoto(this.files && this.files[0]);
      this.value = ""; // allow picking the same file again
    });
  });

})(window.jQuery, window);
