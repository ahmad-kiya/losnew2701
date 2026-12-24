// SF-127 / SF-128: active region pack (India) and its locale formatters.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const R = load(["js/region.js"]).LOS_REGION;
const F = R.fmt;

test("India is the active pack", () => {
  assert.equal(R.code(), "in");
  assert.equal(R.pack().locale, "en-IN");
  assert.equal(R.pack().currency, "INR");
  assert.equal(R.pack().dialCode, "+91");
});

test("numbers use lakh / crore grouping", () => {
  assert.equal(F.number(100000), "1,00,000");
  assert.equal(F.number(12345678), "1,23,45,678");
  assert.equal(F.number(1234.5, 2), "1,234.50");
  assert.equal(F.number(""), "");
  assert.equal(F.number(null), "");
});

test("money: two decimals, optional ₹", () => {
  assert.equal(F.money(1234567), "12,34,567.00");
  assert.equal(F.money(1234567, true), "₹12,34,567.00");
  assert.equal(F.whole(1000000, true), "₹10,00,000");
  assert.equal(F.whole(99.6), "100");
  assert.equal(F.money(undefined), "");
  assert.equal(F.symbol(), "₹");
});

test("compact uses lakh / crore", () => {
  assert.equal(F.compact(1200000), "12\u00A0L");
  assert.equal(F.compact(12000000), "1.2\u00A0Cr");
  assert.equal(F.compact(12), "12");
});

test("dates are DD-MM-YYYY", () => {
  assert.equal(F.date("2026-12-18"), "18-12-2026");
  assert.equal(F.date("2026-12-18T14:30"), "18-12-2026");
  assert.equal(F.date(new Date(2026, 0, 5)), "05-01-2026");
  assert.equal(F.date(new Date(2026, 0, 5).getTime()), "05-01-2026");
  assert.equal(F.date(""), "");
  assert.equal(F.date("n/a"), "n/a");
  assert.equal(F.dayMonth("2026-03-07"), "07-03");
});

test("times are 12-hour with AM / PM", () => {
  assert.equal(F.time("2026-12-18T14:30"), "02:30 PM");
  assert.equal(F.time("2026-12-18 00:05"), "12:05 AM");
  assert.equal(F.time("12:00"), "12:00 PM");
  assert.equal(F.time(new Date(2026, 0, 5, 9, 7)), "09:07 AM");
  assert.equal(F.time("2026-12-18"), "");
  assert.equal(F.dateTime("2026-11-18 10:30"), "18-11-2026 10:30 AM");
  assert.equal(F.dateTime("2026-11-18"), "18-11-2026");
});
