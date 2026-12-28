/* =============================================================================
 * PAGE — Rejected Lead List (views/rejected-lead-list.html) · BRD §13.2.6
 * -----------------------------------------------------------------------------
 * Manually rejected leads + cold leads auto-closed after the configured
 * inactivity period. Clicking a lead opens it read-only on Lead Creation,
 * which offers Re-Initiate Lead. Data: js/pages/lead-data.js (LOS_LEAD.store).
 * No in-grid editing: a rejected lead is closed and opens read-only on Lead
 * Creation; its details change only through Re-Initiate (a new linked lead).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  function fmtDate(iso) { return iso ? window.LOS_REGION.fmt.date(iso) : ""; }   // DD-MM-YYYY (region pack)

  var COLUMNS = [
    { key: "id", titleKey: "ll.col.leadId",
      render: function (v) { return '<a href="lead-creation.html?id=' + encodeURIComponent(v) + '">' + esc(v) + "</a>"; } },
    { key: "name", titleKey: "ll.col.name" },
    { key: "idNumber", titleKey: "rl.col.customerId" },
    { key: "mobileFull", titleKey: "ll.col.mobile" },
    { key: "productName", titleKey: "lead.product" },
    { key: "subProductName", titleKey: "lead.subProduct" },
    { key: "source", titleKey: "ll.col.source", format: function (v) { return v ? t("lead.source." + v) : ""; } },
    { key: "createdBy", titleKey: "ll.col.createdBy" },
    { key: "createdOn", titleKey: "ll.col.createdOn", format: fmtDate, sortValue: function (r) { return r.createdOn; } },
    { key: "rejectedOn", titleKey: "rl.col.rejectedOn", format: fmtDate, sortValue: function (r) { return r.rejectedOn; } },
    { key: "rejectReason", titleKey: "rl.col.reason",
      render: function (v, row) {
        return (row.autoClosed ? '<span class="los-status los-status--plain los-status--info">' + esc(t("rl.auto")) + "</span> " : "") + esc(v);
      } }
  ];

  function toRow(l) {
    var p = LD.product(l.product), s = LD.subProduct(l.product, l.subProduct);
    return $.extend({}, l, {
      name: LD.leadName(l).toUpperCase(),
      mobileFull: (l.mobileCc || "") + " " + (l.mobile || ""),
      productName: p ? p.name : "",
      subProductName: s ? s.name : ""
    });
  }

  function stats(rows) {
    function manual(r) { return !r.autoClosed; }
    function auto(r) { return !!r.autoClosed; }
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "rl.manual", value: rows.filter(manual).length, variant: "danger", filter: manual },
      { labelKey: "rl.auto", value: rows.filter(auto).length, variant: "info", filter: auto }
    ];
  }

  $(function () {
    $("#rejectedTable").losDatatable({
      columns: COLUMNS,
      data: LD.store.rejectedOpen().map(toRow),
      pageSize: 10,
      exportName: "rejected-lead-list",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      rowKey: "id",
      rowClass: function () { return "is-clickable"; },
      onRowClick: function (row, e) {
        if ($(e.target).closest("a").length) return;
        window.location.href = "lead-creation.html?id=" + encodeURIComponent(row.id);
      }
    });
  });

})(window.jQuery, window);
