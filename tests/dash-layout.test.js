/* SF-61: dashboard widget order (js/components/dash-layout.js) */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const DL = load(["js/components/dash-layout.js"]).LOS.dashLayout;
const KNOWN = ["task", "status", "product", "region", "stage"];
const plain = (a) => Array.from(a);   // arrays made in the vm context

test("parse: comma list, blanks dropped, non-strings give []", () => {
  assert.deepEqual(plain(DL.parse("b, a,,c")), ["b", "a", "c"]);
  assert.deepEqual(plain(DL.parse("")), []);
  assert.deepEqual(plain(DL.parse(null)), []);
  assert.deepEqual(plain(DL.parse(undefined)), []);
});

test("normalize: nothing saved gives the default order", () => {
  assert.deepEqual(plain(DL.normalize([], KNOWN)), KNOWN);
});

test("normalize: unknown and duplicate ids dropped, new widgets appended", () => {
  assert.deepEqual(plain(DL.normalize(["stage", "old", "task", "stage"], KNOWN)),
    ["stage", "task", "status", "product", "region"]);
});

test("place: before and after a reference", () => {
  assert.deepEqual(plain(DL.place(KNOWN, "stage", "task", false)), ["stage", "task", "status", "product", "region"]);
  assert.deepEqual(plain(DL.place(KNOWN, "task", "stage", true)), ["status", "product", "region", "stage", "task"]);
  assert.deepEqual(plain(DL.place(KNOWN, "task", "status", true)), ["status", "task", "product", "region", "stage"]);
  assert.deepEqual(plain(DL.place(KNOWN, "region", "status", false)), ["task", "region", "status", "product", "stage"]);
});

test("place: no-op cases return an unchanged copy", () => {
  const out = DL.place(KNOWN, "task", "task", true);
  assert.deepEqual(plain(out), KNOWN);
  assert.notEqual(out, KNOWN);
  assert.deepEqual(plain(DL.place(KNOWN, "nope", "task", false)), KNOWN);
  assert.deepEqual(plain(DL.place(KNOWN, "task", "nope", false)), KNOWN);
  assert.deepEqual(plain(DL.place(KNOWN, "task", "status", false)), KNOWN);   // already just before it
});

test("same and userKey", () => {
  assert.equal(DL.same(["a", "b"], ["a", "b"]), true);
  assert.equal(DL.same(["a", "b"], ["b", "a"]), false);
  assert.equal(DL.same(["a"], ["a", "b"]), false);
  assert.equal(DL.userKey("dashOrder", "sara"), "dashOrder.sara");
  assert.equal(DL.userKey("dashOrder", ""), "dashOrder");
});

/* Split layout (views/dashboard.html) */
const SPLIT = ["stats", "charts", "insights", "ai", "alerts", "broadcast"];

test("frame: tiles and charts go to the nearest edge, the others keep their order", () => {
  assert.deepEqual(plain(DL.frame(SPLIT)), SPLIT);
  assert.deepEqual(plain(DL.frame(["ai", "stats", "insights", "alerts", "charts", "broadcast"])),
    ["stats", "ai", "insights", "alerts", "broadcast", "charts"]);
  assert.deepEqual(plain(DL.frame(["charts", "ai", "insights", "alerts", "broadcast", "stats"])),
    ["charts", "ai", "insights", "alerts", "broadcast", "stats"]);
});

test("snap: one step moves the tiles / charts to the other edge and back", () => {
  const down = DL.snap(DL.place(SPLIT, "stats", "charts", true), SPLIT, "stats");
  assert.deepEqual(plain(down), ["charts", "insights", "ai", "alerts", "broadcast", "stats"]);
  assert.deepEqual(plain(DL.snap(DL.place(down, "stats", "broadcast", false), down, "stats")), SPLIT);
  const right = DL.snap(DL.place(SPLIT, "charts", "insights", true), SPLIT, "charts");
  assert.deepEqual(plain(right), ["stats", "insights", "ai", "alerts", "broadcast", "charts"]);
  assert.deepEqual(plain(DL.snap(DL.place(right, "charts", "broadcast", false), right, "charts")), SPLIT);
});

test("snap: a side section swaps with its neighbour, or sends the charts across", () => {
  assert.deepEqual(plain(DL.snap(DL.place(SPLIT, "ai", "insights", false), SPLIT, "ai")),
    ["stats", "charts", "ai", "insights", "alerts", "broadcast"]);
  assert.deepEqual(plain(DL.snap(DL.place(SPLIT, "insights", "charts", false), SPLIT, "insights")),
    ["stats", "insights", "ai", "alerts", "broadcast", "charts"]);
});

test("slots: a folded card gives its height to the card above / below it", () => {
  const rows = (f) => Array.from(DL.slots(f), (s) => [s.col, s.from, s.to]);
  assert.deepEqual(rows([false, false, false, false]), [[1, 1, 4], [2, 1, 4], [1, 5, 8], [2, 5, 8]]);
  assert.deepEqual(rows([true, false, false, true]), [[1, 1, 2], [2, 1, 6], [1, 3, 8], [2, 7, 8]]);
  assert.deepEqual(rows([true, true, true, true]), [[1, 1, 2], [2, 1, 2], [1, 3, 4], [2, 3, 4]]);
});

test("slots: hidden charts leave no hole", () => {
  assert.deepEqual(Array.from(DL.slots([false, false, false]), (s) => [s.col, s.from, s.to]), [[1, 1, 4], [2, 1, 8], [1, 5, 8]]);
  assert.equal(DL.slots([false])[0].span, 2);
});

test("inPeriod: rolling 24 hours / 7 / 30 / 365 days up to now", () => {
  const now = new Date(2026, 11, 16, 12).getTime(), ago = (h) => new Date(now - h * 36e5);
  assert.equal(DL.inPeriod(ago(23), "daily", now), true);
  assert.equal(DL.inPeriod(ago(25), "daily", now), false);
  assert.equal(DL.inPeriod(ago(25), "weekly", now), true);
  assert.equal(DL.inPeriod(ago(8 * 24), "weekly", now), false);
  assert.equal(DL.inPeriod("2026-11-20", "monthly", now), true);
  assert.equal(DL.inPeriod("2026-11-10", "monthly", now), false);
  assert.equal(DL.inPeriod("2026-01-10", "yearly", now), true);
  assert.equal(DL.inPeriod("2025-12-01", "yearly", now), false);
});

test("inPeriod: no period keeps everything, no date never counts", () => {
  assert.equal(DL.inPeriod("2001-01-01", undefined, 0), true);
  assert.equal(DL.inPeriod("", "daily", 0), false);
  assert.equal(DL.inPeriod("not a date", "yearly", 0), false);
});
