/* Loan summary cards (js/components/loan-summary.js), shown on the Inbox.
 * Run: node --test tests/loan-summary.test.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const S = () => load(["js/components/loan-summary.js"]).LOS.loanSummary;
const app = (amount, closed) => ({ lead: { amount }, closed });

test("originated excludes declined; denied = rejected leads + declined applications", () => {
  const s = S().compute([app(100), app(300, "disbursed"), app(50, "declined")], [{ amount: 50 }]);
  assert.equal(s.origination, 400);
  assert.equal(s.denied, 100);
  assert.equal(s.percentDenied, 100 / 500);
  assert.equal(s.average, 200);
});

test("no data: all zero, no NaN", () => {
  const s = S().compute([], []);
  assert.deepEqual({ ...s }, { origination: 0, denied: 0, percentDenied: 0, average: 0 });
});
