// Policy Review (SF-109…116): bureau, affordability, scores, policy rules and exceptions
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const bureau = () => load(["js/pages/bureau-data.js"]).LOS_BUREAU;
const afford = () => load(["js/pages/afford-data.js"]).LOS_AFFORD;
const score = () => load(["js/pages/score-data.js"]).LOS_SCORE;
const policy = () => load(["js/pages/policy-data.js"]).LOS_POLICY;
const plain = (x) => JSON.parse(JSON.stringify(x));

const FACTS = {
  category: "individual", subProduct: "HL", age: 40, ageAtMaturity: 60, idr: 0.3, nws: 16000, serviceable: true, maxIdr: 45, minNws: null,
  secured: true, coverage: 1.4, minCover: 1.3, ltv: 0.7, exposure: 12000000, yearsEmployed: 6, idExpired: false, blacklisted: false,
  bureauFetched: true, bureauScore: 760, writtenOff: 0, worstDpd: 0, existingCustomer: true, nationality: "indRes", source: "direct"
};

test("bureau: grade bands, mock fetch from facilities, write-off lowers the score, totals", () => {
  const B = bureau();
  assert.deepEqual([B.grade(760), B.grade(700), B.grade(650), B.grade(600), B.grade(null)], ["A", "B", "C", "D", ""]);
  const r = B.fetch({ score: 742, ref: "11249", facilities: [
    { institution: "ICICI Bank", facility: "creditCard", status: "upToDate", outstanding: 1200, limit: 3000, instalment: 150, freq: "monthly", dpd: 0 },
    { institution: "State Bank of India", facility: "personalLoan", status: "arrears", outstanding: 4000, limit: 8000, instalment: 900, freq: "quarterly", dpd: 45, overdue: 600 },
    { institution: "X", facility: "personalLoan", status: "inquiry", outstanding: 0 }],
    extra: [{ lender: "Courts", product: "hirePurchase", financed: 2500, instalment: 0, collateral: "unsecured", balance: 1900, status: "writtenOff", dpd: 180 }] }, "2026-12-13");
  assert.equal(r.lines.length, 3);
  assert.equal(r.lines[1].instalment, 300);
  assert.equal(r.score, 560);
  assert.equal(r.grade, "D");
  assert.equal(r.ref, "CIBIL-11249-20261213");
  const tt = B.totals(r);
  assert.deepEqual(plain(tt), { open: 2, exposure: 5200, instalments: 450, overdue: 600, worstDpd: 180, writtenOff: 1, arrears: 1 });
});

test("bureau: line checks", () => {
  const B = bureau();
  assert.deepEqual(Object.keys(B.check({}, [])).sort(), ["balance", "financed", "lender", "product", "status"]);
  assert.equal(B.check({ lender: "A", product: "personalLoan", financed: 100, balance: 50, status: "current", dpd: 1.5 }).dpd, "bur.err.dpd");
  assert.equal(B.check({ lender: "A", product: "personalLoan", financed: 100, balance: 50, status: "closed" }).balance, "bur.err.closedBalance");
  assert.equal(B.check({ lender: "A", product: "personalLoan", financed: -1, balance: 0, status: "current" }).financed, "bur.err.amount");
});

test("affordability: BRD example — Surplus Available 1,249.67 gives NWS 288.39", () => {
  const F = afford();
  const lines = F.prefill({ salary: 3066.67, otherIncome: 0 });
  lines.groceries = 1245; lines.rent = 0; // outgoings 1,245 → surplus 1,821.67
  const r = F.calc(lines, 572);
  assert.equal(r.surplus, 1821.67);
  assert.equal(r.available, 1249.67);
  assert.equal(r.nws, 288.39);
  assert.equal(Math.round(r.idr * 100), 19);
  assert.equal(r.serviceable, true);
  assert.equal(r.nwsOk, null, "India pack: no weekly-surplus test");
});

test("affordability: prefill maps living types and debts; IDR / NWS limits; stress scenarios", () => {
  const F = afford();
  const l = F.prefill({ salary: 4000, spouseSalary: 1000, living: [{ type: "household", amount: 600 }, { type: "utilities", amount: 100 }, { type: "other", amount: 50 }],
    debts: [{ facility: "creditCard", limit: 2000 }, { facility: "homeLoan", instalment: 900 }, { facility: "personalLoan", instalment: 300, own: true }, { facility: "vehicleLoan", instalment: 200 }, { facility: "personalLoan", instalment: 99, open: false }] });
  assert.equal(l.groceries, 600); assert.equal(l.electricity, 100); assert.equal(l.housekeeping, 50);
  assert.equal(l.creditCard, 100); assert.equal(l.homeLoan, 900); assert.equal(l.lenderLoans, 300); assert.equal(l.hirePurchase, 200);
  const r = F.calc(l, 1000);
  assert.equal(r.income, 5000);
  assert.equal(r.commitments, 1500);
  assert.equal(r.idr, 0.5);
  assert.equal(r.idrOk, false);          // India FOIR limit 45 % (sample)
  assert.equal(r.serviceable, false);
  const s = F.calc(l, 0, { income: -10, expense: 20 });
  assert.equal(s.income, 4500);
  assert.equal(s.living, 900);
  assert.equal(Object.keys(F.check({ lines: { salary: "", spouseSalary: 0, otherIncome: 0, rent: -1 } })).sort().join(), "rent,salary");
});

