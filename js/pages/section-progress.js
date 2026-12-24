/* =============================================================================
 * SECTION PROGRESS — Previous / Next order and "Mark Completed" state of the
 * application sections · SF-34, SF-35
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/section-progress.test.js.
 *
 *   LOS_PROGRESS.neighbours(nav, id[, skip]) { prev, next } in section-menu order (Soon entries skipped;
 *                                           skip(item) → true also skips an entry, e.g. a
 *                                           Loan Details plan screen the application does not use)
 *                                           ({ id, key, href } or null; a section
 *                                           without a screen yet (href "#") → null)
 *   LOS_PROGRESS.TRACKED                    sections with Mark Completed
 *   LOS_PROGRESS.mark(appId, id, c, total)  customer c (or "all") completed;
 *                                           total = customers the section applies to
 *   LOS_PROGRESS.unmark(appId, id, c)       Reopen
 *   LOS_PROGRESS.isDone(appId, id, c)       that customer is completed
 *   LOS_PROGRESS.sectionDone(appId, id)     every customer is completed
 *   LOS_PROGRESS.groupDone(appId, ids)      every tracked section of a menu group
 *   LOS_PROGRESS.percent(appId[, applies])  whole % of tracked sections completed (header
 *                                           progress bar); applies(id) → false leaves out a
 *                                           section the application does not use
 *   LOS_PROGRESS.draft.get / save(appId, id[, values])
 *                                           form values of a section saved as they
 *                                           are (draft: no required-field checks),
 *                                           for screens without a store of their own
 *
 * Store (sessionStorage "los.progress", dropped with the lead store):
 *   { <appId>: { <sectionId>: { done: { "<c>": true }, total: n } } }
 *   Until something is marked, the demo seed (SEED) applies: application 11238
 *   (Pre-Disbursement) has Basic Details, Asset Details and Documentation completed,
 *   so the section menu shows its ticks.
 *   drafts: sessionStorage "los.drafts" { <appId>: { <sectionId>: { name: value } } }
 * Completion does not block Submit yet (OQ-53).
 * ========================================================================== */
(function (window) {
  "use strict";

  var TRACKED = ["basic", "customer.income", "customer.employment", "customer.identification", "customer.address", "customer.debt", "customer.living", "customer.repayment", "customer.additional", "customer.references", "asset", "documentation", "loan.params", "loan.stepUpDown", "loan.freeFormat", "insurance.quotation", "insurance.info", "charges", "policy.bureau", "policy.affordability", "policy.creditScore", "policy.check", "policy.exception", "offering.details", "offering.downPayment", "offering.loanKit"];

  /** Menu items in order (groups flattened), as LOS_APP_NAV lists them */
  function flatten(nav) {
    var out = [];
    (nav || []).forEach(function (item) {
      if (item.children) item.children.forEach(function (c) { out.push(c); });
      else out.push(item);
    });
    return out;
  }

  function built(item) { return !!(item && item.href && item.href !== "#"); }

  function neighbours(nav, id, skip) {
    var list = flatten(nav), i = -1;
    list.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i < 0) return { prev: null, next: null };
    // Entries that are still Soon are skipped (SF-95): Loan Parameters ↔ Charges across Insurance
    var pick = function (step) {
      for (var k = i + step; k >= 0 && k < list.length; k += step) {
        if (built(list[k]) && !(skip && skip(list[k]))) return { id: list[k].id, key: list[k].key, href: list[k].href };
      }
      return null;
    };
    return { prev: pick(-1), next: pick(1) };
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.progress";
  var LEAD_VERSION_KEY = "los.leads.version";

  function ss() { try { return window.sessionStorage; } catch (e) { return null; } }
  var DRAFT_KEY = "los.drafts";
  // Demo seed of completed sections (see the header)
  var SEED = {
    "11238": {
      basic: { done: { all: true }, total: 1 },
      asset: { done: { all: true }, total: 1 },
      documentation: { done: { all: true }, total: 1 }
    }
  };
  function start(key) { return (key || STORE_KEY) === STORE_KEY ? JSON.parse(JSON.stringify(SEED)) : {}; }
  function readAll(key) {
    var s = ss();
    if (!s) return start(key);
    try {
      var o = JSON.parse(s.getItem(key || STORE_KEY) || "null");
      if (o && o.v === s.getItem(LEAD_VERSION_KEY) && o.data) return o.data;
    } catch (e) { /* corrupt → start again */ }
    return start(key);
  }
  function writeAll(data, key) {
    var s = ss();
    if (!s) return;
    try { s.setItem(key || STORE_KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); } catch (e) { /* private mode */ }
  }

  function section(data, appId, id) {
    var a = data[String(appId)] = data[String(appId)] || {};
    return a[id] = a[id] || { done: {}, total: 1 };
  }

  function mark(appId, id, c, total) {
    var data = readAll(), s = section(data, appId, id);
    s.done[String(c)] = true;
    if (typeof total === "number" && total > 0) s.total = total;
    writeAll(data);
  }

  function unmark(appId, id, c) {
    var data = readAll(), s = section(data, appId, id);
    delete s.done[String(c)];
    writeAll(data);
  }

  function get(appId, id) {
    var a = readAll()[String(appId)];
    return a && a[id] ? a[id] : null;
  }

  function isDone(appId, id, c) { var s = get(appId, id); return !!(s && s.done[String(c)]); }

  function sectionDone(appId, id) {
    var s = get(appId, id);
    return !!s && s.total > 0 && Object.keys(s.done).length >= s.total;
  }

  /** A menu group (e.g. Customer) is done when its tracked sections are */
  function groupDone(appId, ids) {
    var tracked = (ids || []).filter(function (x) { return TRACKED.indexOf(x) > -1; });
    return tracked.length > 0 && tracked.every(function (x) { return sectionDone(appId, x); });
  }

  /** Header progress bar: share of the tracked sections the application uses that are completed */
  function percent(appId, applies) {
    var ids = TRACKED.filter(function (x) { return !applies || applies(x); });
    if (!ids.length) return 0;
    var done = ids.filter(function (x) { return sectionDone(appId, x); }).length;
    return Math.round(done * 100 / ids.length);
  }

  var draft = {
    get: function (appId, id) {
      var a = readAll(DRAFT_KEY)[String(appId)];
      return a && a[id] ? JSON.parse(JSON.stringify(a[id])) : null;
    },
    save: function (appId, id, values) {
      var all = readAll(DRAFT_KEY), k = String(appId);
      all[k] = all[k] || {};
      all[k][id] = JSON.parse(JSON.stringify(values || {}));
      writeAll(all, DRAFT_KEY);
    }
  };

  window.LOS_PROGRESS = {
    draft: draft,
    TRACKED: TRACKED, neighbours: neighbours,
    mark: mark, unmark: unmark, isDone: isDone, sectionDone: sectionDone, groupDone: groupDone, percent: percent,
    clear: function () { var s = ss(); if (s) { s.removeItem(STORE_KEY); s.removeItem(DRAFT_KEY); } }
  };
})(window);
