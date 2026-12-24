/* =============================================================================
 * LOS — ACTIVE REGION PACK + LOCALE FORMATTERS (plain functions, no DOM)
 * -----------------------------------------------------------------------------
 * One switch names the active region pack (SF-127). Every region table
 * (address-, afford-, asset-, bureau-, doc-, extra-, id-, income-, insurance-,
 * loan-data.js) reads LOS_REGION.code() instead of a hard-coded region.
 *
 * Formats come from the pack, whatever the screen language (OQ-126): digits,
 * grouping (India: lakh / crore, 1,00,000), currency, DD-MM-YYYY dates and
 * 12-hour AM/PM times (SF-128).
 *
 *   LOS_REGION.pack()                 active pack { code, locale, currency, … }
 *   LOS_REGION.code()                 "in"
 *   LOS_REGION.cleanTaxId(v) / taxIdOk(v)   tax ID entry (India: PAN, AAAAA9999A)
 *   LOS_REGION.idKey(v)               ID compare key (capitals + digits)
 *   LOS_REGION.fmt.number(n, dp)      1,00,000        (dp = fixed decimals)
 *   LOS_REGION.fmt.money(n)           1,00,000.00     (no symbol; 2 decimals)
 *   LOS_REGION.fmt.money(n, true)     ₹1,00,000.00
 *   LOS_REGION.fmt.whole(n, true)     ₹1,00,000       (no decimals)
 *   LOS_REGION.fmt.compact(n)         12 L · 1.2 Cr
 *   LOS_REGION.fmt.date(d)            18-12-2026      (Date | ms | "yyyy-mm-dd…")
 *   LOS_REGION.fmt.time(d)            02:30 PM        (Date | ms | ISO | "HH:MM")
 *   LOS_REGION.fmt.dateTime(d)        18-12-2026 02:30 PM
 *   LOS_REGION.fmt.dayMonth(d)        18-12
 *   LOS_REGION.fmt.monthYear(d)       Dec 26
 * Also on LOS.region / LOS.fmt for page scripts.
 * ========================================================================== */
