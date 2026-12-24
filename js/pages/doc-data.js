/* =============================================================================
 * DOCUMENTATION — Document Checklist (BRD §15.7.1): checklist rules, upload
 * rules, status, store · SF-79…83 (OQ-94…98)
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/doc-rules.test.js.
 *
 *   LOS_DOCS.GROUPS / TYPES / STAGES     codes (labels doc.group.<g>, doc.type.<t>)
 *   LOS_DOCS.rules()                     checklist rules: region pack + client overlay
 *   LOS_DOCS.checklist(ctx, uploads)     rows: one per customer × required document,
 *                                        merged with the uploads, plus extra uploads
 *   LOS_DOCS.status(u, stage)            uploaded | pending | deferred (OQ-98)
 *   LOS_DOCS.checkFile(f)                { file: errorKey } (type, size; OQ-96)
 *   LOS_DOCS.checkUpload(u, ctx)         { field: errorKey }
 *   LOS_DOCS.flag(row, today)            "expired" | "expiring" | ""
 *   LOS_DOCS.counts(rows) / completionIssues(rows)
 *   LOS_DOCS.seed(list, now) / store.get / save(appId[, rec])
 *
 * ctx: { product, subProduct, stage (stage id), customers: [{ idx, role,
 *        category, name }], assetTypes: ["vehicle", …] }
 * Upload: { id, cust, group, doc, osv, number, expiry, alert, alertDate, lat, lng,
 *   deferStage, remarks, file: { name, size, type, data? }, sample, custodian,
 *   by, at, verification }
 * The BRD's product-wise sheet (Document Checklist.xlsx) was not supplied: the
 * rules below are sample data (OQ-94). Replace with the Document Checklist
 * Master (§21.10): GET /api/doc-checklist?product=&subProduct=&stage=
 * ========================================================================== */
