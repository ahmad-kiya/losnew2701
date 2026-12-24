/* =============================================================================
 * CHARGES — the fees of an application (BRD §15.6.4): sample Charges Master,
 * waiver rules, modes of payment, mock LMS payment, store · SF-90…95 (OQ-103…105)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/charges-rules.test.js.
 *
 *   LOS_CHARGES.standard(ctx)            standard charges for the loan (mock of the
 *                                        LMS / CBS fetch, D10)
 *   LOS_CHARGES.merge(rec, ctx)          saved record brought up to date with the loan
 *   LOS_CHARGES.checkRow(row)            { field: errorKey } (vars in .vars)
 *   LOS_CHARGES.totals(rows)             { charges, waived, net, upfront, upfrontUnpaid,
 *                                          deduct, amortize, paid, requested }
 *   LOS_CHARGES.sendable(rows, ids)      { rows, error } — rows that may be sent
 *   LOS_CHARGES.send(rows, ids, today)   status Requested (mock LMS)
 *   LOS_CHARGES.refresh(rows, today)     Requested → Paid (mock LMS)
 *   LOS_CHARGES.offeringIssues(rows)     Pay Upfront rows that are not Paid
 *   LOS_CHARGES.seed(ctx, src) / store.get / save(appId[, rec])
 *
 * ctx: { product, subProduct, finance (amount financed), secured (bool) }
 * Row: { id, code, adhoc, amount, waived, mode, waiverRemarks, status, paid,
 *   remarks, requestedOn, paidOn }
 * Net charge = amount − waived. Modes: amortize (added to the loan, OQ-105),
 * upfront (paid before the offer is accepted), deduct (from the disbursement).
 * ========================================================================== */
