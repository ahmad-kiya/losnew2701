/* Offering (§17.2.2, §17.2.3): offer figures and checks, deposit, payment
 * statuses, Create Customer / Account, the stage gate, Loan Kit, seed, Appeal
 * and the feed from LOS_APP — SF-117…122.
 * Rules: js/pages/offer-data.js (LOS_OFFER). */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/components/loan-calc.js", "js/pages/loan-data.js", "js/pages/charges-data.js", "js/pages/asset-data.js",
  "js/pages/insurance-data.js", "js/pages/offer-data.js", "js/pages/app-data.js"];
const off = () => load(["js/pages/offer-data.js"]).LOS_OFFER;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const TODAY = "2026-12-13";
const PAID = { deposit: "received", charges: "received", insurance: "na" };

test("figures: total interest and exposure from the instalment (OQ-123)", () => {
  const O = off();
  const f = O.figures({ amount: 120000, tenure: 18, emi: 8004.25, freq: "monthly" });
  assert.equal(f.n, 18);
  assert.equal(f.interest, 24076.5);
  assert.equal(f.exposure, 144076.5);
  assert.equal(O.figures({ amount: 52000, tenure: 12, emi: 1000, freq: "fortnightly" }).n, 26);
  assert.equal(O.figures({ amount: 0, tenure: 0, emi: 0 }).interest, 0);
});

test("offer check: decision, date not in the future, comments for decline / appeal", () => {
  const O = off();
  assert.deepEqual(plain(O.check({}, TODAY)), { decision: "wiz.required", date: "wiz.required" });
  assert.equal(O.check({ decision: "accepted", date: "2026-12-14" }, TODAY).date, "off.err.future");
  assert.deepEqual(plain(O.check({ decision: "accepted", date: TODAY }, TODAY)), {});
  assert.equal(O.check({ decision: "declined", date: TODAY }, TODAY).comments, "off.err.comments");
  assert.equal(O.check({ decision: "appeal", date: TODAY, comments: " " }, TODAY).comments, "off.err.comments");
  assert.deepEqual(plain(O.check({ decision: "appeal", date: TODAY, comments: "Rate too high" }, TODAY)), {});
});

test("deposit: Not Applicable without a deposit; receipt rules; dealer receipt", () => {
  const O = off();
  assert.equal(O.depositStatus({ amount: 0, status: "pending" }), "na");
  assert.equal(O.depositStatus({ amount: 5000, status: "" }), "pending");
  assert.equal(O.depositStatus({ amount: 5000, status: "received" }), "received");
  assert.deepEqual(plain(O.checkDeposit({ amount: 0 }, TODAY)), {});
  assert.equal(O.checkDeposit({ amount: 5000, status: "" }, TODAY).status, "wiz.required");
  assert.equal(O.checkDeposit({ amount: 5000, status: "na" }, TODAY).status, "dp.err.na");
  assert.deepEqual(plain(O.checkDeposit({ amount: 5000, status: "received", paidTo: "dealer" }, TODAY)),
    { receiptDate: "wiz.required", receiptNo: "wiz.required", receiptFile: "dp.err.receipt" });
  assert.equal(O.checkDeposit({ amount: 5000, status: "received", paidTo: "mfl", receiptDate: "2026-12-20", receiptNo: "R1" }, TODAY).receiptDate, "off.err.future");
  assert.deepEqual(plain(O.checkDeposit({ amount: 5000, status: "received", paidTo: "mfl", receiptDate: TODAY, receiptNo: "R1" }, TODAY)), {});
  assert.deepEqual(plain(O.checkDeposit({ amount: 5000, status: "pending" }, TODAY)), {});
});

test("payments: statuses and the acceptance issues", () => {
  const O = off();
  const p = O.payments({ deposit: { amount: 9000, status: "pending" }, charges: { upfront: 500, upfrontUnpaid: 500 }, insurance: { count: 0 } });
  assert.deepEqual(plain(p), { deposit: "pending", charges: "pending", insurance: "pending" });
  assert.deepEqual(plain(O.acceptIssues(p)), ["off.err.depositPending", "off.err.chargesPending", "off.err.insurancePending"]);
  const q = O.payments({ deposit: { amount: 0 }, charges: { upfront: 0 }, insurance: { count: 1, upfront: 300, upfrontPending: 0 } });
  assert.deepEqual(plain(q), { deposit: "na", charges: "na", insurance: "received" });
  assert.equal(O.payments({ insurance: { count: 2, upfront: 0 } }).insurance, "na");
  assert.deepEqual(plain(O.acceptIssues(q)), []);
});

