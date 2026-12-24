/* Application summary – chevron pipeline data (LOS_APP.shellConfig, js/pages/app-data.js):
 * finish date + time taken on completed stages, time used vs TAT on the current one,
 * owner of the current stage. PROGRESS §(chevron pipeline).
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/pages/asset-data.js", "js/pages/app-data.js"];
const app = () => load(APP, { document: { body: null } }).LOS_APP;

test("open application: done / took on earlier stages, used / tat on the current one, nothing on later ones", () => {
  const A = app();
  const v = A.all().find((x) => x.open && x.stageIndex >= 2 && x.stageIndex < A.STAGES.length - 1);
  assert.ok(v, "an open application past stage 2");
  const c = A.shellConfig(v), idx = v.stageIndex;
  assert.equal(c.stages.length, A.STAGES.length);
  assert.equal(c.owner, v.allocatedTo);
  c.stages.forEach((s, i) => {
    if (i < idx) {
      assert.equal(s.state, "complete");
      assert.match(s.done, /^\d{2}-\d{2}-\d{4}$/, "finish date in region format");
      assert.ok(s.took > 0, "time taken");
      assert.equal(s.used, undefined);
    } else if (i === idx) {
      assert.equal(s.state, "active");
      assert.equal(s.tat, A.STAGES[i].tat * A.H);
      assert.ok(s.used >= 0);
      assert.equal(s.over, s.used > s.tat);
      assert.equal(s.done, undefined);
    } else if (v.timeline.rows[i].status === "return") {
      assert.equal(s.state, "returned");
      assert.match(s.done, /^\d{2}-\d{2}-\d{4}$/);
    } else {
      assert.equal(s.state, "pending");
      assert.deepEqual(Object.keys(s).sort(), ["detail", "icon", "key", "state"]);
    }
  });
});

test("sent back from a later stage: that stage is 'returned' with its date, the rest stay pending", () => {
  const A = app();
  const v = A.all().find((x) => x.open && x.timeline.returned);
  assert.ok(v, "a seeded application that was sent back");
  const c = A.shellConfig(v), r = v.timeline.returned.index;
  assert.ok(r > v.stageIndex);
  assert.equal(c.stages[r].state, "returned");
  assert.match(c.stages[r].done, /^\d{2}-\d{2}-\d{4}$/);
  c.stages.forEach((s, i) => { if (i > v.stageIndex && i !== r) assert.equal(s.state, "pending"); });
});

test("closed application: no owner; disbursed = every stage complete with a finish date", () => {
  const A = app();
  const v = A.all().find((x) => x.closed === "disbursed");
  if (!v) return; // seed without a disbursed application
  const c = A.shellConfig(v);
  assert.equal(c.owner, "");
  assert.ok(c.stages.every((s) => s.state === "complete" && s.done));
});
