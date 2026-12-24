/* =============================================================================
 * EMPLOYMENT & INCOME — masters, region pack, calculations, store
 * (BRD §15.4.3 Employment Details, §15.5.1 Income) · SF-24…28
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/income-calc.test.js.
 *
 *   LOS_INCOME.NATURES / EMP_TYPES / SECTORS / OCCUPATIONS / INDUSTRIES
 *   LOS_INCOME.INCOME_TYPES / DEDUCTION_TYPES / LIVING_TYPES
 *                                               master codes (labels: locales)
 *   LOS_INCOME.region()                         active region pack (India)
 *   LOS_INCOME.rules(nature, { product })       which field groups show
 *   LOS_INCOME.considered(amount, pct)          amount × pct / 100, 2 dp
 *   LOS_INCOME.totals(lines)                    { gross, considered }
 *   LOS_INCOME.net(record)                      considered income − considered payroll deductions
 *   LOS_INCOME.payroll(lines) / living(lines)   deduction lines from Employment / Living Expenses
 *   LOS_INCOME.experience(doj, today)           years at the employer, 2 dp
 *   LOS_INCOME.checkLine(line) / checkDates()   validation → error key | ""
 *   LOS_INCOME.seed(applicantSeed)              record from the demo data
 *   LOS_INCOME.store.get / save                 per application + customer
 *
 * Record (one per application and customer — one employment per customer):
 *   { employment: { nature, employer, position, doj, dor, empType, sector,
 *                   occupation, industry, experience, address, phone, email,
 *                   uan, permit, licence, primarySource },
 *     incomes:    [{ id, type, amount, pct, src: "emp" | "inc" }],
 *     deductions: [{ id, type, amount, pct, src?: "exp" }] }
 * Income lines are one list: "emp" lines are added on Employment Details and
 * also show on Income Details, which can edit them (OQ-45). Amounts are
 * monthly (OQ-44). Deductions are one list too: payroll deductions (no src)
 * are added on Employment Details; living expenses (src "exp", LIVING_TYPES)
 * on Living Expenses, which lists and edits both (SF-41, SF-42). Codes never
 * change with language; labels are locale keys.
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  // Nature of employment: codes shared with Basic Details (bi.emp.<code>)
  var NATURES = ["salaried", "contractual", "selfEmployed", "professional", "unemployed", "retired", "student", "homemaker"];
  var EMP_TYPES = ["permanent", "contract", "temporary", "probationary", "partTime"];
  var SECTORS = ["government", "private", "publicEnterprise", "ngo", "agriculture", "mining", "manufacturing", "services", "healthcare", "education", "tourism", "finance"];
  var OCCUPATIONS = ["managerial", "professional", "technical", "clerical", "sales", "service", "skilledTrade", "labourer", "publicServant", "other"];
  var INDUSTRIES = ["aviation", "banking", "education", "government", "telecom", "agriculture", "retail", "hospitality", "healthcare", "construction", "manufacturing", "other"];
  //   emp: offered on Employment Details as well as on Income Details
  var INCOME_TYPES = [
    { code: "basicSalary", emp: true }, { code: "allowance", emp: true }, { code: "bonus", emp: true },
    { code: "incentive", emp: true }, { code: "businessIncome", emp: true }, { code: "contractIncome", emp: true },
    { code: "rental" }, { code: "investment" }, { code: "pension" }, { code: "remittance" }, { code: "other" }
  ];
  var DEDUCTION_TYPES = ["housingLoan", "mortgageLoan", "personalLoan", "creditCard", "insurance", "other"];
  // Living expenses (BRD §15.5.2): living costs only; loan repayments go on
  // Debt (Existing Loan Details) so they are not counted twice (OQ-59)
  var LIVING_TYPES = ["rent", "household", "utilities", "education", "transport", "insurance", "other"];

  /* ---------------------------------------------------------- Region pack */
  // Country rules and data. The active pack comes from LOS_REGION (India).
  //   fields:    extra Employment fields this country asks for
  //   employers: Employer Master (BRD: maintained under Employer Master, with
  //              the payroll-deduction MoU and its surcharge %). Names are
  //              proper nouns and are not translated.
  var REGIONS = {
    in: {
      code: "in", nameKey: "region.in",
      fields: ["uan"],
      employers: [
        { code: "TCS", name: "Tata Consultancy Services", mou: true, surcharge: 1, sector: "private", industry: "telecom", address: "TCS House, Raveline Street, Fort, Mumbai", phone: "+91 2267789999", email: "hr@tcs.com" },
        { code: "INF", name: "Infosys Limited", mou: true, surcharge: 1, sector: "private", industry: "telecom", address: "Electronics City, Hosur Road, Bengaluru", phone: "+91 8028520261", email: "hr@infosys.com" },
        { code: "RBI", name: "Reserve Bank of India", mou: true, surcharge: 1, sector: "government", industry: "banking", address: "Shahid Bhagat Singh Road, Fort, Mumbai", phone: "+91 2222660000", email: "hr@rbi.org.in" },
        { code: "MOE", name: "Ministry of Education", mou: true, surcharge: 1, sector: "government", industry: "education", address: "Shastri Bhawan, New Delhi", phone: "+91 1123382698", email: "hr@education.gov.in" },
        { code: "AIR", name: "Air India", mou: true, surcharge: 1.5, sector: "publicEnterprise", industry: "aviation", address: "Airlines House, Gurudwara Rakabganj Road, New Delhi", phone: "+91 1123422000", email: "hr@airindia.com" },
        { code: "NTP", name: "NTPC Limited", mou: true, surcharge: 1.25, sector: "publicEnterprise", industry: "construction", address: "NTPC Bhawan, Lodhi Road, New Delhi", phone: "+91 1124360100", email: "hr@ntpc.co.in" },
        { code: "IHC", name: "Indian Hotels Company (Taj)", mou: false, surcharge: 0, sector: "tourism", industry: "hospitality", address: "Mandlik House, Colaba, Mumbai", phone: "+91 2266395515", email: "careers@tajhotels.com" },
        { code: "CBI", name: "Central Board of Indirect Taxes & Customs", mou: true, surcharge: 1, sector: "government", industry: "government", address: "North Block, New Delhi", phone: "+91 1123092849", email: "hr@cbic.gov.in" },
        { code: "VOD", name: "Vodafone Idea", mou: false, surcharge: 0, sector: "private", industry: "telecom", address: "Peninsula Business Park, Lower Parel, Mumbai", phone: "+91 2266707000", email: "careers@myvi.in" },
        { code: "AIM", name: "AIIMS New Delhi", mou: true, surcharge: 1, sector: "healthcare", industry: "healthcare", address: "Ansari Nagar, New Delhi", phone: "+91 1126588500", email: "hr@aiims.edu" }
      ]
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  function employer(name) {
    var n = String(name || "").trim().toLowerCase();
    if (!n) return null;
    return region().employers.filter(function (e) { return e.name.toLowerCase() === n; })[0] || null;
  }

  /* --------------------------------------------------- Visibility rules */
  var WORKING = ["salaried", "contractual"];          // has an employer
  var OWN_ACCOUNT = ["selfEmployed", "professional"]; // works for themselves

  /**
   * Field groups shown for a nature of employment.
   *   employer    Employer Name, Position, Dates, Employment Type, contact
   *   occupation  Sector, Occupation, Industry, Experience
   *   income      employment income lines (at least one required)
   *   deductions  payroll deductions
   *   region      the pack's extra fields that apply ({ uan, permit, licence })
   * BRD §15.4.3 hides the employer fields for Self-Employed; the other
   * non-working natures hide them too (OQ-43). Permit No. and License Carrier
   * show only for Personal Finance + Self-Employed.
   */
  function rules(nature, opts) {
    opts = opts || {};
    var working = WORKING.indexOf(nature) > -1, own = OWN_ACCOUNT.indexOf(nature) > -1;
    var pack = region().fields, has = function (f) { return pack.indexOf(f) > -1; };
    var pfOwn = own && opts.product === "PF";
    return {
      employer: working,
      occupation: working || own,
      income: working || own,
      deductions: working,
      experienceCalc: working,          // from Date of Employment; typed in otherwise
      region: { uan: has("uan") && working, permit: has("permit") && pfOwn, licence: has("licence") && pfOwn }
    };
  }

  /* --------------------------------------------------------- Calculations */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function considered(amount, pct) { return round2((Number(amount) || 0) * (Number(pct) || 0) / 100); }

  function totals(lines) {
    return (lines || []).reduce(function (s, l) {
      s.gross = round2(s.gross + (Number(l.amount) || 0));
      s.considered = round2(s.considered + considered(l.amount, l.pct));
      return s;
    }, { gross: 0, considered: 0 });
  }

  function isLiving(l) { return !!l && l.src === "exp"; }
  function payroll(lines) { return (lines || []).filter(function (l) { return !isLiving(l); }); }
  function living(lines) { return (lines || []).filter(isLiving); }

  function net(rec) {
    if (!rec) return 0;
    return round2(totals(rec.incomes).considered - totals(payroll(rec.deductions)).considered);
  }

  function parse(iso) {
    if (!iso) return null;
    var p = String(iso).split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d.getTime()) ? null : d;
  }

  /** Years from the Date of Employment to `today` (whole months / 12, 2 dp) */
  function experience(doj, today) {
    var from = parse(doj), to = today || new Date();
    if (!from || from > to) return null;
    var months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
    if (to.getDate() < from.getDate()) months--;
    return round2(Math.max(months, 0) / 12);
  }

  /** Income / deduction line → error locale key, "" when valid */
  function checkLine(line) {
    if (!line || !line.type) return "wiz.required";
    var a = Number(line.amount);
    if (line.amount === "" || isNaN(a) || a <= 0) return "fin.amountMin";
    var p = Number(line.pct);
    if (line.pct === "" || isNaN(p) || p < 0 || p > 100) return "fin.pctRange";
    return "";
  }

  /** Employment dates → { doj, dor } error keys ("" when valid) */
  function checkDates(doj, dor, today) {
    var j = parse(doj), r = parse(dor), now = today || new Date();
    return {
      doj: j && j > now ? "emp.dojFuture" : "",
      dor: j && r && r <= j ? "emp.dorAfter" : ""
    };
  }

  /* ------------------------------------------------------------ Demo seed */
  // Nature labels used by the demo data (app-data.js) → codes
  var SEED_NATURE = { "Salaried": "salaried", "Self-Employed": "selfEmployed", "Professional": "professional", "Retired": "retired", "Contractual": "contractual" };
  var NATURE_LABEL = { salaried: "Salaried", contractual: "Contractual", selfEmployed: "Self-Employed", professional: "Professional", unemployed: "Unemployed", retired: "Retired", student: "Student", homemaker: "Homemaker" };

  function blank() {
    return { employment: { nature: "", employer: "", position: "", doj: "", dor: "", empType: "", sector: "", occupation: "", industry: "", experience: "", address: "", phone: "", email: "", uan: "", permit: "", licence: "", primarySource: "" }, incomes: [], deductions: [] };
  }

  /**
   * Record from an applicant in the demo data ({ employment, income }).
   * Salaried: 80 % basic salary + 20 % allowance (half considered);
   * own account: business income, 80 % considered; retired: pension.
   */
  function seed(a) {
    var rec = blank(), e = (a && a.employment) || {};
    var nature = SEED_NATURE[e.nature] || "";
    var income = Number(a && a.income) || 0;
    var em = employer(e.employer);
    var x = rec.employment;
    x.nature = nature;
    x.primarySource = nature ? "yes" : "";
    if (WORKING.indexOf(nature) > -1) {
      x.employer = e.employer || "";
      x.position = e.position || "";
      x.doj = e.joining || "";
      x.empType = "permanent";
      x.occupation = "professional";
      x.experience = experience(x.doj);
      if (em) { x.sector = em.sector; x.industry = em.industry; x.address = em.address; x.phone = em.phone; x.email = em.email; }
      if (income) {
        var basic = Math.round(income * .8);
        rec.incomes.push({ id: 1, type: "basicSalary", amount: basic, pct: 100, src: "emp" });
        rec.incomes.push({ id: 2, type: "allowance", amount: income - basic, pct: 50, src: "emp" });
      }
    } else if (OWN_ACCOUNT.indexOf(nature) > -1) {
      x.position = e.position || "";
      x.sector = "services";
      x.occupation = "managerial";
      x.industry = "retail";
      x.experience = experience(e.joining);
      if (income) rec.incomes.push({ id: 1, type: "businessIncome", amount: income, pct: 80, src: "emp" });
    } else if (nature === "retired" && income) {
      rec.incomes.push({ id: 1, type: "pension", amount: income, pct: 100, src: "inc" });
    }
    // Sample living expenses sized to the income (Living Expenses, SF-41)
    if (income) {
      var share = function (p) { return Math.max(10, Math.round(income * p / 10) * 10); };
      rec.deductions.push({ id: 1, type: "household", amount: share(.15), pct: 100, src: "exp" });
      rec.deductions.push({ id: 2, type: "utilities", amount: share(.04), pct: 100, src: "exp" });
      rec.deductions.push({ id: 3, type: "transport", amount: share(.05), pct: 100, src: "exp" });
    }
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage, dropped with the lead store (new seed version or demo reset)
  var STORE_KEY = "los.income";
  var LEAD_VERSION_KEY = "los.leads.version";

  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }

  function readAll() {
    var s = ss();
    if (!s) return {};
    try {
      var o = JSON.parse(s.getItem(STORE_KEY) || "null");
      if (o && o.v === s.getItem(LEAD_VERSION_KEY) && o.data) return o.data;
    } catch (e) { /* corrupt → start again */ }
    return {};
  }

  function writeAll(data) {
    var s = ss();
    if (!s) return;
    try { s.setItem(STORE_KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); } catch (e) { /* private mode */ }
  }

  var store = {
    /** Saved record for an application's customer (index in the summary), or null */
    get: function (appId, i) {
      var app = readAll()[String(appId)];
      return app && app[String(i)] ? JSON.parse(JSON.stringify(app[String(i)])) : null;
    },
    save: function (appId, i, rec) {
      var all = readAll(), k = String(appId);
      all[k] = all[k] || {};
      all[k][String(i)] = JSON.parse(JSON.stringify(rec));
      writeAll(all);
      return store.get(appId, i);
    },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_INCOME = {
    NATURES: NATURES, EMP_TYPES: EMP_TYPES, SECTORS: SECTORS, OCCUPATIONS: OCCUPATIONS, INDUSTRIES: INDUSTRIES,
    INCOME_TYPES: INCOME_TYPES, DEDUCTION_TYPES: DEDUCTION_TYPES, LIVING_TYPES: LIVING_TYPES, NATURE_LABEL: NATURE_LABEL,
    region: region, employer: employer, rules: rules,
    considered: considered, totals: totals, net: net, payroll: payroll, living: living, experience: experience,
    checkLine: checkLine, checkDates: checkDates,
    blank: blank, seed: seed, store: store
  };
})(window);
