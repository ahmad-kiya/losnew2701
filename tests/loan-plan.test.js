/* Loan Details plans: Step-Up & Step-Down and Free-Format (SF-96…101).
 * Engine: LOS.loanCalc.stepped / freeFormat (js/components/loan-calc.js).
 * Rules: LOS_LOAN.checkSteps / checkLines / calc / seed (js/pages/loan-data.js).
 * Feed: LOS_APP.sectionApplies and the seeded plans (js/pages/app-data.js). */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const LC = () => load(["js/components/loan-calc.js"]).LOS.loanCalc;
const ln = () => load(["js/components/loan-calc.js", "js/pages/loan-data.js"]).LOS_LOAN;
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/components/loan-calc.js", "js/pages/loan-data.js", "js/pages/asset-data.js", "js/pages/app-data.js"];
const plain = (x) => JSON.parse(JSON.stringify(x));
const keys = (list) => plain(list.map((e) => e.key));
const SC = { code: "LL01", amount: [10000, 500000], tenure: [12, 240], rate: 18, varRate: 18, stepAllowed: true, maxSteps: 3 };
const ctx = (o) => Object.assign({ amount: 150000, tenure: 120, deposit: 0, scheme: SC, schemes: [SC], category: "individual", dob: "1980-01-01",
  assets: [], secured: false, today: "2026-12-13" }, o);
const PV = (rows, r) => rows.reduce((s, x, i) => s + x.amount / Math.pow(1 + r, i + 1), 0);

/* ------------------------------------------------------------- Engine */
test("stepped: one level band equals the equated schedule", () => {
  const c = LC();
  const eq = c.simulate(100000, 24, "monthly", 12, "standard", "2027-01-10");
  const st = c.stepped(100000, "monthly", 12, [{ count: 24, pct: 0 }], "2027-01-10");
  assert.deepEqual(plain(st.rows.map((r) => [r.amount, r.balance])), plain(eq.rows.map((r) => [r.amount, r.balance])));
});

test("stepped: bands step the instalment and still repay the loan", () => {
  const st = LC().stepped(150000, "monthly", 18, [{ count: 36, pct: 0 }, { count: 36, pct: 15 }, { count: 48, pct: 15 }], "2027-01-10");
  assert.equal(st.n, 120);
  const [a, b, c] = [st.rows[0].amount, st.rows[36].amount, st.rows[72].amount];
  assert.ok(Math.abs(b / a - 1.15) < 0.001, "band 2 is 15% up");
  assert.ok(Math.abs(c / b - 1.15) < 0.001, "band 3 is 15% up");
  assert.equal(st.rows.at(-1).balance, 0);
  assert.equal(st.rows.at(-1).cumPrincipal, 150000);
  assert.ok(Math.abs(PV(st.rows, 0.015) - 150000) < 1, "PV at the periodic rate = amount");
  assert.ok(Math.abs(st.irr * 12 * 100 - 18) < 0.01);
  assert.equal(st.rows[36].due, "2030-01-10");
});

test("stepped: a step down lowers the instalments; zero rate splits evenly by factor", () => {
  const c = LC();
  const down = c.stepped(60000, "monthly", 10, [{ count: 12, pct: 0 }, { count: 12, pct: -20 }], "2027-01-01");
  assert.ok(down.rows[12].amount < down.rows[0].amount);
  const flat = c.stepped(12000, "monthly", 0, [{ count: 6, pct: 0 }, { count: 6, pct: 100 }], "2027-01-01");
  assert.equal(flat.rows[0].amount, Math.round(12000 / 18));
  assert.equal(flat.rows.at(-1).balance, 0);
});

test("freeFormat: interest on the balance for the actual days; leftover; IRR", () => {
  const c = LC();
  const f = c.freeFormat(120000, 16, [{ due: "2027-02-10", principal: 10000 }, { due: "2027-05-10", principal: 110000 }], "2027-01-10", 365);
  assert.deepEqual(plain(f.rows.map((r) => [r.days, r.interest, r.amount, r.balance])), [[31, 1630.68, 11630.68, 110000], [89, 4291.51, 114291.51, 0]]);
  assert.equal(f.leftover, 0);
  assert.ok(f.annualIrr > 0.16 && f.annualIrr < 0.18, "annual " + f.annualIrr);
  // 360-day basis (region pack) charges more interest for the same days
  const g = c.freeFormat(120000, 16, [{ due: "2027-02-10", principal: 120000 }], "2027-01-10", 360);
  assert.equal(g.rows[0].interest, Math.round(120000 * 0.16 * 31 / 360 * 100) / 100);
  // not fully repaid
  assert.equal(c.freeFormat(1000, 10, [{ due: "2027-02-01", principal: 400 }], "2027-01-01").leftover, 600);
});