(function (window) {
  "use strict";

  var PACKS = {
    // taxId: the tax ID on the lead (code, most characters, letters allowed, full-number check)
    in: { code: "in", country: "IN", nameKey: "region.in", locale: "en-IN", currency: "INR", decimals: 2,
          dateSep: "-", hour12: true, dialCode: "+91", timeZone: "Asia/Kolkata",
          taxId: { code: "PAN", max: 10, alpha: true, pattern: "^[A-Z]{5}[0-9]{4}[A-Z]$" } },
    ae: { code: "ae", country: "AE", nameKey: "region.ae", locale: "en-AE", currency: "AED", decimals: 2,
          dateSep: "/", hour12: false, dialCode: "+971", timeZone: "Asia/Dubai",
          taxId: { code: "TRN", max: 15, alpha: false, pattern: "^[0-9]{15}$" } },
    es: { code: "es", country: "ES", nameKey: "region.es", locale: "es-ES", currency: "EUR", decimals: 2,
          dateSep: "/", hour12: false, dialCode: "+34", timeZone: "Europe/Madrid",
          taxId: { code: "NIF", max: 9, alpha: true, pattern: "^[0-9XYZ][0-9]{7}[A-Z]$" } }
  };
  var ACTIVE = "in";

  function pack() { return PACKS[ACTIVE]; }
  function code() { return ACTIVE; }

  /* ---------------------------------------------------------- Tax ID */
  /** Typed tax ID → allowed characters (India PAN: capitals and digits, max 10). */
  function cleanTaxId(v) {
    var t = pack().taxId, s = String(v === null || v === undefined ? "" : v);
    s = t.alpha ? s.toUpperCase().replace(/[^A-Z0-9]/g, "") : s.replace(/\D/g, "");
    return s.slice(0, t.max);
  }
  /** Whole-number check of the tax ID ("" passes: required is checked elsewhere). */
  function taxIdOk(v) { return !v || new RegExp(pack().taxId.pattern).test(String(v)); }
  /** Key for matching IDs: capitals and digits only (dedupe, link analysis). */
  function idKey(v) { return String(v === null || v === undefined ? "" : v).toUpperCase().replace(/[^A-Z0-9]/g, ""); }

  /* ------------------------------------------------------------- Numbers */
  var cache = {};
  function nf(opts) {
    var key = ACTIVE + JSON.stringify(opts);
    if (!cache[key]) cache[key] = new Intl.NumberFormat(pack().locale, opts);
    return cache[key];
  }
  function blank(n) { return n === null || n === undefined || n === "" || isNaN(Number(n)); }

  /** Plain number in the pack's grouping; dp = fixed decimals (default: up to 2). */
  function number(n, dp) {
    if (blank(n)) return "";
    var o = dp === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: dp, maximumFractionDigits: dp };
    return nf(o).format(Number(n));
  }
  /** Amount with the pack's decimals; symbol = true adds the currency sign (₹). */
  function money(n, symbol) {
    if (blank(n)) return "";
    var dp = pack().decimals;
    var o = { minimumFractionDigits: dp, maximumFractionDigits: dp };
    if (symbol) { o.style = "currency"; o.currency = pack().currency; }
    return nf(o).format(Number(n));
  }
  /** Whole amount (no decimals); symbol = true adds the currency sign. */
  function whole(n, symbol) {
    if (blank(n)) return "";
    var o = { maximumFractionDigits: 0 };
    if (symbol) { o.style = "currency"; o.currency = pack().currency; o.minimumFractionDigits = 0; }
    return nf(o).format(Number(n));
  }
  /** Short form for tiles and chart axes (India: 12 L, 1.2 Cr). A non-breaking
   *  space separates the number and the unit where the locale writes them together. */
  function compact(n) {
    if (blank(n)) return "";
    var parts = nf({ notation: "compact", maximumFractionDigits: 1 }).formatToParts(Number(n));
    return parts.map(function (p, i) {
      return p.type === "compact" && i && parts[i - 1].type !== "literal" ? "\u00A0" + p.value : p.value;
    }).join("");
  }
  /** Percent of a share (0.25 → 25%). */
  function percent(share, dp) {
    if (blank(share)) return "";
    return nf({ style: "percent", maximumFractionDigits: dp || 0 }).format(Number(share));
  }
  /** The pack's currency sign alone (₹). */
  function symbol() {
    var parts = nf({ style: "currency", currency: pack().currency, maximumFractionDigits: 0 }).formatToParts(0);
    for (var i = 0; i < parts.length; i++) if (parts[i].type === "currency") return parts[i].value;
    return pack().currency;
  }

  /* --------------------------------------------------------------- Dates */
  function pad(n) { return String(n).padStart(2, "0"); }
  var ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

  /** Date | ms | "yyyy-mm-dd[Thh:mm]" → { y, m, d, h, mi } (null when not a date). */
  function parts(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "string") {
      var m = ISO.exec(v);
      if (m) return { y: +m[1], m: +m[2], d: +m[3], h: m[4] === undefined ? null : +m[4], mi: m[5] === undefined ? null : +m[5] };
      var t = /^(\d{1,2}):(\d{2})/.exec(v);
      if (t) return { y: null, m: null, d: null, h: +t[1], mi: +t[2] };
      return null;
    }
    var d = v instanceof Date ? v : new Date(v);
    if (isNaN(d.getTime())) return null;
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes() };
  }

  /** → "18-12-2026" (pack separator); text that is not a date comes back unchanged. */
  function date(v) {
    var p = parts(v);
    if (!p || p.y === null) return v === null || v === undefined ? "" : String(v);
    var s = pack().dateSep;
    return pad(p.d) + s + pad(p.m) + s + p.y;
  }
  /** → "02:30 PM" (12-hour packs) or "14:30". */
  function time(v) {
    var p = parts(v);
    if (!p || p.h === null) return "";
    if (!pack().hour12) return pad(p.h) + ":" + pad(p.mi);
    var h12 = p.h % 12 || 12;
    return pad(h12) + ":" + pad(p.mi) + " " + (p.h < 12 ? "AM" : "PM");
  }
  /** → "18-12-2026 02:30 PM" (date only when there is no time). */
  function dateTime(v) {
    var d = date(v), t = time(v);
    return t ? d + " " + t : d;
  }
  /** → "18-12" (chart axes, day buckets). */
  function dayMonth(v) {
    var p = parts(v);
    return p && p.y !== null ? pad(p.d) + pack().dateSep + pad(p.m) : "";
  }
  /** → "Dec 26" in the screen language (month buckets). */
  function monthYear(v, lang) {
    var p = parts(v);
    if (!p || p.y === null) return "";
    var d = new Date(p.y, p.m - 1, 1);
    return d.toLocaleDateString(lang || pack().locale, { month: "short" }) + " " + String(p.y).slice(2);
  }

  var fmt = {
    number: number, money: money, whole: whole, compact: compact, percent: percent, symbol: symbol,
    date: date, time: time, dateTime: dateTime, dayMonth: dayMonth, monthYear: monthYear
  };

  window.LOS_REGION = { PACKS: PACKS, pack: pack, code: code, fmt: fmt, cleanTaxId: cleanTaxId, taxIdOk: taxIdOk, idKey: idKey };
  var LOS = window.LOS = window.LOS || {};
  LOS.region = window.LOS_REGION;
  LOS.fmt = fmt;
})(window);
