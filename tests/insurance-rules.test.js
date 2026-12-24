/* Insurance (§17.2.4): checks, final premium, coverage, expiry alerts, payment
 * totals, the gates, quotes and the feed to LOS_APP.terms() — SF-103…108.
 * Rules: js/pages/insurance-data.js (LOS_INSURANCE). */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/components/loan-calc.js", "js/pages/loan-data.js", "js/pages/charges-data.js", "js/pages/asset-data.js",
  "js/pages/insurance-data.js", "js/pages/app-data.js"];
const ins = () => load(["js/pages/asset-data.js", "js/pages/insurance-data.js"]).LOS_INSURANCE;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const TODAY = "2026-12-13";
const VEH = { type: "vehicle", subType: "passenger", value: 58000, regNo: "GUN126" };
const LAND = { type: "realEstate", subType: "land", value: 210000, title: "NL 4410" };
const pol = (o) => Object.assign({ id: 1, custType: "primary", custName: "Mohammed Rafiq", payMode: "upfront", insType: "general", genType: "comprehensive",
  company: "bajaj", policyNo: "TWR-1", year: "1", coverage: "agency", collateral: "", startDate: "2026-12-01", expiryDate: "2027-11-30", alert: "yes",
  premiumFreq: "annually", premium: 900, sumInsured: 58000, insAmount: 58000, interestNoted: "yes", discount: 0, payStatus: "received", remarks: "" }, o);

test("check: required fields, General-only fields, dates, amounts, duplicate policy", () => {
  const I = ins();
  const errs = (o, list) => plain(I.check(pol(Object.assign({ collateral: "X" }, o)), list || []));
  assert.deepEqual(errs({}), {});
  assert.deepEqual(errs({ policyNo: "", payStatus: "" }), { policyNo: "wiz.required", payStatus: "wiz.required" });
  // General needs General Insurance Type, Coverage Type and Collateral ID; Life does not
  assert.deepEqual(errs({ genType: "", coverage: "", collateral: "" }), { genType: "wiz.required", coverage: "wiz.required", collateral: "wiz.required" });
  assert.deepEqual(errs({ insType: "life", genType: "", coverage: "", collateral: "" }), {});
  assert.deepEqual(errs({ expiryDate: "2026-12-01" }), { expiryDate: "ins.err.expiry" });
  assert.deepEqual(errs({ discount: 901 }), { discount: "ins.err.discount" });
  assert.deepEqual(errs({ discount: -1 }), { discount: "ins.err.min0" });
  assert.deepEqual(errs({ premium: 0 }), { premium: "ins.err.positive" });
  assert.deepEqual(errs({ insAmount: 60000 }), { insAmount: "ins.err.insAmount" });
  assert.deepEqual(errs({ id: 2, policyNo: "twr-1" }, [pol({ id: 1 })]), { policyNo: "ins.err.duplicate" });
  assert.deepEqual(errs({ id: 2, company: "icicilombard" }, [pol({ id: 1 })]), {}, "same number at another insurer");
  assert.deepEqual(errs({ id: 1 }, [pol({ id: 1 })]), {}, "the record itself");
  assert.equal(I.finalPremium({ premium: 8060, discount: 250 }), 7810);
  assert.equal(I.expiryFor("2026-08-01", 1), "2027-07-31");
});

test("needsCover: secured sub products, vehicles and buildings (not land or liens)", () => {
  const I = ins();
  assert.equal(I.needsCover("MVF", VEH), true);
  assert.equal(I.needsCover("HL", { type: "realEstate", subType: "residential" }), true);
  assert.equal(I.needsCover("LL", LAND), false);
  assert.equal(I.needsCover("MVF", { type: "lien", subType: "termDeposit" }), false);
  assert.equal(I.needsCover("UPL", VEH), false);
});

