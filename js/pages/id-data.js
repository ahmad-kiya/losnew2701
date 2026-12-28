/* =============================================================================
 * IDENTIFICATION — ID types, entry rules, required IDs, expiry, store
 * (BRD §15.4.4 Identification Details) · SF-29…33
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/id-rules.test.js.
 *
 *   LOS_ID.types(category)                 ID type codes offered (region pack)
 *   LOS_ID.clean(type, value)              number as typed → allowed characters
 *   LOS_ID.formatError / helpKey / maxLength / digitsOnly(type …)  number format rules
 *   LOS_ID.mask(type, value)               number for display: all but the last 4 hidden
 *                                          (types with mask in the region pack: Aadhaar)
 *   LOS_ID.needsExpiry(type)               false for IDs that never expire
 *   LOS_ID.validity(expiry, today)         days from today to expiry (− = expired)
 *   LOS_ID.status(rec, today)              valid | expiring | expired | noExpiry
 *   LOS_ID.alerts(list, today)             records with Alert for Renew that need renewal
 *   LOS_ID.required(customer, opts)        [{ type, reasonKey }] required IDs
 *   LOS_ID.missing(list, customer, opts)   required types not captured
 *   LOS_ID.check(rec, list, today)         { field: errorKey } for one record
 *   LOS_ID.seed(applicant, opts)           records from the lead / demo data
 *   LOS_ID.store.get / save                per application + customer
 *
 * Record (one per application and customer):
 *   { ids: [{ id, type, number, issue, expiry, renewal: "yes"|"no"|"",
 *             alert: true|false, src: "lead" | "" }] }
 * src "lead" = the ID captured on the lead: type and number are locked and it
 * cannot be deleted. Labels: lead.idType.<code> (codes never change with
 * language). Dates are ISO yyyy-mm-dd.
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ---------------------------------------------------------- Region pack */
  // ID types and number formats of the country. The demo runs the India pack
  // (LOS_REGION).
  //   format:   per type — digits: strip anything else; upper: capitals and digits only;
  //             max: most characters; pattern: full-number check (id.badFormat)
  //   noExpiry: types without an expiry date (OQ-50)
  //   required: IDs every customer must have
  var REGIONS = {
    in: {
      individual: ["PAN", "AADHAAR", "PASSPORT", "DL", "VOTER"],
      corporate: ["PAN", "CIN", "GSTIN"],
      format: {
        PAN: { upper: true, max: 10, pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/ },
        AADHAAR: { digits: true, max: 12, pattern: /^[0-9]{12}$/, mask: true },
        CIN: { upper: true, max: 21, pattern: /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/ },
        GSTIN: { upper: true, max: 15, pattern: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/ },
        VOTER: { upper: true, max: 10 }
      },
      noExpiry: ["PAN", "AADHAAR", "VOTER", "CIN", "GSTIN"],
      required: [{ type: "PAN", reasonKey: "id.reason.all" }],
      leadType: "AADHAAR"   // preselected on Lead Conversion for an individual without an ID
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  /* ------------------------------------------------------ Client overlay */
  // MFL: a Driving License is required for Motor Vehicle Finance, from the
  // primary applicant (OQ-51).
  var OVERLAY = {
    required: [{ type: "DL", subProducts: ["MVF"], category: "individual", roles: ["primary"], reasonKey: "id.reason.mvf" }]
  };

  // Days before expiry that count as "expiring soon" (OQ-47)
  var ALERT_DAYS = 30;

  /* -------------------------------------------------------------- Dates */
  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(d) { return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(s, n) { var d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function addYears(s, n) { var d = parse(s); d.setUTCFullYear(d.getUTCFullYear() + n); return iso(d); }

  /* -------------------------------------------------------------- Types */
  function types(category) { return region()[category === "individual" ? "individual" : "corporate"].slice(); }

  function clean(type, value) {
    var f = region().format[type], s = String(value === null || value === undefined ? "" : value);
    if (!f) return s;
    if (f.digits) s = s.replace(/\D/g, "");
    if (f.upper) s = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
    return f.max ? s.slice(0, f.max) : s;
  }
  /** i18n key of the format error for a typed number, or "" when it is fine */
  function formatError(type, value) {
    var f = region().format[type], s = String(value === null || value === undefined ? "" : value).trim();
    if (!f || !s) return "";
    if (clean(type, s) !== s) return f.digits ? "id.digitsOnly" : "id.badFormat";
    return f.pattern && !f.pattern.test(s) ? "id.badFormat" : "";
  }
  /** Help text key for the number field (format hint), "" when none */
  function helpKey(type) { return region().format[type] && region().format[type].pattern ? "id.fmt." + type : ""; }
  function maxLength(type) { var f = region().format[type]; return f && f.max ? f.max : 30; }
  /** true when the number is digits only (numeric keypad on phones) */
  function digitsOnly(type) { var f = region().format[type]; return !!(f && f.digits); }

  /** Number for display: types marked `mask` show only the last 4, in groups of 4 */
  function mask(type, value) {
    var f = region().format[type], s = String(value === null || value === undefined ? "" : value);
    if (!f || !f.mask || s.length <= 4) return s;
    return (s.slice(0, -4).replace(/./g, "X") + s.slice(-4)).replace(/(.{4})(?=.)/g, "$1 ");
  }

  function needsExpiry(type) { return region().noExpiry.indexOf(type) < 0; }

  /** Days from today to the expiry date (negative once expired); null without one */
  function validity(expiry, today) {
    var e = parse(expiry), t = parse(today || todayIso());
    return e && t ? Math.round((e - t) / 864e5) : null;
  }

  function status(rec, today) {
    if (!needsExpiry(rec.type) || !rec.expiry) return "noExpiry";
    var d = validity(rec.expiry, today);
    return d < 0 ? "expired" : d <= ALERT_DAYS ? "expiring" : "valid";
  }

  /** Records with Alert for Renew ticked that are expiring or expired */
  function alerts(list, today) {
    return (list || []).filter(function (r) {
      var s = status(r, today);
      return r.alert && (s === "expiring" || s === "expired");
    });
  }

  /* ------------------------------------------------------- Required IDs */
  // customer: { category, role } · opts: { subProduct }
  function required(customer, opts) {
    var c = customer || {}, sub = (opts || {}).subProduct;
    var out = region().required.slice();
    OVERLAY.required.forEach(function (r) {
      if (r.category && r.category !== c.category) return;
      if (r.roles && r.roles.indexOf(c.role) < 0) return;
      if (r.subProducts && r.subProducts.indexOf(sub) < 0) return;
      out.push({ type: r.type, reasonKey: r.reasonKey });
    });
    return out;
  }

  function missing(list, customer, opts) {
    var have = (list || []).map(function (r) { return r.type; });
    return required(customer, opts).filter(function (r) { return have.indexOf(r.type) < 0; }).map(function (r) { return r.type; });
  }

  /* ---------------------------------------------------------- Checks */
  // → { type?, number?, issue?, expiry? : i18n key } — empty object when fine
  function check(rec, list, today) {
    var e = {}, td = today || todayIso();
    if (!rec.type) e.type = "wiz.required";
    else if ((list || []).some(function (r) { return r.type === rec.type && String(r.id) !== String(rec.id); })) e.type = "id.duplicate";
    var num = String(rec.number || "").trim();
    if (!num) e.number = "wiz.required";
    else if (rec.type && formatError(rec.type, num)) e.number = formatError(rec.type, num);
    if (!rec.issue) e.issue = "wiz.required";
    else if (parse(rec.issue) > parse(td)) e.issue = "id.issueFuture";
    if (rec.type && needsExpiry(rec.type)) {
      if (!rec.expiry) e.expiry = "wiz.required";
      else if (rec.issue && parse(rec.expiry) <= parse(rec.issue)) e.expiry = "bi.expiryAfterIssue";
    }
    return e;
  }

  /* ---------------------------------------------------------------- Seed */
  function hash(s) { return String(s).split("").reduce(function (h, c) { return (h * 31 + c.charCodeAt(0)) % 9973; }, 7); }

  function demoDates(type, number, today, expiresIn) {
    var h = hash(type + number);
    if (!needsExpiry(type)) return { issue: addDays(today, -(900 + h % 3000)), expiry: "" };
    var life = type === "DL" ? 5 : 10;
    if (typeof expiresIn === "number") {
      var exp = addDays(today, expiresIn);
      return { issue: addYears(exp, -life), expiry: exp };
    }
    // Issued 30 days to (life − 1) years ago → still valid for a year or more
    var issue = addDays(today, -(30 + h % ((life - 1) * 365)));
    return { issue: issue, expiry: addYears(issue, life) };
  }

  /**
   * Records for a customer from the lead and the demo data.
   *   applicant: { category, newTin, oldTin, dl }
   *     newTin = tax ID (India: PAN) · oldTin = national ID (India: Aadhaar)
   *   opts: { lead: { type, number } (primary only), today, dlExpiresIn }
   */
  function seed(a, opts) {
    var o = opts || {}, today = o.today || todayIso(), ids = [], offered = types(a.category);
    function add(type, number, src) {
      if (!number || offered.indexOf(type) < 0 || ids.some(function (r) { return r.type === type; })) return;
      var d = demoDates(type, number, today, type === "DL" ? o.dlExpiresIn : undefined);
      ids.push({ id: ids.length + 1, type: type, number: String(number), issue: d.issue, expiry: d.expiry,
        renewal: "no", alert: needsExpiry(type), src: src || "" });
    }
    if (o.lead && o.lead.type) add(o.lead.type, o.lead.number, "lead");
    add("PAN", a.newTin, o.lead ? "lead" : "");
    add("AADHAAR", a.oldTin);
    add("DL", a.dl);
    return { ids: ids };
  }

  function blank() { return { ids: [] }; }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage, dropped with the lead store (new seed version or demo reset)
  var STORE_KEY = "los.ids";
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

  function leadType() { return region().leadType || ""; }

  window.LOS_ID = {
    leadType: leadType,
    ALERT_DAYS: ALERT_DAYS,
    types: types, clean: clean, formatError: formatError, helpKey: helpKey, maxLength: maxLength, digitsOnly: digitsOnly, mask: mask, needsExpiry: needsExpiry,
    validity: validity, status: status, alerts: alerts,
    required: required, missing: missing, check: check,
    seed: seed, blank: blank, store: store, today: todayIso
  };
})(window);
