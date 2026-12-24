/* =============================================================================
 * PAGE — Lead List (views/lead-list.html) · BRD §13.1
 * -----------------------------------------------------------------------------
 * Active leads (LOS, online channel, social media) in the shared datatable.
 * Clicking a lead opens it on Lead Creation with its values filled in.
 * Bulk decisioning: Convert To App and Reject Lead (mandatory reason; "Other"
 * needs a free-text reason). Data: js/pages/lead-data.js (LOS_LEAD.store).
 * Read-only grid (SF-64): a lead is changed on Lead Creation, not in the list.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;

  function fmtDate(iso) { return iso ? window.LOS_REGION.fmt.date(iso) : ""; }   // DD-MM-YYYY (region pack)

  var TYPE_VARIANT = { hot: "danger", warm: "warning", cold: "info" };

  var COLUMNS = [
    { key: "id", titleKey: "ll.col.leadId",
      render: function (v) { return '<a href="lead-creation.html?id=' + encodeURIComponent(v) + '">' + esc(v) + "</a>"; } },
    { key: "name", titleKey: "ll.col.name" },
    { key: "idNumber", titleKey: "lead.idNumber" },
    { key: "mobileFull", titleKey: "ll.col.mobile" },
    { key: "productName", titleKey: "lead.product" },
    { key: "subProductName", titleKey: "lead.subProduct" },
    { key: "schemeName", titleKey: "lead.scheme" },
    { key: "source", titleKey: "ll.col.source",
      format: function (v) { return t("lead.source." + v); },
      // Online leads carry an "Online Channel" flag
      render: function (v, row) {
        return esc(t("lead.source." + v)) + (row.online ? ' <span class="los-status los-status--plain los-status--info">' + esc(t("ll.onlineFlag")) + "</span>" : "");
      } },
    { key: "leadType", titleKey: "lead.leadType",
      format: function (v) { return t("lead.type." + v); },
      render: function (v) { return '<span class="los-status los-status--plain los-status--' + TYPE_VARIANT[v] + '">' + esc(t("lead.type." + v)) + "</span>"; } },
    { key: "createdBy", titleKey: "ll.col.createdBy" },
    { key: "createdOn", titleKey: "ll.col.createdOn", format: fmtDate, sortValue: function (r) { return r.createdOn; } }
  ];

  function toRow(l) {
    var p = LD.product(l.product), s = LD.subProduct(l.product, l.subProduct), sc = LD.scheme(l.product, l.subProduct, l.scheme);
    return $.extend({}, l, {
      name: LD.leadName(l).toUpperCase(),
      mobileFull: (l.mobileCc || "") + " " + (l.mobile || ""),
      productName: p ? p.name : "",
      subProductName: s ? s.name : "",
      schemeName: sc ? sc.name : ""
    });
  }

  // Chips filter by lead type
  function stats(rows) {
    function byType(type) { return function (r) { return r.leadType === type; }; }
    function count(type) { return rows.filter(byType(type)).length; }
    return [
      { labelKey: "pm.all", value: rows.length, variant: "success" },
      { labelKey: "lead.type.hot", value: count("hot"), variant: "danger", filter: byType("hot") },
      { labelKey: "lead.type.warm", value: count("warm"), variant: "warning", filter: byType("warm") },
      { labelKey: "lead.type.cold", value: count("cold"), variant: "info", filter: byType("cold") }
    ];
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    function load() { return LD.store.active().map(toRow); }

    var $table = $("#leadTable").losDatatable({
      columns: COLUMNS,
      data: load(),
      pageSize: 10,
      exportName: "lead-list",
      tableClass: "los-table--hover los-table--compact",
      stats: stats,
      selectable: true,
      rowKey: "id",
      rowClass: function () { return "is-clickable"; },
      onRowClick: function (row, e) {
        if ($(e.target).closest("a").length) return; // the Lead ID link navigates itself
        window.location.href = "lead-creation.html?id=" + encodeURIComponent(row.id);
      }
    });
    var dt = $table.data("losDatatable");
    var $actions = $("#llConvert, #llReject");

    $table.on("los:dt:select", function (e, selected) {
      $actions.prop("disabled", !selected.length);
    });

    function selectedIds() { return dt.getSelected().map(function (r) { return r.id; }); }
    function withCount(key) { return t(key).replace("{n}", dt.getSelected().length); }

    /* ---- Convert To App (bulk) */
    $("#llConvertModal").on("show.bs.modal", function () { $("#llConvertMsg").text(withCount("ll.convertMsg")); });
    $("#llConvertConfirm").on("click", function () {
      var done = LD.store.convert(selectedIds());
      var note = {
        type: "success", title: t("lead.convertTitle"), delay: 6000,
        message: done.map(function (d) {
          return t("lead.converted").replace("{lead}", d.lead.id).replace("{app}", d.appId).replace("{officer}", d.officer);
        }).join(" ")
      };
      // One lead → open the new application's Overview (as Lead Creation does);
      // several → stay on the list
      if (done.length === 1) {
        LOS.flash(note);
        window.location.href = "app-overview.html?app=" + encodeURIComponent(done[0].appId);
        return;
      }
      dt.setData(load());
      LOS.toast(note);
    });

    /* ---- Reject Lead (bulk) */
    var $form = $("#llRejectForm"), $reason = $("#llRejectReason");
    $reason.on("change", function () {
      LOS.toggleFields($("#llRejectOtherField"), this.value === "other");
    });
    $("#llRejectModal").on("show.bs.modal", function () {
      $form[0].reset();
      $form.find(".los-field--error").removeClass("los-field--error");
      LOS.toggleFields($("#llRejectOtherField"), false);
      $("#llRejectMsg").text(withCount("ll.rejectMsg"));
    });
    $form.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($form)) return;
      // Reasons are stored in English (master data), like the other masters
      var reason = $reason.val() === "other" ? String($("#llRejectOther").val()).trim()
        : window.LOS_LOCALES.en["lead.reason." + $reason.val()];
      var n = selectedIds().length;
      LD.store.reject(selectedIds(), reason);
      window.bootstrap.Modal.getInstance($("#llRejectModal")[0]).hide();
      dt.setData(load());
      LOS.toast({ type: "success", title: t("lead.rejectTitle"), message: t("ll.rejected").replace("{n}", n) });
    });
  });

})(window.jQuery, window);
