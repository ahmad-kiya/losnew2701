/* =============================================================================
 * INSURANCE — policies and quotations of an application (BRD §17.2.4):
 * lists, region pack, client overlay, checks, coverage, payments, quotes, store
 * SF-103…108 (OQ-109…112)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/insurance-rules.test.js.
 *
 *   LOS_INSURANCE.finalPremium(r)            premium − discount
 *   LOS_INSURANCE.check(r, list)             { field: errorKey }
 *   LOS_INSURANCE.needsCover(subProduct, a)  the collateral must carry General cover
 *   LOS_INSURANCE.coverage(list, ctx, today) per collateral: policy + status
 *        status: covered | underInsured | expiring | expired | none | notRequired
 *   LOS_INSURANCE.validity(r, today)         days to expiry (negative = expired)
 *   LOS_INSURANCE.alerts(list, today)        Expiry Alert = Yes, expiring / expired
 *   LOS_INSURANCE.totals(list)               premiums by mode, Upfront pending,
 *                                            monthly premium recovery
 *   LOS_INSURANCE.offeringIssues(list)       why the offer cannot be accepted
 *   LOS_INSURANCE.disbursementIssues(list, ctx, today)  why it cannot be disbursed
 *   LOS_INSURANCE.quote(input, today)        quotes of the region's insurers
 *   LOS_INSURANCE.fromQuote(q, input, today) Insurance Info values from a quote
 *   LOS_INSURANCE.seed(src, ctx, today) / store.get / save(appId, rec)
 *
 * ctx: { subProduct, assets: [Asset Details records], amount (amount financed) }
 * Record (policy): { id, custType, custName, payMode, insType, genType, company,
 *   policyNo, year, coverage, collateral, startDate, expiryDate, alert,
 *   premiumFreq, premium, sumInsured, insAmount, interestNoted, discount,
 *   payStatus, remarks }  — premium is per Premium Frequency period.
 * Application record: { policies: [..], quotes: [{ id, date, input, quotes: [..] }] }
 * Replace with GET / PUT /api/applications/{appNo}/insurance and the insurer
 * quotation adapter (D10).
 * ========================================================================== */
