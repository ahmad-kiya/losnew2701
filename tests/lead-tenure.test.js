// Lead Creation tenure unit + currency list (js/pages/lead-data.js).
// Run: node --test --test-reporter=dot "tests/**/*.test.js"
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const LD = () => load(["js/pages/lead-data.js"]).LOS_LEAD;

test("tenure converts to months: days / 30, years x 12, months unchanged", () => {
  const { tenureMonths } = LD();
  assert.equal(tenureMonths(24, "months"), 24);
  assert.equal(tenureMonths(2, "years"), 24);
  assert.equal(tenureMonths(90, "days"), 3);
  assert.equal(tenureMonths(45, "days"), 1.5);
});

test("tenure: unknown unit counts as months; empty or non-positive is 0", () => {
  const { tenureMonths } = LD();
  assert.equal(tenureMonths(12, undefined), 12);
  assert.equal(tenureMonths("", "years"), 0);
  assert.equal(tenureMonths(-3, "months"), 0);
});

test("currency list: codes only, INR (region default) first", () => {
  const { CURRENCIES } = LD();
  assert.equal(CURRENCIES[0], "INR");
  CURRENCIES.forEach((c) => assert.match(c, /^[A-Z]{3}$/));
});
