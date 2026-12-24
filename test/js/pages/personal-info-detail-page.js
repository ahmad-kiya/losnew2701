/* =============================================================================
 * PAGE — Personal Details · customer (views/personal-info-detail.html)
 * -----------------------------------------------------------------------------
 * One customer's personal details, opened from the Personal Details list
 * (personal-info.html). Mock data is in the markup (Priya Nair, application
 * 11281) — replace with GET /api/applications/{appNo}/customers/{id}.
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

  function syncInitials() {
    var first = val("pidFirstName"), last = val("pidFamilyName") || val("pidThirdName");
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
      $("#pidDeletePhoto").prop("disabled", false);
      window.bootstrap.Modal.getOrCreateInstance("#pidPhotoModal").hide();
      LOS.toast({ type: "success", title: t("bi.photo"), message: t("bi.photoDone") });
    };
    reader.readAsDataURL(file);
  }

  function deletePhoto() {
    $("#pidAvatar img").remove();
    $("#pidInitials").attr("hidden", null);
    $("#pidDeletePhoto").prop("disabled", true);
    LOS.toast({ type: "success", title: t("pid.deletePhoto"), message: t("pid.photoDeleted") });
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#pidForm");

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
    $("#pidDeletePhotoConfirm").on("click", deletePhoto);
  });

})(window.jQuery, window);
