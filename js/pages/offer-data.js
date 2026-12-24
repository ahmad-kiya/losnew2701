/* =============================================================================
 * OFFER — Offer Details, Down Payment and Loan Kit of an application
 * (BRD §17.2.2, §17.2.3) · SF-117…122 (OQ-118…123)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/offer-rules.test.js.
 *
 *   LOS_OFFER.figures(terms)                 Total Interest, Total Exposure,
 *                                            number of instalments (OQ-123)
 *   LOS_OFFER.check(offer, today)            { field: errorKey }
 *   LOS_OFFER.depositStatus(dep)             pending | received | na (no deposit)
 *   LOS_OFFER.checkDeposit(dep, today)       { field: errorKey }
 *   LOS_OFFER.payments(ctx)                  { deposit, charges, insurance } statuses
 *   LOS_OFFER.acceptIssues(pays)             why the offer cannot be accepted
 *   LOS_OFFER.canCreate(offer, pays)         Create Customer / Account enabled
 *   LOS_OFFER.create(offer, ctx, now)        CIF + Loan Account No. + interfaces (mock CBS)
 *   LOS_OFFER.submitIssue(offer, pays)       why the Offering stage cannot be submitted
 *   LOS_OFFER.outcome(offer)                 submit | decline | appeal
 *   LOS_OFFER.kit(ctx)                       Loan Kit documents for the application
 *   LOS_OFFER.send(kitRec, code, email, today)  mock e-mail to the customer
 *   LOS_OFFER.accountNo(appId, year)         LN-<year>-<6-digit app no.>
 *   LOS_OFFER.seed(ctx) / store.get / save(appId, rec)
 *
 * Payment ctx: { deposit: { amount, status }, charges: { upfront, upfrontUnpaid },
 *   insurance: { count, upfront, upfrontPending } }
 * Record: { offer: { decision, date, comments, cif, cifExisting, account, createdOn,
 *   interfaces: [{ code, request, response, at, status }] },
 *   deposit: { status, receiptDate, receiptNo, receiptFile, remarks },
 *   kit: { sent: { <code>: { on, to } } } }
 * The deposit amount and Paid To come from Loan Details (not kept here).
 * Replace with GET / PUT /api/applications/{appNo}/offer, the core banking
 * customer / account adapter (D10) and the e-mail service.
 * ========================================================================== */
