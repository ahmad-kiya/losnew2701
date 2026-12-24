/* =============================================================================
 * FOLLOW UP — Comments & Notes (BRD §22.3) and follow-up tasks (not in the
 * BRD) of an application: lists, rules, store · SF-77 (OQ-92, OQ-93)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/followup-rules.test.js.
 *
 *   LOS_FOLLOWUP.NOTE_TYPE / NOTE_SUB / ACTION / STATUS   codes (labels fu.<list>.<code>)
 *   LOS_FOLLOWUP.checkNote(n)              { field: errorKey }
 *   LOS_FOLLOWUP.addNote(rec, n, ctx)      appends a note (stage, date, user set here);
 *                                          notes are never edited or deleted (OQ-92)
 *   LOS_FOLLOWUP.noteRows(notes)           list rows, newest first, numbered (Follow Up, Notes Manager SF-137)
 *   LOS_FOLLOWUP.checkTask(t, today, isNew) { field: errorKey }
 *   LOS_FOLLOWUP.overdue(t, today)         open and past its due date
 *   LOS_FOLLOWUP.counts(tasks, today)      { open, overdue, done }
 *   LOS_FOLLOWUP.seed(src, now)            record from the demo data (daysAgo / dueIn resolved)
 *   LOS_FOLLOWUP.store.get / save(appId[, rec])
 *
 * Record (one per application): { notes: [{ id, type, sub, stage, date, user, text }],
 *   tasks: [{ id, action, due, assignee, status, remarks, created, by }] }
 * stage: LOS_APP stage id; date: ISO date-time; due: ISO date.
 * ========================================================================== */
(function (window) {
  "use strict";

  var NOTE_TYPE = ["comment", "note"];
  var NOTE_SUB = ["internal", "external"];
  var ACTION = ["call", "visit", "documentPending", "other"];
  var STATUS = ["open", "done"];
  var MAX_TEXT = 1000;

  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }
  function nextId(list) { return (list || []).reduce(function (m, x) { return Math.max(m, x.id || 0); }, 0) + 1; }

  /* -------------------------------------------------------------- Notes */
  function checkNote(n) {
    var e = {};
    ["type", "sub", "text"].forEach(function (k) { if (blank(n[k])) e[k] = "wiz.required"; });
    if (!e.text && String(n.text).length > MAX_TEXT) e.text = "fu.err.tooLong";
    return e;
  }
  /** Appends a note; ctx: { stage, user, now (Date) } → the new note */
  function addNote(rec, n, ctx) {
    ctx = ctx || {};
    var note = { id: nextId(rec.notes), type: n.type, sub: n.sub, text: String(n.text).trim(),
      stage: ctx.stage || "", user: ctx.user || "", date: (ctx.now || new Date()).toISOString() };
    rec.notes.push(note);
    return note;
  }

  /** List rows: newest first, sr = 1 for the newest */
  function noteRows(notes) {
    return (notes || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.id || 0) - (a.id || 0); })
      .map(function (n, i) { return { sr: i + 1, id: n.id, date: n.date, stage: n.stage, type: n.type, sub: n.sub, user: n.user, text: n.text }; });
  }

  /* -------------------------------------------------------------- Tasks */
  /** isNew: a new open task cannot be due in the past */
  function checkTask(t, today, isNew) {
    var e = {};
    ["action", "due", "assignee", "status"].forEach(function (k) { if (blank(t[k])) e[k] = "wiz.required"; });
    if (!e.due && isNew && t.status === "open" && t.due < (today || todayIso())) e.due = "fu.err.pastDue";
    if (!e.remarks && !blank(t.remarks) && String(t.remarks).length > 200) e.remarks = "fu.err.tooLong";
    return e;
  }
  function overdue(t, today) { return t.status === "open" && !blank(t.due) && t.due < (today || todayIso()); }
  function counts(tasks, today) {
    var out = { open: 0, overdue: 0, done: 0 };
    (tasks || []).forEach(function (t) {
      if (t.status === "done") out.done += 1;
      else { out.open += 1; if (overdue(t, today)) out.overdue += 1; }
    });
    return out;
  }

  /* ---------------------------------------------------------------- Seed */
  function blankRec() { return { notes: [], tasks: [] }; }
  /** src: { notes: [{ …, daysAgo }], tasks: [{ …, dueIn, createdDaysAgo }] }; now: Date */
  function seed(src, now) {
    now = now || new Date();
    var day = function (n) { var d = new Date(now.getTime()); d.setDate(d.getDate() + n); return d; };
    var rec = blankRec();
    ((src && src.notes) || []).forEach(function (n, i) {
      var d = day(-(n.daysAgo || 0)); d.setHours(10 + i, 15, 0, 0);
      rec.notes.push({ id: i + 1, type: n.type, sub: n.sub, stage: n.stage, user: n.user, text: n.text, date: d.toISOString() });
    });
    ((src && src.tasks) || []).forEach(function (t, i) {
      rec.tasks.push({ id: i + 1, action: t.action, due: isoDate(day(t.dueIn || 0)), assignee: t.assignee, status: t.status || "open",
        remarks: t.remarks || "", created: isoDate(day(-(t.createdDaysAgo || 1))), by: t.by || t.assignee });
    });
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.followup";
  var LEAD_VERSION_KEY = "los.leads.version";
  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }
  function readAll() {
    var s = ss();
    if (!s) return {};
    try {
      var o = JSON.parse(s.getItem(STORE_KEY) || "null");
      if (o && o.v === s.getItem(LEAD_VERSION_KEY) && o.data) return o.data;
    } catch (e) { /* corrupt → start again */ }
    return {};
  }
  function writeAll(data) {
    var s = ss();
    if (!s) return;
    try { s.setItem(STORE_KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); } catch (e) { /* private mode */ }
  }
  var store = {
    get: function (appId) { var r = readAll()[String(appId)]; return r ? JSON.parse(JSON.stringify(r)) : null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = JSON.parse(JSON.stringify(rec)); writeAll(all); return store.get(appId); },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_FOLLOWUP = {
    NOTE_TYPE: NOTE_TYPE, NOTE_SUB: NOTE_SUB, ACTION: ACTION, STATUS: STATUS, MAX_TEXT: MAX_TEXT,
    checkNote: checkNote, addNote: addNote, noteRows: noteRows, checkTask: checkTask, overdue: overdue, counts: counts,
    blank: blankRec, seed: seed, store: store
  };
})(window);
