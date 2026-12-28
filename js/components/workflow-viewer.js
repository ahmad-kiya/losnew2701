/* =============================================================================
 * LOS — VIEW WORKFLOW (modal from the Progress panel of every application
 * screen, next to Manage Notes)
 * -----------------------------------------------------------------------------
 * The "View Workflow" link (application.js) loads this file on first use and
 * calls:
 *
 *   LOS.workflowViewer.open()
 *
 * Header strip: Application Number and Customer Name. Table, one row per
 * processing stage, oldest first: No · Stage · Processing Stage · Status ·
 * Role · Staff · Start Time · End Time · Duration. The open step is
 * highlighted and has no end time; its duration runs to now.
 * Rows: LOS_APP.workflowRows(view) (js/pages/app-data.js, plain function).
 * Read-only. Replace with GET /api/applications/{appNo}/workflow.
 * Scss: scss/components/_application.scss (.los-workflow)
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var STATUS_VARIANT = { completed: "success", inProgress: "info", "return": "danger", declined: "danger" };

  var $modal;

  function A() { return window.LOS_APP; }
  function i18n(key) { return '<span data-i18n="' + key + '">' + esc(t(key)) + "</span>"; }
  function th(key) { return '<th scope="col" data-i18n="' + key + '">' + esc(t(key)) + "</th>"; }
  function val(s) { return s ? esc(s) : DASH; }

  function build() {
    $modal = $(
      '<div class="modal fade los-workflow" id="losWorkflow" tabindex="-1" aria-labelledby="losWorkflowTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down"><div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title los-workflow__title" id="losWorkflowTitle">' + LOS.icon("account_tree", { tone: "primary" }) + i18n("wf.title") + "</h2>" +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" data-i18n-attr="aria-label:fin.close" aria-label="' + esc(t("fin.close")) + '"></button>' +
          "</div>" +
          '<div class="modal-body">' +
            '<dl class="los-workflow__facts"></dl>' +
            '<div class="los-table-wrap" data-collapsible="false">' +
              '<table class="los-table los-table--compact los-workflow__table">' +
                '<caption class="visually-hidden" data-i18n="wf.title">' + esc(t("wf.title")) + "</caption>" +
                "<thead><tr>" + th("wf.col.no") + th("ov.col.stage") + th("ov.processingStage") + th("ov.col.status") +
                  th("wf.col.role") + th("wf.col.staff") + th("ov.col.start") + th("wf.col.end") + th("wf.col.duration") + "</tr></thead>" +
                "<tbody></tbody>" +
              "</table>" +
            "</div>" +
          "</div>" +
        "</div></div>" +
      "</div>").appendTo(document.body);

    $(document).on("los:languagechange", function () {
      if ($modal.hasClass("show")) render();
    });
  }

  function render() {
    var app = A(), v = app && app.get(app.currentId());
    var appNo = v ? v.appId : (window.LOS_APPLICATION && window.LOS_APPLICATION.appNo) || "";
    var name = v ? v.name : (window.LOS_APPLICATION && window.LOS_APPLICATION.customer) || "";
    $modal.find(".los-workflow__facts").html(
      '<div class="los-workflow__fact"><dt>' + esc(t("app.appNo")) + "</dt><dd>" + val(String(appNo)) + "</dd></div>" +
      '<div class="los-workflow__fact"><dt>' + esc(t("app.customer")) + "</dt><dd>" + val(name) + "</dd></div>");

    var rows = v ? app.workflowRows(v) : [];
    $modal.find("tbody").html(rows.length ? rows.map(function (r) {
      var open = !r.end;
      var pill = '<span class="los-status' + (STATUS_VARIANT[r.status] ? " los-status--" + STATUS_VARIANT[r.status] : "") + '">' +
        esc(t("appStatus." + r.status)) + "</span>";
      return "<tr" + (open && r.status === "inProgress" ? ' class="is-current"' : "") + ">" +
        '<td class="los-workflow__no">' + r.no + "</td>" +
        "<td>" + esc(r.stage === "lead" ? t("wf.stage.lead") : t("appStage." + r.stage)) + "</td>" +
        '<th scope="row">' + esc(r.stage === "lead" ? t("wf.act." + r.activity) : t("appAct." + r.activity)) + "</th>" +
        "<td>" + pill + "</td>" +
        "<td>" + val(r.role ? t("role." + r.role) : "") + "</td>" +
        "<td>" + val(r.staff) + "</td>" +
        '<td class="los-workflow__time">' + val(app.fmt.dateTime(r.start)) + "</td>" +
        '<td class="los-workflow__time">' + val(r.end ? app.fmt.dateTime(r.end) : "") + "</td>" +
        '<td class="los-workflow__time">' + esc(app.fmt.dur(r.elapsed)) + "</td></tr>";
    }).join("") : '<tr><td colspan="9" class="text-center">' + esc(t("wf.empty")) + "</td></tr>");
  }

  function open() {
    if (!$modal) build();
    render();
    window.bootstrap.Modal.getOrCreateInstance($modal[0]).show();
  }

  LOS.workflowViewer = { open: open };

})(window.jQuery, window, document);
