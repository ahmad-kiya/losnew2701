/* Inbox across the user's roles (js/pages/lead-data.js, js/pages/app-data.js) — SF-52.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const FILES = ["js/pages/lead-data.js", "js/pages/app-data.js"];
const fresh = () => load(FILES, { document: { body: null } });
const stage = (A, id) => A.STAGES.find((s) => s.id === id);

test("a user can hold several roles; usersByRole finds every holder", () => {
  const LD = fresh().LOS_LEAD;
  assert.deepEqual([...LD.userRoles("Sara Ahmed")], ["lendingOfficer", "tlManager"]);
  assert.deepEqual([...LD.userRoles("John Mathew")], ["creditManager", "settlementOfficer"]);
  assert.deepEqual([...LD.userRoles("Meera Iyer")], ["tlManager"]);
  assert.deepEqual([...LD.userRoles("Nobody")], []);
  assert.ok(LD.usersByRole("tlManager").some((u) => u.name === "Sara Ahmed"));
  assert.ok(LD.usersByRole("lendingOfficer").some((u) => u.name === "Sara Ahmed"));
});

test("stepRole: each stage's role; the Checker step belongs to TL / Manager", () => {
  const A = fresh().LOS_APP;
  assert.equal(A.stepRole(stage(A, "preliminary"), ""), "lendingOfficer");
  assert.equal(A.stepRole(stage(A, "verification"), "maker"), "lendingOfficer");
  assert.equal(A.stepRole(stage(A, "verification"), "checker"), "tlManager");
  assert.equal(A.stepRole(stage(A, "creditAssessment"), ""), "creditManager");
  assert.equal(A.stepRole(stage(A, "offering"), ""), "lendingOfficer");
  assert.equal(A.stepRole(stage(A, "preDisbursement"), ""), "settlementOfficer");
  assert.equal(A.stepRole(stage(A, "disbursement"), ""), "financeOfficer");
  // the Checker role is ignored outside a Checker step
  assert.equal(A.stepRole(stage(A, "creditAssessment"), "checker"), "creditManager");
});

test("every application view carries the role of its current step", () => {
  const A = fresh().LOS_APP;
  A.all().forEach((v) => assert.equal(v.role, A.stepRole(v.stage, v.step), v.appId));
});

test("forRoles: open applications at a step of any given role", () => {
  const A = fresh().LOS_APP;
  const views = A.all();
  const sara = A.forRoles(views, ["lendingOfficer", "tlManager"]);
  assert.ok(sara.length > 0);
  sara.forEach((v) => { assert.ok(v.open); assert.ok(["lendingOfficer", "tlManager"].includes(v.role)); });
  // the union is the sum of each role's list (one role per step)
  const lo = A.forRoles(views, ["lendingOfficer"]).length, tl = A.forRoles(views, ["tlManager"]).length;
  assert.equal(sara.length, lo + tl);
  assert.equal(A.forRoles(views, []).length, 0);
  assert.ok(A.forRoles(views, ["tlManager"]).every((v) => v.step === "checker"));
  // closed applications never show
  const closed = views.filter((v) => !v.open);
  assert.equal(A.forRoles(closed, ["lendingOfficer", "tlManager", "creditManager", "settlementOfficer", "financeOfficer"]).length, 0);
});
