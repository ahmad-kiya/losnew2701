/* =============================================================================
 * REPORTS — demo dataset (BRD §21.11)
 * -----------------------------------------------------------------------------
 * The lead store holds only ~20 leads, too few for monthly / quarterly /
 * yearly reports. This file generates a fixed, repeatable history of about
 * 320 leads and applications over the last 12 months, plus the audit events
 * their lifecycle produces (create, edit, convert, stage decisions, reject,
 * disburse, logins). The leads in the lead store are merged in, so a lead
 * created or converted during the demo shows up in the reports too.
 *
 *   LOS_REPORT.dataset([now]) → { records, events, tat, users, now }
 *   LOS_REPORT.USERS / REASON_KEYS / FIELD_KEYS / SEED_VERSION
 *
 * Repeatable: a seeded random generator (SEED_VERSION) and dates counted back
 * from today, so every load on the same day shows the same figures.
 * Bump SEED_VERSION when the generator changes. Nothing is stored.
 * Requires js/pages/lead-data.js (masters, lead store) and js/pages/app-data.js
 * (stages + TAT). Record / event model: js/pages/report-logic.js.
 * Replace with the reporting service (SSRS / data warehouse — OQ-32).
 * ========================================================================== */
(function (window) {
  "use strict";

  var SEED_VERSION = "2026-12-18-in";
  var COUNT = 320;                // generated leads
  var DAYS = 365;                 // history length
  var DAY = 864e5, HOUR = 36e5;

  // Users who act in the workflow, with their BRD roles (role.* keys): the
  // User Master in js/pages/lead-data.js (SF-18)
  var USERS = window.LOS_LEAD.USERS;
  var OFFICERS = USERS.filter(function (u) { return u.role === "lendingOfficer"; });
  function user(name) { return USERS.filter(function (u) { return u.name === name; })[0] || { name: name, login: "", role: "lendingOfficer", branch: "1" }; }

  // Who completes each stage, and the audit action it records
  var STAGE_ACTOR = {
    preliminary: { by: "officer", action: "submit" },
    verification: { by: "Meera Iyer", action: "verify" },
    creditAssessment: { by: "John Mathew", action: "approve" },
    offering: { by: "officer", action: "accept" },
    preDisbursement: { by: "Priya Lal", action: "submit" },
    disbursement: { by: "Ravinesh Kumar", action: "disburse" }
  };

  // Rejection reasons → locale keys (lead reasons reuse the Reject Lead list)
  var REASON_KEYS = {
    notInterested: "lead.reason.notInterested", notEligible: "lead.reason.notEligible", documents: "lead.reason.documents",
    unreachable: "lead.reason.unreachable", duplicate: "lead.reason.duplicate", other: "lead.reason.other",
    cold: "rep.reason.cold", dbr: "rep.reason.dbr", score: "rep.reason.score", collateral: "rep.reason.collateral"
  };
  var LEAD_REASONS = ["notInterested", "notInterested", "notEligible", "notEligible", "documents", "unreachable", "duplicate"];
  var CREDIT_REASONS = ["dbr", "dbr", "score", "collateral"];

  // Audit "field" codes → locale keys
  var FIELD_KEYS = { amount: "lead.amount", tenure: "rep.field.tenure", stage: "rep.col.stage", status: "rep.field.status" };

  var FIRST = ["Lalitha", "Vijay", "Anita", "Ravinesh", "Meera", "Sanjay", "Sarita", "Joseph", "Priya", "Arun", "Kavita", "Rahul", "Sneha", "Tarun", "Nisha", "Varun", "Asha", "Deepak", "Lakshmi", "Mohammed", "Shreya", "Amit", "Usha", "Rajesh"];
  var LAST = ["Naidu", "Chand", "Iyer", "Kumar", "Rao", "Prasad", "Verma", "Joshi", "Lal", "Nair", "Gupta", "Singh", "Kulkarni", "Reddy", "Bose", "Ali", "Thakur", "Sharma", "Desai", "Khan", "Mehta", "Goundar", "Vyas", "Patel"];
  var CORP_A = ["Deccan", "Coromandel", "Indus", "Bharat", "Konkan", "Malabar", "Ganga", "Narmada", "Sahyadri", "Kaveri", "Himalaya", "Harbour"];
  var CORP_B = ["Traders", "Logistics", "Hardware", "Agro", "Builders", "Foods", "Motors", "Tourism", "Engineering", "Pharmacy", "Textiles", "Fisheries"];
  var SOURCES = ["direct", "direct", "direct", "dealer", "referral", "campaign", "onlineChannel", "socialMedia"];

  /* ------------------------------------------------------------ Random */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function money(n) {
    return window.LOS_REGION ? window.LOS_REGION.fmt.money(n) : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function dayStart(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function parseDay(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN; }

  /* ---------------------------------------------------------- Generator */
  function generate(now, LD, stages) {
    var rnd = mulberry32(hash("los-reports-" + SEED_VERSION));
    function pick(list) { return list[Math.floor(rnd() * list.length)]; }
    function between(a, b) { return a + rnd() * (b - a); }
    var today = dayStart(now);
    var records = [], events = [];
    var products = { PF: LD.PRODUCTS.filter(function (p) { return p.code === "PF"; })[0], BF: LD.PRODUCTS.filter(function (p) { return p.code === "BF"; })[0] };

    function ev(at, who, action, entity, entityId, branch, extra) {
      if (at > now) return;
      var u = user(who);
      events.push(Object.assign({ at: Math.round(at), user: u.name, role: u.role, action: action, entity: entity, entityId: String(entityId),
        field: "", oldValue: "", newValue: "", branch: branch,
        ip: "10.20." + branch + "." + (20 + USERS.indexOf(u)) }, extra || {}));
    }

    for (var i = 0; i < COUNT; i++) {
      var corp = rnd() < .3;
      var prod = products[corp ? "BF" : "PF"];
      var sub = pick(prod.subs), sch = sub.schemes[0];
      var amount = Math.round((sch.amount[0] + (sch.amount[1] - sch.amount[0]) * Math.pow(rnd(), 2.5)) / 500) * 500;
      var officer = pick(OFFICERS);
      var branch = rnd() < .5 ? officer.branch : pick(LD.BRANCHES).code;
      var hour = between(8, 17);
      var created = today - Math.floor(rnd() * DAYS) * DAY + hour * HOUR;
      // Today's leads: spread over the hours that have passed (never in the future)
      if (created > now) created = today + (now - today) * (hour - 8) / 9;
      var rec = {
        id: 5001 + i, appId: "", source: pick(SOURCES),
        name: corp ? pick(CORP_A) + " " + pick(CORP_B) + " Pte Ltd" : (pick(FIRST) + " " + pick(LAST)).toUpperCase(),
        segment: corp ? "corporate" : "retail", branch: branch, product: prod.code, subProduct: sub.code, scheme: sch.code,
        amount: amount, officer: officer.name, createdAt: Math.round(created),
        convertedAt: null, closedAt: null, outcome: null, reason: "", disbursedAmount: 0, stages: []
      };
      ev(created, officer.name, "create", "lead", rec.id, branch);
      if (rnd() < .35) {
        var first = Math.round(amount * between(.75, 1.25) / 500) * 500;
        if (first !== amount) ev(created + between(1, 30) * HOUR, officer.name, "update", "lead", rec.id, branch, { field: "amount", oldValue: money(first), newValue: money(amount) });
      }

      var decided = created + between(.2, 4) * DAY;
      var r = rnd();
      if (r < .2) {
        // Rejected as a lead
        if (decided <= now) {
          rec.outcome = "rejected"; rec.closedAt = Math.round(decided); rec.reason = pick(LEAD_REASONS);
          ev(decided, officer.name, "reject", "lead", rec.id, branch, { field: "status", oldValue: "Active", newValue: "Rejected" });
        }
      } else if (r < .28) {
        // No follow-up: auto-closed as cold after 30 days
        var cold = created + 30 * DAY;
        if (cold <= now) { rec.outcome = "rejected"; rec.closedAt = Math.round(cold); rec.reason = "cold"; }
      } else if (decided <= now) {
        // Converted → stages
        rec.appId = String(15001 + i);
        rec.convertedAt = Math.round(decided);
        ev(decided, officer.name, "convert", "lead", rec.id, branch, { field: "status", oldValue: "Active", newValue: "Application " + rec.appId });
        var t = decided;
        for (var s = 0; s < stages.length; s++) {
          var st = stages[s];
          var factor = rnd() < .22 ? between(1.1, 2.6) : between(.25, 1);
          var end = t + st.tat * factor * HOUR;
          var stage = { id: st.id, start: Math.round(t), end: end <= now ? Math.round(end) : null };
          rec.stages.push(stage);
          if (stage.end === null) break;
          var act = STAGE_ACTOR[st.id], who = act.by === "officer" ? officer.name : act.by;
          if (st.id === "verification" && factor > 1.6) {
            ev(t + (end - t) / 2, who, "return", "application", rec.appId, branch, { field: "stage", oldValue: "Verification", newValue: "Preliminary" });
          }
          if (st.id === "creditAssessment" && rnd() < .13) {
            rec.outcome = "declined"; rec.closedAt = stage.end; rec.reason = pick(CREDIT_REASONS);
            ev(end, who, "decline", "application", rec.appId, branch, { field: "status", oldValue: "In Process", newValue: "Declined" });
            break;
          }
          var next = stages[s + 1];
          ev(end, who, act.action, "application", rec.appId, branch, st.id === "disbursement"
            ? { field: "amount", oldValue: "", newValue: money(amount) }
            : { field: "stage", oldValue: st.name, newValue: next ? next.name : "" });
          if (!next) { rec.outcome = "disbursed"; rec.closedAt = stage.end; rec.disbursedAmount = amount; }
          t = end;
        }
      }
      records.push(rec);
    }

    // Logins: most users sign in on working days
    for (var d = DAYS - 1; d >= 0; d--) {
      var day = today - d * DAY, wd = new Date(day).getDay(), weekend = wd === 0 || wd === 6;
      USERS.forEach(function (u) {
        if (rnd() < (weekend ? .08 : .8)) ev(day + between(7.5, 9.5) * HOUR, u.name, "login", "user", u.login, u.branch);
      });
    }
    return { records: records, events: events };
  }

  /* ------------------------------------------- Lead store (live demo) */
  function fromStore(LD, stages, now) {
    var en = (window.LOS_LOCALES && window.LOS_LOCALES.en) || {};
    var records = [], events = [];
    function reasonCode(text) {
      if (/^Auto-closed/.test(text || "")) return "cold";
      var code = Object.keys(REASON_KEYS).filter(function (k) { return en[REASON_KEYS[k]] === text; })[0];
      return code || "other";
    }
    LD.store.all().forEach(function (l) {
      var created = parseDay(l.createdOn);
      if (isNaN(created)) created = dayStart(now);
      created += 9 * HOUR;
      var by = l.createdBy && l.createdBy !== "Online Relationship" ? l.createdBy : "Suresh Pillai";
      var rec = {
        id: l.id, appId: l.appId || "", source: l.source, name: LD.leadName(l).toUpperCase(),
        segment: l.category === "individual" ? "retail" : "corporate", branch: l.branch, product: l.product,
        subProduct: l.subProduct, scheme: l.scheme, amount: +l.amount || 0, officer: l.officer || by, createdAt: created,
        convertedAt: null, closedAt: null, outcome: null, reason: "", disbursedAmount: 0, stages: []
      };
      var u = user(by);
      function ev(at, action, entity, id, extra) {
        events.push(Object.assign({ at: at, user: u.name, role: u.role, action: action, entity: entity, entityId: String(id),
          field: "", oldValue: "", newValue: "", branch: l.branch, ip: "10.20." + l.branch + "." + (20 + Math.max(0, USERS.indexOf(u))) }, extra || {}));
      }
      ev(created, "create", "lead", l.id);
      if (l.status === "rejected") {
        var on = parseDay(l.rejectedOn);
        rec.outcome = "rejected"; rec.reason = reasonCode(l.rejectReason);
        rec.closedAt = Math.max(created, isNaN(on) ? created : on + 12 * HOUR);
        ev(rec.closedAt, "reject", "lead", l.id, { field: "status", oldValue: "Active", newValue: "Rejected" });
      } else if (l.status === "converted") {
        // Current stage from the store; earlier stages laid out back from it at their TAT
        var idx = Math.max(0, stages.map(function (s) { return s.name; }).indexOf(l.stage));
        var cur = l.stageStartedAt ? new Date(l.stageStartedAt).getTime() : now - 6 * HOUR;
        var t = cur;
        for (var s = idx - 1; s >= 0; s--) t -= stages[s].tat * .8 * HOUR;
        rec.convertedAt = Math.round(t);
        rec.createdAt = Math.min(rec.createdAt, rec.convertedAt);
        for (s = 0; s <= idx; s++) {
          var end = s < idx ? t + stages[s].tat * .8 * HOUR : null;
          rec.stages.push({ id: stages[s].id, start: Math.round(t), end: end === null ? null : Math.round(end) });
          t = end;
        }
        ev(rec.convertedAt, "convert", "lead", l.id, { field: "status", oldValue: "Active", newValue: "Application " + l.appId });
      }
      records.push(rec);
    });
    return { records: records, events: events.filter(function (e) { return e.at <= now; }) };
  }

  /** Records + audit events for the reports, as of `now` (default: the current time) */
  function dataset(now) {
    now = now === undefined ? Date.now() : +now;
    var LD = window.LOS_LEAD, APP = window.LOS_APP;
    var stages = APP.STAGES.map(function (s) { return { id: s.id, name: s.name, tat: s.tat }; });
    var gen = generate(now, LD, stages), live = fromStore(LD, stages, now);
    var tat = {};
    stages.forEach(function (s) { tat[s.id] = s.tat; });
    return { records: gen.records.concat(live.records), events: gen.events.concat(live.events), tat: tat, users: USERS, now: now };
  }

  var R = window.LOS_REPORT = window.LOS_REPORT || {};
  R.SEED_VERSION = SEED_VERSION;
  R.USERS = USERS; R.REASON_KEYS = REASON_KEYS; R.FIELD_KEYS = FIELD_KEYS;
  R.dataset = dataset;
})(window);