(function (window) {
  "use strict";

  var MODES = ["amortize", "upfront", "deduct"];
  var STATUS = ["notPaid", "requested", "paid"];
  var LABEL = { MODES: "chg.mode.", STATUS: "chg.status." };

  // Charges Master (client overlay: MFL sample, OQ-103). basis: flat | pct (of the
  // amount financed, with min / max). waivePct: the most that may be waived.
  // products / subProducts: where the charge applies; secured: secured loans only.
  var MASTER = [
    { code: "12", key: "processing", basis: "pct", pct: 1, min: 10000, max: 200000, waivePct: 50, mode: "upfront" },
    { code: "3", key: "document", basis: "flat", amount: { PF: 240000, BF: 300000 }, waivePct: 25, mode: "deduct" },
    { code: "27", key: "insurance", basis: "flat", amount: { PF: 50000, BF: 100000 }, waivePct: 0, mode: "amortize" },
    { code: "31", key: "valuation", basis: "flat", amount: 18000, secured: true, waivePct: 0, mode: "upfront" },
    { code: "40", key: "stampDuty", basis: "pct", pct: 0.5, subProducts: ["HL", "LL"], waivePct: 0, mode: "deduct" },
    { code: "51", key: "courier", adhoc: true, waivePct: 100, mode: "upfront" },
    { code: "52", key: "searchFee", adhoc: true, waivePct: 100, mode: "upfront" },
    { code: "53", key: "lateDocument", adhoc: true, waivePct: 100, mode: "deduct" },
    { code: "59", key: "other", adhoc: true, waivePct: 100, mode: "upfront" }
  ];

  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function master(code) { for (var i = 0; i < MASTER.length; i++) if (MASTER[i].code === String(code)) return MASTER[i]; return null; }
  function adhocTypes() { return MASTER.filter(function (m) { return m.adhoc; }); }
  /** Locale key of a charge type's name */
  function nameKey(code) { var m = master(code); return "chg.type." + (m ? m.key : "other"); }

  function applies(m, ctx) {
    if (m.adhoc) return false;
    if (m.products && m.products.indexOf(ctx.product) < 0) return false;
    if (m.subProducts && m.subProducts.indexOf(ctx.subProduct) < 0) return false;
    if (m.secured && !ctx.secured) return false;
    return true;
  }
  /** Charge amount from the master: flat (per product) or % of the amount financed */
  function amountFor(m, ctx) {
    if (m.basis === "pct") {
      var a = num(ctx.finance) * m.pct / 100;
      if (m.min !== undefined) a = Math.max(a, m.min);
      if (m.max !== undefined) a = Math.min(a, m.max);
      return round2(a);
    }
    return typeof m.amount === "object" ? num(m.amount[ctx.product]) : num(m.amount);
  }
  function blankRow(m, amount) {
    return { id: (m.adhoc ? "a" : "s") + m.code, code: m.code, adhoc: !!m.adhoc, amount: amount, waived: 0, mode: m.mode,
      waiverRemarks: "", status: "notPaid", paid: 0, remarks: "", requestedOn: "", paidOn: "" };
  }

  /** Standard charges for the loan */
  function standard(ctx) {
    return MASTER.filter(function (m) { return applies(m, ctx); }).map(function (m) { return blankRow(m, amountFor(m, ctx)); });
  }

  function locked(row) { return row.status === "requested" || row.status === "paid"; }
  function net(row) { return round2(Math.max(num(row.amount) - num(row.waived), 0)); }

  /** Saved rows brought up to date: standard amounts follow the loan until the
   *  charge is requested or paid; new standard charges are added; charges that no
   *  longer apply are dropped unless already requested or paid; ad hoc rows kept. */
  function merge(rec, ctx) {
    var rows = rec && rec.rows ? copy(rec.rows) : [];
    var std = standard(ctx), out = [];
    std.forEach(function (s) {
      var r = rows.filter(function (x) { return !x.adhoc && x.code === s.code; })[0];
      if (!r) { out.push(s); return; }
      if (!locked(r)) {
        r.amount = s.amount;
        if (num(r.waived) > r.amount) r.waived = r.amount;
      }
      out.push(r);
    });
    rows.forEach(function (r) {
      if (r.adhoc) out.push(r);
      else if (locked(r) && !out.some(function (x) { return x.id === r.id; })) out.push(r);
    });
    return { rows: out, seq: (rec && rec.seq) || 0 };
  }

  /** Errors of one row: { field: key }, vars in .vars */
  function checkRow(row) {
    var e = {}, m = master(row.code), amt = num(row.amount), w = num(row.waived);
    e.vars = {};
    if (!m) e.code = "val.required";
    if (blank(row.amount) || amt <= 0) e.amount = "chg.err.amount";
    if (!blank(row.waived) && w < 0) e.waived = "chg.err.waivedNegative";
    else if (w > amt) e.waived = "chg.err.waivedOver";
    else if (m && w > 0 && w > round2(amt * m.waivePct / 100)) {
      e.waived = m.waivePct ? "chg.err.waiveLimit" : "chg.err.notWaivable";
      e.vars.pct = m.waivePct;
    }
    if (w > 0 && blank(row.waiverRemarks)) e.waiverRemarks = "chg.err.waiverRemarks";
    if (MODES.indexOf(row.mode) < 0) e.mode = "val.required";
    if (num(row.paid) < 0 || num(row.paid) > net(row)) e.paid = "chg.err.paidOver";
    if (row.remarks && String(row.remarks).length > 200) e.remarks = "chg.err.remarksLong";
    if (Object.keys(e).length === 1) delete e.vars;
    return e;
  }
  function valid(row) { return Object.keys(checkRow(row)).length === 0; }

  function totals(rows) {
    var t = { charges: 0, waived: 0, net: 0, upfront: 0, upfrontUnpaid: 0, deduct: 0, amortize: 0, paid: 0, requested: 0 };
    (rows || []).forEach(function (r) {
      var n = net(r);
      t.charges += num(r.amount); t.waived += num(r.waived); t.net += n;
      t[r.mode] += n;
      if (r.mode === "upfront" && r.status !== "paid") t.upfrontUnpaid += n;
      if (r.status === "paid") t.paid += n;
      if (r.status === "requested") t.requested += n;
    });
    Object.keys(t).forEach(function (k) { t[k] = round2(t[k]); });
    return t;
  }

  /** Rows that may be sent for payment: selected, Pay Upfront, Not Paid, valid */
  function sendable(rows, ids) {
    var sel = (rows || []).filter(function (r) { return (ids || []).indexOf(r.id) >= 0; });
    if (!sel.length) return { rows: [], error: "chg.err.selectOne" };
    var up = sel.filter(function (r) { return r.mode === "upfront" && r.status === "notPaid" && net(r) > 0; });
    if (!up.length) return { rows: [], error: "chg.err.noUpfront" };
    if (up.some(function (r) { return !valid(r); })) return { rows: [], error: "chg.err.fixRows" };
    return { rows: up, error: "" };
  }
  function send(rows, ids, today) {
    var s = sendable(rows, ids);
    if (s.error) return s;
    var sent = s.rows.map(function (r) { return r.id; });
    rows.forEach(function (r) { if (sent.indexOf(r.id) >= 0) { r.status = "requested"; r.requestedOn = today || todayIso(); } });
    return { rows: s.rows, error: "" };
  }
  /** Mock LMS: every requested charge comes back paid. Returns how many changed. */
  function refresh(rows, today) {
    var n = 0;
    (rows || []).forEach(function (r) {
      if (r.status === "requested") { r.status = "paid"; r.paid = net(r); r.paidOn = today || todayIso(); n++; }
    });
    return n;
  }
  /** Pay Upfront charges that stop the Offering stage (SF-93) */
  function offeringIssues(rows) {
    return (rows || []).filter(function (r) { return r.mode === "upfront" && net(r) > 0 && r.status !== "paid"; });
  }

  /** New ad hoc row (next id) */
  function adhocRow(rec, code) {
    var m = master(code) || master("59");
    rec.seq = (rec.seq || 0) + 1;
    var r = blankRow(m, 0);
    r.id = "a" + rec.seq;
    r.code = m.code;
    return r;
  }

  /** Record from the demo data. src: { waive: { code: [amount, remarks] },
   *  modes: { code: mode }, paid: [codes] | "all", requested: [codes],
   *  adhoc: [{ code, amount, mode, remarks, status }], daysAgo } */
  function seed(ctx, src) {
    var rec = { rows: standard(ctx), seq: 0 };
    if (!src) return rec;
    var today = ctx.today || todayIso();
    var d = new Date(); d.setDate(d.getDate() - (src.daysAgo || 2));
    var past = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    (src.adhoc || []).forEach(function (a) {
      var r = adhocRow(rec, a.code);
      Object.keys(a).forEach(function (k) { if (k !== "code") r[k] = a[k]; });
      rec.rows.push(r);
    });
    rec.rows.forEach(function (r) {
      var w = src.waive && src.waive[r.code];
      if (w && !r.adhoc) { r.waived = w[0]; r.waiverRemarks = w[1]; }
      if (src.modes && src.modes[r.code] && !r.adhoc) r.mode = src.modes[r.code];
      if (src.paid === "all" || (src.paid || []).indexOf(r.code) >= 0) { r.status = "paid"; r.paid = net(r); r.requestedOn = past; r.paidOn = past; }
      else if ((src.requested || []).indexOf(r.code) >= 0) { r.status = "requested"; r.requestedOn = today; }
      if (r.status === "paid" && !r.paidOn) { r.paid = net(r); r.requestedOn = past; r.paidOn = past; }
    });
    return rec;
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.charges";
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

  window.LOS_CHARGES = {
    MASTER: MASTER, MODES: MODES, STATUS: STATUS, LABEL: LABEL,
    master: master, adhocTypes: adhocTypes, nameKey: nameKey, amountFor: amountFor, standard: standard, merge: merge,
    locked: locked, net: net, checkRow: checkRow, valid: valid, totals: totals,
    sendable: sendable, send: send, refresh: refresh, offeringIssues: offeringIssues, adhocRow: adhocRow, seed: seed, store: store
  };
})(window);
