/* =============================================================================
 * PAGE — Product Master (views/product-master.html)
 * -----------------------------------------------------------------------------
 * Product list in the shared datatable (search, stats, export).
 * Replace PRODUCTS with an API call (e.g. GET /api/products) and pass the
 * result to dt.setData().
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------------ Mock data */
  //   completion: completed | inProgress | draft
  //   auth:       authorised | pending | rejected
  //   active:     true | false
  //   segment:    retail | corporate
  var PRODUCTS = [
    { id: 726, code: "AAL",  description: "Auto Loan",                segment: "retail",    completion: "completed",  activation: "2023-02-01", active: true,  auth: "authorised" },
    { id: 727, code: "APL",  description: "Personal Loan",            segment: "retail",    completion: "completed",  activation: "2023-02-03", active: true,  auth: "authorised" },
    { id: 728, code: "CDS",  description: "Consumer Durables",        segment: "retail",    completion: "completed",  activation: "2023-03-15", active: true,  auth: "authorised" },
    { id: 729, code: "CC",   description: "Credit Card",              segment: "retail",    completion: "completed",  activation: "2023-05-10", active: true,  auth: "authorised" },
    { id: 730, code: "PPL",  description: "Privileged Personal Loan", segment: "retail",    completion: "completed",  activation: "2023-07-01", active: false, auth: "authorised" },
    { id: 731, code: "WOCA", description: "Working Capital Finance",  segment: "corporate", completion: "completed",  activation: "2024-01-08", active: true,  auth: "authorised" },
    { id: 732, code: "TL",   description: "Term Loan",                segment: "corporate", completion: "completed",  activation: "2024-04-22", active: true,  auth: "authorised" },
    { id: 733, code: "OD",   description: "Overdraft",                segment: "corporate", completion: "completed",  activation: "2024-09-02", active: true,  auth: "authorised" },
    { id: 734, code: "LC",   description: "Letter of Credit",         segment: "corporate", completion: "inProgress", activation: "2026-12-01", active: false, auth: "pending" },
    { id: 735, code: "BG",   description: "Bank Guarantee",           segment: "corporate", completion: "inProgress", activation: "2026-12-15", active: false, auth: "pending" },
    { id: 736, code: "EF",   description: "Equipment Finance",        segment: "corporate", completion: "draft",      activation: "2027-01-01", active: false, auth: "rejected" }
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

  // In-grid editing (double-click a cell): description and activation date, kept
  // in the session by LOS.tableStore ("product-master", per id). Read-only: ID /
  // code (identify the row), Retail / Corporate (drives the Corporate Details
  // fields of the definition), completion and status (workflow state).
  // Same rules as Product Definition: description required, max 100.
  var COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "code", titleKey: "pm.col.code" },
    { key: "description", titleKey: "pm.col.desc", edit: { type: "text", required: true, maxLength: 100 } },
    { key: "segment", titleKey: "pd.retailCorp", format: function (v) { return t("pd.segment." + v); } },
    { key: "completion", titleKey: "pm.col.completion",
      format: function (v) { return t(COMPLETION[v].key); },              // search + export text
      render: function (v) { return badge(COMPLETION[v].variant, t(COMPLETION[v].key)); } },
    { key: "activation", titleKey: "pm.col.activation",
      format: fmtDate, sortValue: function (r) { return r.activation; },   // ISO sorts correctly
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
    var rows = PRODUCTS.slice();
    var $table = $("#productTable").losDatatable({
      columns: COLUMNS,
      data: rows,
      pageSize: 10,
      exportName: "product-master",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      selectable: true,
      rowKey: "id",
      store: "product-master"
    });
    var dt = $table.data("losDatatable");
    var $actions = $("#pmCopy, #pmDelete");

    // Copy / Delete are only available while rows are selected
    $table.on("los:dt:select", function (e, selected) {
      $actions.prop("disabled", !selected.length);
    });

    // Copy → new draft records awaiting authorisation
    $("#pmCopyConfirm").on("click", function () {
      var selected = dt.getSelected();
      var nextId = rows.reduce(function (m, r) { return Math.max(m, r.id); }, 0);
      selected.forEach(function (r) {
        rows.push($.extend({}, r, {
          id: ++nextId,
          description: r.description + " " + t("sm.copySuffix"),
          completion: "draft",
          active: false,
          auth: "pending"
        }));
      });
      dt.setData(rows);
      LOS.toast({ type: "success", title: t("nav.products.productMaster"), message: t("sm.copied").replace("{n}", selected.length) });
    });

    $("#pmDeleteConfirm").on("click", function () {
      var ids = dt.getSelected().map(function (r) { return r.id; });
      rows = rows.filter(function (r) { return ids.indexOf(r.id) === -1; });
      dt.setData(rows);
      LOS.toast({ type: "success", title: t("nav.products.productMaster"), message: t("sm.deleted").replace("{n}", ids.length) });
    });
    // "Add" is a plain link to product-definition.html
  });

})(window.jQuery, window);
