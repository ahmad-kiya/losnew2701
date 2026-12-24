/* Stage detail card under the chevron pipeline (Basic Details, data-los-stage-detail):
 * LOS_APP.stageDetail in js/pages/app-data.js — day n of TAT days, owner + role, next
 * stage, processing steps with their state, % of the stage done, and the date shown.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/pages/asset-data.js", "js/pages/app-data.js"];
const app = () => load(APP, { document: { body: null } }).LOS_APP;
const DATE = /^\d{2}-\d{2}-\d{4}$/;

test("current stage: started, day n of TAT days, owner, next stage, steps up to the current one done, due date", () => {
  const A = app();
  const v = A.get("11238");                      // Pre-Disbursement, activity 1, stageProgress .5
  const s = A.shellConfig(v).stages[v.stageIndex], d = s.detail, st = A.STAGES[v.stageIndex];
  assert.equal(s.state, "active");
  assert.match(d.start, DATE);
  assert.equal(d.days, Math.ceil(st.tat / 24));
  assert.equal(d.day, Math.max(1, Math.ceil(v.timeline.current.elapsed / (24 * A.H))));
  assert.equal(d.owner, v.allocatedTo);
  assert.equal(d.role, "role." + st.role);
  assert.equal(d.next, "appStage." + A.STAGES[v.stageIndex + 1].id);
  assert.deepEqual([...d.acts.map((a) => a.state)], ["done", "active", "pending"]);
  assert.deepEqual([...d.acts.map((a) => a.key)], [...st.activities].map((a) => "appAct." + a));
  assert.equal(d.pct, 50);
  assert.equal(d.dateKind, "due");
  assert.match(d.date, DATE);
});

test("earlier stages: all steps done, 100%, finish date; later stages: nothing done, expected date in order", () => {
  const A = app();
  const v = A.all().find((x) => x.open && x.stageIndex >= 2 && x.stageIndex < A.STAGES.length - 1 && !x.timeline.returned);
  const c = A.shellConfig(v);
  const toIso = (d) => d.split("-").reverse().join("-");
  let last = "";
  c.stages.forEach((s, i) => {
    const d = s.detail;
    assert.ok(d.owner, "owner on every stage " + i);
    if (i < v.stageIndex) {
      assert.ok(d.acts.every((a) => a.state === "done"));
      assert.equal(d.pct, 100);
      assert.equal(d.dateKind, "done");
      assert.match(d.date, DATE);
      assert.equal(d.day, undefined);
    } else if (i > v.stageIndex) {
      assert.ok(d.acts.every((a) => a.state === "pending"));
      assert.equal(d.pct, 0);
      assert.equal(d.start, "");
      assert.equal(d.dateKind, "expected");
      assert.ok(toIso(d.date) >= last, "expected dates in stage order");
      last = toIso(d.date);
    }
  });
  assert.equal(c.stages[c.stages.length - 1].detail.next, "");
});

test("returned and declined stages carry their own date kind; closed applications have no expected dates", () => {
  const A = app();
  const r = A.all().find((x) => x.open && x.timeline.returned);
  const rd = A.shellConfig(r).stages[r.timeline.returned.index].detail;
  assert.equal(rd.dateKind, "returned");
  assert.match(rd.date, DATE);

  const dv = A.all().find((x) => x.closed === "declined");
  if (!dv) return;
  const c = A.shellConfig(dv);
  assert.equal(c.stages[dv.stageIndex].detail.dateKind, "declined");
  c.stages.slice(dv.stageIndex + 1).forEach((s) => assert.equal(s.detail.dateKind, ""));
});