(function (window) {
  "use strict";

  var STAGES = ["preliminary", "verification", "creditAssessment", "offering", "preDisbursement", "disbursement"];
  var GROUPS = ["identity", "income", "address", "company", "collateral", "loan", "other"];
  // Document types per group (Add New Document picks from these)
  var TYPES = {
    identity: ["pan", "aadhaar", "dl", "passport", "photo"],
    income: ["payslips", "bankStatement", "employmentLetter", "taxReturn"],
    address: ["utilityBill"],
    company: ["certIncorp", "boardResolution", "financials", "companyPan", "gstCert", "guaranteeDeed"],
    collateral: ["vehicleQuote", "vehicleReg", "valuation", "titleDeed", "depositCert", "guaranteeCopy"],
    loan: ["offerLetter", "loanAgreement", "insurance", "ddMandate"],
    other: ["otherDoc"]
  };
  var VERIFICATION = ["pending", "verified", "rejected"];
  var YES_NO = ["yes", "no"];
  var FILE = { exts: ["pdf", "jpg", "jpeg", "png"], maxBytes: 5 * 1024 * 1024, keepBytes: 1024 * 1024 };
  var MAX_REMARKS = 100;

  function groupOf(doc) {
    var g = null;
    GROUPS.forEach(function (k) { if (TYPES[k].indexOf(doc) > -1) g = k; });
    return g;
  }

  /* -------------------------------------------------------- Checklist rules */
  // A rule: { doc, stage, mandatory, expiry, numberReq,
  //   cat: "individual" | "corporate" (both when absent),
  //   roles: ["primary", …] (all when absent), subProducts: [..] (all when absent),
  //   asset: "vehicle" | … (only when the application has that collateral),
  //   app: true  (one per application, kept against the primary) }
  // Region pack (India): identity documents; PAN mandatory for everyone.
  var REGIONS = {
    in: {
      rules: [
        { doc: "pan", cat: "individual", stage: "preliminary", mandatory: true, numberReq: true },
        { doc: "aadhaar", cat: "individual", stage: "preliminary", mandatory: false, numberReq: true },
        { doc: "dl", cat: "individual", roles: ["primary"], subProducts: ["MVF"], stage: "preliminary", mandatory: true, expiry: true, numberReq: true },
        { doc: "photo", cat: "individual", stage: "preliminary", mandatory: false },
        { doc: "companyPan", cat: "corporate", stage: "preliminary", mandatory: true, numberReq: true },
        { doc: "gstCert", cat: "corporate", stage: "preliminary", mandatory: false, numberReq: true }
      ]
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  // Client overlay (MFL): product documents
  var OVERLAY = {
    rules: [
      { doc: "payslips", cat: "individual", roles: ["primary", "coApplicant"], stage: "preliminary", mandatory: true },
      { doc: "bankStatement", cat: "individual", roles: ["primary", "coApplicant"], stage: "preliminary", mandatory: true },
      { doc: "employmentLetter", cat: "individual", roles: ["primary"], subProducts: ["UPL"], stage: "preliminary", mandatory: true },
      { doc: "utilityBill", cat: "individual", roles: ["primary"], stage: "preliminary", mandatory: false },
      { doc: "certIncorp", cat: "corporate", stage: "preliminary", mandatory: true, numberReq: true },
      { doc: "boardResolution", cat: "corporate", roles: ["primary"], stage: "preliminary", mandatory: true },
      { doc: "financials", cat: "corporate", stage: "verification", mandatory: true },
      { doc: "guaranteeDeed", roles: ["guarantor"], stage: "creditAssessment", mandatory: true },
      // Collateral documents follow the Asset Details types (one per application)
      { doc: "vehicleQuote", asset: "vehicle", app: true, stage: "preliminary", mandatory: true },
      { doc: "vehicleReg", asset: "vehicle", app: true, stage: "preDisbursement", mandatory: true, numberReq: true },
      { doc: "titleDeed", asset: "realEstate", app: true, stage: "preliminary", mandatory: true, numberReq: true },
      { doc: "valuation", asset: "realEstate", app: true, stage: "verification", mandatory: true, expiry: true },
      { doc: "depositCert", asset: "lien", app: true, stage: "preliminary", mandatory: true, numberReq: true },
      { doc: "guaranteeCopy", asset: "guarantee", app: true, stage: "preliminary", mandatory: true, expiry: true, numberReq: true },
      // Loan documents
      { doc: "offerLetter", app: true, stage: "offering", mandatory: true },
      { doc: "loanAgreement", app: true, stage: "preDisbursement", mandatory: true, numberReq: true },
      { doc: "insurance", app: true, stage: "preDisbursement", mandatory: true, expiry: true, numberReq: true },
      { doc: "ddMandate", app: true, stage: "preDisbursement", mandatory: false }
    ]
  };
  function rules() { return (REGIONS[ACTIVE_REGION] || REGIONS.in).rules.concat(OVERLAY.rules); }

  function stageIdx(id) { return STAGES.indexOf(id); }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return isoDate(new Date()); }

  function applies(r, c, ctx) {
    if (r.cat && r.cat !== (c.category === "individual" ? "individual" : "corporate")) return false;
    if (r.roles && r.roles.indexOf(c.role) < 0) return false;
    if (r.subProducts && r.subProducts.indexOf(ctx.subProduct) < 0) return false;
    if (r.asset && (ctx.assetTypes || []).indexOf(r.asset) < 0) return false;
    return true;
  }

  /** Uploaded | pending | deferred; a deferral ends when the application reaches its stage (OQ-98) */
  function status(u, stage) {
    if (!u) return "pending";
    if (u.file || u.sample) return "uploaded";
    if (u.deferStage && stageIdx(stage) < stageIdx(u.deferStage)) return "deferred";
    return "pending";
  }

  function rowOf(rule, c, u, ctx, key) {
    var st = status(u, ctx.stage);
    return {
      key: key, cust: c.idx, role: c.role, name: c.name, group: groupOf(rule.doc), doc: rule.doc,
      mandatory: !!rule.mandatory, expiryApplicable: !!rule.expiry, numberReq: !!rule.numberReq,
      stage: rule.stage, status: st, upload: u || null,
      verification: st === "uploaded" ? (u.verification || "pending") : "",
      inChecklist: true
    };
  }

  /**
   * Rows for every customer and document required up to the current stage
   * (OQ-95), with their upload; uploads outside the checklist follow.
   */
  function checklist(ctx, uploads) {
    var rows = [], used = {}, cur = stageIdx(ctx.stage);
    var all = rules().filter(function (r) { return stageIdx(r.stage) <= cur; });
    var primary = (ctx.customers || [])[0];
    (ctx.customers || []).forEach(function (c) {
      all.forEach(function (r) {
        if (r.app || !applies(r, c, ctx)) return;
        var key = r.doc + "#" + c.idx;
        var u = latest(uploads, c.idx, r.doc);
        if (u) used[u.id] = true;
        rows.push(rowOf(r, c, u, ctx, key));
      });
    });
    if (primary) all.forEach(function (r) {
      if (!r.app || !applies(r, primary, ctx)) return;
      var u = latest(uploads, primary.idx, r.doc);
      if (u) used[u.id] = true;
      rows.push(rowOf(r, primary, u, ctx, r.doc + "#app"));
    });
    // Add New Document: uploads that are not on the checklist
    (uploads || []).forEach(function (u) {
      if (used[u.id]) return;
      var c = (ctx.customers || []).filter(function (x) { return x.idx === Number(u.cust); })[0];
      if (!c) return;
      var st = status(u, ctx.stage);
      rows.push({ key: "u" + u.id, cust: c.idx, role: c.role, name: c.name, group: u.group || groupOf(u.doc), doc: u.doc,
        mandatory: false, expiryApplicable: !blank(u.expiry), numberReq: false, stage: ctx.stage, status: st, upload: u,
        verification: st === "uploaded" ? (u.verification || "pending") : "", inChecklist: false });
    });
    return rows;
  }
  function latest(uploads, cust, doc) {
    var hit = null;
    (uploads || []).forEach(function (u) { if (Number(u.cust) === Number(cust) && u.doc === doc && (!hit || u.id > hit.id)) hit = u; });
    return hit;
  }
  /** The checklist rule behind a document of a customer (null when not on the checklist) */
  function ruleFor(ctx, cust, doc) {
    var c = (ctx.customers || []).filter(function (x) { return x.idx === Number(cust); })[0];
    if (!c) return null;
    var cur = stageIdx(ctx.stage);
    return rules().filter(function (r) {
      return r.doc === doc && stageIdx(r.stage) <= cur && (r.app ? c.idx === ctx.customers[0].idx && applies(r, c, ctx) : applies(r, c, ctx));
    })[0] || null;
  }

  /* ------------------------------------------------------------ Rules */
  /** f: { name, size } → { file: errorKey } (PDF / JPG / PNG, ≤ 5 MB; OQ-96) */
  function checkFile(f) {
    var e = {};
    if (!f || blank(f.name)) { e.file = "wiz.required"; return e; }
    var ext = String(f.name).split(".").pop().toLowerCase();
    if (FILE.exts.indexOf(ext) < 0) e.file = "doc.err.fileType";
    else if (Number(f.size) > FILE.maxBytes) e.file = "doc.err.fileSize";
    return e;
  }

  /**
   * u: upload form values (file: { name, size } or null; hasFile: an earlier file kept)
   * ctx: { stage, rule (checklist rule or null), today }
   */
  function checkUpload(u, ctx) {
    var e = {}, rule = ctx.rule || {}, today = ctx.today || todayIso();
    ["custType", "cust", "group", "doc"].forEach(function (k) { if (blank(u[k])) e[k] = "wiz.required"; });
    var deferred = !blank(u.deferStage);
    if (deferred) {
      // A deferral goes to a later stage and needs the reason
      if (stageIdx(u.deferStage) <= stageIdx(ctx.stage)) e.deferStage = "doc.err.deferStage";
      if (blank(u.remarks)) e.remarks = "doc.err.deferRemarks";
    } else {
      if (!u.hasFile) {
        var fe = checkFile(u.file);
        if (fe.file) e.file = fe.file;
      }
      if (rule.numberReq && blank(u.number)) e.number = "wiz.required";
      if (rule.expiry && blank(u.expiry)) e.expiry = "wiz.required";
    }
    if (!e.expiry && !blank(u.expiry) && u.expiry < today) e.expiry = "doc.err.expired";
    if (u.alert === "yes") {
      if (blank(u.alertDate)) e.alertDate = "wiz.required";
      else if (blank(u.expiry)) e.expiry = e.expiry || "wiz.required";
      else if (u.alertDate >= u.expiry) e.alertDate = "doc.err.alertBefore";
    }
    if (!blank(u.lat) && !(Math.abs(Number(u.lat)) <= 90)) e.lat = "doc.err.lat";
    if (!blank(u.lng) && !(Math.abs(Number(u.lng)) <= 180)) e.lng = "doc.err.lng";
    if (!e.remarks && !blank(u.remarks) && String(u.remarks).length > MAX_REMARKS) e.remarks = "fu.err.tooLong";
    return e;
  }

  /** Expired (expiry date passed) or expiring (expiry alert date reached) */
  function flag(row, today) {
    var u = row.upload;
    if (!u || row.status !== "uploaded" || blank(u.expiry)) return "";
    today = today || todayIso();
    if (u.expiry < today) return "expired";
    if (u.alert === "yes" && !blank(u.alertDate) && u.alertDate <= today) return "expiring";
    return "";
  }

  function counts(rows, today) {
    var o = { required: 0, uploaded: 0, pending: 0, deferred: 0, expired: 0 };
    (rows || []).forEach(function (r) {
      if (r.mandatory) o.required += 1;
      o[r.status] += 1;
      if (flag(r, today) === "expired") o.expired += 1;
    });
    return o;
  }
  /** Mark Completed: mandatory documents still pending (deferred ones are allowed) */
  function completionIssues(rows) {
    return (rows || []).filter(function (r) { return r.mandatory && r.status === "pending"; });
  }

  /* ---------------------------------------------------------------- Seed */
  // list: [{ cust, doc, number, expiresIn, alertIn, deferStage, remarks, verification, file, size, daysAgo, by }]
  function seed(list, now) {
    now = now || new Date();
    var day = function (n) { var d = new Date(now.getTime()); d.setDate(d.getDate() + n); return isoDate(d); };
    return { uploads: (list || []).map(function (s, i) {
      var deferred = !!s.deferStage;
      return {
        id: i + 1, cust: s.cust || 0, group: groupOf(s.doc), doc: s.doc, osv: deferred ? "" : "yes",
        number: s.number || "", expiry: s.expiresIn === undefined ? "" : day(s.expiresIn),
        alert: s.alertIn === undefined ? "no" : "yes", alertDate: s.alertIn === undefined ? "" : day(s.alertIn),
        lat: "", lng: "", deferStage: s.deferStage || "", remarks: s.remarks || "",
        file: deferred ? null : { name: s.file || s.doc + ".pdf", size: s.size || 245760, type: /\.png$/.test(s.file || "") ? "image/png" : /\.jpe?g$/.test(s.file || "") ? "image/jpeg" : "application/pdf" },
        sample: !deferred, custodian: s.by || "Suresh Pillai", by: s.by || "Suresh Pillai",
        at: day(-(s.daysAgo === undefined ? 2 : s.daysAgo)), verification: deferred ? "" : (s.verification || "pending")
      };
    }) };
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.docs";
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
  /** false when the browser storage is full (the page then keeps the file name only) */
  function writeAll(data) {
    var s = ss();
    if (!s) return false;
    try { s.setItem(STORE_KEY, JSON.stringify({ v: s.getItem(LEAD_VERSION_KEY), data: data })); return true; } catch (e) { return false; }
  }
  var store = {
    get: function (appId) { var r = readAll()[String(appId)]; return r ? JSON.parse(JSON.stringify(r)) : null; },
    save: function (appId, rec) { var all = readAll(); all[String(appId)] = JSON.parse(JSON.stringify(rec)); return writeAll(all); },
    clear: function () { var s = ss(); if (s) s.removeItem(STORE_KEY); }
  };

  window.LOS_DOCS = {
    STAGES: STAGES, GROUPS: GROUPS, TYPES: TYPES, VERIFICATION: VERIFICATION, YES_NO: YES_NO, FILE: FILE, MAX_REMARKS: MAX_REMARKS,
    REGIONS: REGIONS, OVERLAY: OVERLAY,
    rules: rules, groupOf: groupOf, stageIdx: stageIdx, checklist: checklist, ruleFor: ruleFor, status: status,
    checkFile: checkFile, checkUpload: checkUpload, flag: flag, counts: counts, completionIssues: completionIssues,
    seed: seed, store: store
  };
})(window);