test("create customer / account: enabled after acceptance and payments; existing CIF kept", () => {
  const O = off();
  assert.equal(O.canCreate({ decision: "accepted" }, PAID), true);
  assert.equal(O.canCreate({ decision: "declined" }, PAID), false);
  assert.equal(O.canCreate({ decision: "accepted" }, Object.assign({}, PAID, { charges: "pending" })), false);
  const r = O.create({ decision: "accepted", date: TODAY }, { appId: "11201", year: 2026 }, new Date(2026, 11, 13, 10));
  assert.equal(r.account, "LN-2026-011201");
  assert.equal(r.cif, "CIF911201");
  assert.equal(r.cifExisting, false);
  assert.deepEqual(plain(r.interfaces.map((i) => i.code)), ["customer", "account", "schedule"]);
  assert.ok(r.interfaces.every((i) => i.status === "success"));
  assert.equal(O.canCreate(r, PAID), false);                 // already created
  const e = O.create({ decision: "accepted" }, { appId: "5", year: 2027, cif: "CIF100245" });
  assert.equal(e.cif, "CIF100245");
  assert.equal(e.cifExisting, true);
  assert.match(e.interfaces[0].request, /^GET/);
});

test("stage gate and outcome", () => {
  const O = off();
  assert.equal(O.submitIssue({ decision: "" }, PAID), "off.err.noDecision");
  assert.equal(O.submitIssue({ decision: "declined" }, { deposit: "pending" }), "");
  assert.equal(O.submitIssue({ decision: "accepted" }, Object.assign({}, PAID, { deposit: "pending" })), "off.err.depositPending");
  assert.equal(O.submitIssue({ decision: "accepted" }, PAID), "off.err.noAccount");
  assert.equal(O.submitIssue({ decision: "accepted", account: "LN-1" }, PAID), "");
  assert.equal(O.outcome({ decision: "declined" }), "decline");
  assert.equal(O.outcome({ decision: "appeal" }), "appeal");
  assert.equal(O.outcome({ decision: "accepted" }), "submit");
});

test("loan kit: documents by security / insurance; send needs an e-mail", () => {
  const O = off();
  assert.deepEqual(plain(O.kit({}).map((d) => d.code)), ["offerLetter", "kfs", "agreement", "schedule", "ddMandate"]);
  const all = O.kit({ secured: true, insured: true });
  assert.equal(all.length, 7);
  assert.deepEqual(plain(all.map((d) => d.sr)), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(O.send({ sent: {} }, "kfs", "", TODAY).error, "kit.err.noEmail");
  const s = O.send({ sent: {} }, "kfs", "a@b.com", TODAY);
  assert.deepEqual(plain(s.rec.sent.kfs), { on: TODAY, to: "a@b.com" });
});

test("seed: empty before acceptance; accepted at Post Acceptance; account once past Offering", () => {
  const O = off();
  assert.equal(O.seed({ appId: "1", past: false, accepted: false }).offer.decision, "");
  const a = O.seed({ appId: "11201", year: 2026, accepted: true, date: "2026-12-12", deposit: 45000, depositTo: "dealer" });
  assert.equal(a.offer.decision, "accepted");
  assert.equal(a.offer.account, "");
  assert.equal(a.deposit.status, "received");
  assert.ok(a.deposit.receiptFile);
  const p = O.seed({ appId: "11226", year: 2026, past: true, date: "2026-12-01", deposit: 0, account: "LN-2026-011226", email: "x@y.com" });
  assert.equal(p.offer.account, "LN-2026-011226");
  assert.equal(p.deposit.status, "");
  assert.ok(p.kit.sent.offerLetter);
});

test("LOS_APP: offer record, payments from charges / insurance / deposit, Appeal back to Credit Assessment", () => {
  const w = app(), A = w.LOS_APP;
  const v = A.get("11201");
  const rec = A.offer(v);
  assert.equal(rec.offer.decision, "accepted");               // 11201 is at Post Acceptance
  assert.equal(A.offerPayments(v).charges, "pending");        // processing fee unpaid (SF-93)
  const past = A.all().filter((x) => x.stageIndex > 3)[0];
  assert.ok(A.offer(past).offer.account);
  // A fresh Offering application: no decision yet
  const at = A.all().filter((x) => x.stageIndex === 3 && (x.lead.activity || 0) === 0 && x.open)[0];
  if (at) {
    assert.equal(A.offer(at).offer.decision, "");
    const after = A.workflow.appeal(at.appId, "Appeal: rate too high");
    assert.equal(after.stage.id, "creditAssessment");
    assert.equal(after.lead.returnedFrom, "Offering");
    assert.equal(after.lead.history.slice(-1)[0].appeal, true);
  }
});
