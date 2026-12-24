/* =============================================================================
 * ASSET DETAILS (Collateral) — masters, region pack, product setup, coverage,
 * rules, Collateral Search sample data, store · BRD §15.6.2 · SF-74…76
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/asset-rules.test.js.
 *
 *   LOS_ASSET.TYPES / SUB_TYPES[type] / ID_TYPES[type] / CHARGE / COVER /
 *     CONDITION / FUEL / USAGE / INSTRUMENT / LIEN_STATUS   master codes
 *     (labels: LABEL[<LIST>] + code)
 *   LOS_ASSET.region()                 makes, land types, registry label (India: CERSAI)
 *   LOS_ASSET.MIN_COVER                coverage ratio minimum per sub product (OQ-90)
 *   LOS_ASSET.FIELDS[type]             type-specific fields (required ones: REQUIRED[type])
 *   LOS_ASSET.allocated(r)             value × coverage %, 2 dp
 *   LOS_ASSET.coverage(list, loan, subProduct)
 *                                      { allocated, ratio (%), min (%) | null, ok, unsecured }
 *   LOS_ASSET.key(r)                   the collateral's ID (chassis, title no., account, bill ref)
 *   LOS_ASSET.checkAsset(r, list, today)   { field: errorKey }
 *   LOS_ASSET.search(q)                lender collateral matching { type, idType, id, clientId }
 *   LOS_ASSET.fromSearch(hit)          search result → partial record (coverage left)
 *   LOS_ASSET.toSummary(list)          rows for the Application Summary / Credit Assessment
 *   LOS_ASSET.seed(list)               records from the demo data
 *   LOS_ASSET.store.get / save(appId[, rec])   { assets: [...] } per application (OQ-89)
 *
 * Record: { id, type, subType, owner (customer index), charge, cover, value,
 *   coverage, used (% already used on other loans, from Collateral Search),
 *   searchRef, remarks, …type fields (FIELDS[type]) }
 * Amounts in the application currency; dates ISO; codes never change with language.
 * ========================================================================== */
