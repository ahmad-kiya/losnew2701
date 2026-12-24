/* Verification Maker → Checker workflow and Data Verification rule
 * (js/pages/app-data.js) — SF-16, SF-17, SF-18.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const FILES = ["js/pages/lead-data.js", "js/pages/app-data.js"];
function fresh(user) {
  const win = load(FILES, { document: { body: null } });
  if (user) win.sessionStorage.setItem("los.session", JSON.stringify({ name: user }));
  return win;
}
const as = (win, user) => win.sessionStorage.setItem("los.session", JSON.stringify({ name: user }));

// 11257 is seeded at the Checker step; 11249 is at Preliminary (Lending Officer Suresh Pillai)
function toMaker(win, appId) {
  const A = win.LOS_APP;
  as(win, "Suresh Pillai");
  A.workflow.submit(appId, {});          // Preliminary → Verification
  return A.get(appId);
}

test("Verification is a maker / checker stage owned by the Lending Officer", () => {
  const A = fresh().LOS_APP;
  const ver = A.STAGES[1];
  assert.equal(ver.id, "verification");
  assert.equal(ver.checker, true);
  assert.equal(ver.pool, null);
  assert.deepEqual([...ver.activities], ["verMaker", "verChecker"]);
  assert.equal(A.STAGES.filter((s) => s.checker).length, 1, "only Verification is maker / checker");
});

test("seed: 11257 waits at the Checker step, handed over by its Lending Officer", () => {
  const v = fresh().LOS_APP.get("11257");
  assert.equal(v.stage.id, "verification");
  assert.equal(v.step, "checker");
  assert.equal(v.activity, "verChecker");
  assert.equal(v.allocatedTo, "Meera Iyer");
  assert.equal(v.handover.by, "Kavya Raj");
  assert.equal(v.handover.checker, "Meera Iyer");
  assert.equal(v.rework, null);
});

test("entering Verification starts at the Maker step with the Lending Officer", () => {
  const win = fresh();
  const v = toMaker(win, "11249");
  assert.equal(v.stage.id, "verification");
  assert.equal(v.step, "maker");
  assert.equal(v.allocatedTo, "Suresh Pillai");
});

test("Maker cannot approve: submit is refused at the Maker step", () => {
  const win = fresh();
  toMaker(win, "11249");
  const after = win.LOS_APP.workflow.submit("11249", { x: 1 });
  assert.equal(after.stage.id, "verification");
  assert.equal(after.step, "maker");
});

test("handover: Maker → chosen Checker, same stage, stage clock unchanged", () => {
  const win = fresh(), A = win.LOS_APP;
  const before = toMaker(win, "11249");
  const after = A.workflow.handover("11249", { visitedBy: "Suresh Pillai" }, "Lata Rao", "All checks done");
  assert.equal(after.stage.id, "verification");
  assert.equal(after.step, "checker");
  assert.equal(after.allocatedTo, "Lata Rao");
  assert.equal(after.handover.by, "Suresh Pillai");
  assert.equal(after.handover.checker, "Lata Rao");
  assert.equal(after.handover.remarks, "All checks done");
  assert.equal(after.stageData.verification.visitedBy, "Suresh Pillai");
  assert.equal(after.appDate.getTime(), before.appDate.getTime(), "time in stage covers both steps");
});

test("handover needs a Checker and only works at the Maker step", () => {
  const win = fresh(), A = win.LOS_APP;
  toMaker(win, "11249");
  assert.equal(A.workflow.handover("11249", {}, "").step, "maker");
  assert.equal(A.workflow.handover("11257", {}, "Lata Rao").allocatedTo, "Meera Iyer", "already at Checker");
});

test("rework: Checker → back to the Maker who handed over, remarks required", () => {
  const win = fresh(), A = win.LOS_APP;
  as(win, "Meera Iyer");
  assert.equal(A.workflow.rework("11257", "").step, "checker", "no remarks → nothing happens");
  const v = A.workflow.rework("11257", "Valuation report missing");
  assert.equal(v.stage.id, "verification");
  assert.equal(v.step, "maker");
  assert.equal(v.allocatedTo, "Kavya Raj");
  assert.equal(v.rework.reason, "Valuation report missing");
  assert.equal(v.rework.by, "Meera Iyer");
});

test("Approve at the Checker step moves to Credit Assessment (Credit Manager)", () => {
  const win = fresh(), A = win.LOS_APP;
  as(win, "Meera Iyer");
  const v = A.workflow.submit("11257", { dv_basic: "approve" });
  assert.equal(v.stage.id, "creditAssessment");
  assert.equal(v.allocatedTo, "John Mathew");
  assert.equal(v.timeline.rows[1].status, "completed");
  assert.equal(v.timeline.rows[1].allocatedTo, "Meera Iyer");
  assert.equal(v.timeline.rows[1].activity, "verChecker");
});

test("Reject at the Checker step declines the application", () => {
  const win = fresh(), A = win.LOS_APP;
  as(win, "Meera Iyer");
  const v = A.workflow.decline("11257", "Documents forged");
  assert.equal(v.closed, "declined");
  assert.equal(v.closeReason, "Documents forged");
});

test("a later pass through Verification does not show an old rework or hand-over", () => {
  const win = fresh(), A = win.LOS_APP;
  as(win, "Meera Iyer");
  A.workflow.rework("11257", "Fix address");
  as(win, "Kavya Raj");
  A.workflow.sendBack("11257", 0, "Back to Preliminary");
  const v = A.workflow.submit("11257", {});         // Preliminary → Verification again
  assert.equal(v.step, "maker");
  assert.equal(v.rework, null);
  assert.equal(v.handover, null);
});

/* ------------------------------------------------- Data Verification */
test("verifyForms: every Preliminary form, created by the Lending Officer during Preliminary", () => {
  const A = fresh().LOS_APP, v = A.get("11257");
  const forms = A.verifyForms(v);
  // Loan Details plan screens only when the Repayment Type uses them (SF-100)
  assert.equal(forms.length, A.VERIFY_FORMS.length - 2);
  assert.ok(!forms.some((f) => f.id === "loanStep" || f.id === "loanFree"));
  assert.equal(forms[0].id, "basic");
  const p = v.timeline.rows[0];
  forms.forEach((f) => {
    assert.ok(f.key.startsWith("app.nav."), f.id);
    assert.ok(f.createdAt >= p.start && f.createdAt <= p.end, f.id + " created during Preliminary");
    assert.ok(f.createdBy);
  });
  assert.ok(forms.every((f) => f.href), "every form opens its screen (Charges was the last, SF-95)");
});

