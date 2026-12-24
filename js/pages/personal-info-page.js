/* =============================================================================
 * PAGE — Personal Details (views/personal-info.html)
 * -----------------------------------------------------------------------------
 * Customers (applicants / co-applicants / guarantors) linked to the open
 * application (?app= or the last opened — js/pages/app-data.js). Replace
 * customers() with an API call (e.g. GET /api/applications/{appNo}/customers)
 * and pass it to dt.setData().
 * Shared chrome (summary, section menu, actions): js/components/application.js
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  /* ------------------------------------------------------- Applicants */
  //   borrower: primary | coApplicant | guarantor
  //   status:   completed | inProgress — the primary applicant comes from the lead;
  //             the others are still being captured while the application is
  //             at Preliminary, and complete once it has moved on
  //   href:     individual applicants open the customer detail page (companies
  //             have a Business Details screen, not built yet)
  // Read-only grid (SF-64): a customer is changed on its detail page.
  function customers() {
    var A = window.LOS_APP;
    var v = A && A.get(A.currentId());
    if (!v) return [];
    A.remember(v.appId);
    return A.summary(v).applicants.map(function (p, i) {
      return {
        id: i + 1,
        name: p.name,
        category: p.category,
        borrower: p.role,
        status: i === 0 || v.stageIndex > 0 ? "completed" : "inProgress",
        href: p.category === "individual" ? "personal-info-detail.html?app=" + encodeURIComponent(v.appId) + "&c=" + i : ""
      };
    });
  }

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
    // Unknown ?app=: not-found message instead of the list
    if (LOS.appNotFound("#personalTable, #personalTable ~ .los-card__footer, .page-header__actions > :not(.page-header__help)")) return;
    var rows = customers();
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
      $("#piDelete, #piDeleteBottom").prop("disabled", !selected.length);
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

    // Previous / Next (SF-34); the list saves as it changes, so nothing to ask
    LOS.sectionFlow({ section: "customer.personal", bottom: $("#piDeleteBottom") });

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
