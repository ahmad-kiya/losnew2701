/* Employment & Income: calculations, field rules, store and the link to the
 * Application Summary / Debt Burden Ratio (js/pages/income-data.js,
 * js/pages/app-data.js) — SF-24…28.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const IC_ONLY = ["js/pages/income-data.js"];
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/app-data.js"];
const ic = () => load(IC_ONLY).LOS_INCOME;
const app = () => load(APP, { document: { body: null } });
// Values from the browser sandbox (other realm) → plain values for deepEqual
const plain = (x) => JSON.parse(JSON.stringify(x));

test("considered amount = amount × % / 100, rounded to 2 decimals", () => {
  const IC = ic();
  assert.equal(IC.considered(1000, 100), 1000);
  assert.equal(IC.considered(1000, 50), 500);
  assert.equal(IC.considered(333.33, 33.33), 111.1);
  assert.equal(IC.considered(1000, 0), 0);
  assert.equal(IC.considered("", 100), 0);
});

test("totals add gross and considered amounts; net = income − deductions (considered)", () => {
  const IC = ic();
  const incomes = [{ amount: 6720, pct: 100 }, { amount: 1680, pct: 50 }];
  assert.deepEqual({ ...IC.totals(incomes) }, { gross: 8400, considered: 7560 });
  assert.deepEqual({ ...IC.totals([]) }, { gross: 0, considered: 0 });
  const rec = { incomes, deductions: [{ amount: 400, pct: 100 }, { amount: 200, pct: 50 }] };
  assert.equal(IC.net(rec), 7560 - 500);
});

test("line rules: type required, amount > 0, % from 0 to 100", () => {
  const IC = ic();
  assert.equal(IC.checkLine({ type: "", amount: 10, pct: 100 }), "wiz.required");
  assert.equal(IC.checkLine({ type: "bonus", amount: 0, pct: 100 }), "fin.amountMin");
  assert.equal(IC.checkLine({ type: "bonus", amount: -5, pct: 100 }), "fin.amountMin");
  assert.equal(IC.checkLine({ type: "bonus", amount: 10, pct: 101 }), "fin.pctRange");
  assert.equal(IC.checkLine({ type: "bonus", amount: 10, pct: "" }), "fin.pctRange");
  assert.equal(IC.checkLine({ type: "bonus", amount: 10, pct: 0 }), "");
  assert.equal(IC.checkLine({ type: "bonus", amount: "250.50", pct: "75" }), "");
});

test("dates: employment not in the future; retirement after employment", () => {
  const IC = ic();
  const today = new Date(2026, 11, 9);
  assert.equal(IC.checkDates("2027-01-01", "", today).doj, "emp.dojFuture");
  assert.equal(IC.checkDates("2016-03-01", "", today).doj, "");
  assert.equal(IC.checkDates("2016-03-01", "2016-03-01", today).dor, "emp.dorAfter");
  assert.equal(IC.checkDates("2016-03-01", "2050-03-01", today).dor, "");
});

test("experience counts whole months from the Date of Employment", () => {
  const IC = ic();
  const today = new Date(2026, 11, 9);
  assert.equal(IC.experience("2016-03-01", today), 10.75);
  assert.equal(IC.experience("2026-12-10", today), null);   // future
  assert.equal(IC.experience("2025-12-10", today), 0.92);   // 11 whole months
  assert.equal(IC.experience("", today), null);
});

test("nature of employment decides the field groups (BRD §15.4.3, OQ-43)", () => {
  const IC = ic();
  const sal = IC.rules("salaried", { product: "PF" });
  assert.equal(sal.employer, true);
  assert.equal(sal.deductions, true);
  assert.equal(sal.experienceCalc, true);
  assert.deepEqual({ ...sal.region }, { uan: true, permit: false, licence: false });   // India pack: UAN (EPF)

  const self = IC.rules("selfEmployed", { product: "PF" });
  assert.equal(self.employer, false);                        // BRD: hidden for Self-Employed
  assert.equal(self.occupation, true);
  assert.equal(self.income, true);
  assert.equal(self.deductions, false);
  assert.deepEqual({ ...self.region }, { uan: false, permit: false, licence: false }); // India pack lists neither Permit nor Licence Carrier

  assert.equal(IC.rules("selfEmployed", { product: "BF" }).region.licence, false);

  for (const n of ["retired", "unemployed", "student", "homemaker", ""]) {
    const r = IC.rules(n, {});
    assert.equal(r.employer || r.occupation || r.income || r.deductions, false, n);
  }
});

test("Employer Master lookup is case-insensitive and carries the payroll MoU", () => {
  const IC = ic();
  const e = IC.employer("air india");
  assert.equal(e.mou, true);
  assert.equal(e.surcharge, 1.5);
  assert.equal(IC.employer("Unknown Pty"), null);
  assert.equal(IC.employer(""), null);
});

test("seed: salaried = basic + allowance from Employment; retired = pension on Income", () => {
  const IC = ic();
  const s = IC.seed({ income: 8400, employment: { nature: "Salaried", employer: "Air India", joining: "2016-03-01", position: "Engineer" } });
  assert.equal(s.employment.nature, "salaried");
  assert.equal(s.employment.industry, "aviation");           // from the Employer Master
  assert.deepEqual(plain(s.incomes.map((l) => [l.type, l.amount, l.pct, l.src])), [["basicSalary", 6720, 100, "emp"], ["allowance", 1680, 50, "emp"]]);
  const r = IC.seed({ income: 3500, employment: { nature: "Retired" } });
  assert.deepEqual(plain(r.incomes.map((l) => [l.type, l.src])), [["pension", "inc"]]);
});

test("store keeps a record per application + customer and drops it with the lead seed version", () => {
  const win = load(IC_ONLY);
  const IC = win.LOS_INCOME;
  win.sessionStorage.setItem("los.leads.version", "v1");
  assert.equal(IC.store.get("11281", 0), null);
  IC.store.save("11281", 1, { employment: { nature: "retired" }, incomes: [], deductions: [] });
  assert.equal(IC.store.get("11281", 1).employment.nature, "retired");
  assert.equal(IC.store.get("11281", 0), null);
  win.sessionStorage.setItem("los.leads.version", "v2");      // new seed → old capture dropped
  assert.equal(IC.store.get("11281", 1), null);
});

test("Summary uses captured income; payroll deductions raise the DBR expense", () => {
  const win = app();
  const A = win.LOS_APP, IC = win.LOS_INCOME;
  const v = A.get("11281");
  const before = A.summary(v);
  // Seeded: primary 3,36,000 (3,02,400 considered), co-applicant 2,08,000 (1,87,200)
  assert.equal(before.totalIncome, 544000);
  assert.equal(before.consideredIncome, 302400 + 187200);
  assert.equal(before.applicants[0].employment.natureCode, "salaried");

  const rec = A.capture(v, 0);
  rec.incomes.push({ id: 3, type: "rental", amount: 40000, pct: 50, src: "inc" });
  rec.deductions.push({ id: 1, type: "personalLoan", amount: 12000, pct: 100 });
  IC.store.save(v.appId, 0, rec);

  const after = A.summary(A.get("11281"));
  assert.equal(after.applicants[0].income, 376000);
  assert.equal(after.totalIncome, 584000);
  assert.equal(after.consideredIncome, 302400 + 20000 + 187200);
  assert.equal(after.grossExpense, before.grossExpense + 12000);
  assert.equal(after.consideredExpense, before.consideredExpense + 12000);
});

test("Applications without captured data keep the generated figures until something is saved", () => {
  const win = app();
  const A = win.LOS_APP, IC = win.LOS_INCOME;
  // Convert an individual lead, as Convert To App does during the demo
  const lead = win.LOS_LEAD.store.active().find((l) => l.category === "individual");
  const appId = win.LOS_LEAD.store.convert([lead.id])[0].appId;
  const v = A.get(appId);
  assert.equal(A.capture(v, 0), null);
  const gen = A.summary(v);
  assert.ok(gen.totalIncome > 0);
  const rec = IC.blank();
  rec.employment.nature = "salaried";
  rec.incomes.push({ id: 1, type: "basicSalary", amount: 4000, pct: 100, src: "emp" });
  IC.store.save(v.appId, 0, rec);
  const s = A.summary(A.get(v.appId));
  assert.equal(s.applicants[0].income, 4000);
  assert.equal(s.consideredIncome, 4000);
  assert.equal(s.applicants[0].employment.natureCode, "salaried");
});
