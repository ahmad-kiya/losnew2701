/* Repayment (§17.3.2), Additional Info — Family (§15.4.5) and Bank Details
 * (§15.4.8) — and References (§15.4.9): calculations, rules, overlay, seed
 * and the link to the Application Summary (js/pages/extra-data.js,
 * js/pages/app-data.js) — SF-68…72.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const strict = require("node:assert/strict");
// Objects built inside the loaded scripts have another realm's prototype:
// compare them as plain data
const assert = Object.assign(Object.create(strict), { deepEqual: (a, b, m) => strict.deepEqual(JSON.parse(JSON.stringify(a)), b, m) });
const { load } = require("./helpers/browser");

const EX_ONLY = ["js/pages/id-data.js", "js/pages/extra-data.js"];
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js", "js/pages/extra-data.js", "js/pages/app-data.js"];
const ex = () => load(EX_ONLY).LOS_EXTRA;
const app = () => load(APP, { document: { body: null } });
const TODAY = "2026-12-12";

const member = (o) => Object.assign({ id: 9, title: "mr", name: "Arun Nair", relationship: "spouse", dob: "1987-11-02", marital: "married", occupation: "salaried",
  livesWith: "yes", dependent: "no", nationality: "indRes", idType: "", idNumber: "" }, o);
const account = (o) => Object.assign({ id: 9, accType: "savings", bank: "SBI", branch: "MUM", account: "1029384756", disburse: "no" }, o);
const ref = (o) => Object.assign({ id: 9, type: "personal", relationship: "friend", name: "Sunita Prasad", cc: "+91", contact: "9879921340", status: "pending", email: "", years: "" }, o);
const dd = (o) => Object.assign({ payer: 0, mode: "directDebit", bank: "SBI", branch: "MUM", accType: "savings", account: "1029384756", mandate: "MND1",
  from: "2027-01-01", to: "2030-01-01", mandateStatus: "pending" }, o);
const pdc = (o) => Object.assign({ payer: 0, mode: "pdc", bank: "AXIS", branch: "AMD", accType: "savings", account: "HF-1045", micr: "088801104",
  count: 24, start: "2027-01-05", received: "2026-12-02", leafFrom: "100001" }, o);

test("age: whole years, birthday not yet reached this year", () => {
  const E = ex();
  assert.equal(E.age("1987-11-02", TODAY), 39);
  assert.equal(E.age("1987-12-13", TODAY), 38);
  assert.equal(E.age("1987-12-12", TODAY), 39);
  assert.equal(E.age("", TODAY), "");
});

test("payroll: surcharge % over the instalment and the amount deducted", () => {
  const E = ex();
  assert.deepEqual(E.payroll(200, 1), { surcharge: 2, total: 202 }, "BRD example: 200 + 1% = 202.00");
  assert.deepEqual(E.payroll(8004.25, 1.5), { surcharge: 120.06, total: 8124.31 });
  assert.deepEqual(E.payroll(500, 0), { surcharge: 0, total: 500 });
});

test("cheque leaf To = From + count − 1 (keeps leading zeros)", () => {
  const E = ex();
  assert.equal(E.leafTo("100001", 18), "100018", "BRD example");
  assert.equal(E.leafTo("000099", 2), "000100");
  assert.equal(E.leafTo("12A", 3), "");
  assert.equal(E.leafTo("100", 0), "");
});

test("PDC schedule: one cheque a month, month ends capped", () => {
  const E = ex();
  const s = E.pdcSchedule({ count: 3, start: "2027-01-31", leafFrom: "100001", amount: 812.4, bank: "Axis Bank", account: "A1" });
  assert.deepEqual(s.map((r) => [r.sr, r.cheque, r.date, r.amount]), [[1, "100001", "2027-01-31", 812.4], [2, "100002", "2027-02-28", 812.4], [3, "100003", "2027-03-31", 812.4]]);
  assert.equal(E.pdcEnd("2027-01-05", 24), "2028-12-05");
  assert.deepEqual(E.pdcSchedule({ count: 0, start: "2027-01-05", leafFrom: "1" }), []);
});

test("bank masters: branch gives the IFSC code (India pack)", () => {
  const E = ex();
  assert.equal(E.region().bankCodeKey, "ex.bsb");
  assert.equal(E.branch("SBI", "MUM").bsb, "SBIN0000300");
  assert.equal(E.branch("SBI", "XXX"), null);
  assert.equal(E.region().ethnicity, null, "India pack: no ethnicity");
});

test("family member: required fields, future DOB, one spouse, optional ID with region format", () => {
  const E = ex();
  assert.deepEqual(E.checkFamily(member(), [], TODAY), {});
  const e = E.checkFamily(member({ name: "", nationality: "", ethnicity: "" }), [], TODAY);
  assert.equal(e.name, "wiz.required");
  assert.equal(e.nationality, "wiz.required");
  assert.equal(e.ethnicity, undefined, "India pack does not ask for ethnicity");
  assert.equal(E.checkFamily(member({ dob: "2027-01-01" }), [], TODAY).dob, "ex.err.future");
  assert.equal(E.checkFamily(member(), [member({ id: 1 })], TODAY).relationship, "ex.err.oneSpouse");
  assert.deepEqual(E.checkFamily(member(), [member({ id: 9 })], TODAY), {}, "itself is not a second spouse");
  assert.equal(E.checkFamily(member({ idType: "PAN" }), [], TODAY).idNumber, "wiz.required");
  assert.equal(E.checkFamily(member({ idNumber: "123" }), [], TODAY).idType, "wiz.required");
  assert.equal(E.checkFamily(member({ idType: "PAN", idNumber: "12-34" }), [], TODAY).idNumber, "id.badFormat");
  assert.equal(E.checkFamily(member({ idType: "AADHAAR", idNumber: "1234-5678" }), [], TODAY).idNumber, "id.digitsOnly");
  assert.equal(E.checkFamily(member({ idType: "PAN", idNumber: "ABCDE12345" }), [], TODAY).idNumber, "id.badFormat");
  assert.deepEqual(E.checkFamily(member({ idType: "PAN", idNumber: "WHVPC4519L" }), [], TODAY), {});
});

test("bank account: format, duplicate, at most one for disbursement", () => {
  const E = ex();
  assert.deepEqual(E.checkAccount(account(), []), {});
  assert.equal(E.checkAccount(account({ account: "12" }), []).account, "ex.err.account");
  assert.equal(E.checkAccount(account({ account: "1029-384756" }), [account({ id: 1, account: "1029384756" })]).account, "ex.err.dupAccount");
  assert.deepEqual(E.checkAccount(account({ bank: "HDFC" }), [account({ id: 1 })]), {}, "same number at another bank");
  assert.equal(E.checkAccount(account({ disburse: "yes" }), [account({ id: 1, account: "555555", disburse: "yes" })]).disburse, "ex.err.oneDisburse");
  assert.deepEqual(E.checkAccount(account({ disburse: "yes" }), [account({ id: 9, disburse: "yes" })]), {}, "updating the same account");
});

test("reference: phone digits 7–10, email, years, duplicate contact", () => {
  const E = ex();
  assert.deepEqual(E.checkReference(ref(), []), {});
  assert.equal(E.checkReference(ref({ contact: "99-213" }), []).contact, "ex.err.phone");
  assert.equal(E.checkReference(ref({ contact: "12345678901" }), []).contact, "ex.err.phone");
  assert.equal(E.checkReference(ref({ email: "x@" }), []).email, "ex.err.email");
  assert.equal(E.checkReference(ref({ years: "120" }), []).years, "ex.err.years");
  assert.equal(E.checkReference(ref(), [ref({ id: 1, name: "Other" })]).contact, "ex.err.dupContact");
  assert.deepEqual(E.checkReference(ref({ cc: "+61" }), [ref({ id: 1 })]), {}, "same number, other country code");
});

test("references needed: 2 active for an individual, 1 for a company (OQ-82)", () => {
  const E = ex();
  assert.deepEqual(E.refsIssue([ref()], "individual"), { key: "ex.ref.needMore", n: 2 });
  assert.equal(E.refsIssue([ref(), ref({ id: 2 })], "individual"), null);
  assert.deepEqual(E.refsIssue([ref(), ref({ id: 2, status: "inactive" })], "individual"), { key: "ex.ref.needMore", n: 2 }, "inactive does not count");
  assert.equal(E.refsIssue([ref()], "corporate"), null);
});

test("repayment: fields per mode", () => {
  const E = ex();
  assert.deepEqual(E.checkRepayment({ payer: 0, mode: "cash" }, {}), {});
  assert.equal(E.checkRepayment({ payer: 0, mode: "" }, {}).mode, "wiz.required");
  // Payroll: the employer needs a payroll MoU (BRD alert)
  assert.equal(E.checkRepayment({ payer: 0, mode: "payroll", employer: "" }, {}).employer, "wiz.required");
  assert.equal(E.checkRepayment({ payer: 0, mode: "payroll", employer: "Vodafone Idea" }, { employer: { mou: false } }).employer, "ex.err.noMou");
  assert.deepEqual(E.checkRepayment({ payer: 0, mode: "payroll", employer: "Air India" }, { employer: { mou: true } }), {});
  // Direct debit
  assert.deepEqual(E.checkRepayment(dd(), { today: TODAY }), {});
  assert.equal(E.checkRepayment(dd({ to: "2027-01-01" }), {}).to, "ex.err.endAfter");
  assert.equal(E.checkRepayment(dd({ mandate: "" }), {}).mandate, "wiz.required");
  // PDC
  assert.deepEqual(E.checkRepayment(pdc(), { today: TODAY, instalments: 60 }), {});
  assert.equal(E.checkRepayment(pdc({ count: 61 }), { instalments: 60 }).count, "ex.err.pdcExceeds");
  assert.equal(E.checkRepayment(pdc({ count: "2.5" }), { instalments: 60 }).count, "ex.err.count");
  assert.equal(E.checkRepayment(pdc({ received: "2026-12-13" }), { today: TODAY }).received, "ex.err.future");
  assert.equal(E.checkRepayment(pdc({ micr: "0888-01" }), { today: TODAY }).micr, "ex.err.micr");
  assert.equal(E.checkRepayment(pdc({ leafFrom: "A1" }), { today: TODAY }).leafFrom, "id.digitsOnly");
});

test("Mark Completed blockers: MFL payroll rule and PDCs still to collect", () => {
  const E = ex();
  assert.deepEqual(E.repaymentIssues({ mode: "cash" }, { subProduct: "UPL" }), [{ key: "ex.err.payrollRequired" }]);
  assert.deepEqual(E.repaymentIssues({ mode: "payroll" }, { subProduct: "UPL" }), []);
  assert.deepEqual(E.repaymentIssues({ mode: "cash" }, { subProduct: "HL" }), []);
  assert.deepEqual(E.repaymentIssues(pdc(), { subProduct: "MVF", instalments: 60 }), [{ key: "ex.pdcRemaining", n: 60, left: 36 }]);
  assert.deepEqual(E.repaymentIssues(pdc({ count: 60 }), { subProduct: "MVF", instalments: 60 }), []);
});

test("seed: records numbered, IFSC from the branch, blanks filled", () => {
  const E = ex();
  const info = E.seedInfo({ family: [{ name: "A" }], banks: [{ bank: "ICICI", branch: "HYD", account: "1" }] });
  assert.equal(info.family[0].id, 1);
  assert.equal(info.family[0].idType, "");
  assert.equal(info.banks[0].bsb, "ICIC0000009");
  assert.equal(info.banks[0].disburse, "no");
  assert.deepEqual(E.seedInfo(null), { family: [], banks: [] });
  assert.equal(E.seedRefs({ refs: [{ name: "B" }] }).refs[0].cc, "+91");
  const r = E.seedRepayment({ mode: "directDebit", bank: "HDFC", branch: "CHE" });
  assert.equal(r.bsb, "HDFC0000082");
  assert.equal(r.payer, 0);
  assert.equal(E.seedRepayment(null).mode, "");
});

test("summary: demo data and saved records reach the application", () => {
  const w = app(), A = w.LOS_APP, E = w.LOS_EXTRA;
  let s = A.summary(A.get("11281"));
  assert.equal(s.repayment.mode, "payroll");
  assert.equal(s.repayment.employer, "Air India");
  assert.equal(s.applicants[0].info.family.length, 3);
  assert.equal(s.applicants[0].info.banks.filter((b) => b.disburse === "yes").length, 1);
  assert.equal(s.applicants[0].refs.length, 2);
  assert.equal(s.applicants[1].refs.length, 1);
  // Every seeded application: valid demo records
  ["11281", "11264", "11201", "11257", "11249", "11238", "11226", "11219"].forEach((id) => {
    const v = A.get(id), sm = A.summary(v);
    assert.ok(sm.repayment.mode, id + " repayment mode");
    sm.applicants.forEach((a, i) => {
      a.info.family.forEach((f) => assert.deepEqual(E.checkFamily(f, a.info.family, TODAY), {}, id + "/" + i + " family " + f.name));
      a.info.banks.forEach((b) => assert.deepEqual(E.checkAccount(b, a.info.banks), {}, id + "/" + i + " bank " + b.account));
      a.refs.forEach((r) => assert.deepEqual(E.checkReference(r, a.refs), {}, id + "/" + i + " ref " + r.name));
    });
  });
  E.store.save("11281", "repayment", Object.assign({}, s.repayment, { mode: "cash" }));
  E.store.save("11281", "refs.1", { refs: [] });
  s = A.summary(A.get("11281"));
  assert.equal(s.repayment.mode, "cash");
  assert.equal(s.applicants[1].refs.length, 0);
});