test("coverage: covered, under-insured, expiring, expired, none, not required", () => {
  const I = ins(), AS = load(["js/pages/asset-data.js"]).LOS_ASSET;
  const key = AS.key(VEH), ctx = { subProduct: "MVF", assets: [VEH] };
  const st = (list) => I.coverage(list, ctx, TODAY)[0].status;
  assert.equal(st([]), "none");
  assert.equal(st([pol({ collateral: key })]), "covered");
  assert.equal(st([pol({ collateral: key, sumInsured: 40000, insAmount: 40000 })]), "underInsured");
  assert.equal(st([pol({ collateral: key, startDate: "2026-01-02", expiryDate: "2027-01-01" })]), "expiring");
  assert.equal(st([pol({ collateral: key, startDate: "2025-01-01", expiryDate: "2026-12-01" })]), "expired");
  assert.equal(st([pol({ collateral: key, insType: "life" })]), "none", "Life cover does not cover the collateral");
  // the longest-running policy counts
  assert.equal(st([pol({ id: 1, collateral: key, startDate: "2025-01-01", expiryDate: "2026-12-01" }), pol({ id: 2, policyNo: "TWR-2", collateral: key })]), "covered");
  assert.equal(I.coverage([], { subProduct: "LL", assets: [LAND] }, TODAY)[0].status, "notRequired");
  assert.equal(I.coverage([pol({ collateral: key, startDate: "2026-01-02", expiryDate: "2027-01-01" })], ctx, TODAY)[0].days, 19);
});

test("alerts: only Expiry Alert = Yes, within 30 days or expired", () => {
  const I = ins();
  const list = [pol({ id: 1, expiryDate: "2027-01-01" }), pol({ id: 2, expiryDate: "2027-01-01", alert: "no" }), pol({ id: 3, expiryDate: "2027-06-01" }), pol({ id: 4, expiryDate: "2026-12-10" })];
  assert.deepEqual(plain(I.alerts(list, TODAY).map((a) => [a.policy.id, a.days])), [[1, 19], [4, -3]]);
});

test("totals: by mode, Upfront pending, monthly recovery (not Amortized)", () => {
  const I = ins();
  const t = I.totals([
    pol({ id: 1, payMode: "upfront", payStatus: "pending", premium: 1000, discount: 100 }),
    pol({ id: 2, payMode: "deduct", premium: 500 }),
    pol({ id: 3, payMode: "amortized", premium: 80, premiumFreq: "monthly" }),
    pol({ id: 4, payMode: "upfront", premium: 75, premiumFreq: "monthly", payStatus: "received" })
  ]);
  assert.deepEqual(plain(t), { count: 4, premium: 1555, upfront: 975, deduct: 500, amortize: 80, upfrontPending: 900, recovery: 75, annual: 900 + 500 + 960 + 900 });
});

test("gates: offering needs a policy and no Upfront pending; disbursement also the cover", () => {
  const I = ins(), AS = load(["js/pages/asset-data.js"]).LOS_ASSET;
  const ctx = { subProduct: "MVF", assets: [VEH] }, key = AS.key(VEH);
  assert.deepEqual(plain(I.offeringIssues([])), ["ins.err.noPolicy"]);
  assert.deepEqual(plain(I.offeringIssues([pol({ payStatus: "pending" })])), ["ins.err.upfrontPending"]);
  assert.deepEqual(plain(I.offeringIssues([pol({ payMode: "deduct", payStatus: "pending" })])), []);
  assert.deepEqual(plain(I.disbursementIssues([pol({ insType: "life" })], ctx, TODAY)), ["ins.err.notCovered"]);
  assert.deepEqual(plain(I.disbursementIssues([pol({ collateral: key })], ctx, TODAY)), []);
  assert.deepEqual(plain(I.disbursementIssues([pol({ collateral: key, startDate: "2025-01-01", expiryDate: "2026-12-01" })], ctx, TODAY)), ["ins.err.notCovered"]);
  // under-insured or expiring still lets it through (warning only)
  assert.deepEqual(plain(I.disbursementIssues([pol({ collateral: key, sumInsured: 40000, insAmount: 40000 })], ctx, TODAY)), []);
});

