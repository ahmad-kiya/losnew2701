/* =============================================================================
 * PAGE — Personal Details (views/personal-info.html)
 * -----------------------------------------------------------------------------
 * Customers (applicants / co-applicants / guarantors) linked to the open
 * application. Replace CUSTOMERS with an API call
 * (e.g. GET /api/applications/{appNo}/customers) and pass it to dt.setData().
 * Shared chrome (summary, section menu, actions): js/components/application.js
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------------ Mock data */
  //   borrower: primary | coApplicant | guarantor
  //   status:   completed | inProgress
  //   href:     optional — row opens the customer detail page
  var CUSTOMERS = [
    { id: 1, name: "Ms Priya Nair",    borrower: "primary",     status: "completed", href: "personal-info-detail.html" },
    { id: 2, name: "Mr Kartik Salem",  borrower: "coApplicant", status: "completed" }
  ];

  var BORROWER = { primary: "pi.primary", coApplicant: "pi.coApplicant", guarantor: "pi.guarantor" };
  var STATUS = {
    completed:  { key: "pm.completed",  variant: "success" },
    inProgress: { key: "pm.inProgress", variant: "warning" }
  };

  /* -------------------------------------------------------------- Columns */
  var COLUMNS = [
    { key: "name", titleKey: "pi.col.name" },
    { key: "borrower", titleKey: "pi.col.borrower",
      format: function (v) { return t(BORROWER[v]); } },
    { key: "status", titleKey: "pm.col.status",
      format: function (v) { return t(STATUS[v].key); },
      render: function (v) {
        return '<span class="los-status los-status--plain los-status--' + STATUS[v].variant + '">' + esc(t(STATUS[v].key)) + "</span>";
      } }
  ];

  function stats(rows) {
    function byStatus(s) { return function (r) { return r.status === s; }; }
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "pm.completed", value: rows.filter(byStatus("completed")).length, variant: "info", filter: byStatus("completed") },
      { labelKey: "pm.inProgress", value: rows.filter(byStatus("inProgress")).length, variant: "warning", filter: byStatus("inProgress") }
    ];
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var rows = CUSTOMERS.slice();
    var $table = $("#personalTable").losDatatable({
      columns: COLUMNS,
      data: rows,
      pageSize: 10,
      exportName: "personal-details",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      selectable: true,
      rowKey: "id",
      rowClass: function (r) { return r.href ? "is-clickable" : ""; },
      onRowClick: function (r) { if (r.href) window.location.href = r.href; }
    });
    var dt = $table.data("losDatatable");
    var $form = $("#piAddForm");

    // Delete is only available while rows are selected
    $table.on("los:dt:select", function (e, selected) {
      $("#piDelete").prop("disabled", !selected.length);
    });

    $("#piDeleteConfirm").on("click", function () {
      var ids = dt.getSelected().map(function (r) { return r.id; });
      rows = rows.filter(function (r) { return ids.indexOf(r.id) === -1; });
      dt.setData(rows);
      LOS.toast({ type: "success", title: t("pi.title"), message: t("sm.deleted").replace("{n}", ids.length) });
    });

    // Add customer (modal form)
    $("#piAddModal")
      .on("shown.bs.modal", function () { $("#piName").trigger("focus"); })
      .on("hidden.bs.modal", function () {
        $form[0].reset();
        $form.find(".los-field").removeClass("los-field--error");
        $form.find("[aria-invalid]").removeAttr("aria-invalid");
      });

    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) return;

      var borrower = $("#piBorrower").val();
      if (borrower === "primary" && rows.some(function (r) { return r.borrower === "primary"; })) {
        LOS.toast({ type: "error", title: t("pi.title"), message: t("pi.onePrimary") });
        $("#piBorrower").trigger("focus");
        return;
      }

      var nextId = rows.reduce(function (m, r) { return Math.max(m, r.id); }, 0) + 1;
      rows.push({ id: nextId, name: $("#piName").val().trim(), borrower: borrower, status: "inProgress" });
      dt.setData(rows);
      window.bootstrap.Modal.getOrCreateInstance("#piAddModal").hide();
      LOS.toast({ type: "success", title: t("pi.title"), message: t("pi.added") });
    });
    // Floating application actions: default handling in js/components/application.js
  });

})(window.jQuery, window);