/* -------------------------------------------------------------- Rules */
test("checkSteps: scheme, cover, step size, max changes, reducing only", () => {
  const N = ln(), c = ctx();
  const rec = (o) => Object.assign(N.seed(c, { purpose: "purchase", repayType: "stepped", startIn: 5 }), o);
  const ok = [{ count: 36, pct: 0 }, { count: 36, pct: 15 }, { count: 48, pct: 15 }];
  assert.deepEqual(keys(N.checkSteps(rec({ steps: ok }), c).errors), []);
  // empty steps → default two bands, which cover the tenure
  assert.deepEqual(plain(N.stepsOf(rec({ steps: [] }))), [{ count: 60, pct: 0 }, { count: 60, pct: 10 }]);
  assert.deepEqual(keys(N.checkSteps(rec({ steps: [] }), c).errors), []);
  assert.deepEqual(keys(N.checkSteps(rec({ steps: [{ count: 36, pct: 0 }, { count: 36, pct: 15 }] }), c).errors), ["lns.err.cover"]);
  const big = N.checkSteps(rec({ steps: [{ count: 60, pct: 0 }, { count: 60, pct: 150 }] }), c).errors;
  assert.deepEqual(keys(big), ["lns.err.pct"]);
  assert.equal(big[0].row, 1);
  assert.deepEqual(plain(big[0].vars), { min: -50, max: 100 });
  assert.deepEqual(keys(N.checkSteps(rec({ steps: [{ count: 30, pct: 0 }, { count: 30, pct: 5 }, { count: 30, pct: 5 }, { count: 15, pct: 5 }, { count: 15, pct: 5 }] }), c).errors), ["lns.err.maxSteps"]);
  assert.deepEqual(keys(N.checkSteps(rec({ steps: [{ count: 0, pct: 0 }, { count: 120, pct: 5 }] }), c).errors), ["lns.err.count"]);
  assert.deepEqual(keys(N.checkSteps(rec({ steps: ok, calcOn: "flat" }), c).errors), ["ln.err.reducingOnly"]);
  const no = ctx({ scheme: Object.assign({}, SC, { stepAllowed: false }), schemes: [] });
  assert.ok(keys(N.checkSteps(rec({ steps: ok }), no).errors).includes("lns.err.notAllowed"));
});

test("checkSteps: warns when an instalment is below the interest (balance grows)", () => {
  const N = ln(), c = ctx();
  const r = Object.assign(N.seed(c, { purpose: "purchase", repayType: "stepped", startIn: 5 }), { steps: [{ count: 60, pct: 0 }, { count: 60, pct: 100 }] });
  const k = N.checkSteps(r, c);
  assert.deepEqual(keys(k.errors), []);
  assert.deepEqual(keys(k.warnings), ["lns.warn.negAm"]);
  assert.equal(k.warnings[0].vars.no, 1);
});

