/* =============================================================================
 * PAGE — Scheme Definition (views/scheme-definition.html)
 * -----------------------------------------------------------------------------
 * Tabs: Scheme Definition (sticky left section nav + collapsible field panels,
 * see [data-los-section-nav] in form-sections.js) and three child-record tabs —
 * Scheme Charges · Basic Eligibility · Valuation Details — each a shared
 * datatable + add-row sub-form (LOS.formSections.subform).
 * Submit validates the Scheme Definition tab only; the sub-forms
 * validate themselves when "Add" is pressed.
 * Replace the mock data and the toast-only handlers with API calls.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ----------------------------------------------------------- Mock data */
  // Product Type → Product Sub-Types (Sub Product Master). Product Type is
  // optional: with none chosen (or none mapped) every sub-type is offered.
  var SUB_TYPES = {
    HL:  ["New Home Loan", "Plot Purchase Finance", "Home Purchase Finance", "Home Extension Finance",
          "Plot + Construction Finance", "First Purchase from Builder"],
    AL:  ["Auto Fleet", "Auto Loan Standard", "Standard Auto Finance"],
    PL:  ["Standard Personal Finance", "Salary Advance Loan"],
    LC:  ["Export LC Finance", "Import Finance"],
    CD:  ["Standard Consumer Durable"],
    EXF: ["Pre Shipment", "Post Shipment"]
  };
  var ALL_SUB_TYPES = Object.keys(SUB_TYPES).reduce(function (all, k) { return all.concat(SUB_TYPES[k]); }, []);

  var CHARGES = [
    { id: 1, masterCharge: "PF",  desc: "Processing Fee",          calcType: "Percentage", active: true },
    { id: 2, masterCharge: "DOC", desc: "Documentation Charges",   calcType: "Flat",       active: true },
    { id: 3, masterCharge: "VAL", desc: "Valuation Fee",           calcType: "Flat",       active: true },
    { id: 4, masterCharge: "LPC", desc: "Late Payment Charges",    calcType: "Percentage", active: true },
    { id: 5, masterCharge: "FCL", desc: "Foreclosure Charges",     calcType: "Percentage", active: false }
  ];

  var ELIGIBILITY = [
    { id: 1, type: "FOIR", eligibility: "50% of income", base: "net",   active: true },
    { id: 2, type: "LTV",  eligibility: "80% of value",  base: "gross", active: true },
    { id: 3, type: "Age",  eligibility: "21 – 60 years", base: "",      active: true }
  ];

  var VALUATIONS = [
    { id: 1, asset: "Residential Property", count: 2, types: ["full", "legal"],  active: true },
    { id: 2, asset: "Commercial Property",  count: 2, types: ["full", "legal"],  active: true },
    { id: 3, asset: "Plot",                 count: 1, types: ["driveBy"],        active: false }
  ];

  var SIGNATURE = [
    { by: "System Admin 1", on: "2024-04-03T10:15", approver: "System Admin 2", approvedOn: "2024-04-03T15:48", field: "Scheme Description", prev: "-", curr: "Home Loan Festive Offer" },
    { by: "System Admin 1", on: "2024-04-03T10:15", approver: "System Admin 2", approvedOn: "2024-04-03T15:48", field: "Financier", prev: "-", curr: "UBA Lagos" },
    { by: "System Admin 1", on: "2024-04-03T10:15", approver: "System Admin 2", approvedOn: "2024-04-03T15:48", field: "Offer Validity (Days)", prev: "-", curr: "30" },
    { by: "System Admin 3", on: "2024-06-21T12:02", approver: "System Admin 4", approvedOn: "2024-06-21T17:30", field: "Min IRR", prev: "8.25", curr: "8.10" },
    { by: "System Admin 3", on: "2024-06-21T12:02", approver: "System Admin 4", approvedOn: "2024-06-21T17:30", field: "Processing Fee", prev: "1.00%", curr: "0.75%" },
    { by: "System Admin 1", on: "2024-07-09T09:31", approver: "System Admin 2", approvedOn: "2024-07-09T11:05", field: "Status", prev: "Inactive", curr: "Active" }
  ];

  /* ------------------------------------------------------------- Helpers */
  function badge(variant, text) {
    return '<span class="los-status los-status--plain' + (variant ? " los-status--" + variant : "") + '">' + esc(text) + "</span>";
  }

  var STATUS_COLUMN = {
    key: "active", titleKey: "pm.col.status",
    format: function (v) { return t(v ? "pm.active" : "pm.inactive"); },
    render: function (v) { return badge(v ? "success" : "danger", t(v ? "pm.active" : "pm.inactive")); }
  };

  /** "2024-04-03T10:15" → "03/04/24 10:15" */
  function fmtStamp(iso) { return window.LOS_REGION.fmt.dateTime(iso); }   // DD-MM-YYYY hh:mm AM (region pack)

  function nextId(rows) {
    return rows.reduce(function (max, r) { return Math.max(max, r.id); }, 0) + 1;
  }

  /* ------------------------------------------------------------- Columns */
  // In-grid editing (double-click a cell), kept in the session by LOS.tableStore
  // ("scheme-definition-<tab id>" per row id; Signature per row "sr"). Same rules
  // as the add-row sub-forms. Read-only: ID, Master Charge / Eligibility Type
  // (identify the row), Valuation Type (multi-value), Status (active state),
  // Signature date-time stamps.
  var CALC_TYPES = ["Flat", "Percentage", "Slab"];   // as the Calculation Type list (#sdChCalcTypeList)
  var CHARGE_COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "masterCharge", titleKey: "sd.masterCharge" },
    { key: "desc", titleKey: "sd.chargeDesc", edit: { type: "text", maxLength: 100 } },
    { key: "calcType", titleKey: "sd.calcType", edit: { type: "select", required: true, options: CALC_TYPES } },
    STATUS_COLUMN
  ];

  var ELIGIBILITY_COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "type", titleKey: "sd.eligibilityType" },
    { key: "eligibility", titleKey: "sd.eligibility", edit: { type: "text", required: true, maxLength: 100 } },
    { key: "base", titleKey: "sd.base", format: function (v) { return v ? t("opt.base." + v) : "—"; },
      edit: { type: "select", options: ["net", "gross"] } },
    STATUS_COLUMN
  ];

  var VALUATION_COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "asset", titleKey: "sd.assetType", edit: { type: "text", required: true, maxLength: 100 } },
    { key: "count", titleKey: "sd.valuationCount", num: true, edit: { type: "number", required: true, min: 0, precision: 0 } },
    { key: "types", titleKey: "sd.valuationType",
      format: function (v) { return v.length ? v.map(function (k) { return t("opt.val." + k); }).join(", ") : "—"; } },
    STATUS_COLUMN
  ];

  var SIG_NAME = { type: "text", required: true, maxLength: 100 };
  var SIG_VALUE = { type: "text", maxLength: 100 };
  var SIGNATURE_COLUMNS = [
    { key: "by", titleKey: "pd.col.createdBy", edit: SIG_NAME },
    { key: "on", titleKey: "pd.col.createdOn", format: fmtStamp },
    { key: "approver", titleKey: "pd.col.approvedBy", edit: SIG_NAME },
    { key: "approvedOn", titleKey: "pd.col.approvedOn", format: fmtStamp },
    { key: "field", titleKey: "pd.col.field", edit: SIG_NAME },
    { key: "prev", titleKey: "pd.col.previous", edit: SIG_VALUE },
    { key: "curr", titleKey: "pd.col.current", edit: SIG_VALUE }
  ];

  /** Child-record tab: datatable + add-row sub-form */
  function childEditor(id, columns, rows, toRow) {
    var $table = $("#" + id + "Table").losDatatable({
      columns: columns,
      data: rows,
      pageSize: 5,
      exportName: id,
      rowKey: "id",
      store: "scheme-definition-" + id,
      tableClass: "los-table--hover los-table--compact",
      toggleDock: ".page-header__actions" // arrow sits on top, beside Collapse All
    });
    var dt = $table.data("losDatatable");

    LOS.formSections.subform($("#" + id + "Form"), {
      onAdd: function (values, texts) {
        var row = toRow(values, texts);
        row.id = nextId(rows);
        // A row added in an earlier session may have left edits under this id
        LOS.tableStore.clearRow("scheme-definition-" + id, row.id);
        rows.push(row);
        dt.setData(rows);
        LOS.toast({ type: "success", title: t("sd.title"), message: t("fm.added") });
      }
    });
  }

  /* ---------------------------------------------------------------- Boot */
  $(function () {
    var $form = $("#sdForm");
    var $subType = $("#sdSubType");

    // Product Type → Product Sub-Type options
    function fillSubTypes() {
      var list = SUB_TYPES[$("#sdProduct").val()] || ALL_SUB_TYPES;
      $subType.find("option:not(:first)").remove();
      list.forEach(function (name) { $subType.append($("<option>").val(name).text(name)); });
      $subType.val("");
    }
    $("#sdProduct").on("change", fillSubTypes);
    fillSubTypes();

    // Valid To cannot be before Valid From
    $("#sdValidFrom").on("change", function () {
      var $to = $("#sdValidTo").attr("min", this.value || null);
      if (this.value && $to.val() && $to.val() < this.value) $to.val(this.value);
    });

    // Sub-form field names: ch* (charges) · el* (eligibility) · va* (valuation)
    childEditor("sdCharges", CHARGE_COLUMNS, CHARGES, function (v) {
      return { masterCharge: v.chMasterCharge, desc: v.chDesc || "—", calcType: v.chCalcType, active: v.chStatus !== "inactive" };
    });
    childEditor("sdElig", ELIGIBILITY_COLUMNS, ELIGIBILITY, function (v) {
      return { type: v.elType, eligibility: v.elEligibility, base: v.elBase, active: true };
    });
    childEditor("sdVal", VALUATION_COLUMNS, VALUATIONS, function (v) {
      return { asset: v.vaAsset, count: Number(v.vaCount) || 0, types: v.vaTypes, active: true };
    });

    $("#sdSignatureTable").losDatatable({
      columns: SIGNATURE_COLUMNS,
      data: SIGNATURE.map(function (r, i) { return $.extend({ sr: i + 1 }, r); }), // sr: stable row key
      rowKey: "sr",
      store: "scheme-definition-signature",
      pageSize: 3,
      toolbar: false,
      collapsible: false, // the Signature panel header already has a Hide/Show toggle
      tableClass: "los-table--compact"
    });

    // Save = draft: only the identifying fields (Financier, Product Sub-Type) are mandatory
    $("#sdSave, [data-sd-save]").on("click", function () {
      var $scope = $("#sdFinancier, #sdSubType").closest(".los-field").parent();
      if (!LOS.validate($scope)) { LOS.formSections.reveal($scope); return; }
      LOS.toast({ type: "success", title: t("sd.title"), message: t("sd.saved") });
    });

    // Submit = validate the Scheme Definition tab, then back to the list
    $form.on("submit", function (e) {
      e.preventDefault();
      var $scope = $("#sdPaneScheme");
      if (!LOS.validate($scope)) {
        LOS.formSections.reveal($scope);
        LOS.toast({ type: "error", title: t("sd.title"), message: t("pd.fixErrors") });
        return;
      }
      LOS.toast({ type: "success", title: t("sd.title"), message: t("sd.submitted"), delay: 1500 });
      setTimeout(function () { window.location.href = "scheme-master.html"; }, 1500);
    });
  });

})(window.jQuery, window);
