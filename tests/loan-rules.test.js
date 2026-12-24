/* Loan Details (§15.6.3): defaults, calculation, checks, linked collateral,
 * seed and the feed to LOS_APP.terms() (js/pages/loan-data.js) — SF-84…89. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/components/loan-calc.js", "js/pages/loan-data.js", "js/pages/asset-data.js", "js/pages/app-data.js"];
const ln = () => load(["js/components/loan-calc.js", "js/pages/loan-data.js"]).LOS_LOAN;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const SC = { code: "MV01", amount: [5000, 250000], tenure: [12, 84], rate: 14, varRate: 14.5 };
const ctx = (o) => Object.assign({ amount: 40000, tenure: 48, deposit: 8000, scheme: SC, schemes: [SC], category: "individual", dob: "1985-03-01",
  assets: [{ type: "vehicle", subType: "passenger", value: 60000, coverage: 100 }], secured: true, today: "2026-12-12" }, o);

test("defaults: required amount = lead amount + deposit; scheme rate; monthly equated from today", () => {
  const r = ln().defaults(ctx());
  assert.equal(r.amount, 48000);
  assert.equal(r.deposit, 8000);
  assert.equal(r.depositTo, "mfl");
  assert.equal(r.fixedRate, 14);
  assert.equal(r.varRate, 0);
  assert.equal(r.startDate, "2026-12-12");
  assert.equal(r.firstDate, "2027-01-12");
  assert.equal(ln().finance(r), 40000);
});

test("calc: instalments by frequency, totals, IRR, age at maturity, LTV", () => {
  const N = ln(), c = ctx(), r = N.defaults(c);
  let k = N.calc(r, c);
  assert.equal(k.n, 48);
  assert.equal(k.rows.length, 48);
  assert.equal(k.finance, 40000);
  assert.equal(k.total, Math.round((k.interest + 40000) * 100) / 100);
  assert.ok(Math.abs(k.irr - 14) < 0.1, "irr " + k.irr);
  assert.equal(k.maturity, "2030-12-12");
  assert.equal(k.ageAtMaturity, 45);
  assert.equal(k.collateralPrice, 60000);
  assert.equal(k.ltv, 66.67);
  k = N.calc(Object.assign({}, r, { freq: "fortnightly" }), c);
  assert.equal(k.n, 104);
  k = N.calc(Object.assign({}, r, { repayType: "bullet" }), c);
  assert.equal(k.last, Math.round((40000 + 40000 * 0.14 / 12) * 100) / 100);
  // Free Format without lines: the equated lines (same instalments)
  assert.equal(N.calc(Object.assign({}, r, { repayType: "freeFormat" }), c).rows.length, 48);
  // effective = fixed + variable
  assert.equal(N.effective(Object.assign({}, r, { varRate: 1.5 })), 15.5);
});

test("calc: linked collateral share and LTV per collateral", () => {
  const N = ln(), c = ctx({ assets: [{ value: 100000, coverage: 100 }, { value: 50000, coverage: 60 }] });
  const k = N.calc(N.defaults(c), c);
  assert.deepEqual(plain(k.links.map((x) => [x.allocated, x.share, x.ltv])), [[100000, 30769.23, 30.77], [30000, 9230.77, 18.46]]);
  assert.equal(k.ltv, 26.67);
});

test("check: required fields, scheme limits, rate band, dates, age, collateral", () => {
  const N = ln(), c = ctx(), r = N.defaults(c);
  const errs = (o, cx) => { const e = plain(N.check(Object.assign({}, r, { purpose: "purchase" }, o), cx || c, "2026-12-12")); delete e.vars; return e; };
  assert.deepEqual(errs({}), {});
  assert.deepEqual(errs({ purpose: "" }), { purpose: "wiz.required" });
  assert.deepEqual(errs({ amount: 300000 }), { amount: "ln.err.amount" });
  assert.deepEqual(errs({ deposit: 48000 }), { deposit: "ln.err.deposit" });
  assert.deepEqual(errs({ tenure: 120 }), { tenure: "ln.err.tenure" });
  assert.deepEqual(errs({ varRate: 6 }), { varRate: "ln.err.rate" });
  assert.deepEqual(errs({ fixedRate: 11.5 }), { varRate: "ln.err.rate" });
  assert.deepEqual(errs({ disbDate: "2026-12-01" }), { disbDate: "ln.err.disbBefore" });
  assert.deepEqual(errs({ firstDate: "2026-12-12" }), { firstDate: "ln.err.firstAfter" });
  assert.deepEqual(errs({ deposit: 8000, depositTo: "" }), { depositTo: "wiz.required" });
  assert.deepEqual(errs({ repayType: "freeFormat" }), {});
  assert.deepEqual(errs({ repayType: "stepped" }), { repayType: "lns.err.notAllowed" });
  assert.deepEqual(errs({ repayType: "stepped" }, ctx({ scheme: Object.assign({}, SC, { stepAllowed: true, maxSteps: 2 }), schemes: [] })), {});
  assert.deepEqual(errs({ repayType: "freeFormat", lines: [{ due: "2027-01-12", principal: 1000 }, { due: "2027-02-12", principal: 1000 }] }), { repayType: "lnf.err.plan" });
  assert.deepEqual(errs({ graceDays: -1 }), { graceDays: "ln.err.min0" });
  assert.deepEqual(errs({}, ctx({ dob: "1950-01-01" })), { tenure: "ln.err.age" });
  assert.deepEqual(errs({}, ctx({ assets: [] })), { collateral: "ln.err.noCollateral" });
  assert.deepEqual(errs({}, ctx({ assets: [], secured: false, category: "corporate", dob: "" })), {});
  const e = N.check(Object.assign({}, r, { purpose: "x", amount: 300000 }), c);
  assert.deepEqual(plain(e.vars.amount), { min: 5000, max: 250000 });
});

test("seed: demo values over the defaults, start date from today", () => {
  const N = ln(), r = N.seed(ctx(), { purpose: "purchase", depositTo: "dealer", startIn: 3 });
  assert.equal(r.purpose, "purchase");
  assert.equal(r.depositTo, "dealer");
  assert.equal(r.startDate, "2026-12-15");
  assert.equal(r.firstDate, "2027-01-15");
  assert.equal(r.startIn, undefined);
});

test("seeded applications: loan details pass their checks; terms unchanged until saved", () => {
  const w = app(), A = w.LOS_APP, N = w.LOS_LOAN;
  ["11281", "11264", "11226", "11257", "11249"].forEach((id) => {
    const v = A.get(id), c = A.loanContext(v), r = A.loanDetails(v);
    const e = plain(N.check(r, c)); delete e.vars;
    assert.deepEqual(e, {}, id);
    assert.equal(N.finance(r), Number(v.lead.amount), id);
  });
  const v = A.get("11281");
  assert.ok(A.loanContext(v).secured && A.loanContext(v).assets.length === 1);
  assert.equal(A.terms(v).amount, Number(v.lead.amount));
  assert.equal(A.terms(v).freq, "monthly");
});

test("terms() follow saved Loan Details; Credit Assessment's terms win (OQ-100)", () => {
  const w = app(), A = w.LOS_APP, N = w.LOS_LOAN;
  const v = A.get("11281"), r = A.loanDetails(v);
  N.store.save("11281", Object.assign({}, r, { amount: 700000, deposit: 100000, tenure: 180, varRate: 0.5 }));
  let t = A.terms(A.get("11281"));
  assert.equal(t.amount, 600000);
  assert.equal(t.tenure, 180);
  assert.equal(t.rate, 9);
  assert.equal(Math.round(t.emi), Math.round(A.emi(600000, 9, 180)));
  N.store.save("11281", Object.assign({}, r, { freq: "fortnightly" }));
  t = A.terms(A.get("11281"));
  assert.equal(t.freq, "fortnightly");
  assert.ok(t.emi < A.emi(Number(v.lead.amount), 8.5, 240), "fortnightly instalment " + t.emi);
  // Credit Assessment's terms (stage data) win
  const v2 = A.get("11264");
  N.store.save("11264", Object.assign({}, A.loanDetails(v2), { amount: 500000 }));
  v2.stageData.creditAssessment = { amount: 650000, tenure: 48, rate: 12 };
  t = A.terms(v2);
  assert.equal(t.amount, 650000);
  assert.equal(t.freq, "monthly");
});