test("checkLines: total, order, first date, last date, principal, few lines", () => {
  const N = ln(), c = ctx({ amount: 120000, tenure: 24 });
  const base = N.seed(c, { purpose: "workingCapital", repayType: "freeFormat", startIn: 4, tenure: 24,
    freeLines: [[0, 30000], [6, 30000], [12, 30000], [21, 30000]] });
  const lines = base.lines, with_ = (o) => Object.assign({}, base, o);
  assert.deepEqual(keys(N.checkLines(base, c).errors), []);
  // empty → generated from the equated schedule, which passes
  assert.equal(N.linesOf(with_({ lines: [] })).length, 24);
  assert.deepEqual(keys(N.checkLines(with_({ lines: [] }), c).errors), []);
  const e = N.checkLines(with_({ lines: [lines[0], lines[1], lines[2], { due: lines[3].due, principal: 20000 }] }), c).errors;
  assert.deepEqual(keys(e), ["lnf.err.total"]);
  assert.deepEqual(plain(e[0].vars), { total: 110000, finance: 120000, diff: 10000 });
  assert.deepEqual(keys(N.checkLines(with_({ lines: [lines[0], lines[2], lines[1], lines[3]] }), c).errors), ["lnf.err.order"]);
  assert.deepEqual(keys(N.checkLines(with_({ lines: [{ due: lines[1].due, principal: 60000 }, { due: lines[3].due, principal: 60000 }] }), c).errors), ["lnf.err.first"]);
  const late = N.checkLines(with_({ lines: [lines[0], { due: "2031-01-01", principal: 90000 }] }), c).errors;
  assert.deepEqual(keys(late), ["lnf.err.last"]);
  assert.equal(late[0].vars.date, N.lastAllowed(base));
  assert.deepEqual(keys(N.checkLines(with_({ lines: [lines[0], { due: lines[1].due, principal: -5 }, { due: lines[2].due, principal: 90005 }] }), c).errors), ["lnf.err.principal"]);
  assert.deepEqual(keys(N.checkLines(with_({ lines: [{ due: lines[0].due, principal: 120000 }] }), c).errors), ["lnf.err.few"]);
  assert.deepEqual(keys(N.checkLines(with_({ lines: [lines[0], { due: "", principal: 90000 }] }), c).errors), ["lnf.err.due"]);
  assert.deepEqual(keys(N.checkLines(with_({ lines: [lines[0], { due: lines[1].due, principal: 0 }, { due: lines[2].due, principal: 90000 }] }), c).warnings), ["lnf.warn.interestOnly"]);
});

test("calc: plan types give the schedule, instalments, maturity and IRR", () => {
  const N = ln(), c = ctx({ amount: 120000, tenure: 24 });
  const r = N.seed(c, { purpose: "workingCapital", repayType: "freeFormat", startIn: 4, tenure: 24, freeLines: [[0, 30000], [6, 30000], [12, 30000], [21, 30000]] });
  const k = N.calc(r, c);
  assert.equal(k.n, 4);
  assert.equal(k.rows.length, 4);
  assert.equal(k.leftover, 0);
  assert.equal(k.maturity, r.lines[3].due);
  assert.ok(k.irr > 17 && k.irr < 19, "irr " + k.irr);
  // a line without a date: no schedule yet
  assert.equal(N.calc(Object.assign({}, r, { lines: [r.lines[0], { due: "", principal: 90000 }] }), c).rows.length, 0);
  // stepped bands that do not cover the tenure: no schedule
  const s = Object.assign({}, r, { repayType: "stepped", tenure: 120, steps: [{ count: 10, pct: 0 }] });
  assert.equal(N.calc(s, c).rows.length, 0);
});

/* --------------------------------------------------- Feed and demo data */
test("sectionApplies and the seeded plans (11238 stepped, 11219 free format)", () => {
  const w = load(APP, { document: { body: null } }), A = w.LOS_APP, N = w.LOS_LOAN;
  const step = A.get("11238"), free = A.get("11219"), eq = A.get("11281");
  assert.equal(A.sectionApplies(step, "loan.stepUpDown"), true);
  assert.equal(A.sectionApplies(step, "loan.freeFormat"), false);
  assert.equal(A.sectionApplies(free, "loan.freeFormat"), true);
  assert.equal(A.sectionApplies(eq, "loan.stepUpDown"), false);
  assert.equal(A.sectionApplies(eq, "charges"), true);
  for (const v of [step, free]) {
    const cx = A.loanContext(v), r = A.loanDetails(v);
    cx.today = r.startDate;
    assert.deepEqual(plain(N.check(r, cx, r.startDate)), {}, v.appId + " seeded record passes");
  }
  assert.equal(A.loanDetails(step).steps.length, 3);
  assert.equal(A.loanDetails(free).lines.length, 8);
  // Data Verification lists only the plan screen in use
  const ids = (v) => A.verifyForms(v).map((f) => f.id);
  assert.ok(ids(step).includes("loanStep") && !ids(step).includes("loanFree"));
  assert.ok(ids(free).includes("loanFree") && !ids(free).includes("loanStep"));
  assert.ok(!ids(eq).includes("loanStep") && !ids(eq).includes("loanFree"));
});
