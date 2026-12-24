/* Follow Up: Comments & Notes (§22.3) and follow-up tasks — rules, counts,
 * seed (js/pages/followup-data.js) — SF-77.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const strict = require("node:assert/strict");
const { load } = require("./helpers/browser");
// Objects built inside the loaded scripts have another realm's prototype
const assert = Object.assign(Object.create(strict), { deepEqual: (a, b, m) => strict.deepEqual(JSON.parse(JSON.stringify(a)), b, m) });

const fu = () => load(["js/pages/followup-data.js"]).LOS_FOLLOWUP;
const TODAY = "2026-12-12";
const task = (o) => Object.assign({ action: "call", due: "2026-12-15", assignee: "Sara Ahmed", status: "open", remarks: "" }, o);

test("note: type, sub-code and text required; text up to 1000", () => {
  const F = fu();
  assert.deepEqual(F.checkNote({ type: "comment", sub: "internal", text: "Called the employer" }), {});
  const e = F.checkNote({ type: "", sub: "", text: " " });
  assert.deepEqual(Object.keys(e).sort(), ["sub", "text", "type"]);
  assert.equal(F.checkNote({ type: "note", sub: "external", text: "x".repeat(1001) }).text, "fu.err.tooLong");
});

test("addNote appends with stage, user and date; ids grow", () => {
  const F = fu(), rec = F.blank(), now = new Date("2026-12-12T09:30:00Z");
  F.addNote(rec, { type: "comment", sub: "internal", text: "  First  " }, { stage: "preliminary", user: "Sara Ahmed", now });
  const n = F.addNote(rec, { type: "note", sub: "external", text: "Second" }, { stage: "preliminary", user: "Sara Ahmed", now });
  assert.equal(rec.notes.length, 2);
  assert.equal(rec.notes[0].text, "First");
  assert.equal(n.id, 2);
  assert.equal(n.date, "2026-12-12T09:30:00.000Z");
  assert.equal(n.user, "Sara Ahmed");
});

test("task: required fields; a new open task cannot be due in the past", () => {
  const F = fu();
  assert.deepEqual(F.checkTask(task(), TODAY, true), {});
  assert.equal(F.checkTask(task({ due: "2026-12-11" }), TODAY, true).due, "fu.err.pastDue");
  assert.deepEqual(F.checkTask(task({ due: "2026-12-11" }), TODAY, false), {}, "an existing task may be overdue");
  assert.deepEqual(F.checkTask(task({ due: "2026-12-11", status: "done" }), TODAY, true), {}, "done tasks may be back-dated");
  assert.equal(F.checkTask(task({ assignee: "" }), TODAY, true).assignee, "wiz.required");
});

test("overdue and counts", () => {
  const F = fu();
  const list = [task({ due: "2026-12-10" }), task({ due: "2026-12-12" }), task({ due: "2026-12-01", status: "done" })];
  assert.equal(F.overdue(list[0], TODAY), true);
  assert.equal(F.overdue(list[1], TODAY), false, "due today is not overdue");
  assert.equal(F.overdue(list[2], TODAY), false);
  assert.deepEqual(F.counts(list, TODAY), { open: 2, overdue: 1, done: 1 });
});

test("seed resolves daysAgo / dueIn against now", () => {
  const F = fu(), now = new Date(2026, 11, 12, 12, 0, 0);
  const rec = F.seed({ notes: [{ type: "comment", sub: "internal", stage: "preliminary", user: "A", text: "t", daysAgo: 2 }],
    tasks: [{ action: "call", dueIn: -1, assignee: "A" }, { action: "visit", dueIn: 3, assignee: "B", status: "done" }] }, now);
  assert.equal(new Date(rec.notes[0].date).getDate(), 10);
  assert.equal(rec.tasks[0].due, "2026-12-11");
  assert.equal(rec.tasks[1].due, "2026-12-15");
  assert.deepEqual(F.counts(rec.tasks, "2026-12-12"), { open: 1, overdue: 1, done: 1 });
  assert.deepEqual(F.seed(null, now), { notes: [], tasks: [] });
});

test("noteRows: newest first, numbered from 1, same note shared by Follow Up and Notes Manager (SF-137)", () => {
  const F = fu(), rec = F.blank();
  F.addNote(rec, { type: "comment", sub: "internal", text: "Older" }, { stage: "preliminary", user: "Sara Ahmed", now: new Date("2026-12-20T09:00:00Z") });
  F.addNote(rec, { type: "note", sub: "external", text: "Newer" }, { stage: "verification", user: "Suresh Pillai", now: new Date("2026-12-22T09:00:00Z") });
  // Same timestamp: the later id comes first
  F.addNote(rec, { type: "note", sub: "internal", text: "Newest" }, { stage: "verification", user: "Suresh Pillai", now: new Date("2026-12-22T09:00:00Z") });
  const rows = F.noteRows(rec.notes);
  assert.deepEqual(rows.map((r) => [r.sr, r.text]), [[1, "Newest"], [2, "Newer"], [3, "Older"]]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ["date", "id", "sr", "stage", "sub", "text", "type", "user"]);
  assert.equal(rows[1].user, "Suresh Pillai");
  assert.equal(rows[1].stage, "verification");
  // The store round-trips what one screen saves for the other
  F.store.save("11282", rec);
  assert.equal(F.noteRows(F.store.get("11282").notes)[0].text, "Newest");
  assert.deepEqual(F.noteRows(null), []);
});
