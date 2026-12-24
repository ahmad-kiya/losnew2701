/* =============================================================================
 * LOS — GLOBAL SEARCH CORE  (LOS.SearchCore, SF-124 / SF-125)
 * -----------------------------------------------------------------------------
 * Plain functions behind the Kiya AI Spotlight search (js/app.js Search). No DOM
 * access, so tests/search-core.test.js loads this file unchanged.
 *
 *   records(A, L, t)              applications (LOS_APP) and open / rejected leads
 *                                 (LOS_LEAD) as search records
 *   match(records, screens, q)    → { top, apps, leads, screens }, ranked
 *   intent(q, t, stages, tAlt)    → { type, stage?, period? } | null  (fixed demo
 *                                 rules, OQ-124: no AI backend yet). tAlt: a second
 *                                 translator (EN) whose words are also accepted
 *   answer(intent, records, now)  → { type, kind, value, count, items }
 *   currency(L)                   region-pack currency (first of LOS_LEAD.CURRENCIES)
 *
 * `t` is a translator (key → text). Question words come from locale keys
 * (spotlight.intent.*), "|"-separated, so each language has its own.
 * Replace records() / intent() / answer() with a search API and an AI service.
 * ========================================================================== */
(function (window) {
  "use strict";

  var MAX = 6;          // rows per group
  var MAX_ITEMS = 5;    // records listed under an answer

  /** Lower case, no accents / Arabic vowel marks, one Arabic letter form, single spaces. */
  function normalize(s) {
    return String(s == null ? "" : s).toLowerCase()
      .normalize("NFD").replace(/[̀-ًͯ-ٰٟ]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/\s+/g, " ").trim();
  }

  function digits(s) { return String(s == null ? "" : s).replace(/\D/g, ""); }

  /** How well one text matches the query: 4 exact, 3 starts with, 2 a word starts with, 1 contains, 0 none. */
  function scoreText(text, nq) {
    var s = normalize(text);
    if (!s || !nq) return 0;
    if (s === nq) return 4;
    if (s.indexOf(nq) === 0) return 3;
    var i = s.indexOf(nq);
    if (i < 0) return 0;
    return /[\s\-_/(.,]/.test(s.charAt(i - 1)) ? 2 : 1;
  }

  /** Best score over a record's keys; mobile / ID numbers also match on digits only. */
  function scoreKeys(keys, q) {
    var nq = normalize(q), dq = /^[\d\s+()-]+$/.test(q) ? digits(q) : "";
    var best = 0;
    (keys || []).forEach(function (k) {
      best = Math.max(best, scoreText(k, nq));
      if (dq.length >= 2) {
        var dk = digits(k);
        if (dk && dk === dq) best = Math.max(best, 4);
        else if (dk.indexOf(dq) > -1) best = Math.max(best, 1);
      }
    });
    return best;
  }

  function currency(L) {
    return (L && L.CURRENCIES && L.CURRENCIES[0]) || "";
  }

  /* -------------------------------------------------------------- Records */
  function records(A, L, t) {
    var out = [];
    if (A) A.all().forEach(function (v) {
      var l = v.lead;
      var status = v.closed ? t("appClosed." + v.closed) : t("appStage." + v.stage.id);
      out.push({
        type: "app", id: v.appId, label: v.appId, name: v.name, amount: l.amount || 0,
        product: v.subProductName, status: status, mobile: v.mobileFull, officer: v.officer,
        stageId: v.stage.id, open: v.open, closed: v.closed, createdOn: l.createdOn || "",
        detail: v.subProductName + " · " + status,
        keys: [v.appId, v.name, l.mobile, l.idNumber, l.tin, l.email],
        href: "app-overview.html?app=" + encodeURIComponent(v.appId)
      });
    });
    if (L) L.store.all().forEach(function (l) {
      if (l.status === "converted") return; // shown as its application
      var s = L.subProduct(l.product, l.subProduct);
      var status = t(l.status === "rejected" ? "status.rejected" : "search.activeLead");
      out.push({
        type: "lead", id: String(l.id), label: t("search.leadNo").replace("{id}", l.id), name: L.leadName(l), amount: l.amount || 0,
        product: s ? s.name : "", status: status, mobile: ((l.mobileCc || "") + " " + (l.mobile || "")).trim(),
        officer: l.officer || l.createdBy || "", leadStatus: l.status, createdOn: l.createdOn || "",
        detail: (s ? s.name + " · " : "") + status,
        keys: [String(l.id), L.leadName(l), l.mobile, l.idNumber, l.tin, l.email],
        href: "lead-creation.html?id=" + encodeURIComponent(l.id)
      });
    });
    return out;
  }

  /* ---------------------------------------------------------------- Match */
  /** screens: [{ id, label, parents, href }] with translated text. */
  function match(recs, screens, q) {
    q = String(q || "").trim();
    var empty = { top: null, apps: [], leads: [], screens: [] };
    if (q.length < 2) return empty;

    function ranked(list, scorer) {
      return list.map(function (r, i) { return { r: r, s: scorer(r), i: i }; })
        .filter(function (x) { return x.s > 0; })
        .sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    }
    var nq = normalize(q);
    var apps = ranked(recs.filter(function (r) { return r.type === "app"; }), function (r) { return scoreKeys(r.keys, q); }).slice(0, MAX);
    var leads = ranked(recs.filter(function (r) { return r.type === "lead"; }), function (r) { return scoreKeys(r.keys, q); }).slice(0, MAX);
    var scr = ranked(screens || [], function (s) {
      return scoreText(s.label, nq) || (scoreText(s.parents, nq) ? .5 : 0);
    }).slice(0, MAX);

    // Best overall; on a tie applications come first, then leads, then screens
    var top = null;
    [apps, leads, scr].forEach(function (g) { if (g[0] && (!top || g[0].s > top.s)) top = g[0]; });
    return {
      top: top ? top.r : null,
      apps: apps.map(function (x) { return x.r; }),
      leads: leads.map(function (x) { return x.r; }),
      screens: scr.map(function (x) { return x.r; })
    };
  }

  /* --------------------------------------------------------------- Intent */
  function words(ts, key) {
    var out = [];
    ts.forEach(function (t) { if (t) out = out.concat(String(t(key) || "").split("|").map(normalize).filter(Boolean)); });
    return out;
  }
  function has(nq, list) {
    return list.some(function (w) { return nq.indexOf(w) > -1; });
  }

  /** stages: [{ id, names: [EN name, translated name] }]. Longest name wins. */
  function findStage(nq, stages) {
    var hit = null, len = 0;
    (stages || []).forEach(function (s) {
      s.names.forEach(function (n) {
        var w = normalize(n);
        if (w && nq.indexOf(w) > -1 && w.length > len) { hit = s.id; len = w.length; }
      });
    });
    return hit;
  }

  function intent(q, t, stages, tAlt) {
    var nq = normalize(q);
    t = [t, tAlt];
    if (nq.length < 3) return null;
    var stage = findStage(nq, stages);

    if (has(nq, words(t, "spotlight.intent.total"))) return { type: "total", stage: stage };
    if (has(nq, words(t, "spotlight.intent.disbursed"))) return { type: "disbursed", stage: null };
    if (has(nq, words(t, "spotlight.intent.rejected"))) return { type: "rejected", stage: null };
    if (has(nq, words(t, "spotlight.intent.lead"))) {
      if (has(nq, words(t, "spotlight.intent.today"))) return { type: "newLeads", period: "today", stage: null };
      if (has(nq, words(t, "spotlight.intent.week"))) return { type: "newLeads", period: "week", stage: null };
    }
    if (has(nq, words(t, "spotlight.intent.pending"))) return { type: "pending", stage: stage };
    return null;
  }

  /* --------------------------------------------------------------- Answer */
  function isoDay(d) {
    var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4);
    return z.toISOString().slice(0, 10);
  }

  function answer(it, recs, now) {
    if (!it) return null;
    now = now || new Date();
    var list;
    if (it.type === "pending" || it.type === "total") {
      list = recs.filter(function (r) { return r.type === "app" && r.open && (!it.stage || r.stageId === it.stage); });
    } else if (it.type === "disbursed") {
      list = recs.filter(function (r) { return r.type === "app" && r.closed === "disbursed"; });
    } else if (it.type === "rejected") {
      list = recs.filter(function (r) { return r.type === "lead" && r.leadStatus === "rejected"; });
    } else if (it.type === "newLeads") {
      var today = isoDay(now), from = isoDay(new Date(now.getTime() - 6 * 864e5));
      list = recs.filter(function (r) {
        var d = r.createdOn;
        return d && (it.period === "today" ? d === today : d >= from && d <= today);
      });
      list.sort(function (a, b) { return a.createdOn < b.createdOn ? 1 : a.createdOn > b.createdOn ? -1 : 0; });
    } else return null;

    var sum = list.reduce(function (n, r) { return n + (Number(r.amount) || 0); }, 0);
    var kind = it.type === "total" || it.type === "disbursed" ? "sum" : "count";
    return {
      type: it.type, stage: it.stage || null, period: it.period || null,
      kind: kind, value: kind === "sum" ? sum : list.length, count: list.length, sum: sum,
      items: list.slice(0, MAX_ITEMS)
    };
  }

  /* ---------------------------------------------------------- Header hint
   * The header search bar types a few sample searches, then rests (P§173).
   * Samples come from the demo data, so nothing client-specific is fixed here. */
  var HINT = { start: 600, type: 70, erase: 30, hold: 1600, gap: 400, loops: 3 };

  /** [{ lead, text, mono }]: a lead name, an application number, two questions */
  function hintSamples(recs, t) {
    recs = recs || [];
    var lead = recs.filter(function (r) { return r.type === "lead" && r.name; })[0];
    var app = recs.filter(function (r) { return r.type === "app" && r.id; })[0];
    var out = [];
    if (lead) out.push({ lead: t("searchHint.find"), text: lead.name, mono: false });
    if (app) out.push({ lead: t("searchHint.open"), text: app.id, mono: true });
    out.push({ lead: t("searchHint.ask"), text: t("spotlight.suggest.pending"), mono: false });
    out.push({ lead: t("searchHint.ask"), text: t("spotlight.suggest.week"), mono: false });
    return out;
  }

  /** Typewriter frames for samples of these lengths: { i: sample, n: characters
   *  shown, delay: ms before the next frame }. Types, holds, erases, next sample;
   *  `loops` times through the list. The caller waits HINT.start before frame 0. */
  function hintFrames(lengths, loops) {
    var out = [];
    loops = loops == null ? HINT.loops : loops;
    for (var l = 0; l < loops; l++) {
      lengths.forEach(function (len, i) {
        var n;
        for (n = 1; n <= len; n++) out.push({ i: i, n: n, delay: n === len ? HINT.hold : HINT.type });
        for (n = len - 1; n >= 0; n--) out.push({ i: i, n: n, delay: n === 0 ? HINT.gap : HINT.erase });
      });
    }
    return out;
  }

  /** Local calendar day as yyyy-mm-dd (storage key only, never shown) */
  function dayKey(d) {
    function p(x) { return (x < 10 ? "0" : "") + x; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  /** Plays once a day, then only on the Dashboard */
  function hintDue(lastDay, today, onDashboard) {
    return lastDay !== today || !!onDashboard;
  }

  window.LOS = window.LOS || {};
  window.LOS.SearchCore = {
    normalize: normalize, scoreKeys: scoreKeys, currency: currency,
    records: records, match: match, intent: intent, answer: answer,
    HINT: HINT, hintSamples: hintSamples, hintFrames: hintFrames, dayKey: dayKey, hintDue: hintDue
  };
})(window);