(function (window) {
  "use strict";

  var STATUS = ["accepted", "declined", "appeal"];
  var PAY_STATUS = ["pending", "received", "na"];
  var LABEL = { STATUS: "off.status.", PAY: "off.pay.", IF: "off.if.", IF_STATUS: "off.ifStatus.", KIT: "kit.doc." };
  // Instalments per year by repayment frequency (Loan Details)
  var PPY = { monthly: 12, fortnightly: 26, weekly: 52, daily: 365 };

  // Loan Kit templates (core sample, OQ-122): secured → security deed; insured → declaration
  var TEMPLATES = [
    { code: "offerLetter" },
    { code: "kfs" },
    { code: "agreement" },
    { code: "schedule" },
    { code: "ddMandate" },
    { code: "securityDeed", secured: true },
    { code: "insuranceDecl", insured: true }
  ];

  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  /* -------------------------------------------------------------- Figures */
  /** Total Interest = instalment × number of instalments − amount; Total
   *  Exposure = amount + Total Interest (charges excluded, OQ-123) */
  function figures(tm) {
    var amount = num(tm.amount), n = Math.round(num(tm.tenure) * (PPY[tm.freq] || 12) / 12);
    var interest = n && num(tm.emi) ? Math.max(round2(num(tm.emi) * n - amount), 0) : 0;
    return { n: n, interest: interest, exposure: round2(amount + interest) };
  }

  /* ---------------------------------------------------------------- Offer */
  function check(r, today) {
    var e = {};
    if (blank(r.decision)) e.decision = "wiz.required";
    if (blank(r.date)) e.date = "wiz.required";
    else if (today && r.date > today) e.date = "off.err.future";
    if ((r.decision === "declined" || r.decision === "appeal") && blank(r.comments)) e.comments = "off.err.comments";
    return e;
  }

  /* -------------------------------------------------------------- Deposit */
  function depositStatus(d) {
    if (!d || num(d.amount) <= 0) return "na";
    return d.status === "received" ? "received" : "pending";
  }
  function checkDeposit(d, today) {
    var e = {};
    if (num(d.amount) <= 0) return e;                      // no deposit: Not Applicable
    if (blank(d.status)) e.status = "wiz.required";
    else if (d.status === "na") e.status = "dp.err.na";
    if (d.status === "received") {
      if (blank(d.receiptDate)) e.receiptDate = "wiz.required";
      else if (today && d.receiptDate > today) e.receiptDate = "off.err.future";
      if (blank(d.receiptNo)) e.receiptNo = "wiz.required";
      if (d.paidTo === "dealer" && blank(d.receiptFile)) e.receiptFile = "dp.err.receipt";
    }
    return e;
  }

  /* ------------------------------------------------------------- Payments */
  function payments(ctx) {
    var ch = ctx.charges || {}, ins = ctx.insurance || {};
    return {
      deposit: depositStatus(ctx.deposit),
      charges: num(ch.upfront) > 0 ? (num(ch.upfrontUnpaid) > 0 ? "pending" : "received") : "na",
      // Accepting needs a policy (SF-107): none yet counts as pending
      insurance: !num(ins.count) ? "pending" : num(ins.upfront) > 0 ? (num(ins.upfrontPending) > 0 ? "pending" : "received") : "na"
    };
  }
  function acceptIssues(p) {
    var out = [];
    if (p.deposit === "pending") out.push("off.err.depositPending");
    if (p.charges === "pending") out.push("off.err.chargesPending");
    if (p.insurance === "pending") out.push("off.err.insurancePending");
    return out;
  }
  function canCreate(r, p) { return !!r && r.decision === "accepted" && !r.account && !acceptIssues(p).length; }

  /* ------------------------------------------------- Customer / account */
  function accountNo(appId, year) { return "LN-" + year + "-" + String(appId).padStart(6, "0"); }
  function cifNo(appId) { return "CIF" + String(900000 + num(appId)); }

  /** Mock core banking: customer (the existing CIF for a known customer),
   *  loan account, repayment schedule in the LMS */
  function create(r, ctx, now) {
    var at = (now || new Date()).toISOString();
    var cif = ctx.cif || cifNo(ctx.appId), acc = accountNo(ctx.appId, ctx.year);
    var out = copy(r);
    out.cif = cif;
    out.cifExisting = !!ctx.cif;
    out.account = acc;
    out.createdOn = at;
    out.interfaces = [
      { code: "customer", request: (ctx.cif ? "GET /cbs/customers/" + cif : "POST /cbs/customers") + " · app " + ctx.appId,
        response: (ctx.cif ? "200" : "201") + " · " + cif, at: at, status: "success" },
      { code: "account", request: "POST /cbs/loan-accounts · " + cif, response: "201 · " + acc, at: at, status: "success" },
      { code: "schedule", request: "POST /lms/accounts/" + acc + "/schedule", response: "202 · queued for activation at disbursement", at: at, status: "success" }
    ];
    return out;
  }

  /* --------------------------------------------------------------- Stage */
  function submitIssue(r, p) {
    if (!r || blank(r.decision)) return "off.err.noDecision";
    if (r.decision !== "accepted") return "";
    var a = acceptIssues(p);
    if (a.length) return a[0];
    return r.account ? "" : "off.err.noAccount";
  }
  function outcome(r) { return r && r.decision === "declined" ? "decline" : r && r.decision === "appeal" ? "appeal" : "submit"; }

  /* ------------------------------------------------------------- Loan Kit */
  function kit(ctx) {
    ctx = ctx || {};
    return TEMPLATES.filter(function (d) { return (!d.secured || ctx.secured) && (!d.insured || ctx.insured); })
      .map(function (d, i) { return { sr: i + 1, code: d.code }; });
  }
  function send(rec, code, email, today) {
    if (blank(email)) return { error: "kit.err.noEmail" };
    var out = copy(rec || { sent: {} });
    out.sent = out.sent || {};
    out.sent[code] = { on: today, to: email };
    return { rec: out };
  }

  /* ----------------------------------------------------------------- Seed */
  // ctx: { appId, year, past (beyond Offering), accepted (at Post Acceptance),
  //        date (offer decision), deposit, cif, account, email }
  function seed(ctx) {
    var rec = { offer: { decision: "", date: "", comments: "", cif: "", account: "", interfaces: [] },
      deposit: { status: "", receiptDate: "", receiptNo: "", receiptFile: "", remarks: "" }, kit: { sent: {} } };
    if (!ctx || !(ctx.past || ctx.accepted)) return rec;
    rec.offer.decision = "accepted";
    rec.offer.date = ctx.date;
    rec.offer.comments = "Offer accepted by customer";
    if (num(ctx.deposit) > 0) {
      rec.deposit = { status: "received", receiptDate: ctx.date, receiptNo: "RCPT-" + ctx.appId, receiptFile: ctx.depositTo === "dealer" ? "Dealer-receipt-" + ctx.appId + ".pdf" : "", remarks: "" };
    }
    if (ctx.past) {
      rec.offer = create(rec.offer, { appId: ctx.appId, year: ctx.year, cif: ctx.cif }, new Date(ctx.date + "T10:00:00"));
      if (ctx.account) {
        rec.offer.account = ctx.account;
        rec.offer.interfaces[1].response = "201 · " + ctx.account;
      }
      if (ctx.email) rec.kit.sent = { offerLetter: { on: ctx.date, to: ctx.email }, agreement: { on: ctx.date, to: ctx.email } };
    }
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.offer";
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
    get: function (appId) { var r = readAll()[String(appId)]; return r ? copy(r) : null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = copy(rec); writeAll(all); return store.get(appId); },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_OFFER = {
    STATUS: STATUS, PAY_STATUS: PAY_STATUS, LABEL: LABEL, PPY: PPY, TEMPLATES: TEMPLATES,
    figures: figures, check: check, depositStatus: depositStatus, checkDeposit: checkDeposit,
    payments: payments, acceptIssues: acceptIssues, canCreate: canCreate, create: create, accountNo: accountNo,
    submitIssue: submitIssue, outcome: outcome, kit: kit, send: send, seed: seed, store: store
  };
})(window);
