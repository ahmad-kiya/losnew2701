/* Address Details: Town Master, address and contact checks, mailing address,
 * seed, store and the link to the Application Summary (js/pages/address-data.js,
 * js/pages/app-data.js) — SF-36…40.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const AD = () => load(["js/pages/address-data.js"]).LOS_ADDRESS;
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/id-data.js", "js/pages/address-data.js", "js/pages/app-data.js"];
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));

test("Town Master gives the state and PIN; India is the default country and +91 the code", () => {
  const A = AD();
  assert.deepEqual(plain(A.town("BLR")), { code: "BLR", name: "Bengaluru", province: "ka", pin: "560001" });
  assert.equal(A.townByName("hyderabad").province, "tg");
  assert.equal(A.town("XXX"), null);
  assert.equal(A.region().country, "IN");
  assert.equal(A.region().dialCode, "+91");
});

test("Status of Residence only for Residential and Permanent addresses", () => {
  const A = AD();
  assert.equal(A.needsResidence("residential"), true);
  assert.equal(A.needsResidence("permanent"), true);
  assert.equal(A.needsResidence("business"), false);
});

test("address checks: required fields, residence status, one per type", () => {
  const A = AD();
  assert.deepEqual(plain(A.checkAddress({}, [])), { type: "wiz.required", line1: "wiz.required", town: "wiz.required", country: "wiz.required" });
  const ok = { id: 2, type: "residential", residence: "rented", line1: "Lot 1", town: "MUM", country: "FJ" };
  assert.deepEqual(plain(A.checkAddress(ok, [])), {});
  assert.deepEqual(plain(A.checkAddress({ ...ok, residence: "" }, [])), { residence: "wiz.required" });
  assert.deepEqual(plain(A.checkAddress({ ...ok, type: "postal", residence: "" }, [])), {});
  const list = [{ id: 1, type: "residential" }];
  assert.deepEqual(plain(A.checkAddress(ok, list)), { type: "addr.duplicate" });
  assert.deepEqual(plain(A.checkAddress({ ...ok, id: 1 }, list)), {}, "editing the same record");
});

test("contact checks: email format, phone digits only up to 10", () => {
  const A = AD();
  assert.deepEqual(plain(A.checkContact({})), { email: "wiz.required", mobile: "wiz.required" });
  assert.deepEqual(plain(A.checkContact({ email: "a@b", mobile: "12345678901", workEmail: "x", alt: "12-3", workPhone: "3312000" })),
    { email: "addr.emailInvalid", workEmail: "addr.emailInvalid", mobile: "addr.digits", alt: "addr.digits" });
  assert.deepEqual(plain(A.checkContact({ email: "a@b.fj", mobile: "9879876544" })), {});
});

test("exactly one mailing address: set moves it, ensure picks the first", () => {
  const A = AD();
  const list = [{ id: 1, mailing: true }, { id: 2, mailing: false }];
  A.setMailing(list, 2);
  assert.deepEqual(list.map((r) => r.mailing), [false, true]);
  assert.equal(A.mailing(list).id, 2);
  const none = [{ id: 5, mailing: false }, { id: 6, mailing: false }];
  A.ensureMailing(none);
  assert.deepEqual(none.map((r) => r.mailing), [true, false]);
  assert.equal(A.mailing([]), null);
});

test("format and completion checks", () => {
  const A = AD();
  assert.equal(A.format({ line1: "Plot 12", line2: "Banjara Hills Road", line3: "", street: "", town: "HYD" }), "Plot 12, Banjara Hills Road, Hyderabad");
  assert.deepEqual(plain(A.completeErrors({ addresses: [], contact: {} })), ["addr.needAddress", "addr.fixContact"]);
  const two = [{ id: 1, mailing: true }, { id: 2, mailing: true }];
  assert.deepEqual(plain(A.completeErrors({ addresses: two, contact: { email: "a@b.fj", mobile: "1234567" } })), ["addr.needMailing"]);
});

test("seed: demo address split into lines + town, contacts split into code and number", () => {
  const A = AD();
  const rec = plain(A.seed({ category: "individual", address: "22 Hill Road, Bandra, Mumbai", mobile: "+91 9866900331", alt: "", email: "h@x.fj" }));
  assert.equal(rec.addresses.length, 1);
  const r = rec.addresses[0];
  assert.deepEqual([r.type, r.mailing, r.residence, r.line1, r.line2, r.town, r.country], ["residential", true, "owned", "22 Hill Road", "Bandra", "MUM", "IN"]);
  assert.deepEqual([rec.contact.mobileCc, rec.contact.mobile, rec.contact.alt, rec.contact.email], ["+91", "9866900331", "", "h@x.fj"]);
  assert.equal(plain(A.seed({ category: "corporate", address: "Park Street, Kolkata" })).addresses[0].type, "business");
  assert.equal(plain(A.seed({ category: "individual", address: "" })).addresses.length, 0);
});

test("Application Summary reads the mailing address and contacts", () => {
  const w = app();
  const A = w.LOS_APP, AD = w.LOS_ADDRESS;
  let p = A.summary(A.get("11281")).applicants[0];
  assert.equal(p.address, "Plot 12, Banjara Hills Road, Hyderabad", "seed keeps the demo text");
  const rec = plain({ addresses: p.addresses, contact: p.contact });
  rec.addresses.push({ id: 2, type: "postal", mailing: false, residence: "", line1: "PO Box 1234", line2: "", line3: "", street: "", town: "BLR", country: "IN", postal: "560001", latLng: "" });
  AD.setMailing(rec.addresses, 2);
  rec.contact.email = "new@mail.in";
  AD.store.save("11281", 0, rec);
  p = A.summary(A.get("11281")).applicants[0];
  assert.equal(p.address, "PO Box 1234, Bengaluru");
  assert.equal(p.email, "new@mail.in");
  assert.equal(A.VERIFY_FORMS.find((f) => f.id === "address").href, "address-details.html");
});
