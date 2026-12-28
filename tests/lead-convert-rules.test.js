// Lead Conversion: when Submit is allowed (SF-141) and the ID type preselected by the region pack
const test = require("node:test");
const assert = require("node:assert");
const { load } = require("./helpers/browser.js");
const LD = load(["js/region.js", "js/pages/id-data.js", "js/pages/lead-data.js"]).LOS_LEAD;

const base = { mobileCc: "+91", mobile: "3432435345", email: "richard@example.com", idType: "", idNumber: "" };
const verify = (l, what) => ({ ...l, verified: LD.verifyStamp(l, what) });
const checked = (l) => ({ ...l, dedupe: LD.dedupeStamp(l) });

const withId = { ...base, idType: "AADHAAR", idNumber: "444433332222" };
test("Dedupe Check needs both the mobile and the ID verified", () => {
  assert.equal(LD.readyToCheck(withId), false);
  assert.equal(LD.readyToCheck(verify(withId, "mobile")), false);
  assert.equal(LD.readyToCheck(verify(withId, "id")), false);
  assert.equal(LD.readyToCheck(verify(verify(withId, "mobile"), "id")), true);
  assert.equal(LD.readyToCheck(verify(base, "mobile")), false, "no ID entered");
});

test("Submit needs both verified and the Dedupe Check", () => {
  assert.equal(LD.readyToConvert(base), false);
  assert.equal(LD.readyToConvert(verify(base, "mobile")), false);
  assert.equal(LD.readyToConvert(checked(base)), false);
  assert.equal(LD.readyToConvert(checked(verify(base, "mobile"))), false);
  assert.equal(LD.readyToConvert(verify(verify(withId, "mobile"), "id")), false);
});

test("ID entered but not verified: not ready", () => {
  const l = verify({ ...base, idType: "AADHAAR", idNumber: "444433332222" }, "mobile");
  assert.equal(LD.readyToConvert(checked(l)), false);
  assert.equal(LD.readyToConvert(checked(verify(l, "id"))), true);
});

test("changing a searched number makes the check due again; other fields do not", () => {
  const l = checked(base);
  assert.equal(LD.dedupeDone({ ...l, mobile: "9999999999" }), false);
  assert.equal(LD.dedupeDone({ ...l, email: "x@example.com" }), false);
  assert.equal(LD.dedupeDone({ ...l, idType: "PAN", idNumber: "ABCDE1234F" }), false);
  assert.equal(LD.dedupeDone({ ...l, email: "Richard@Example.com ", amount: 5, idType: "AADHAAR" }), true);
});

test("the demo customer is found in LOS, LMS and core banking without a block for Personal Finance", () => {
  const rows = LD.customerSearch(base, "x");
  assert.deepEqual(rows.map((r) => r.origin).join(), "LOS,LMS,CBS");
  assert.equal(LD.hardAlert(rows, "PF"), "");
});
