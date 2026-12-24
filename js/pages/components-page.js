/* =============================================================================
 * PAGE — UI Components showcase (views/components.html)
 * Demo wiring only; reusable behaviour lives in js/components/*.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

  $(function () {
    /* -------------------------------------------------- Tabs + datatable */
    LOS.worklist.mount({ tabs: "#worklistTabs", table: "#worklistTable" });

    /* ------------------------------------------------------------ Buttons */
    $("#demoLoadingBtn").on("click", function () {
      var $b = $(this).addClass("is-loading").attr("aria-busy", "true");
      setTimeout(function () {
        $b.removeClass("is-loading").removeAttr("aria-busy");
        LOS.toast({ type: "success", title: "Saved", message: "Your changes have been saved." });
      }, 1500);
    });

    /* ------------------------------------------------------------- Fields */
    $("#demoVerify").on("click", function (e) {
      e.preventDefault();
      var $meta = $(this).closest(".los-field__meta");
      $meta.html('<span class="los-field__status los-field__status--success">' + LOS.icon("check_circle") + "Verified</span>");
    });

    $("#demoValidate").on("click", function () {
      var ok = LOS.validate($("#kit-fields"));
      if (!ok) LOS.toast({ type: "error", title: "Validation", message: "Please fill in the required fields." });
    });

    $("#demoClearErrors").on("click", function () {
      $("#kit-fields .los-field").each(function () {
        // Keep the static "error" examples; clear only validation-driven ones
        if ($(this).find("[required]").length) $(this).removeClass("los-field--error");
      });
    });

    /* ------------------------------------------------------------- Toasts */
    var TOASTS = {
      success: { title: "Application approved", message: "LN-2026-00125 moved to Disbursement." },
      warning: { title: "TAT breach soon", message: "3 applications will exceed TAT in 2 hours." },
      error: { title: "Bureau check failed", message: "Credit bureau did not respond. Please retry." },
      info: { title: "FYI", message: "Rate card updated by Product team." }
    };
    $("[data-demo-toast]").on("click", function () {
      var type = $(this).data("demo-toast");
      LOS.toast($.extend({ type: type }, TOASTS[type]));
    });

    $("#confirmDelete").on("click", function () {
      LOS.toast({ type: "success", message: "LN-2026-00124 deleted." });
    });

    /* ------------------------------------------------------------- Wizard */
    var $wizard = $("#newLoanWizard");
    var REVIEW = [
      ["name", "Full Name"], ["eid", "Emirates ID"], ["mobile", "Mobile"], ["employment", "Employment Type"],
      ["loanType", "Loan Type"], ["amount", "Amount (AED)"], ["tenure", "Tenure (months)"], ["coApplicant", "Co-applicant"]
    ];

    $wizard.on("los:wizard:step", function (e, index, data) {
      if (index !== 3) return;
      var files = $("#wizFileList li").length;
      $("#wizReview").html(REVIEW.map(function (f) {
        var v = data[f[0]];
        if (v && typeof v === "object") v = v.text;
        if (f[0] === "amount" && v) v = window.LOS_REGION.fmt.number(v);
        return "<dt>" + f[1] + "</dt><dd>" + LOS.util.escapeHtml(v || "—") + "</dd>";
      }).join("") + "<dt>" + t("wiz.documents") + "</dt><dd>" + files + "</dd>");
    });

    $wizard.on("los:wizard:submit", function () {
      window.bootstrap.Modal.getInstance("#newLoanModal").hide();
      LOS.toast({ type: "success", title: t("wiz.title"), message: t("wiz.success") });
    });

    $("#newLoanModal").on("hidden.bs.modal", function () { $wizard.data("losWizard").reset(); });

    /* -------------------------------------------------------- Back to top */
    var $toTop = $("#kitToTop");
    var hideTimer;
    function syncToTop() {
      var show = window.scrollY > 200;
      if (show === $toTop.hasClass("is-visible")) return;
      clearTimeout(hideTimer);
      if (show) {
        $toTop.prop("hidden", false);
        window.requestAnimationFrame(function () { $toTop.addClass("is-visible"); }); // let the fade-in run
      } else {
        $toTop.removeClass("is-visible");
        hideTimer = setTimeout(function () { $toTop.prop("hidden", true); }, 200); // after the fade-out
      }
    }
    $(window).on("scroll", syncToTop);
    syncToTop();

    $toTop.on("click", function () {
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  });
})(window.jQuery, window);