test("quote: insurers offering the cover, minimum premium, third party, term, cheapest", () => {
  const I = ins();
  const gen = I.quote({ insType: "general", genType: "comprehensive", coverage: "agency", year: "2", premiumFreq: "quarterly", sumInsured: 2320000 }, TODAY);
  assert.deepEqual(plain(gen.map((q) => q.insurer)), ["hdfcergo", "icicilombard", "bajaj"]);
  const sun = gen.find((q) => q.insurer === "icicilombard");
  assert.equal(sun.annual, 30160);
  assert.equal(sun.premium, 7540);
  assert.equal(sun.total, 60320);
  assert.equal(sun.validUntil, "2027-01-12");
  assert.equal(gen.filter((q) => q.cheapest).length, 1);
  assert.ok(gen.find((q) => q.cheapest).annual === Math.min(...gen.map((q) => q.annual)));
  // Third Party is cheaper; the minimum premium applies on small sums
  const tp = I.quote({ insType: "general", genType: "comprehensive", coverage: "thirdParty", year: "1", premiumFreq: "annually", sumInsured: 2320000 }, TODAY);
  assert.ok(tp.find((q) => q.insurer === "icicilombard").annual < sun.annual);
  assert.equal(I.quote({ insType: "life", year: "1", premiumFreq: "annually", sumInsured: 40000 }, TODAY).find((q) => q.insurer === "hdfcergo").annual, 6000);
  // Life & General: only insurers that write both
  assert.deepEqual(plain(I.quote({ insType: "lifeGeneral", genType: "comprehensive", coverage: "agency", year: "1", premiumFreq: "annually", sumInsured: 4000000 }, TODAY).map((q) => q.insurer)), ["hdfcergo"]);
  assert.equal(I.quoteStatus({ status: "open", validUntil: "2026-12-01" }, TODAY), "expired");
  assert.equal(I.quoteStatus({ status: "selected", validUntil: "2026-12-01" }, TODAY), "selected");
  assert.deepEqual(plain(I.checkQuoteInput({ custType: "primary", custName: "A", insType: "general", year: "1", premiumFreq: "annually", sumInsured: 0 })),
    { genType: "wiz.required", coverage: "wiz.required", collateral: "wiz.required", sumInsured: "ins.err.positive" });
});

test("fromQuote: a policy that only lacks its number", () => {
  const I = ins();
  const input = { custType: "primary", custName: "Mohammed Rafiq", insType: "general", genType: "comprehensive", coverage: "agency", collateral: "GUN126", year: "1", premiumFreq: "annually", sumInsured: 2320000 };
  const q = I.quote(input, TODAY)[1];
  const r = Object.assign({ id: 9 }, I.fromQuote(q, input, TODAY));
  assert.equal(r.company, q.insurer);
  assert.equal(r.premium, q.premium);
  assert.equal(r.expiryDate, "2027-12-12");
  assert.deepEqual(plain(I.check(r, [])), { policyNo: "wiz.required" });
});

test("seeds and the terms feed (11201 pending Upfront, 11226 expiring, 11238 life + quotes)", () => {
  const w = app(), A = w.LOS_APP, I = w.LOS_INSURANCE;
  const v1 = A.get("11201"), r1 = A.insurance(v1);
  assert.equal(r1.policies.length, 1);
  assert.deepEqual(plain(I.offeringIssues(r1.policies)), ["ins.err.upfrontPending"]);
  assert.equal(A.terms(v1).insurance.upfrontPending, 312400);
  const v2 = A.get("11226"), r2 = A.insurance(v2);
  const c2 = I.coverage(r2.policies, A.insuranceContext(v2));
  assert.equal(c2[0].status, "expiring");
  assert.deepEqual(plain(I.disbursementIssues(r2.policies, A.insuranceContext(v2))), []);
  assert.equal(I.alerts(r2.policies).length, 1);
  const v3 = A.get("11238"), r3 = A.insurance(v3);
  assert.equal(r3.policies[0].insType, "life");
  assert.equal(r3.quotes.length, 1);
  assert.equal(r3.quotes[0].quotes.find((q) => q.status === "selected").insurer, "hdfcergo");
  assert.equal(A.terms(v3).insurance.recovery, 3000);
  for (const r of [r1, r2, r3]) r.policies.forEach((p) => assert.deepEqual(plain(I.check(p, r.policies)), {}, p.policyNo));
  // Deduct premiums come off the net disbursal
  I.store.save("11226", { policies: r2.policies.map((p) => Object.assign({}, p, { payMode: "deduct" })), quotes: [] });
  const tm = A.terms(v2);
  assert.equal(tm.net, Math.max(tm.amount - tm.charges.deduct - 35960, 0));
  // Data Verification lists Insurance Info
  assert.ok(A.verifyForms(A.get("11257")).some((f) => f.id === "insurance"));
});
