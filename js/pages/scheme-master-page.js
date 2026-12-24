/* =============================================================================
 * PAGE — Scheme Master (views/scheme-master.html)
 * -----------------------------------------------------------------------------
 * Scheme list in the shared datatable (search, stats, export) with row
 * selection → Copy / Delete (Bootstrap confirm modals).
 * Replace SCHEMES with an API call (e.g. GET /api/schemes) and the in-memory
 * copy / delete with POST / DELETE requests.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------------ Mock data */
  //   completion: completed | inProgress | draft
  //   auth:       authorised | pending | rejected
  var SCHEMES = [
    { id: 3101, scheme: "Home Loan Festive Offer",      productType: "Home Loan",        subType: "New Home Loan",               completion: "completed",  activation: "2023-10-01", active: true,  auth: "authorised" },
    { id: 3102, scheme: "Plot Purchase Saver",          productType: "Home Loan",        subType: "Plot Purchase Finance",       completion: "completed",  activation: "2023-11-15", active: true,  auth: "authorised" },
    { id: 3103, scheme: "Builder First Home",           productType: "Home Loan",        subType: "First Purchase from Builder", completion: "completed",  activation: "2024-01-10", active: true,  auth: "authorised" },
    { id: 3104, scheme: "Personal Loan Express",        productType: "Personal Loan",    subType: "Standard Personal Finance",   completion: "completed",  activation: "2023-04-01", active: true,  auth: "authorised" },
    { id: 3105, scheme: "Salary Advance Quick",         productType: "Personal Loan",    subType: "Salary Advance Loan",         completion: "completed",  activation: "2023-09-01", active: false, auth: "authorised" },
    { id: 3106, scheme: "Zero Down Payment Car",        productType: "Auto Loan",        subType: "Standard Auto Finance",       completion: "completed",  activation: "2024-03-18", active: true,  auth: "authorised" },
    { id: 3107, scheme: "Fleet Owners Plan",            productType: "Auto Loan",        subType: "Auto Fleet",                  completion: "completed",  activation: "2024-05-02", active: true,  auth: "authorised" },
    { id: 3108, scheme: "Home Appliance EMI",           productType: "Consumer Durable", subType: "Standard Consumer Durable",   completion: "completed",  activation: "2024-06-20", active: true,  auth: "authorised" },
    { id: 3109, scheme: "Exporter Pre-Shipment Credit", productType: "Export Finance",   subType: "Pre Shipment",                completion: "inProgress", activation: "2026-12-01", active: false, auth: "pending" },
    { id: 3110, scheme: "Import LC Advantage",          productType: "Letter of Credit", subType: "Import Finance",              completion: "inProgress", activation: "2026-12-15", active: false, auth: "pending" },
    { id: 3111, scheme: "Year-End Car Carnival",        productType: "Auto Loan",        subType: "Auto Loan Standard",          completion: "draft",      activation: "2027-01-01", active: false, auth: "rejected" }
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

  // In-grid editing (double-click a cell): scheme description and activation date,
  // kept in the session by LOS.tableStore ("scheme-master", per id). Read-only:
  // ID (row key), product type / sub-type (cascade: the type drives the
  // sub-types), completion and status (workflow state).
  var COLUMNS = [
    { key: "id", titleKey: "pm.col.id" },
    { key: "scheme", titleKey: "sd.desc", edit: { type: "text", required: true, maxLength: 100 } },
    { key: "productType", titleKey: "sm.col.productType" },
    { key: "subType", titleKey: "sd.subType" },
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
    var rows = SCHEMES.slice();
    var $table = $("#schemeTable").losDatatable({
      columns: COLUMNS,
      data: rows,
      pageSize: 10,
      exportName: "scheme-master",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      selectable: true,
      rowKey: "id",
      store: "scheme-master"
    });
    var dt = $table.data("losDatatable");
    var $actions = $("#smCopy, #smDelete");

    // Copy / Delete are only available while rows are selected
    $table.on("los:dt:select", function (e, selected) {
      $actions.prop("disabled", !selected.length);
    });

    // Copy → new draft records awaiting authorisation
    $("#smCopyConfirm").on("click", function () {
      var selected = dt.getSelected();
      var nextId = rows.reduce(function (m, r) { return Math.max(m, r.id); }, 0);
      selected.forEach(function (r) {
        rows.push($.extend({}, r, {
          id: ++nextId,
          scheme: r.scheme + " " + t("sm.copySuffix"),
          completion: "draft",
          active: false,
          auth: "pending"
        }));
      });
      dt.setData(rows);
      LOS.toast({ type: "success", title: t("nav.products.schemeMaster"), message: t("sm.copied").replace("{n}", selected.length) });
    });

    $("#smDeleteConfirm").on("click", function () {
      var ids = dt.getSelected().map(function (r) { return r.id; });
      rows = rows.filter(function (r) { return ids.indexOf(r.id) === -1; });
      dt.setData(rows);
      LOS.toast({ type: "success", title: t("nav.products.schemeMaster"), message: t("sm.deleted").replace("{n}", ids.length) });
    });
    // "Add" is a plain link to scheme-definition.html
  });

})(window.jQuery, window);