test("score card: weights, bands, missing values and ratings; UPL weights", () => {
  const S = score();
  const c = S.card(FACTS);
  assert.equal(c.rows.reduce((s, r) => s + r.weight, 0), 100);
  // idr .3 → 100, nws 16,000 → 100, 760 → 100, dpd 0 → 100, 6y → 100, age 40 → 100, ltv .7 → 70, existing → 100
  assert.equal(c.total, 95.5);
  assert.equal(c.rating, "low");
  const weak = S.card(Object.assign({}, FACTS, { idr: 0.48, nws: 4000, bureauScore: null, worstDpd: 60, yearsEmployed: 0.5, ltv: 1.1, existingCustomer: false }));
  assert.equal(weak.rows.find((r) => r.code === "bureauScore").value, null);
  assert.equal(weak.rating, "high");
  assert.equal(S.card(Object.assign({}, FACTS, { subProduct: "UPL" })).rows.some((r) => r.code === "ltv"), false);
  assert.deepEqual([S.RATING_OF(70), S.RATING_OF(50), S.RATING_OF(49.9)], ["low", "medium", "high"]);
});

test("customer risk rating and the corporate scoresheet", () => {
  const S = score();
  assert.equal(S.risk(FACTS).rating, "low");
  assert.equal(S.risk({ category: "corporate", entity: "trust", nationality: "other", secured: false, source: "socialMedia" }).rating, "high");
  const ans = { arrears: "current", over90: "no", limitReduction: "met", overdue15: "no", losses: "l1", creditors: "none", taxes: "no", relationship: "y3to6", experience: "y6to10", trend: "stable" };
  const r = S.corporate(ans, 10000, 5000);
  assert.equal(S.CORP_MAX, 26);
  assert.equal(r.total, 22);
  assert.equal(r.rating, 7);
  assert.equal(r.indicator, "A");
  assert.equal(r.ratio, 2);
  assert.equal(S.corporate({ arrears: "current" }, 0, 0).rating, null);
  assert.deepEqual(Object.keys(S.checkCorp({}, "", 0)).length, 12);
  assert.equal(S.checkCorp(ans, 100, 0).exposure, "cs.err.exposure");
});

test("policy: every rule passes on good facts; NA where not applicable", () => {
  const P = policy();
  const res = P.evaluate(FACTS);
  assert.equal(res.length, P.RULES.length);
  assert.ok(res.every((r) => r.status === "pass"), JSON.stringify(res.filter((r) => r.status !== "pass")));
  const corp = P.evaluate(Object.assign({}, FACTS, { category: "corporate", yearsEmployed: null, bureauFetched: false, bureauScore: null, secured: false, serviceable: null }));
  const na = corp.filter((r) => r.status === "na").map((r) => r.code).sort().join();
  assert.equal(na, "P01,P02,P04,P05,P07,P10,P11,P12");
});

test("policy: run, deviate, overall, knock-outs and exceptions", () => {
  const P = policy();
  let rec = P.run(null, Object.assign({}, FACTS, { ageAtMaturity: 71, yearsEmployed: 0.5 }), "Sara Ahmed", "2026-12-13");
  assert.equal(P.overall(rec), "reject");
  assert.equal(P.knockOuts(rec).length, 0);
  assert.equal(P.deviate(rec, ["P01"], " ", "Sara Ahmed", "2026-12-13"), "pol.err.reason");
  assert.equal(P.deviate(rec, ["P10"], "x", "Sara Ahmed", "2026-12-13"), "pol.err.notFailed");
  assert.equal(P.deviate(rec, ["P01", "P07"], "Guarantor in place", "Sara Ahmed", "2026-12-13", { custName: "A" }), "");
  assert.equal(P.overall(rec), "approve");
  assert.deepEqual(plain(P.rows(rec).filter((r) => r.status === "failDeviated").map((r) => r.code)), ["P01", "P07"]);
  assert.equal(rec.exceptions.length, 2);
  assert.equal(P.blocking(rec), "pol.err.pending");
  assert.equal(P.deviated(rec), true);
  assert.equal(P.deviationsField(rec), "pending");
  // Decide: Rejected / Waived need remarks; a user below the level is flagged
  assert.deepEqual(plain(P.decide(rec, 1, "rejected", "", "John Mathew", "2026-12-14")), { decisionRemarks: "pol.err.decisionRemarks" });
  P.decide(rec, 1, "approved", "", "John Mathew", "2026-12-14");
  P.decide(rec, 2, "waived", "Long service elsewhere", "Meera Iyer", "2026-12-14");
  assert.equal(rec.exceptions[0].belowLevel, false);
  assert.equal(rec.exceptions[1].belowLevel, true);
  assert.equal(P.blocking(rec), "");
  assert.equal(P.deviationsField(rec), "approved");
  // Re-run after the data is corrected: the deviation and an open exception go
  P.decide(rec, 2, "pending", "", "John Mathew", "2026-12-14");
  rec = P.run(rec, Object.assign({}, FACTS, { ageAtMaturity: 71 }), "Sara Ahmed", "2026-12-15");
  assert.deepEqual(plain(Object.keys(rec.deviations)), ["P01"]);
  assert.equal(rec.exceptions.length, 1);
  // Knock-out: cannot be deviated, blocks
  rec = P.run(rec, Object.assign({}, FACTS, { writtenOff: 1 }), "Sara Ahmed", "2026-12-15");
  assert.equal(P.knockOuts(rec)[0].code, "P11");
  assert.equal(P.deviate(rec, ["P11"], "x", "Sara Ahmed", "2026-12-15"), "pol.err.knockOut");
  assert.equal(P.blocking(rec), "pol.err.knockOutBlock");
});

