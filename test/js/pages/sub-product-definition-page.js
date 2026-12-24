/* =============================================================================
 * PAGE — Sub Product Definition (views/sub-product-definition.html)
 * -----------------------------------------------------------------------------
 * Two tabs (Sub Product / Sub Product Parameter), each with a sticky vertical
 * section nav + collapsible field panels (see [data-los-section-nav] in
 * form-sections.js), required-field validation via LOS.validate, and the
 * "Signature" audit trail.
 * Replace the mock PRODUCT_SEGMENT / SIGNATURE data and the toast-only
 * Save / Submit handlers with API calls.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

  /* ----------------------------------------------------------- Mock data */
  // Segment is derived from the selected product (read-only field)
  var PRODUCT_SEGMENT = { HL: "retail", PL: "retail", AL: "retail", EL: "retail", BL: "sme", LAP: "sme" };

  var SIGNATURE = [
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Sub Product Code", prev: "-", curr: "HL-SAL" },
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Sub Product Description", prev: "-", curr: "Home Loan – Salaried" },
    { by: "System Admin 1", on: "2024-02-12T10:05", approver: "System Admin 2", approvedOn: "2024-02-12T16:20", field: "Facility Type", prev: "-", curr: "Term Loan" },
    { by: "System Admin 3", on: "2024-03-01T09:40", approver: "System Admin 2", approvedOn: "2024-03-01T14:12", field: "Max Finance Amount", prev: "5,000,000", curr: "7,500,000" },
    { by: "System Admin 3", on: "2024-03-01T09:40", approver: "System Admin 2", approvedOn: "2024-03-01T14:12", field: "Max Tenor in Months", prev: "240", curr: "300" },
    { by: "System Admin 1", on: "2024-05-18T11:22", approver: "System Admin 4", approvedOn: "2024-05-18T17:03", field: "Foreclosure Allowed?", prev: "No", curr: "Yes" },
    { by: "System Admin 1", on: "2024-05-18T11:22", approver: "System Admin 4", approvedOn: "2024-05-18T17:03", field: "Status", prev: "Inactive", curr: "Active" }
  ];

  /** "2024-02-12T10:05" → "12/02/24 10:05" */
  function fmtStamp(iso) {
    var d = iso.slice(0, 10).split("-");
    return d[2] + "/" + d[1] + "/" + d[0].slice(2) + " " + iso.slice(11, 16);
  }

  var SIGNATURE_COLUMNS = [
    { key: "by", titleKey: "pd.col.createdBy" },
    { key: "on", titleKey: "pd.col.createdOn", format: fmtStamp },
    { key: "approver", titleKey: "pd.col.approvedBy" },
    { key: "approvedOn", titleKey: "pd.col.approvedOn", format: fmtStamp },
    { key: "field", titleKey: "pd.col.field" },
    { key: "prev", titleKey: "pd.col.previous" },
    { key: "curr", titleKey: "pd.col.current" }
  ];

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#spdForm");
    var $segment = $("#spdSegment");

    $("#spdSignatureTable").losDatatable({
      columns: SIGNATURE_COLUMNS,
      data: SIGNATURE,
      pageSize: 3,
      toolbar: false,
      collapsible: false, // the Signature panel header already has a Hide/Show toggle
      tableClass: "los-table--compact"
    });

    // Product → derived Retail / Corporate segment
    function syncSegment() {
      var seg = PRODUCT_SEGMENT[$("#spdProduct").val()];
      $segment.val(seg || "");
    }
    $("#spdProduct").on("change", syncSegment);
    $(document).on("los:languagechange", syncSegment);

    // Save = draft: only the identifying fields are mandatory
    $("#spdSave").on("click", function () {
      var $scope = $form.find("#spdProduct, #spdCode, #spdDesc").closest(".los-field").parent();
      if (!LOS.validate($scope)) { LOS.formSections.reveal($scope); return; }
      LOS.toast({ type: "success", title: t("spd.title"), message: t("spd.saved") });
    });

    // Submit = full validation (both tabs), then back to the list
    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) {
        LOS.formSections.reveal($form);
        LOS.toast({ type: "error", title: t("spd.title"), message: t("pd.fixErrors") });
        return;
      }
      LOS.toast({ type: "success", title: t("spd.title"), message: t("spd.submitted"), delay: 1500 });
      setTimeout(function () { window.location.href = "sub-productmaster.html"; }, 1500);
    });
  });

})(window.jQuery, window);