(function (window) {
  "use strict";

  /* ------------------------------------------------------------- Masters */
  var TYPES = ["vehicle", "realEstate", "lien", "guarantee"];
  var SUB_TYPES = {
    vehicle: ["passenger", "commercial", "motorcycle", "heavyEquipment"],
    realEstate: ["residential", "commercial", "industrial", "land"],
    lien: ["termDeposit", "savings", "sharesPortfolio"],
    guarantee: ["performance", "financial", "advancePayment"]
  };
  // Collateral ID Type per Collateral Type (Collateral Search, BRD §15.6.2.1)
  var ID_TYPES = {
    vehicle: ["chassis", "registry"],
    realEstate: ["title", "deed"],
    lien: ["account"],
    guarantee: ["billRef"]
  };
  // Collateral ID Type → record field
  var ID_FIELD = { chassis: "chassis", registry: "ppsr", title: "titleNo", deed: "deedNo", account: "account", billRef: "billRef" };
  var CHARGE = ["mortgage", "pariPassu", "lienCash", "assignment", "others"];
  var COVER = ["thisOnly", "otherAccounts"];
  var CONDITION = ["new", "used"];
  var FUEL = ["petrol", "diesel", "hybrid", "electric"];
  var USAGE = ["private", "commercial"];
  var INSTRUMENT = ["termDeposit", "savings", "shares"];
  var LIEN_STATUS = ["marked", "pending", "released"];

  var LABEL = {
    TYPES: "ast.type.", SUB_TYPES: "ast.sub.", ID_TYPES: "ast.idType.", CHARGE: "ast.charge.", COVER: "ast.cover.",
    CONDITION: "ast.cond.", FUEL: "ast.fuel.", USAGE: "ast.usage.", INSTRUMENT: "ast.instr.", LIEN_STATUS: "ast.lienStatus.",
    LAND_TYPE: "ast.land."
  };

  /* ---------------------------------------------------------- Region pack */
  // Vehicle makes, land types and the collateral registry (India: CERSAI).
  // The demo runs the India pack (LOS_REGION).
  var REGIONS = {
    in: {
      registryKey: "ast.ppsr",   // India: CERSAI registration (Central Registry of Securitisation …)
      makes: ["Maruti Suzuki", "Tata Motors", "Mahindra", "Hyundai", "Toyota", "Honda", "Kia", "Ashok Leyland", "Eicher", "Bajaj", "Other"],
      landTypes: ["freehold", "native", "crown"]   // freehold · leasehold · government (labels ast.land.*)
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  /* ------------------------------------------------- Product setup (MFL) */
  // Coverage ratio minimum (%) per sub product; the same cover factors as the
  // collateral estimate in app-data.js. Sub products not listed are unsecured.
  var MIN_COVER = { HL: 130, MVF: 115, LL: 140, EF: 120, LSD: 150 };

  /* -------------------------------------------------------------- Fields */
  // Type fields in BRD order (§15.6.2.2.1–4). REQUIRED: the BRD's mandatory ones.
  var FIELDS = {
    vehicle: ["make", "model", "year", "chassis", "engine", "regNo", "colour", "fuel", "usage", "condition", "mileage", "price", "dealer", "ppsr",
      "valuer", "valDate", "valAmount"],
    realEstate: ["titleNo", "deedNo", "landType", "area", "address", "town", "propertyAge", "mortgagor", "mortgagee", "valuer", "valDate", "valAmount"],
    lien: ["institution", "account", "instrument", "balance", "maturity", "lienAmount", "lienStatus"],
    guarantee: ["bank", "billRef", "created", "expiry", "amount"]
  };
  var REQUIRED = {
    vehicle: ["make", "model", "year", "chassis", "condition"],
    realEstate: ["titleNo", "landType", "address", "town"],
    lien: ["institution", "account", "instrument", "lienAmount", "lienStatus"],
    guarantee: ["bank", "billRef", "created", "expiry", "amount"]
  };
  var COMMON = ["type", "subType", "owner", "charge", "cover", "value", "coverage"];
  var AMOUNTS = ["value", "price", "mileage", "area", "propertyAge", "balance", "lienAmount", "amount", "valAmount"];
  var KEY = { vehicle: "chassis", realEstate: "titleNo", lien: "account", guarantee: "billRef" };

  /* -------------------------------------------------------------- Helpers */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function blank(x) { return x === "" || x === null || x === undefined || String(x).trim() === ""; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function norm(s) { return String(s || "").replace(/[\s-]/g, "").toLowerCase(); }

  /* --------------------------------------------------------- Calculations */
  function allocated(r) { return round2((Number(r.value) || 0) * (Number(r.coverage) || 0) / 100); }

  /**
   * Coverage ratio of the application (OQ-90): allocated collateral ÷ loan amount.
   *   → { allocated, ratio: % (null when no loan), min: % | null (unsecured), ok, unsecured }
   */
  function coverage(list, loan, subProduct) {
    var alloc = round2((list || []).reduce(function (s, r) { return s + allocated(r); }, 0));
    var min = MIN_COVER[subProduct] || null;
    var ratio = Number(loan) > 0 ? Math.round(alloc / Number(loan) * 10000) / 100 : null;
    return { allocated: alloc, ratio: ratio, min: min, unsecured: !min, ok: !min || (ratio !== null && ratio >= min) };
  }

  function key(r) { return r ? String(r[KEY[r.type]] || "") : ""; }

  /* ---------------------------------------------------------------- Rules */
  /** Collateral → { field: errorKey } */
  function checkAsset(r, list, today) {
    var e = {};
    today = today || todayIso();
    COMMON.forEach(function (k) { if (blank(r[k])) e[k] = "wiz.required"; });
    (REQUIRED[r.type] || []).forEach(function (k) { if (blank(r[k])) e[k] = "wiz.required"; });
    // A used vehicle needs its valuation (BRD: valuation details for used collateral)
    if (r.type === "vehicle" && r.condition === "used") ["valuer", "valDate", "valAmount"].forEach(function (k) { if (blank(r[k])) e[k] = "wiz.required"; });

    AMOUNTS.forEach(function (k) {
      if (!e[k] && !blank(r[k]) && !(Number(r[k]) >= 0)) e[k] = "ast.err.min0";
    });
    var used = Number(r.used) || 0;
    if (!e.coverage) {
      var c = Number(r.coverage);
      if (!(c >= 0 && c <= 100)) e.coverage = "ast.err.coverage";
      else if (used >= 100) e.coverage = "ast.err.fullyUsed";
      else if (c + used > 100) e.coverage = "ast.err.overUsed";
    }
    if (r.type === "vehicle" && !e.year && !blank(r.year)) {
      var y = Number(r.year), max = Number(today.slice(0, 4)) + 1;
      if (!(/^\d{4}$/.test(String(r.year)) && y >= 1950 && y <= max)) e.year = "ast.err.year";
    }
    if (!e.valDate && !blank(r.valDate) && r.valDate > today) e.valDate = "ast.err.future";
    if (r.type === "guarantee") {
      if (!e.created && r.created > today) e.created = "ast.err.future";
      if (!e.expiry && !e.created && r.expiry <= r.created) e.expiry = "ast.err.expiryAfter";
    }
    if (r.type === "lien") {
      if (!blank(r.maturity) && r.maturity <= today) e.maturity = "ast.err.maturity";
      if (!e.lienAmount && !blank(r.balance) && Number(r.lienAmount) > Number(r.balance)) e.lienAmount = "ast.err.lienOverBalance";
    }
    // One record per collateral on the application
    var k = KEY[r.type];
    if (k && !e[k] && !blank(r[k]) && (list || []).some(function (x) { return String(x.id) !== String(r.id) && x.type === r.type && norm(x[k]) === norm(r[k]); })) {
      e[k] = "ast.err.duplicate";
    }
    return e;
  }

  /* ------------------------------------------------------ Collateral Search */
  // The lender's existing collateral (sample, D10): links = loan accounts and
  // the coverage % each uses. Replace with GET /api/collateral?type=&idType=&id=
  var LENDER = [
    { type: "vehicle", subType: "commercial", clientId: "SMYCJ8811X", ownerName: "Coromandel Logistics Pvt Ltd", value: 12400000,
      fields: { make: "Ashok Leyland", model: "Captain 4019 Tractor", year: 2021, chassis: "FS1ELKA-11520", engine: "E13C-TR4411", regNo: "MH 12 AB 4471", colour: "White",
        fuel: "diesel", usage: "commercial", condition: "used", ppsr: "CERSAI-2021-008812", valuer: "Deccan Valuers Ltd", valDate: "2026-10-20", valAmount: 12400000 },
      links: [{ account: "LN-2022-004120", coverage: 40 }] },
    { type: "vehicle", subType: "passenger", clientId: "ZUMPZ7510J", ownerName: "Madhuri Patil", value: 1520000,
      fields: { make: "Toyota", model: "Corolla Axio", year: 2019, chassis: "NZE161-7120934", engine: "1NZ-A88120", regNo: "KA 01 MX 0310", colour: "Silver",
        fuel: "petrol", usage: "private", condition: "used", ppsr: "CERSAI-2024-003391", valuer: "India Auto Valuers", valDate: "2024-03-28", valAmount: 1520000 },
      links: [{ account: "LN-2024-006115", coverage: 100 }] },
    { type: "realEstate", subType: "residential", clientId: "LKVPE1190S", ownerName: "Vijay Chand", value: 10400000,
      fields: { titleNo: "CT 30418", deedNo: "DN-7781", landType: "freehold", area: 9800, address: "Plot 88, Outer Ring Road", town: "BLR", propertyAge: 12,
        mortgagor: "Vijay Chand", mortgagee: "MFL", valuer: "Knight Frank India", valDate: "2026-06-14", valAmount: 10400000 },
      links: [{ account: "LN-2020-002210", coverage: 50 }] },
    { type: "lien", subType: "termDeposit", clientId: "DEKPP1078G", ownerName: "Amjad Mahmood Ali Abdulrahman", value: 600000,
      fields: { institution: "MFL", account: "TD-0821-1107", instrument: "termDeposit", balance: 600000, maturity: "2027-09-30", lienAmount: 600000, lienStatus: "marked" },
      links: [] }
  ];
  function usedOf(hit) { return Math.min(100, hit.links.reduce(function (s, l) { return s + (Number(l.coverage) || 0); }, 0)); }

  /**
   * q: { type, idType, id, clientId } → matching lender collateral
   *   [{ type, subType, ownerName, value, idType, id, links, used }]
   */
  function search(q) {
    q = q || {};
    var id = norm(q.id), client = norm(q.clientId), field = ID_FIELD[q.idType];
    if (!q.type || (!id && !client)) return [];
    // No ID Type chosen: the ID may be any of the type's identifiers
    function idTypeOf(h) {
      if (!id) return field ? q.idType : ID_TYPES[h.type][0];
      return (field ? [q.idType] : ID_TYPES[h.type]).filter(function (c) { return norm(h.fields[ID_FIELD[c]]) === id; })[0] || null;
    }
    return LENDER.filter(function (h) {
      if (h.type !== q.type) return false;
      if (!idTypeOf(h)) return false;
      if (client && norm(h.clientId) !== client) return false;
      return true;
    }).map(function (h) {
      var idt = idTypeOf(h);
      return { type: h.type, subType: h.subType, ownerName: h.ownerName, value: h.value, idType: idt, id: h.fields[ID_FIELD[idt]],
        links: h.links.slice(), used: usedOf(h), fields: JSON.parse(JSON.stringify(h.fields)) };
    });
  }

  /** Search result → partial record: the fields, the value and the coverage left */
  function fromSearch(hit) {
    return Object.assign({ type: hit.type, subType: hit.subType, value: hit.value, used: hit.used, coverage: Math.max(0, 100 - hit.used),
      cover: hit.links.length ? "otherAccounts" : "thisOnly", searchRef: hit.id }, hit.fields);
  }

  /* -------------------------------------------- Application Summary feed */
  /** Rows as the Summary / Credit Assessment read them: amount = allocated value, lien = coverage % */
  function toSummary(list) {
    return (list || []).map(function (r) {
      return { typeCode: r.type, subTypeCode: r.subType, type: r.type, subType: r.subType, value: Number(r.value) || 0,
        amount: allocated(r), lien: Number(r.coverage) || 0 };
    });
  }

  /* ---------------------------------------------------------------- Seed */
  var BLANK = { type: "", subType: "", owner: 0, charge: "", cover: "thisOnly", value: "", coverage: 100, used: 0, searchRef: "", remarks: "" };
  Object.keys(FIELDS).forEach(function (t) { FIELDS[t].forEach(function (k) { BLANK[k] = ""; }); });

  function seed(list) {
    return { assets: (list || []).map(function (x, i) { return Object.assign({}, BLANK, JSON.parse(JSON.stringify(x)), { id: i + 1 }); }) };
  }

  /* ---------------------------------------------------------------- Store */
  var STORE_KEY = "los.assets";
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

  window.LOS_ASSET = {
    TYPES: TYPES, SUB_TYPES: SUB_TYPES, ID_TYPES: ID_TYPES, ID_FIELD: ID_FIELD, CHARGE: CHARGE, COVER: COVER, CONDITION: CONDITION,
    FUEL: FUEL, USAGE: USAGE, INSTRUMENT: INSTRUMENT, LIEN_STATUS: LIEN_STATUS, LABEL: LABEL, MIN_COVER: MIN_COVER,
    FIELDS: FIELDS, REQUIRED: REQUIRED, BLANK: BLANK,
    region: region, allocated: allocated, coverage: coverage, key: key, checkAsset: checkAsset,
    search: search, fromSearch: fromSearch, toSummary: toSummary, seed: seed, store: store
  };
})(window);
