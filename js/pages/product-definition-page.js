/* =============================================================================
 * PAGE — Product Definition (views/product-definition.html)
 * -----------------------------------------------------------------------------
 * Form (required-field validation via LOS.validate), Corporate Details panel
 * (shown when Retail / Corporate = Corporate) + "Signature" audit trail
 * in the shared datatable. Replace the mock SIGNATURE rows and the toast-only
 * Save / Submit handlers with API calls.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };

  /* --------------------------------------------------- Mock audit trail */
  var SIGNATURE = [
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Product Code", prev: "-", curr: "AAL" },
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Product Description", prev: "-", curr: "Auto Loan" },
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Retail / Corporate", prev: "-", curr: "Retail" },
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Currency", prev: "USD", curr: "INR" },
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Stage", prev: "Detailed Data Entry", curr: "Data Cheque Queue" },
    { by: "System Admin 1", on: "2023-06-28T11:46", approver: "System Admin 2", approvedOn: "2023-06-29T10:30", field: "Rule", prev: "-", curr: "Ex Loc" },
    { by: "System Admin 3", on: "2023-07-04T09:12", approver: "System Admin 2", approvedOn: "2023-07-04T15:05", field: "Financing Concept", prev: "Conventional", curr: "Islamic" },
    { by: "System Admin 3", on: "2023-07-04T09:12", approver: "System Admin 2", approvedOn: "2023-07-04T15:05", field: "DM Code", prev: "-", curr: "DM-AAL-01" },
    { by: "System Admin 1", on: "2023-08-11T16:40", approver: "System Admin 4", approvedOn: "2023-08-12T10:02", field: "Status", prev: "Inactive", curr: "Active" }
  ];

  /** "2023-06-28T11:46" → "28/06/23 11:46" */
  function fmtStamp(iso) { return window.LOS_REGION.fmt.dateTime(iso); }   // DD-MM-YYYY hh:mm AM (region pack)

  // In-grid editing (double-click a cell): names, field and values (text), kept in
  // the session by LOS.tableStore ("product-definition-signature", per row "sr").
  // Read-only: the date-time stamps (not plain dates).
  var NAME = { type: "text", required: true, maxLength: 100 };
  var VALUE = { type: "text", maxLength: 100 };
  var COLUMNS = [
    { key: "by", titleKey: "pd.col.createdBy", edit: NAME },
    { key: "on", titleKey: "pd.col.createdOn", format: fmtStamp },        // ISO value sorts correctly
    { key: "approver", titleKey: "pd.col.approvedBy", edit: NAME },
    { key: "approvedOn", titleKey: "pd.col.approvedOn", format: fmtStamp },
    { key: "field", titleKey: "pd.col.field", edit: NAME },
    { key: "prev", titleKey: "pd.col.previous", edit: VALUE },
    { key: "curr", titleKey: "pd.col.current", edit: VALUE }
  ];

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#pdForm");

    $("#pdSignatureTable").losDatatable({
      columns: COLUMNS,
      data: SIGNATURE.map(function (r, i) { return $.extend({ sr: i + 1 }, r); }), // sr: stable row key
      rowKey: "sr",
      store: "product-definition-signature",
      pageSize: 3,
      toolbar: false,
      collapsible: false, // the Signature panel header already has a Hide/Show arrow toggle
      tableClass: "los-table--compact"
    });

    // Retail / Corporate → Corporate Details panel (Product Master (Corp) fields)
    function syncCorporate() {
      LOS.toggleFields($("[data-pd-corporate]"), $("#pdSegment").val() === "corporate");
    }
    $("#pdSegment").on("change", syncCorporate);
    syncCorporate();

    // Save = draft: only the identifying fields are mandatory
    $("#pdSave").on("click", function () {
      if (!LOS.validate($form.find("#pdCode, #pdDesc").closest(".los-field").parent())) return;
      LOS.toast({ type: "success", title: t("pd.title"), message: t("pd.saved") });
    });

    // Submit = full validation, then back to the list
    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) {
        LOS.toast({ type: "error", title: t("pd.title"), message: t("pd.fixErrors") });
        return;
      }
      LOS.toast({ type: "success", title: t("pd.title"), message: t("pd.submitted"), delay: 1500 });
      setTimeout(function () { window.location.href = "product-master.html"; }, 1500);
    });
    // Panel Hide / Show labels (Corporate Details, Signature): form-sections.js
  });

})(window.jQuery, window);
