/* Identification: ID types, entry checks, required IDs, expiry status, seed,
 * store and the link to the Application Summary (js/pages/id-data.js,
 * js/pages/app-data.js) — SF-29…33.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const ID_ONLY = ["js/pages/id-data.js"];
const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/id-data.js", "js/pages/app-data.js"];
const idl = () => load(ID_ONLY).LOS_ID;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const TODAY = "2026-12-09";

test("ID types follow the customer category (India pack)", () => {
  const ID = idl();
  assert.deepEqual(plain(ID.types("individual")), ["PAN", "AADHAAR", "PASSPORT", "DL", "VOTER"]);
  assert.deepEqual(plain(ID.types("corporate")), ["PAN", "CIN", "GSTIN"]);
});

test("PAN: capitals and digits, at most 10; Aadhaar: 12 digits; other types are left as typed", () => {
  const ID = idl();
  assert.equal(ID.clean("PAN", "abcde-1234 f"), "ABCDE1234F");
  assert.equal(ID.clean("PAN", "ABCDE1234FXYZ"), "ABCDE1234F");
  assert.equal(ID.maxLength("PAN"), 10);
  assert.equal(ID.clean("AADHAAR", "2345 6789 0123 99"), "234567890123");
  assert.equal(ID.clean("PASSPORT", "N-1234"), "N-1234");
  assert.equal(ID.formatError("PAN", "ABCDE1234F"), "");
  assert.equal(ID.formatError("PAN", "ABCD12345F"), "id.badFormat");
  assert.equal(ID.formatError("AADHAAR", "12345"), "id.badFormat");
  assert.equal(ID.formatError("AADHAAR", "1234-5678"), "id.digitsOnly");
  assert.equal(ID.formatError("GSTIN", "27ABCDE1234F1Z5"), "");
  assert.equal(ID.formatError("CIN", "U51909MH2019PTC004471"), "");
  assert.equal(ID.helpKey("PAN"), "id.fmt.PAN");
  assert.equal(ID.helpKey("PASSPORT"), "");
  assert.equal(ID.digitsOnly("AADHAAR"), true);
  assert.equal(ID.digitsOnly("PAN"), false);
  assert.equal(ID.maxLength("AADHAAR"), 12);
});

test("validity counts days from today to expiry; status uses a 30-day window", () => {
  const ID = idl();
  assert.equal(ID.validity("2026-12-19", TODAY), 10);
  assert.equal(ID.validity("2026-12-01", TODAY), -8);
  assert.equal(ID.validity("", TODAY), null);
  assert.equal(ID.status({ type: "DL", expiry: "2027-06-01" }, TODAY), "valid");
  assert.equal(ID.status({ type: "DL", expiry: "2027-01-08" }, TODAY), "expiring");
  assert.equal(ID.status({ type: "DL", expiry: "2026-12-08" }, TODAY), "expired");
  assert.equal(ID.status({ type: "PAN", expiry: "" }, TODAY), "noExpiry");
});

test("alerts only for IDs with Alert for Renew that are expiring or expired", () => {
  const ID = idl();
  const list = [
    { id: 1, type: "DL", expiry: "2026-12-20", alert: true },
    { id: 2, type: "PASSPORT", expiry: "2026-12-20", alert: false },
    { id: 3, type: "VOTER", expiry: "2030-01-01", alert: true },
    { id: 4, type: "PAN", expiry: "", alert: true }
  ];
  assert.deepEqual(plain(ID.alerts(list, TODAY)).map((r) => r.id), [1]);
});

test("required IDs: TIN for everyone; Driving License for Motor Vehicle Finance (primary)", () => {
  const ID = idl();
  const types = (c, o) => plain(ID.required(c, o)).map((r) => r.type);
  assert.deepEqual(types({ category: "individual", role: "primary" }, { subProduct: "HL" }), ["PAN"]);
  assert.deepEqual(types({ category: "individual", role: "primary" }, { subProduct: "MVF" }), ["PAN", "DL"]);
  assert.deepEqual(types({ category: "individual", role: "guarantor" }, { subProduct: "MVF" }), ["PAN"]);
  assert.deepEqual(types({ category: "corporate", role: "primary" }, { subProduct: "MVF" }), ["PAN"]);
  const list = [{ type: "PASSPORT" }, { type: "PAN" }];
  assert.deepEqual(plain(ID.missing(list, { category: "individual", role: "primary" }, { subProduct: "MVF" })), ["DL"]);
  assert.deepEqual(plain(ID.missing(list, { category: "individual", role: "primary" }, { subProduct: "UPL" })), []);
});

test("check: required fields, PAN format, future issue, expiry after issue, one per type", () => {
  const ID = idl();
  const list = [{ id: 1, type: "PAN", number: "ABCDE1234F", issue: "2015-01-01" }];
  assert.deepEqual(plain(ID.check({}, [], TODAY)), { type: "wiz.required", number: "wiz.required", issue: "wiz.required" });
  assert.deepEqual(plain(ID.check({ type: "PAN", number: "12A", issue: "2027-01-01" }, [], TODAY)), { number: "id.badFormat", issue: "id.issueFuture" });
  assert.deepEqual(plain(ID.check({ type: "PAN", number: "ABCDE1234F", issue: "2020-01-01" }, [], TODAY)), {}, "PAN needs no expiry");
  assert.deepEqual(plain(ID.check({ type: "DL", number: "DL-1", issue: "2022-01-01" }, [], TODAY)), { expiry: "wiz.required" });
  assert.deepEqual(plain(ID.check({ type: "DL", number: "DL-1", issue: "2022-01-01", expiry: "2022-01-01" }, [], TODAY)), { expiry: "bi.expiryAfterIssue" });
  assert.deepEqual(plain(ID.check({ type: "PAN", number: "FGHIJ5678K", issue: "2020-01-01" }, list, TODAY)), { type: "id.duplicate" });
  assert.deepEqual(plain(ID.check({ id: 1, type: "PAN", number: "FGHIJ5678K", issue: "2020-01-01" }, list, TODAY)), {}, "editing the same record");
});

test("seed: lead ID first (locked), then PAN, Aadhaar and DL; valid demo dates", () => {
  const ID = idl();
  const rec = plain(ID.seed({ category: "individual", newTin: "ZUMPZ7510J", oldTin: "217319571295", dl: "DL-9" },
    { lead: { type: "PASSPORT", number: "958625" }, today: TODAY, dlExpiresIn: 21 }));
  assert.deepEqual(rec.ids.map((r) => [r.type, r.src]), [["PASSPORT", "lead"], ["PAN", "lead"], ["AADHAAR", ""], ["DL", ""]]);
  rec.ids.forEach((r) => assert.deepEqual(plain(ID.check(r, rec.ids, TODAY)), {}, r.type));
  assert.equal(ID.validity(rec.ids[3].expiry, TODAY), 21);
  assert.equal(ID.status(rec.ids[0], TODAY), "valid");
  // Lead ID that is the TIN: one TIN record
  const tinLead = plain(ID.seed({ category: "individual", newTin: "ZUMPZ7510J" }, { lead: { type: "PAN", number: "ZUMPZ7510J" }, today: TODAY }));
  assert.deepEqual(tinLead.ids.map((r) => r.type), ["PAN"]);
  // Company: types it does not offer are skipped
  const co = plain(ID.seed({ category: "corporate", newTin: "WHDCG2345D", dl: "DL-1" }, { lead: { type: "CIN", number: "U51909MH2019PTC004471" }, today: TODAY }));
  assert.deepEqual(co.ids.map((r) => r.type), ["CIN", "PAN"]);
});

test("Application Summary reads the captured IDs and their alerts", () => {
  const w = app();
  const A = w.LOS_APP, ID = w.LOS_ID;
  const v = A.get("11281");
  let p = A.summary(v).applicants[0];
  assert.ok(p.ids.length >= 3);
  assert.equal(p.dl, "MH01201600448120");
  assert.deepEqual(plain(p.idAlerts).map((r) => r.type), ["DL"], "demo DL expires in 21 days");
  // Saved record replaces the demo data
  const ids = plain(p.ids).filter((r) => r.type !== "DL");
  ids.find((r) => r.type === "AADHAAR").number = "234567890123";
  ID.store.save("11281", 0, { ids });
  p = A.summary(A.get("11281")).applicants[0];
  assert.equal(p.dl, "");
  assert.equal(p.oldTin, "234567890123");
  assert.equal(p.idAlerts.length, 0);
  assert.equal(A.VERIFY_FORMS.find((f) => f.id === "identification").href, "identification-details.html");
});
