/* =============================================================================
 * PAGE — Follow Up (views/follow-up.html?app=…)
 * BRD §22.3 Comments & Notes, plus follow-up tasks (not in the BRD) · SF-77
 * -----------------------------------------------------------------------------
 * Comments & Notes: added with the stage, date-time and user, kept with the
 * application and never changed or deleted (OQ-92); a note is saved when it is
 * added. Follow-up tasks (OQ-93): call / visit / document to chase, due date,
 * assignee, status; open tasks past their due date show Overdue. Tasks are
 * saved with Save. The floating Comments action opens this page.
 * Rules and store: LOS_FOLLOWUP (followup-data.js).
 * Data: LOS_APP.followUp(v) (saved record, else demo data) → LOS_FOLLOWUP.store.
 * Replace with GET / POST /api/applications/{appNo}/notes and
 * GET / PUT /api/applications/{appNo}/tasks.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, F = window.LOS_FOLLOWUP, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";

  var v, rec, savedTasks, notesDt, ed, flow;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function user() { return (window.LOS_LEAD && window.LOS_LEAD.currentUser && window.LOS_LEAD.currentUser()) || ""; }
  function stageText(id) { return id ? t("appStage." + id) : DASH; }
  function dateTime(iso) { return iso ? A.fmt.dateTime(new Date(iso)) : DASH; }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }

  /* -------------------------------------------------------- Comments & Notes */
  var NOTE_FIELDS = [
    { name: "type", key: "fu.noteType", type: "select", codes: F.NOTE_TYPE, prefix: "fu.type.", req: true },
    { name: "sub", key: "fu.noteSub", type: "select", codes: F.NOTE_SUB, prefix: "fu.sub.", req: true },
    { name: "stage", key: "fu.stage", type: "ro" },
    { name: "date", key: "fu.date", type: "ro" }
  ];
  function $n(name) { return $("#fuN_" + name); }
  function renderNoteFields() {
    var cur = { type: $n("type").val() || "", sub: $n("sub").val() || "", text: $n("text").val() || "" };
    $("#fuNoteFields").html(NOTE_FIELDS.map(function (f) { return RE.fieldHtml(f, "fuN"); }).join("") +
      '<div class="col-12" data-field="text"><div class="los-field">' +
        '<label class="los-field__label" for="fuN_text"><span data-i18n="fu.text">' + esc(t("fu.text")) + '</span><span class="los-field__req">*</span></label>' +
        '<textarea class="los-field__control" id="fuN_text" name="text" rows="3" maxlength="' + F.MAX_TEXT + '" required data-los-ph="fu.text"></textarea>' +
        '<div class="los-field__meta"><span class="los-field__helper" data-fu-count></span>' +
          '<span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div>" +
      "</div></div>");
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#fuNoteFields"));
    $n("type").val(cur.type); $n("sub").val(cur.sub); $n("text").val(cur.text);
    $n("stage").val(stageText(v.stage && v.stage.id));
    $n("date").val(A.fmt.dateTime(new Date()));
    count();
  }
  function count() {
    $("[data-fu-count]").text(t("fu.chars").replace("{n}", String(($n("text").val() || "").length)).replace("{max}", F.MAX_TEXT));
  }
  function clearNote() {
    $n("type").val(""); $n("sub").val(""); $n("text").val("");
    ["type", "sub", "text"].forEach(function (k) { LOS.fieldError($n(k), ""); });
    $n("date").val(A.fmt.dateTime(new Date()));
    count();
  }
  function addNote() {
    var $form = $("#fuNoteForm");
    if (!LOS.validate($form)) return;
    var n = { type: $n("type").val(), sub: $n("sub").val(), text: String($n("text").val() || "").trim() };
    var e = F.checkNote(n);
    ["type", "sub", "text"].forEach(function (k) { LOS.fieldError($n(k), e[k] || ""); });
    if (Object.keys(e).length) return;
    F.addNote(rec, n, { stage: v.stage && v.stage.id, user: user(), now: new Date() });
    // A note is kept at once (it cannot be changed later); tasks keep their last Save
    F.store.save(v.appId, { notes: rec.notes, tasks: savedTasks });
    clearNote();
    renderNotes();
    totals();
    LOS.toast({ type: "success", title: t("fu.sec.notes"), message: t("fu.noteAdded") });
  }
  // Newest first
  function noteRows() { return F.noteRows(rec.notes); }
  function renderNotes() { notesDt.setData(noteRows()); }

  /* ------------------------------------------------------- Follow-up tasks */
  function taskFields() {
    var users = (window.LOS_LEAD && window.LOS_LEAD.USERS) || [];
    return [
      { name: "action", key: "fu.action", type: "select", codes: F.ACTION, prefix: "fu.action.", req: true },
      { name: "due", key: "fu.due", type: "date", req: true },
      { name: "assignee", key: "fu.assignee", type: "select", codes: users.map(function (u) { return u.name; }), text: function (c) { return c; }, req: true },
      { name: "status", key: "fu.status", type: "select", codes: F.STATUS, prefix: "fu.status.", req: true, noBlank: true },
      { name: "remarks", key: "fu.remarks", type: "text", max: 200, col: "col-xl-6" },
      { name: "created", key: "fu.created", type: "ro", store: true, compute: function (x) { return x.created || ""; },
        when: function (x) { return !!x.created; }, format: function (d) { return A.fmt.date(d); } },
      { name: "by", key: "fu.by", type: "ro", store: true, compute: function (x) { return x.by || ""; }, when: function (x) { return !!x.by; } }
    ];
  }
  function statusPill(c, row) {
    if (row && row.overdue) return '<span class="los-status los-status--danger" data-fu-overdue>' + esc(t("fu.overdue")) + "</span>";
    return '<span class="los-status los-status--' + (c === "done" ? "success" : "info") + '">' + esc(c ? t("fu.status." + c) : DASH) + "</span>";
  }

  function totals() {
    var c = F.counts(ed ? ed.list : [], today());
    $("[data-fu-total=notes]").text(String(rec.notes.length));
    $("[data-fu-total=open]").text(String(c.open));
    $("[data-fu-total=overdue]").text(String(c.overdue));
    $("[data-fu-total=done]").text(String(c.done));
  }

  /* ----------------------------------------------------------------- Save */
  function save(opts) {
    opts = opts || {};
    savedTasks = JSON.parse(JSON.stringify(ed.list));
    F.store.save(v.appId, { notes: rec.notes, tasks: savedTasks });
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("fu.title"), message: t("fu.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#fuPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#fuAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    rec = A.followUp(v) || { notes: [], tasks: [] };
    savedTasks = rec.tasks;
    $("#fuBack").attr("href", "asset-details.html?app=" + encodeURIComponent(v.appId));

    // Comments & Notes
    renderNoteFields();
    $("#fuNoteForm").on("click", "[data-subform-add]", addNote);
    $("#fuNoteForm").on("click", "[data-subform-clear]", clearNote);
    $("#fuNoteForm").on("input change", ".los-field__control", function () {
      if (String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      if (this.id === "fuN_text") count();
    });
    notesDt = $("#fuNoteTable").losDatatable({
      columns: [
        { key: "sr", titleKey: "fin.srNo", num: true, sortable: false },
        { key: "date", titleKey: "fu.date", format: dateTime },
        { key: "stage", titleKey: "fu.stage", format: stageText },
        { key: "type", titleKey: "fu.noteType", format: label("fu.type.") },
        { key: "sub", titleKey: "fu.noteSub", format: label("fu.sub.") },
        { key: "user", titleKey: "fu.user" },
        // Long notes: the whole text on hover
        { key: "text", titleKey: "fu.text", render: function (x) { return '<span title="' + esc(x || "") + '">' + esc(x || "") + "</span>"; } }
      ],
      data: noteRows(), toolbar: false, collapsible: false, pageSize: 50,
      tableClass: "los-table--compact", exportName: "comments-notes"
    }).data("losDatatable");

    // Follow-up tasks
    ed = LOS.recordEditor($("#fuTasks"), {
      id: "fuTask", title: "fu.sec.tasks", fields: taskFields(), blank: { status: "open" }, exportName: "follow-up-tasks",
      check: function (r) {
        if (!r.created) { r.created = today(); r.by = user(); }
        return F.checkTask(r, today(), !savedTasks.some(function (x) { return x.id === r.id; }));
      },
      row: function (r) { return { action: r.action, due: r.due, assignee: r.assignee, status: r.status, overdue: F.overdue(r, today()), remarks: r.remarks }; },
      columns: [
        { key: "action", titleKey: "fu.action", format: label("fu.action.") },
        { key: "due", titleKey: "fu.due", format: function (d) { return d ? A.fmt.date(d) : DASH; } },
        { key: "assignee", titleKey: "fu.assignee" },
        { key: "status", titleKey: "fu.status", render: statusPill },
        { key: "remarks", titleKey: "fu.remarks" }
      ],
      onChange: totals
    });
    ed.setList(rec.tasks);
    totals();

    // Previous / Next (no Mark Completed: notes and tasks continue through the stages)
    flow = LOS.sectionFlow({
      section: "followUp", top: $("#fuSaveTop"), bottom: $("#fuSave"),
      save: save, state: function () { return ed.list; }
    });

    $("#fuPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    // A note added in Notes Manager (SF-137, Progress panel) joins the list;
    // unsaved task edits stay as they are
    $(document).on("los:notes:change", function (e, appId) {
      if (String(appId) !== String(v.appId)) return;
      var saved = F.store.get(v.appId);
      if (saved) { rec.notes = saved.notes; renderNotes(); totals(); }
    });

    $(document).on("los:languagechange", function () {
      renderNoteFields();
      renderNotes();
      ed.relabel();
      if (flow) flow.render();
    });
  });

})(window.jQuery, window);
