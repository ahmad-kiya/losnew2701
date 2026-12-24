/* =============================================================================
 * ADDRESS & CONTACT — Town Master (region pack), rules, mailing address, store
 * (BRD §15.4.2 Address Details) · SF-36…40
 * -----------------------------------------------------------------------------
 * Plain functions, no DOM: unit tested in tests/address-rules.test.js.
 *
 *   LOS_ADDRESS.TYPES / RESIDENCE           master codes (labels: addr.type.* / addr.res.*)
 *   LOS_ADDRESS.region()                    active region pack (India)
 *   LOS_ADDRESS.town(code)                  { code, name, province } from the Town Master
 *   LOS_ADDRESS.needsResidence(type)        Status of Residence asked (OQ-56)
 *   LOS_ADDRESS.checkAddress(rec, list)     { field: errorKey } for one address
 *   LOS_ADDRESS.checkContact(contact)       { field: errorKey } for the contact block
 *   LOS_ADDRESS.setMailing(list, id)        the one Current Mailing Address (OQ-55)
 *   LOS_ADDRESS.ensureMailing(list)         first address becomes mailing if none is
 *   LOS_ADDRESS.mailing(list)               the mailing address (or null)
 *   LOS_ADDRESS.format(rec)                 one-line address text
 *   LOS_ADDRESS.completeErrors(rec)         [errorKey] blocking Mark Completed
 *   LOS_ADDRESS.seed(applicant)             record from the lead / demo data
 *   LOS_ADDRESS.store.get / save            per application + customer
 *
 * Record (one per application and customer):
 *   { addresses: [{ id, type, mailing, residence, line1, line2, line3, street,
 *                   town, country, postal, latLng }],
 *     contact: { email, workEmail, mobileCc, mobile, altCc, alt, workCc,
 *                workPhone, remarks } }
 * town = Town Master code; the province comes from the town. Codes never
 * change with language; town names are proper nouns (not translated).
 * ========================================================================== */