test("canApprove: all forms approved; a rejected or open form blocks", () => {
  const A = fresh().LOS_APP;
  const forms = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(JSON.parse(JSON.stringify(A.canApprove(forms, { dv_a: "approve", dv_b: "approve", dv_c: "approve" }))), { ok: true, pending: [], rejected: [] });
  const r = A.canApprove(forms, { dv_a: "approve", dv_b: "reject" });
  assert.equal(r.ok, false);
  assert.deepEqual([...r.rejected], ["b"]);
  assert.deepEqual([...r.pending], ["c"]);
  assert.equal(A.canApprove(forms, null).pending.length, 3);
});

/* -------------------------------------------------------- Roles (SF-18) */
test("users carry BRD roles; TL/Managers are the Checker list", () => {
  const win = fresh(), LD = win.LOS_LEAD, A = win.LOS_APP;
  const roles = new Set(LD.USERS.map((u) => u.role));
  ["lendingOfficer", "tlManager", "creditManager", "settlementOfficer", "financeOfficer"].forEach((r) => assert.ok(roles.has(r), r));
  // Sara Ahmed is also a TL / Manager (SF-52), but never checks her own hand-over (OQ-65)
  assert.deepEqual([...A.checkers()], ["Sara Ahmed", "Meera Iyer", "Lata Rao"]);
  assert.deepEqual([...A.checkers("Sara Ahmed")], ["Meera Iyer", "Lata Rao"]);
  const owner = (id) => LD.USERS.find((u) => u.name === A.STAGES.find((s) => s.id === id).pool).role;
  assert.equal(owner("creditAssessment"), "creditManager");
  assert.equal(owner("preDisbursement"), "settlementOfficer");
  assert.equal(owner("disbursement"), "financeOfficer");
});

test("seeded applications' Lending Officers all have the Lending Officer role", () => {
  const win = fresh(), LD = win.LOS_LEAD;
  const lo = new Set(LD.usersByRole("lendingOfficer").map((u) => u.name));
  win.LOS_APP.all().forEach((v) => assert.ok(lo.has(v.officer), v.appId + " officer " + v.officer));
});

test("role and maker / checker locale keys exist in EN, AR and ES; login roles use them", () => {
  const fs = require("node:fs"), path = require("node:path");
  const L = load(["js/locales.js"]).LOS_LOCALES;
  const sets = ["en", "ar", "es"].map((l) => new Set(Object.keys(L[l]).filter((k) => k !== "dir")));
  const login = fs.readFileSync(path.join(__dirname, "..", "js/pages/login-page.js"), "utf8");
  const loginRoles = [...login.matchAll(/role: "([a-zA-Z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loginRoles, ["administrator", "lendingOfficer", "tlManager", "creditManager"]);
  const users = fresh().LOS_LEAD.USERS.map((u) => u.role);
  const keys = [...new Set([...loginRoles, ...users])].map((r) => "role." + r)
    .concat(["st.toChecker", "st.sendBack", "st.reject", "st.approve", "st.dv.title", "st.dv.rejected", "st.dv.pending", "st.makerBy", "st.reworkTitle"]);
  sets.forEach((s, i) => keys.forEach((k) => assert.ok(s.has(k), ["en", "ar", "es"][i] + " " + k)));
  assert.equal(sets.filter((s) => [...s].some((k) => k.startsWith("rep.role."))).length, 0, "old rep.role.* keys removed");
});