test("policy: High score raises one exception; manual exceptions; seed", () => {
  const P = policy();
  const rec = P.blank();
  P.raiseScore(rec, "high", "John Mathew", "2026-12-13", { custName: "A" });
  P.raiseScore(rec, "high", "John Mathew", "2026-12-13", { custName: "A" });
  assert.equal(rec.exceptions.length, 1);
  assert.equal(rec.exceptions[0].level, "L2");
  P.raiseScore(rec, "medium", "John Mathew", "2026-12-13");
  assert.equal(rec.exceptions.length, 0);
  assert.deepEqual(Object.keys(plain(P.addException(rec, {}, "x", "d"))).sort(), ["code", "custName", "custType", "policyType", "remarks"]);
  assert.deepEqual(plain(P.addException(rec, { custType: "primary", custName: "A", policyType: "internal", code: "P06", remarks: "Group limit" }, "x", "d")), {});
  assert.equal(rec.exceptions[0].level, "L3B");
  assert.equal(P.addException(rec, { custType: "primary", custName: "A", policyType: "internal", code: "P06", remarks: "again" }, "x", "d").code, "pol.err.duplicate");
  const s = P.seed({ facts: Object.assign({}, FACTS, { exposure: 36000000 }), at: "2026-12-01", by: "Sara Ahmed", custName: "B", statuses: { P06: "pending" } });
  assert.equal(s.exceptions[0].code, "P06");
  assert.equal(s.exceptions[0].status, "pending");
  assert.equal(P.overall(s), "approve");
});

/* ---- glue with the seeded applications (app-data.js) ---- */
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/components/loan-calc.js", "js/pages/loan-data.js", "js/pages/charges-data.js", "js/pages/asset-data.js",
  "js/pages/insurance-data.js", "js/pages/bureau-data.js", "js/pages/afford-data.js", "js/pages/score-data.js", "js/pages/policy-data.js",
  "js/pages/app-data.js"];
const app = () => load(APP, { document: { body: null } });

test("seeded applications: 11249 knock-out after fetch, 11281 deviable IDR, 11264 pending, 11201 approved", () => {
  const w = app(), A = w.LOS_APP, B = w.LOS_BUREAU, P = w.LOS_POLICY;
  // 11249 (Preliminary): not fetched yet; the fetch brings the write-off, which is a knock-out
  const v49 = A.get("11249");
  assert.equal(A.bureau(v49, 0).fetchedAt, "");
  B.store.save("11249", 0, B.fetch(A.bureauSource(v49, 0), "2026-12-13"));
  const r49 = P.run(P.blank(), A.creditFacts(v49), "Sara Ahmed", "2026-12-13");
  assert.ok(plain(P.knockOuts(r49)).some((r) => r.code === "P11"));
  assert.equal(P.blocking(r49), "pol.err.knockOutBlock");
  // 11281 (Preliminary): with the co-applicant's income the IDR is above 45 % but below the 50 % cap
  const f81 = A.creditFacts(A.get("11281"));
  assert.ok(f81.idr > 0.45 && f81.idr < 0.5, "idr " + f81.idr);
  const r81 = P.run(P.blank(), f81, "Sara Ahmed", "2026-12-13");
  assert.equal(P.knockOuts(r81).length, 0);
  assert.ok(plain(P.rows(r81)).some((r) => r.code === "P04" && r.status === "fail"));
  // 11264 (Credit Assessment, corporate): a manual exception is pending, so Submit is blocked
  const p64 = A.policy(A.get("11264"));
  assert.equal(P.blocking(p64), "pol.err.pending");
  const c64 = A.score(A.get("11264")).corp;
  assert.equal(w.LOS_SCORE.corporate(c64.answers, c64.securities, c64.exposure).rating, 7);
  // 11201 (Offering): its deviation was approved at Credit Assessment
  const p01 = A.policy(A.get("11201"));
  assert.equal(P.blocking(p01), "");
  assert.equal(P.deviationsField(p01), "approved");
  // 11238 (Pre-Disbursement): clean, Deviations None
  assert.equal(P.deviationsField(A.policy(A.get("11238"))), "none");
});
