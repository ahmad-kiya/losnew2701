// OTP rules and lead verification (SF-139), ID mask, customer search (SF-140)
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const otp = load(["js/components/otp-verify.js"]).LOS.otp;
const w = load(["js/region.js", "js/pages/lead-data.js", "js/pages/id-data.js"]);
const LD = w.LOS_LEAD, ID = w.LOS_ID;

test("OTP: right code, spaces ignored", () => {
  assert.equal(otp.check(otp.start(0), "123 456", 1000), "ok");
});
test("OTP: a short code costs no attempt; three wrong codes lock", () => {
  const s = otp.start(0);
  assert.equal(otp.check(s, "12", 1), "short");
  assert.equal(s.left, 3);
  assert.deepEqual(["000000", "000000", "000000"].map((c) => otp.check(s, c, 1)), ["wrong", "wrong", "locked"]);
  assert.equal(otp.check(s, "123456", 1), "locked");
});
test("OTP: expires after 5 minutes; resend after 30 seconds", () => {
  const s = otp.start(0);
  assert.equal(otp.check(s, "123456", 5 * 6e4), "ok");
  assert.equal(otp.check(s, "123456", 5 * 6e4 + 1), "expired");
  assert.equal(otp.resendIn(s, 0), 30);
  assert.equal(otp.resendIn(s, 30000), 0);
});
test("OTP: phone masked to the last 4", () => {
  assert.equal(otp.maskPhone("+91", "3432435345"), "+91 \u2022\u2022\u2022\u2022\u2022\u20225345");
});
test("ID mask: Aadhaar only", () => {
  assert.equal(ID.mask("AADHAAR", "444433332222"), "XXXX XXXX 2222");
  assert.equal(ID.mask("PAN", "ABCDE1234F"), "ABCDE1234F");
  assert.equal(ID.mask("AADHAAR", ""), "");
});
test("verification holds only for the value that was checked", () => {
  const l = { mobileCc: "+91", mobile: "3432435345", idType: "PAN", idNumber: "ABCDE1234F" };
  l.verified = LD.verifyStamp(l, "mobile");
  assert.deepEqual({ ...LD.verification(l) }, { mobile: true, id: false });
  l.verified = LD.verifyStamp(l, "id");
  assert.deepEqual({ ...LD.verification(l) }, { mobile: true, id: true });
  assert.equal(LD.verification({ ...l, mobile: "3432435346" }).mobile, false);
  assert.equal(LD.verification({ ...l, mobileCc: "+44" }).mobile, false);
  assert.equal(LD.verification({ ...l, idType: "VOTER" }).id, false);
  assert.deepEqual({ ...LD.verification({}) }, { mobile: false, id: false });
});
test("customer search: by mobile or Aadhaar, LOS, LMS and core banking", () => {
  const src = (q) => LD.customerSearch(q).map((r) => r.origin + ":" + r.relation).join();
  assert.equal(src({ mobile: "3432435345" }), "LOS:appProgress,LMS:loanActive,CBS:savings");
  assert.equal(src({ idType: "AADHAAR", idNumber: "444433332222" }), "LOS:appProgress,LMS:loanActive,CBS:savings");
  assert.equal(src({ idType: "PASSPORT", idNumber: "444433332222" }), "");
  assert.equal(src({ mobile: "0000000" }), "");
});
test("hard alerts: blacklisted, open lead, same product only", () => {
  const alert = (q, p) => LD.hardAlert(LD.customerSearch(q), p);
  assert.equal(alert({ mobile: "2424376078" }, "PF"), "dd.alert.blacklistedShort");
  assert.equal(alert({ mobile: "9877458103" }, "PF"), "dd.alert.activeLead");
  assert.equal(alert({ tin: "DEKPP1078G" }, "PF"), "dd.alert.sameProduct");
  assert.equal(alert({ tin: "DEKPP1078G" }, "BF"), "");
});