(function (window) {
  "use strict";

  var TYPES = ["residential", "permanent", "business", "postal", "factory", "warehouse"];
  var RESIDENCE = ["owned", "rented", "companyProvided", "familyOwned", "mortgaged"];
  var RESIDENCE_TYPES = ["residential", "permanent"];   // OQ-56

  /* ---------------------------------------------------------- Region pack */
  //   towns:     Town Master (province: addr.prov.<code>)
  //   countries: Country Master (addr.country.<code>); country: default
  //   dialCodes: country codes offered for phone numbers; dialCode: default
  //   maxDigits: phone number digits (BRD: max 10, OQ-57)
  var REGIONS = {
    in: {
      country: "IN", dialCode: "+91", maxDigits: 10,
      countries: ["IN", "AE", "SG", "GB", "US", "AU", "LK", "NP", "BD"],
      dialCodes: ["+91", "+971", "+65", "+44", "+1", "+61", "+94", "+977", "+880"],
      // province = state / union territory (addr.prov.<code>); pin = main PIN code
      towns: [
        { code: "MUM", name: "Mumbai", province: "mh", pin: "400001" },
        { code: "PUN", name: "Pune", province: "mh", pin: "411001" },
        { code: "NGP", name: "Nagpur", province: "mh", pin: "440001" },
        { code: "DEL", name: "New Delhi", province: "dl", pin: "110001" },
        { code: "BLR", name: "Bengaluru", province: "ka", pin: "560001" },
        { code: "MYS", name: "Mysuru", province: "ka", pin: "570001" },
        { code: "CHE", name: "Chennai", province: "tn", pin: "600001" },
        { code: "CBE", name: "Coimbatore", province: "tn", pin: "641001" },
        { code: "HYD", name: "Hyderabad", province: "tg", pin: "500001" },
        { code: "KOL", name: "Kolkata", province: "wb", pin: "700001" },
        { code: "AMD", name: "Ahmedabad", province: "gj", pin: "380001" },
        { code: "SUR", name: "Surat", province: "gj", pin: "395003" },
        { code: "JAI", name: "Jaipur", province: "rj", pin: "302001" },
        { code: "LKO", name: "Lucknow", province: "up", pin: "226001" },
        { code: "KOC", name: "Kochi", province: "kl", pin: "682001" },
        { code: "TVM", name: "Thiruvananthapuram", province: "kl", pin: "695001" },
        { code: "CHD", name: "Chandigarh", province: "ch", pin: "160017" }
      ]
    }
  };
  var ACTIVE_REGION = (window.LOS_REGION && window.LOS_REGION.code()) || "in";   // SF-127
  function region() { return REGIONS[ACTIVE_REGION] || REGIONS.in; }

  function town(code) {
    return region().towns.filter(function (x) { return x.code === code; })[0] || null;
  }
  function townByName(name) {
    var n = String(name || "").trim().toLowerCase();
    return region().towns.filter(function (x) { return x.name.toLowerCase() === n; })[0] || null;
  }

  function needsResidence(type) { return RESIDENCE_TYPES.indexOf(type) > -1; }

  /* -------------------------------------------------------------- Checks */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function digitsOk(s, max) { return new RegExp("^\\d{1," + (max || region().maxDigits) + "}$").test(String(s || "")); }

  // → { type?, residence?, line1?, town?, country? : i18n key } — empty when fine
  function checkAddress(rec, list) {
    var e = {};
    if (!rec.type) e.type = "wiz.required";
    else if ((list || []).some(function (r) { return r.type === rec.type && String(r.id) !== String(rec.id); })) e.type = "addr.duplicate";
    if (rec.type && needsResidence(rec.type) && !rec.residence) e.residence = "wiz.required";
    if (!String(rec.line1 || "").trim()) e.line1 = "wiz.required";
    if (!rec.town) e.town = "wiz.required";
    if (!rec.country) e.country = "wiz.required";
    return e;
  }

  // → { email?, workEmail?, mobile?, alt?, workPhone? : i18n key }
  function checkContact(c) {
    var e = {};
    c = c || {};
    if (!String(c.email || "").trim()) e.email = "wiz.required";
    else if (!EMAIL.test(c.email)) e.email = "addr.emailInvalid";
    if (c.workEmail && !EMAIL.test(c.workEmail)) e.workEmail = "addr.emailInvalid";
    if (!String(c.mobile || "").trim()) e.mobile = "wiz.required";
    else if (!digitsOk(c.mobile)) e.mobile = "addr.digits";
    if (c.alt && !digitsOk(c.alt)) e.alt = "addr.digits";
    if (c.workPhone && !digitsOk(c.workPhone)) e.workPhone = "addr.digits";
    return e;
  }

  /* ----------------------------------------------------- Mailing address */
  function setMailing(list, id) {
    (list || []).forEach(function (r) { r.mailing = String(r.id) === String(id); });
    return list;
  }
  function ensureMailing(list) {
    if (list && list.length && !list.some(function (r) { return r.mailing; })) list[0].mailing = true;
    return list;
  }
  function mailing(list) { return (list || []).filter(function (r) { return r.mailing; })[0] || null; }

  function format(rec) {
    if (!rec) return "";
    var tw = town(rec.town);
    return [rec.line1, rec.line2, rec.line3, rec.street, tw ? tw.name : ""]
      .map(function (s) { return String(s || "").trim(); }).filter(Boolean).join(", ");
  }

  /** What stops Mark Completed (the page also runs checkContact on the fields) */
  function completeErrors(rec) {
    var out = [], list = (rec && rec.addresses) || [];
    if (!list.length) out.push("addr.needAddress");
    else if (list.filter(function (r) { return r.mailing; }).length !== 1) out.push("addr.needMailing");
    if (Object.keys(checkContact(rec && rec.contact)).length) out.push("addr.fixContact");
    return out;
  }

  /* ---------------------------------------------------------------- Seed */
  function splitPhone(s) {
    var m = /^\s*(\+\d+)\s*(.*)$/.exec(String(s || ""));
    return m ? { cc: m[1], number: m[2].replace(/\D/g, "") } : { cc: region().dialCode, number: String(s || "").replace(/\D/g, "") };
  }

  /**
   * Record from the demo data. applicant: { category, address (one line,
   * town last, e.g. "Flat 12, MG Road, Bengaluru"), mobile, alt, email }
   */
  function seed(a) {
    var rec = blank();
    var parts = String(a.address || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    var tw = parts.length ? townByName(parts[parts.length - 1]) : null;
    if (tw) parts.pop();
    if (parts.length || tw) {
      rec.addresses.push({
        id: 1, type: a.category === "individual" ? "residential" : "business", mailing: true,
        residence: a.category === "individual" ? "owned" : "", line1: parts[0] || "", line2: parts[1] || "",
        line3: parts.slice(2).join(", "), street: "", town: tw ? tw.code : "", country: region().country, postal: tw && tw.pin ? tw.pin : "", latLng: ""
      });
    }
    var m = splitPhone(a.mobile), alt = splitPhone(a.alt);
    rec.contact.email = a.email || "";
    rec.contact.mobileCc = m.cc; rec.contact.mobile = m.number;
    rec.contact.altCc = alt.cc; rec.contact.alt = alt.number;
    return rec;
  }

  function blank() {
    var cc = region().dialCode;
    return { addresses: [], contact: { email: "", workEmail: "", mobileCc: cc, mobile: "", altCc: cc, alt: "", workCc: cc, workPhone: "", remarks: "" } };
  }

  /* ---------------------------------------------------------------- Store */
  // sessionStorage, dropped with the lead store (new seed version or demo reset)
  var STORE_KEY = "los.addresses";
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

  window.LOS_ADDRESS = {
    TYPES: TYPES, RESIDENCE: RESIDENCE,
    region: region, town: town, townByName: townByName, needsResidence: needsResidence,
    checkAddress: checkAddress, checkContact: checkContact, digitsOk: digitsOk,
    setMailing: setMailing, ensureMailing: ensureMailing, mailing: mailing, format: format,
    completeErrors: completeErrors, seed: seed, blank: blank, store: store
  };
})(window);
