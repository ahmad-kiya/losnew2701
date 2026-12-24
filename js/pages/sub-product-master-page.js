/* =============================================================================
 * PAGE — Sub Product Master (views/sub-productmaster.html)
 * -----------------------------------------------------------------------------
 * Sub product list in the shared datatable (search, stats, export).
 * Replace SUB_PRODUCTS with an API call (e.g. GET /api/sub-products) and pass
 * the result to dt.setData().
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------------ Mock data */
  //   completion: completed | inProgress | draft
  //   auth:       authorised | pending | rejected
  var SUB_PRODUCTS = [
    { id: 1201, product: "Auto Loan",               subProduct: "Auto Loan Standard",               completion: "completed",  activation: "2023-02-10", active: true,  auth: "authorised" },
    { id: 1202, product: "Auto Loan",               subProduct: "Auto Fleet",                       completion: "completed",  activation: "2023-02-10", active: true,  auth: "authorised" },
    { id: 1203, product: "Personal Loan",           subProduct: "Standard Personal Finance",        completion: "completed",  activation: "2023-06-01", active: true,  auth: "authorised" },
    { id: 1204, product: "Personal Loan",           subProduct: "Salary Advance Loan",              completion: "completed",  activation: "2023-02-15", active: true,  auth: "authorised" },
    { id: 1205, product: "Consumer Durables",       subProduct: "Standard Consumer Durable",        completion: "completed",  activation: "2023-08-21", active: false, auth: "authorised" },
    { id: 1206, product: "Credit Card",             subProduct: "Standard Credit Card",             completion: "completed",  activation: "2023-03-20", active: true,  auth: "authorised" },
    { id: 1207, product: "Letter of Credit",        subProduct: "Export LC Finance",                completion: "completed",  activation: "2023-09-04", active: true,  auth: "authorised" },
    { id: 1208, product: "Letter of Credit",        subProduct: "Import Finance",                   completion: "completed",  activation: "2023-05-12", active: true,  auth: "authorised" },
    { id: 1209, product: "Term Loan",               subProduct: "Corporate Term Loan – Commercial", completion: "completed",  activation: "2024-01-15", active: true,  auth: "authorised" },
    { id: 1210, product: "Working Capital Finance", subProduct: "Pre Shipment",                     completion: "inProgress", activation: "2026-12-01", active: false, auth: "pending" },
    { id: 1211, product: "Working Capital Finance", subProduct: "Post Shipment",                    completion: "inProgress", activation: "2026-12-10", active: false, auth: "pending" },
    { id: 1212, product: "Overdraft",               subProduct: "Temporary Overdraft",              completion: "draft",      activation: "2027-01-05", active: false, auth: "rejected" }
  ];

  /* -------------------------------------------------------------- Columns */
  var COMPLETION = {
    completed:  { key: "pm.completed",  variant: "success" },
    inProgress: { key: "pm.inProgress", variant: "warning" },
    draft:      { key: "pm.draft",      variant: "" }
  };

  function badge(variant, text) {
    return '<span class="los-status los-status--plain' + (variant ? " los-status--" + variant : "") + '">' + esc(text) + "</span>";
  }

  function fmtDate(iso) { return iso ? window.LOS_REGION.fmt.date(iso) : ""; }   // DD-MM-YYYY (region pack)

  // In-grid editing (double-click a cell): sub product description and activation
  // date, kept in the session by LOS.tableStore ("sub-product-master", per id).
  // Read-only: ID (row key), product (the parent record), completion and status
  // (workflow state). Description required, as in Sub Product Definition.
  var COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "product", titleKey: "pm.col.desc" },
    { key: "subProduct", titleKey: "spd.desc", edit: { type: "text", required: true, maxLength: 100 } },
    { key: "completion", titleKey: "pm.col.completion",
      format: function (v) { return t(COMPLETION[v].key); },
      render: function (v) { return badge(COMPLETION[v].variant, t(COMPLETION[v].key)); } },
    { key: "activation", titleKey: "pm.col.activation",
      format: fmtDate, sortValue: function (r) { return r.activation; },
      edit: { type: "date", required: true } },
    { key: "active", titleKey: "pm.col.status",
      format: function (v) { return t(v ? "pm.active" : "pm.inactive"); },
      render: function (v) { return badge(v ? "success" : "danger", t(v ? "pm.active" : "pm.inactive")); } }
  ];

  // Chips double as filters: "All" clears, the others show only that auth status
  function stats(rows) {
    function byAuth(auth) { return function (r) { return r.auth === auth; }; }
    function count(auth) { return rows.filter(byAuth(auth)).length; }
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "pm.authorised", value: count("authorised"), variant: "info", filter: byAuth("authorised") },
      { labelKey: "pm.pending", value: count("pending"), variant: "warning", filter: byAuth("pending") },
      { labelKey: "pm.rejected", value: count("rejected"), variant: "danger", filter: byAuth("rejected") }
    ];
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    $("#subProductTable").losDatatable({
      columns: COLUMNS,
      data: SUB_PRODUCTS,
      pageSize: 10,
      exportName: "sub-product-master",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      rowKey: "id",
      store: "sub-product-master"
    });
    // "Add" is a plain link to sub-product-definition.html
  });

})(window.jQuery, window);
