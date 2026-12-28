/* View Workflow rows (js/pages/app-data.js workflowRows): processing-stage
 * history shown in the modal next to Manage Notes.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const A = load(["js/pages/lead-data.js", "js/pages/app-data.js"], { document: { body: null } }).LOS_APP;
const S = A.STAGES, H = A.H;
const D = (h) => new Date(Date.UTC(2026, 11, 1) + h * H);

// A view with the parts workflowRows reads: lead + timeline rows
function view(rows, extra) {
  return {
    lead: Object.assign({ createdOn: "2026-11-28", createdBy: "Asha Rao" }, extra || {}),
    timeline: {
      convertedAt: D(0),
      rows: S.map((s, i) => Object.assign({ stage: s, index: i, start: null, end: null, status: "notStarted", allocatedTo: "" }, rows[i] || {}))
    }
  };
}

test("lead conversion first, then each finished stage's steps; the current stage stops at its open step", () => {
  const v = view({
    0: { start: D(0), end: D(10), status: "completed", allocatedTo: "Asha Rao" },
    1: { start: D(10), end: D(20), status: "completed", allocatedTo: "Asha Rao" },
    2: { start: D(20), end: null, status: "inProgress", allocatedTo: "John Mathew" }
  }, { activity: 1 });
  const rows = A.workflowRows(v, D(26));
  assert.deepEqual([...rows.map((r) => r.activity)],
    ["leadConversion", "dataEntry", "verMaker", "verChecker", "creditScore", "recommendation"]);
  assert.deepEqual([...rows.map((r) => r.no)], [1, 2, 3, 4, 5, 6]);
  assert.equal(rows[0].stage, "lead");
  assert.ok(rows[0].start <= rows[0].end);
  // Checker step works under the checker role
  assert.equal(rows[2].role, "lendingOfficer");
  assert.equal(rows[3].role, "tlManager");
  // Stage time shared evenly between its steps
  assert.equal(rows[2].elapsed, 5 * H);
  assert.equal(+rows[3].end, +D(20));
  // Open step: in progress, no end, runs to now
  const last = rows[5];
  assert.equal(last.status, "inProgress");
  assert.equal(last.end, null);
  assert.equal(+last.start, +D(23));
  assert.equal(last.elapsed, 3 * H);
  assert.equal(rows[4].status, "completed");
  assert.equal(last.staff, "John Mathew");
});

test("a return shows one Return row, in time order; a declined stage ends on a Declined step", () => {
  const v = view({
    0: { start: D(0), end: D(5), status: "completed" },
    1: { start: D(5), end: null, status: "inProgress" },
    2: { start: D(8), end: D(9), status: "return" }
  }, { activity: 0 });
  const rows = A.workflowRows(v, D(12));
  assert.deepEqual([...rows.map((r) => r.status)], ["completed", "completed", "inProgress", "return"]);
  assert.equal(rows[3].activity, "creditScore");

  const d = A.workflowRows(view({ 0: { start: D(0), end: D(4), status: "declined" } }, { activity: 0 }), D(9));
  assert.equal(d[1].status, "declined");
  assert.equal(+d[1].end, +D(4));
});

test("a lead date after conversion (or missing) starts the lead row at conversion", () => {
  const rows = A.workflowRows(view({}, { createdOn: "2027-01-05" }), D(1));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].elapsed, 0);
  assert.equal(A.workflowRows(view({}, { createdOn: "" }), D(1))[0].elapsed, 0);
});

test("works on every seeded application", () => {
  A.all().forEach((v) => {
    const rows = A.workflowRows(v);
    assert.ok(rows.length >= 2, v.appId);
    rows.forEach((r) => assert.ok(!isNaN(r.elapsed) && r.elapsed >= 0, v.appId + " " + r.activity));
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i].start >= rows[i - 1].start, v.appId);
  });
});
