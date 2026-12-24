/* =============================================================================
 * LOS — NOTES MANAGER (modal from the Progress panel of every application
 * screen) · SF-137 · BRD §22.3 Comments & Notes
 * -----------------------------------------------------------------------------
 * The "Notes Manager" link under the Progress panel (application.js) loads this
 * file on first use, with followup-data.js, AG Grid, the datatable and the
 * lookup when the page does not have them yet, then calls:
 *
 *   LOS.notesManager.open()
 *
 * Two tabs:
 *   Notes     (default) grid: No · Category (Note Code · SubCode) · Note (wide,
 *             up to 3 lines, full text on hover) · Date · Author · Processing
 *             Stage (highlighted); search, export, page size.
 *   Add Note  Note Code and Note SubCode (lookups), Note Date (today, read-only:
 *             OQ-131), Note Details; Cancel / Save at the bottom.
 * Save checks the note (LOS_FOLLOWUP.checkNote), stamps the current stage and
 * user, stores it and goes back to Notes. Notes are never changed or deleted
 * (OQ-92).
 *
 * Same store as the Follow Up screen (SF-77): LOS_FOLLOWUP.store, record from
 * LOS_APP.followUp(v). Triggers "los:notes:change" on document with (event,
 * appId) after a save, so an open Follow Up screen refreshes its list.
 * Replace with GET / POST /api/applications/{appNo}/notes.
 * Scss: scss/components/_application.scss (.los-notes)
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS;
  var F = window.LOS_FOLLOWUP;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var $modal, dt, ctx;

  function A() { return window.LOS_APP; }
  function user() { return (window.LOS_LEAD && window.LOS_LEAD.currentUser && window.LOS_LEAD.currentUser()) || ""; }
  function stageText(id) { return id ? t("appStage." + id) : DASH; }
  function fmtDateTime(iso) { return iso ? (A() ? A().fmt.dateTime(new Date(iso)) : iso) : DASH; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function fmtToday() { return A() ? A().fmt.date(todayIso()) : todayIso(); }
  function category(c, row) {
    if (!c) return DASH;
    return t("fu.type." + c) + (row && row.sub ? " · " + t("fu.sub." + row.sub) : "");
  }

  /* ------------------------------------------------------------ Context */
  // The open application: its record (saved, else demo notes), stage and number
  function context() {
    var app = A(), v = app && app.get(app.currentId());
    var appId = v ? v.appId : (window.LOS_APPLICATION && window.LOS_APPLICATION.appNo) || "";
    var rec = (v && app.followUp(v)) || F.store.get(appId) || F.blank();
    return { appId: String(appId), stage: v && v.stage ? v.stage.id : "", rec: rec };
  }

  /* -------------------------------------------------------------- Modal */
  function options(codes, prefix) {
    return '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" +
      codes.map(function (c) { return '<option value="' + c + '" data-i18n="' + prefix + c + '">' + esc(t(prefix + c)) + "</option>"; }).join("");
  }
  function label(id, key, req) {
    return '<label class="los-field__label" for="' + id + '"><span data-i18n="' + key + '">' + esc(t(key)) + "</span>" +
      (req ? '<span class="los-field__req">*</span>' : "") + "</label>";
  }
  function errorMeta(extra) {
    return '<div class="los-field__meta">' + (extra || "") +
      '<span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div>";
  }
  function i18n(key) { return '<span data-i18n="' + key + '">' + esc(t(key)) + "</span>"; }

  function build() {
    $modal = $(
      '<div class="modal fade los-notes" id="losNotes" tabindex="-1" aria-labelledby="losNotesTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable modal-fullscreen-sm-down"><div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title los-notes__title" id="losNotesTitle">' + LOS.icon("sticky_note_2", { tone: "primary" }) + i18n("nm.title") +
              '<span class="los-notes__app"></span></h2>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" data-i18n-attr="aria-label:fin.close" aria-label="' + esc(t("fin.close")) + '"></button>' +
          "</div>" +
          '<div class="modal-body">' +
            '<ul class="los-tabs" role="tablist">' +
              '<li role="presentation"><button type="button" class="los-tabs__link active" id="losNotesTabList" data-bs-toggle="tab" data-bs-target="#losNotesList" role="tab" aria-controls="losNotesList" aria-selected="true">' +
                i18n("nm.tab.notes") + ' <span class="los-count" data-nm-count>0</span></button></li>' +
              '<li role="presentation"><button type="button" class="los-tabs__link" id="losNotesTabAdd" data-bs-toggle="tab" data-bs-target="#losNotesAdd" role="tab" aria-controls="losNotesAdd" aria-selected="false">' +
                LOS.icon("add", { size: "sm" }) + i18n("nm.tab.add") + "</button></li>" +
            "</ul>" +
            '<div class="tab-content">' +
              '<div class="tab-pane fade show active" id="losNotesList" role="tabpanel" aria-labelledby="losNotesTabList" tabindex="0"><div id="losNotesTable"></div></div>' +
              '<div class="tab-pane fade" id="losNotesAdd" role="tabpanel" aria-labelledby="losNotesTabAdd">' +
                '<form id="losNotesForm" class="los-notes__form" novalidate>' +
                  '<div class="row gx-3">' +
                    '<div class="col-sm-6"><div class="los-field los-field--search">' + label("losNoteCode", "nm.code", true) +
                      '<select class="los-field__control" id="losNoteCode" name="type" required>' + options(F.NOTE_TYPE, "fu.type.") + "</select>" + errorMeta() + "</div></div>" +
                    '<div class="col-sm-6"><div class="los-field los-field--search">' + label("losNoteSub", "nm.subCode", true) +
                      '<select class="los-field__control" id="losNoteSub" name="sub" required>' + options(F.NOTE_SUB, "fu.sub.") + "</select>" + errorMeta() + "</div></div>" +
                    '<div class="col-sm-6"><div class="los-field">' + label("losNoteDate", "nm.date") +
                      '<input class="los-field__control" id="losNoteDate" readonly tabindex="-1">' +
                      '<div class="los-field__meta"><span class="los-field__helper" data-i18n="nm.dateHelp">' + esc(t("nm.dateHelp")) + "</span></div></div></div>" +
                    '<div class="col-sm-6"><div class="los-field">' + label("losNoteStage", "nm.stage") +
                      '<input class="los-field__control" id="losNoteStage" readonly tabindex="-1"></div></div>' +
                    '<div class="col-12"><div class="los-field">' + label("losNoteText", "nm.details", true) +
                      '<textarea class="los-field__control" id="losNoteText" name="text" rows="4" maxlength="' + F.MAX_TEXT + '" required data-i18n-attr="placeholder:nm.detailsPh" placeholder="' + esc(t("nm.detailsPh")) + '"></textarea>' +
                      errorMeta('<span class="los-field__helper" data-nm-chars></span>') + "</div></div>" +
                  "</div>" +
                  '<div class="los-btn-group los-btn-group--end los-notes__actions">' +
                    '<button type="button" class="los-btn los-btn--secondary" data-nm-cancel>' + i18n("wiz.cancel") + "</button>" +
                    '<button type="submit" class="los-btn los-btn--primary">' + LOS.icon("save", { cls: "los-btn__icon" }) + i18n("pd.save") + "</button>" +
                  "</div>" +
                "</form>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div></div>" +
      "</div>").appendTo(document.body);

    if (LOS.lookup) LOS.lookup.addButtons($modal);

    $modal.on("shown.bs.modal", function () {
      if (!dt) makeGrid(); else dt.setData(rows());
    });
    // Back to Notes each time it closes, with an empty form
    $modal.on("hidden.bs.modal", function () { clearForm(); showList(); });
    // A grid drawn while its tab was hidden: redraw when the tab shows
    $modal.on("shown.bs.tab", "#losNotesTabList", function () { if (dt) dt.setData(rows()); });
    $modal.on("shown.bs.tab", "#losNotesTabAdd", function () { $("#losNoteCode").trigger("focus"); });

    $("#losNotesForm").on("submit", function (e) { e.preventDefault(); save(); });
    $modal.on("click", "[data-nm-cancel]", function () { clearForm(); showList(); });
    $modal.on("input change", ".los-field__control", function () {
      if (String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      if (this.id === "losNoteText") chars();
    });

    $(document).on("los:languagechange", function () {
      if (!ctx) return;
      fillReadOnly();
      chars();
      counts();
    });
  }

  function makeGrid() {
    dt = $("#losNotesTable").losDatatable({
      columns: [
        { key: "date", titleKey: "nm.col.date", format: fmtDateTime },
        { key: "type", titleKey: "nm.col.category", format: category },
        // Wide; up to 3 lines, the whole note in a popover on hover when longer
        { key: "text", titleKey: "nm.col.note", width: window.innerWidth < 576 ? 240 : 360, wrap: 3 },
        { key: "user", titleKey: "nm.col.author" },
        { key: "stage", titleKey: "nm.col.stage", format: stageText, highlight: true }
      ],
      data: rows(), pageSize: 25, pageSizes: [10, 25, 50],
      collapsible: false, selectable: false, rowDrag: false,
      exportName: "notes-" + ctx.appId, exportTitle: t("nm.title") + " " + ctx.appId
    }).data("losDatatable");
  }

  function rows() { return F.noteRows(ctx.rec.notes); }
  function counts() { $modal.find("[data-nm-count]").text(String(ctx.rec.notes.length)); }
  function chars() {
    $modal.find("[data-nm-chars]").text(t("fu.chars").replace("{n}", String(($("#losNoteText").val() || "").length)).replace("{max}", F.MAX_TEXT));
  }
  function fillReadOnly() {
    $("#losNoteDate").val(fmtToday());
    $("#losNoteStage").val(stageText(ctx.stage));
    $modal.find(".los-notes__app").text(ctx.appId ? t("nm.app").replace("{app}", ctx.appId) : "");
  }
  function clearForm() {
    $("#losNoteCode, #losNoteSub, #losNoteText").val("").each(function () { LOS.fieldError($(this), ""); });
    chars();
  }
  function showList() {
    var tab = document.getElementById("losNotesTabList");
    if (tab) window.bootstrap.Tab.getOrCreateInstance(tab).show();
  }

  function save() {
    var $form = $("#losNotesForm");
    if (!LOS.validate($form)) return;
    var n = { type: $("#losNoteCode").val(), sub: $("#losNoteSub").val(), text: String($("#losNoteText").val() || "").trim() };
    var e = F.checkNote(n);
    LOS.fieldError($("#losNoteCode"), e.type || "");
    LOS.fieldError($("#losNoteSub"), e.sub || "");
    LOS.fieldError($("#losNoteText"), e.text || "");
    if (Object.keys(e).length) return;
    // Re-read the store: the Follow Up screen may have saved since the modal opened
    ctx.rec = context().rec;
    F.addNote(ctx.rec, n, { stage: ctx.stage, user: user(), now: new Date() });
    F.store.save(ctx.appId, ctx.rec);
    $(document).trigger("los:notes:change", [ctx.appId]);
    clearForm();
    counts();
    showList();
    LOS.toast({ type: "success", title: t("nm.title"), message: t("fu.noteAdded") });
  }

  function open() {
    if (!$modal) build();
    ctx = context();
    fillReadOnly();
    clearForm();
    counts();
    window.bootstrap.Modal.getOrCreateInstance($modal[0]).show();
  }

  LOS.notesManager = { open: open };

})(window.jQuery, window, document);
