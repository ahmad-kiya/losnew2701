/* Debt (Existing Loan Details) and Living Expenses: calculations, facility
 * rules, LMS loans, store and the link to the Application Summary / Debt
 * Burden Ratio (js/pages/debt-data.js, js/pages/income-data.js,
 * js/pages/app-data.js) — SF-41…45.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const DB_ONLY = ["js/pages/debt-data.js"];
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js", "js/pages/app-data.js"];
const db = () => load(DB_ONLY).LOS_DEBT;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const TODAY = "2026-12-09";

const good = (o) => Object.assign({ id: 9, institution: "HDFC Bank", account: "A-1", facility: "creditCard", status: "upToDate", opened: "2020-01-01", dpd: 0,
  outstanding: 1000, instalment: 100, freq: "monthly", tenure: "", disbursed: "", firstDate: "", closing: "", lastDate: "", apr: "" }, o);

test("monthly: instalment by repayment frequency", () => {
  const D = db();
  assert.equal(D.monthly(300, "monthly"), 300);
  assert.equal(D.monthly(300, "quarterly"), 100);
  assert.equal(D.monthly(1200, "halfYearly"), 200);
  assert.equal(D.monthly(1000, "yearly"), 83.33);
  assert.equal(D.monthly(250, ""), 250, "no frequency → monthly");
  assert.equal(D.monthly("", "monthly"), 0);
});

test("totals count open facilities only (Open, Up to date, Arrears, Litigation)", () => {
  const D = db();
  ["open", "upToDate", "arrears", "litigation"].forEach((s) => assert.equal(D.isOpen(s), true, s));
  ["closed", "writeOff", "inquiry", ""].forEach((s) => assert.equal(D.isOpen(s), false, s));
  const tt = D.totals([
    { status: "upToDate", outstanding: 1000, instalment: 150, freq: "monthly" },
    { status: "arrears", outstanding: 500.5, instalment: 300, freq: "quarterly" },
    { status: "closed", outstanding: 0, instalment: 400, freq: "monthly" },
    { status: "writeOff", outstanding: 9000, instalment: 500, freq: "monthly" }
  ]);
  assert.deepEqual(plain(tt), { outstanding: 1500.5, instalments: 250, open: 2 });
});

test("affordability: DBR counts debt + proposed EMI; living expenses reduce net income only", () => {
  const D = db();
  const a = D.affordability({ income: 10000, living: 2500, instalments: 1500, emi: 2000 });
  assert.equal(a.dbr, 0.35);
  assert.equal(a.net, 6000);
  assert.equal(D.affordability({ income: 0, instalments: 100 }).dbr, null);
});

test("checkFacility: required fields and the BRD rules", () => {
  const D = db();
  assert.deepEqual(plain(D.checkFacility(good(), [], TODAY)), {});
  const req = D.checkFacility({ id: 1 }, [], TODAY);
  ["institution", "account", "facility", "status", "opened", "dpd"].forEach((k) => assert.equal(req[k], "wiz.required", k));
  assert.equal(D.checkFacility(good({ opened: "2027-01-01" }), [], TODAY).opened, "debt.err.future");
  assert.equal(D.checkFacility(good({ disbursed: "2026-12-10" }), [], TODAY).disbursed, "debt.err.future");
  assert.equal(D.checkFacility(good({ lastDate: "2026-12-31" }), [], TODAY).lastDate, "debt.err.future");
  assert.equal(D.checkFacility(good({ dpd: -1 }), [], TODAY).dpd, "debt.err.min0");
  assert.equal(D.checkFacility(good({ dpd: 1.5 }), [], TODAY).dpd, "debt.err.whole");
  assert.equal(D.checkFacility(good({ outstanding: -5 }), [], TODAY).outstanding, "debt.err.min0");
  assert.equal(D.checkFacility(good({ tenure: 0 }), [], TODAY).tenure, "debt.err.tenure");
  assert.equal(D.checkFacility(good({ disbursed: "2021-05-01", firstDate: "2021-04-30" }), [], TODAY).firstDate, "debt.err.firstPay");
  assert.deepEqual(plain(D.checkFacility(good({ disbursed: "2021-05-01", firstDate: "2021-05-01" }), [], TODAY)), {});
  assert.equal(D.checkFacility(good({ closing: "2020-01-01" }), [], TODAY).closing, "debt.err.closing");
  assert.deepEqual(plain(D.checkFacility(good({ closing: "2030-01-01" }), [], TODAY)), {}, "closing may be in the future");
});

test("checkFacility: Annual Performance Review only for the lender's loans; one record per account", () => {
  const D = db();
  assert.equal(D.OVERLAY.lender, "MFL");
  assert.equal(D.isLender(" mfl "), true);
  assert.equal(D.checkFacility(good({ institution: "MFL" }), [], TODAY).apr, "wiz.required");
  assert.equal(D.checkFacility(good({ institution: "MFL", apr: "pending" }), [], TODAY).apr, undefined);
  assert.equal(D.checkFacility(good(), [], TODAY).apr, undefined);
  const list = [good({ id: 1, account: "a-1", institution: "hdfc bank" })];
  assert.equal(D.checkFacility(good({ id: 2 }), list, TODAY).account, "debt.err.duplicate");
  assert.equal(D.checkFacility(good({ id: 1 }), list, TODAY).account, undefined, "the record itself");
  assert.equal(D.checkFacility(good({ id: 2, institution: "State Bank of India" }), list, TODAY).account, undefined, "other institution");
});

test("fromLms: active, arrears, written-off and closed loans; applications are skipped", () => {
  const D = db();
  const base = { ref: "LN-1", product: "Personal Finance", sanctioned: 2600000, opened: "2022-03-14", tenure: 60, instalment: 53700 };
  const act = D.fromLms(Object.assign({ subProduct: "Motor Vehicle Finance", outstanding: 858030, overdue: 0, status: "disbursed", stage: "Active" }, base), 1);
  assert.equal(act.src, "lms");
  assert.equal(act.institution, "MFL");
  assert.equal(act.facility, "vehicleLoan");
  assert.equal(act.status, "upToDate");
  assert.equal(act.collateral, "vehicle");
  assert.equal(act.firstDate, "2022-04-14");
  assert.equal(act.closing, "2027-03-14");
  assert.equal(act.apr, "completed");
  assert.deepEqual(plain(D.checkFacility(act, [], TODAY)), {}, "an LMS loan passes the rules");
  const arr = D.fromLms(Object.assign({ subProduct: "Home Loan", outstanding: 4000, overdue: 114420, status: "disbursed", stage: "Active" }, base), 2);
  assert.equal(arr.status, "arrears");
  assert.equal(arr.dpd, 29);
  assert.equal(arr.unpaid, 3);
  const wo = D.fromLms(Object.assign({ subProduct: "Unsecured Personal Loan", outstanding: 4000, overdue: 384400, status: "disbursed", stage: "Written Off" }, base), 3);
  assert.equal(wo.status, "writeOff");
  assert.equal(wo.classification, "loss");
  assert.equal(D.fromLms(Object.assign({ subProduct: "Home Loan", status: "closed", closing: "2025-09-01", overdue: 0 }, base), 4).closing, "2025-09-01");
  assert.equal(D.fromLms({ ref: "APP-1", status: "inProcess" }, 5), null);
});

test("seed + store: LMS loans then the demo loans; record per application + customer", () => {
  const win = load(DB_ONLY), D = win.LOS_DEBT;
  const rec = D.seed({ lms: [{ ref: "APP-1", status: "rejected" }, { ref: "LN-1", subProduct: "Home Loan", status: "closed", overdue: 0 }],
    others: [{ institution: "State Bank of India", account: "X", facility: "overdraft", status: "open", opened: "2020-01-01" }] });
  assert.deepEqual(plain(rec.facilities.map((f) => [f.id, f.src, f.institution])), [[1, "lms", "MFL"], [2, "debt", "State Bank of India"]]);
  assert.equal(rec.facilities[1].freq, "monthly");
  win.sessionStorage.setItem("los.leads.version", "v1");
  assert.equal(D.store.get("11281", 0), null);
  D.store.save("11281", 0, rec);
  assert.equal(D.store.get("11281", 0).facilities.length, 2);
  win.sessionStorage.setItem("los.leads.version", "v2");
  assert.equal(D.store.get("11281", 0), null, "dropped with the lead seed");
});

test("income seed adds living expenses; payroll / living split; net uses payroll only", () => {
  const IC = load(["js/pages/income-data.js"]).LOS_INCOME;
  const s = IC.seed({ income: 8400, employment: { nature: "Salaried", employer: "Air India", joining: "2016-03-01" } });
  assert.deepEqual(plain(s.deductions.map((l) => [l.type, l.amount, l.src])), [["household", 1260, "exp"], ["utilities", 340, "exp"], ["transport", 420, "exp"]]);
  s.deductions.push({ id: 4, type: "personalLoan", amount: 300, pct: 100 });
  assert.equal(IC.payroll(s.deductions).length, 1);
  assert.equal(IC.living(s.deductions).length, 3);
  assert.equal(IC.net(s), 6720 + 840 - 300);
  assert.deepEqual(plain(IC.LIVING_TYPES), ["rent", "household", "utilities", "education", "transport", "insurance", "other"]);
});

test("Summary: debt from LMS (by PAN) and other lenders; expenses = living + debt; captured debt changes the figures", () => {
  const win = app();
  const A = win.LOS_APP, D = win.LOS_DEBT;
  const v = A.get("11281");
  const s = A.summary(v);
  const p = s.applicants[0], co = s.applicants[1];
  // Priya: HDFC card 6,000 · Arun (PAN WHVPC4519L = CIF 52207): LMS vehicle loan 32,496
  assert.deepEqual(plain(p.debt.facilities.map((f) => [f.src, f.institution])), [["debt", "HDFC Bank"]]);
  assert.deepEqual(plain(co.debt.facilities.map((f) => [f.src, f.facility, f.status])), [["lms", "vehicleLoan", "upToDate"]]);
  assert.equal(s.debtInstalments, 38496);
  assert.equal(s.debtOutstanding, 94000 + 913624);
  // Living: 23% of each income (seed) → 50,400+13,440+16,800 and 31,200+8,320+10,400
  assert.equal(s.livingExpense, 80640 + 49920);
  assert.equal(s.consideredExpense, 130560 + 38496);
  assert.equal(s.grossExpense, 130560 + 38496);

  // A new quarterly loan for Priya
  const rec = { remarks: "", facilities: p.debt.facilities.concat([{ id: 2, src: "debt", institution: "Axis Bank", account: "Q", facility: "personalLoan", status: "open", opened: "2024-01-01", dpd: 0, outstanding: 240000, instalment: 36000, freq: "quarterly" }]) };
  D.store.save(v.appId, 0, rec);
  const after = A.summary(A.get("11281"));
  assert.equal(after.debtInstalments, 38496 + 12000);
  assert.equal(after.consideredExpense, 130560 + 50496);
});

test("Summary: applications without captured income keep the demo expenses, plus their debt", () => {
  const win = app();
  const A = win.LOS_APP;
  // Companies: demo figures + Axis fleet loan (11,40,000 quarterly) + ICICI overdraft in arrears (18,00,000)
  const s = A.summary(A.get("11264"));
  assert.equal(s.debtInstalments, 380000 + 1800000);
  assert.equal(s.grossExpense, 5280000 + 2180000);
  assert.equal(s.consideredExpense, 5540000 + 2180000);
});
