/* SLA state of an application's current stage (js/pages/app-data.js slaState) —
 * Dashboard → Application Analytics stat tiles.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const A = load(["js/pages/lead-data.js", "js/pages/app-data.js"], { document: { body: null } }).LOS_APP;
const stage = { tat: 10 };
const at = (hours, beyond, closed) => ({
  lead: { closed: closed || "" }, stage,
  timeline: { current: { elapsed: hours * A.H, beyond: !!beyond } }
});

test("ok below 75% of the stage TAT", () => {
  assert.equal(A.SLA_AT_RISK, 0.75);
  assert.equal(A.slaState(at(0)), "ok");
  assert.equal(A.slaState(at(7.4)), "ok");
});

test("at risk from 75% of the TAT until it is breached", () => {
  assert.equal(A.slaState(at(7.5)), "atRisk");
  assert.equal(A.slaState(at(10)), "atRisk");
});

test("breached past the TAT; closed applications are out of SLA tracking", () => {
  assert.equal(A.slaState(at(11, true)), "breached");
  assert.equal(A.slaState(at(11, true, "disbursed")), "closed");
  assert.equal(A.slaState(at(1, false, "declined")), "closed");
});

test("every seeded application gets a state", () => {
  const states = new Set(["ok", "atRisk", "breached", "closed"]);
  A.all().forEach((v) => assert.ok(states.has(A.slaState(v)), v.appId));
});