(function (window) {
  "use strict";

  var CUST_TYPE = ["primary", "coApplicant", "guarantor"];
  var PAY_MODE = ["upfront", "deduct", "amortized"];
  var INS_TYPE = ["life", "general", "lifeGeneral"];
  var GEN_TYPE = ["comprehensive", "publicLiability"];
  var COVERAGE = ["agency", "thirdParty"];
  var FREQ = ["monthly", "quarterly", "halfYearly", "annually"];
  var PPY = { monthly: 12, quarterly: 4, halfYearly: 2, annually: 1 };
  var PAY_STATUS = ["pending", "received", "na"];
  var YES_NO = ["yes", "no"];
  var YEARS = ["1", "2", "3", "4", "5"];
  var LABEL = { CUST_TYPE: "pi.", PAY_MODE: "ins.mode.", INS_TYPE: "ins.type.", GEN_TYPE: "ins.gen.", COVERAGE: "ins.cov.",
    FREQ: "ins.freq.", PAY_STATUS: "ins.pay.", YES_NO: "ex.yn.", STATUS: "ins.status." };

  /* ---------------------------------------------------------- Region pack */
  // Insurers of the country with sample annual rates (% of the sum insured)
  // and minimum annual premium per cover (₹). The demo runs the India pack.
  var REGIONS = {
    in: {
      insurers: [
        { code: "lic", name: "Life Insurance Corporation of India (LIC)", rates: { life: { pct: 0.55, min: 4800 } } },
        { code: "hdfcergo", name: "HDFC ERGO General Insurance", rates: { life: { pct: 0.6, min: 6000 }, comprehensive: { pct: 1.45, min: 16000 }, publicLiability: { pct: 0.3, min: 10000 } } },
        { code: "icicilombard", name: "ICICI Lombard", rates: { comprehensive: { pct: 1.3, min: 18000 }, publicLiability: { pct: 0.35, min: 8000 } } },
        { code: "bajaj", name: "Bajaj Allianz General Insurance", rates: { comprehensive: { pct: 1.55, min: 14000 }, publicLiability: { pct: 0.28, min: 12000 } } }
      ]
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }
  function insurer(code) { return region().insurers.filter(function (i) { return i.code === code; })[0] || null; }

  // Client overlay (MFL sample, OQ-111): secured sub products need General
  // cover on each vehicle and building; vacant land and financial collateral
  // (liens, guarantees) do not. Expiry window for alerts; quote validity.
  var SECURED = ["HL", "MVF", "LL", "EF", "LSD"];
  var OVERLAY = { coverTypes: ["vehicle", "realEstate"], noCover: { realEstate: ["land"] }, expiryDays: 30, quoteDays: 30,
    thirdPartyFactor: 0.6 };

  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }
  function parse(iso) { var p = String(iso).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(iso, n) { var d = parse(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  /** Policy end: start + years − 1 day (1/8/2026 → 31/07/2027, as the BRD sample) */
  function expiryFor(start, years) { var d = parse(start); d.setFullYear(d.getFullYear() + num(years)); d.setDate(d.getDate() - 1); return isoDate(d); }
  function hasGeneral(r) { return r.insType === "general" || r.insType === "lifeGeneral"; }
  function assetKey(a) { var AS = window.LOS_ASSET; return AS ? AS.key(a) : String(a.key || ""); }

  /* -------------------------------------------------------------- Policy */
  function finalPremium(r) { return round2(num(r.premium) - num(r.discount)); }

  var REQUIRED = ["custType", "custName", "payMode", "insType", "company", "policyNo", "year", "startDate", "expiryDate", "alert",
    "premiumFreq", "premium", "sumInsured", "insAmount", "interestNoted", "payStatus"];
  // Fields that apply to General cover only (shown for General / Life & General)
  var GENERAL_ONLY = ["genType", "coverage", "collateral"];

  /** { field: errorKey } for one policy against the others in the list */
  function check(r, list) {
    var e = {};
    REQUIRED.forEach(function (k) { if (blank(r[k])) e[k] = "wiz.required"; });
    if (hasGeneral(r)) GENERAL_ONLY.forEach(function (k) { if (blank(r[k])) e[k] = "wiz.required"; });
    if (!e.startDate && !e.expiryDate && r.expiryDate <= r.startDate) e.expiryDate = "ins.err.expiry";
    ["premium", "sumInsured", "insAmount"].forEach(function (k) { if (!e[k] && num(r[k]) <= 0) e[k] = "ins.err.positive"; });
    if (!blank(r.discount) && num(r.discount) < 0) e.discount = "ins.err.min0";
    else if (!e.premium && num(r.discount) > num(r.premium)) e.discount = "ins.err.discount";
    if (!e.insAmount && !e.sumInsured && num(r.insAmount) > num(r.sumInsured)) e.insAmount = "ins.err.insAmount";
    if (!e.policyNo && (list || []).some(function (x) {
      return x.id !== r.id && x.company === r.company && String(x.policyNo).trim().toLowerCase() === String(r.policyNo).trim().toLowerCase();
    })) e.policyNo = "ins.err.duplicate";
    return e;
  }

  function validity(r, today) { return r.expiryDate ? daysBetween(today || todayIso(), r.expiryDate) : null; }

  /* ------------------------------------------------------------ Coverage */
  function needsCover(subProduct, a) {
    // Secured = has a minimum collateral coverage (Asset Details), else the sample list
    var AS = window.LOS_ASSET, secured = AS ? !!AS.MIN_COVER[subProduct] : SECURED.indexOf(subProduct) > -1;
    if (!secured || !a || OVERLAY.coverTypes.indexOf(a.type) < 0) return false;
    return (OVERLAY.noCover[a.type] || []).indexOf(a.subType) < 0;
  }
  /** Each collateral with its best General policy and a status */
  function coverage(list, ctx, today) {
    today = today || todayIso();
    return ((ctx && ctx.assets) || []).map(function (a) {
      var key = assetKey(a), required = needsCover(ctx.subProduct, a);
      var pols = (list || []).filter(function (p) { return hasGeneral(p) && p.collateral === key; });
      // The policy that runs longest
      var p = pols.sort(function (x, y) { return String(y.expiryDate).localeCompare(String(x.expiryDate)); })[0] || null;
      var days = p ? validity(p, today) : null, status;
      if (!p) status = required ? "none" : "notRequired";
      else if (days < 0) status = "expired";
      else if (num(p.sumInsured) < num(a.value)) status = "underInsured";
      else if (days <= OVERLAY.expiryDays) status = "expiring";
      else status = "covered";
      return { key: key, type: a.type, subType: a.subType, value: num(a.value), required: required, policy: p, days: days, status: status };
    });
  }

  /** Policies with Expiry Alert = Yes that expire within the window or have expired */
  function alerts(list, today) {
    return (list || []).filter(function (p) {
      var d = validity(p, today);
      return p.alert === "yes" && d !== null && d <= OVERLAY.expiryDays;
    }).map(function (p) { return { policy: p, days: validity(p, today) }; });
  }

  /* ------------------------------------------------------------ Payments */
  /** Final premiums by mode; Upfront not received; monthly premiums recovered
   *  separately from the instalments (§17.2.4) */
  function totals(list) {
    var t = { count: 0, premium: 0, upfront: 0, deduct: 0, amortize: 0, upfrontPending: 0, recovery: 0, annual: 0 };
    (list || []).forEach(function (p) {
      var f = finalPremium(p);
      t.count += 1;
      t.premium = round2(t.premium + f);
      t.annual = round2(t.annual + f * (PPY[p.premiumFreq] || 1));
      if (p.payMode === "upfront") { t.upfront = round2(t.upfront + f); if (p.payStatus === "pending") t.upfrontPending = round2(t.upfrontPending + f); }
      else if (p.payMode === "deduct") t.deduct = round2(t.deduct + f);
      else if (p.payMode === "amortized") t.amortize = round2(t.amortize + f);
      // Monthly premiums paid by the customer apart from the instalments (Amortized ones are in the loan)
      if (p.premiumFreq === "monthly" && p.payMode !== "amortized") t.recovery = round2(t.recovery + f);
    });
    return t;
  }

  /** Offer acceptance (SF-107): at least one policy; no Upfront premium pending */
  function offeringIssues(list) {
    var out = [];
    if (!(list || []).length) out.push("ins.err.noPolicy");
    if (totals(list).upfrontPending > 0) out.push("ins.err.upfrontPending");
    return out;
  }
  /** Pre-Disbursement / Disbursement (SF-107): the offering rules + every
   *  collateral that needs cover has a policy that has not expired */
  function disbursementIssues(list, ctx, today) {
    var out = offeringIssues(list);
    if (coverage(list, ctx, today).some(function (c) { return c.required && (c.status === "none" || c.status === "expired"); })) out.push("ins.err.notCovered");
    return out;
  }

  /* -------------------------------------------------------------- Quotes */
  // input: { insType, genType, coverage, year, premiumFreq, sumInsured, collateral, custType, custName }
  function quote(input, today) {
    today = today || todayIso();
    var si = num(input.sumInsured), years = num(input.year) || 1, ppy = PPY[input.premiumFreq] || 1;
    var parts = input.insType === "life" ? ["life"] : input.insType === "general" ? [input.genType] : ["life", input.genType];
    var factor = input.insType !== "life" && input.coverage === "thirdParty" ? OVERLAY.thirdPartyFactor : 1;
    var out = region().insurers.filter(function (i) { return parts.every(function (p) { return i.rates[p]; }); }).map(function (i) {
      var annual = parts.reduce(function (s, p) {
        var r = i.rates[p], f = p === "life" ? 1 : factor;
        return s + Math.max(r.min, si * r.pct / 100 * f);
      }, 0);
      annual = round2(annual);
      return { insurer: i.code, name: i.name, pct: si > 0 ? round2(annual / si * 100 * 100) / 100 : 0, annual: annual,
        premium: round2(annual / ppy), total: round2(annual * years), validUntil: addDays(today, OVERLAY.quoteDays), status: "open" };
    });
    var min = Math.min.apply(null, out.map(function (q) { return q.annual; }));
    out.forEach(function (q) { q.cheapest = out.length > 1 && q.annual === min; });
    return out;
  }
  function quoteStatus(q, today) {
    if (q.status === "selected" || q.status === "notSelected") return q.status;
    return q.validUntil < (today || todayIso()) ? "expired" : "open";
  }
  function checkQuoteInput(input) {
    var e = {};
    ["custType", "custName", "insType", "year", "premiumFreq", "sumInsured"].forEach(function (k) { if (blank(input[k])) e[k] = "wiz.required"; });
    if (hasGeneral(input)) ["genType", "coverage", "collateral"].forEach(function (k) { if (blank(input[k])) e[k] = "wiz.required"; });
    if (!e.sumInsured && num(input.sumInsured) <= 0) e.sumInsured = "ins.err.positive";
    return e;
  }
  /** Insurance Info values from a selected quote (the policy number is still to enter) */
  function fromQuote(q, input, today) {
    var start = today || todayIso();
    return { custType: input.custType, custName: input.custName, payMode: "upfront", insType: input.insType, genType: input.genType || "",
      company: q.insurer, policyNo: "", year: String(input.year), coverage: input.coverage || "", collateral: input.collateral || "",
      startDate: start, expiryDate: expiryFor(start, input.year), alert: "yes", premiumFreq: input.premiumFreq,
      premium: q.premium, sumInsured: num(input.sumInsured), insAmount: num(input.sumInsured), interestNoted: "yes", discount: 0,
      payStatus: "pending", remarks: "" };
  }

  /* ---------------------------------------------------------------- Seed */
  // Demo policy: { startIn (days from today), …fields }; collateral: index into ctx.assets
  function seed(src, ctx, today) {
    today = today || todayIso();
    src = src || {};
    var pid = 0;
    var policies = (src.policies || []).map(function (p) {
      var r = { id: ++pid, custType: "primary", custName: "", payMode: "upfront", insType: "general", genType: "comprehensive", company: "icicilombard",
        policyNo: "", year: "1", coverage: "agency", collateral: "", alert: "yes", premiumFreq: "annually", premium: 0, sumInsured: 0, insAmount: 0,
        interestNoted: "yes", discount: 0, payStatus: "received", remarks: "" };
      Object.keys(p).forEach(function (k) { if (k !== "startIn" && k !== "asset") r[k] = p[k]; });
      var a = p.asset !== undefined && ctx.assets ? ctx.assets[p.asset] : null;
      if (a) { r.collateral = assetKey(a); r.sumInsured = r.sumInsured || num(a.value); r.insAmount = r.insAmount || num(a.value); }
      if (!r.custName && ctx.applicants && ctx.applicants[0]) r.custName = ctx.applicants[0].name;
      r.startDate = addDays(today, p.startIn || 0);
      r.expiryDate = expiryFor(r.startDate, r.year);
      return r;
    });
    var qid = 0;
    var quotes = (src.quotes || []).map(function (s) {
      var date = addDays(today, s.daysAgo ? -s.daysAgo : 0);
      var input = Object.assign({ custType: "primary", custName: ctx.applicants && ctx.applicants[0] ? ctx.applicants[0].name : "" }, s.input);
      var qs = quote(input, date);
      qs.forEach(function (q) { if (s.selected) q.status = q.insurer === s.selected ? "selected" : "notSelected"; });
      return { id: ++qid, date: date, input: input, quotes: qs };
    });
    return { policies: policies, quotes: quotes };
  }

  /* --------------------------------------------------------------- Store */
  var STORE_KEY = "los.insurance";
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
    get: function (appId) { var r = readAll()[String(appId)]; return r ? JSON.parse(JSON.stringify(r)) : null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = JSON.parse(JSON.stringify(rec)); writeAll(all); return store.get(appId); },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_INSURANCE = {
    CUST_TYPE: CUST_TYPE, PAY_MODE: PAY_MODE, INS_TYPE: INS_TYPE, GEN_TYPE: GEN_TYPE, COVERAGE: COVERAGE, FREQ: FREQ, PPY: PPY,
    PAY_STATUS: PAY_STATUS, YES_NO: YES_NO, YEARS: YEARS, LABEL: LABEL, OVERLAY: OVERLAY, SECURED: SECURED,
    region: region, insurer: insurer, hasGeneral: hasGeneral, expiryFor: expiryFor,
    finalPremium: finalPremium, check: check, validity: validity, needsCover: needsCover, coverage: coverage, alerts: alerts,
    totals: totals, offeringIssues: offeringIssues, disbursementIssues: disbursementIssues,
    quote: quote, quoteStatus: quoteStatus, checkQuoteInput: checkQuoteInput, fromQuote: fromQuote, seed: seed, store: store
  };
})(window);
