/* Asset Details (Collateral, §15.6.2): coverage, rules per type, Collateral
 * Search, seed and the Application Summary / Credit Assessment feed
 * (js/pages/asset-data.js, js/pages/app-data.js) — SF-74…76, SF-78.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const strict = require("node:assert/strict");
const { load } = require("./helpers/browser");
// Objects built inside the loaded scripts have another realm's prototype
const assert = Object.assign(Object.create(strict), { deepEqual: (a, b, m) => strict.deepEqual(JSON.parse(JSON.stringify(a)), b, m) });

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/pages/asset-data.js", "js/pages/app-data.js"];
const as = () => load(["js/pages/asset-data.js"]).LOS_ASSET;
const app = () => load(APP, { document: { body: null } });
const TODAY = "2026-12-12";

const base = (o) => Object.assign({ id: 9, subType: "", owner: 0, charge: "mortgage", cover: "thisOnly", value: 100000, coverage: 100, used: 0 }, o);
const vehicle = (o) => base(Object.assign({ type: "vehicle", subType: "passenger", charge: "others", make: "Toyota", model: "Hilux", year: 2024, chassis: "ABC-123", condition: "new" }, o));
const house = (o) => base(Object.assign({ type: "realEstate", subType: "residential", titleNo: "CT 1", landType: "freehold", address: "Lot 1", town: "MUM" }, o));
const lien = (o) => base(Object.assign({ type: "lien", subType: "termDeposit", charge: "lienCash", institution: "MFL", account: "TD-1", instrument: "termDeposit",
  balance: 20000, lienAmount: 15000, lienStatus: "marked", maturity: "2027-06-30" }, o));
const bg = (o) => base(Object.assign({ type: "guarantee", subType: "performance", charge: "others", bank: "SBI", billRef: "BG-1", created: "2026-11-01", expiry: "2027-11-01", amount: 60000 }, o));

test("allocated = value × coverage %; coverage ratio against the sub product minimum", () => {
  const A = as();
  assert.equal(A.allocated({ value: 450000, coverage: 60 }), 270000);
  const c = A.coverage([house({ value: 820000 })], 620000, "HL");
  assert.equal(c.allocated, 820000);
  assert.equal(c.ratio, 132.26);
  assert.equal(c.min, 130);
  assert.equal(c.ok, true);
  const low = A.coverage([vehicle({ value: 58000 })], 52000, "MVF");
  assert.equal(low.ratio, 111.54);
  assert.equal(low.ok, false, "below the 115 % minimum");
  const un = A.coverage([], 18000, "UPL");
  assert.deepEqual([un.unsecured, un.ok, un.min, un.ratio], [true, true, null, 0]);
  assert.equal(A.coverage([], 0, "HL").ratio, null);
});

test("common and per-type required fields", () => {
  const A = as();
  [vehicle(), house(), lien(), bg()].forEach((r) => assert.deepEqual(A.checkAsset(r, [], TODAY), {}, r.type));
  const e = A.checkAsset({ id: 1, type: "", owner: "" }, [], TODAY);
  assert.deepEqual(Object.keys(e).sort(), ["charge", "cover", "coverage", "owner", "subType", "type", "value"]);
  assert.equal(A.checkAsset(vehicle({ chassis: "" }), [], TODAY).chassis, "wiz.required");
  assert.equal(A.checkAsset(house({ town: "" }), [], TODAY).town, "wiz.required");
  assert.equal(A.checkAsset(lien({ account: "" }), [], TODAY).account, "wiz.required");
  assert.equal(A.checkAsset(bg({ billRef: "" }), [], TODAY).billRef, "wiz.required");
});

test("a used vehicle needs its valuation; year and dates", () => {
  const A = as();
  const e = A.checkAsset(vehicle({ condition: "used" }), [], TODAY);
  assert.deepEqual(Object.keys(e).sort(), ["valAmount", "valDate", "valuer"]);
  assert.deepEqual(A.checkAsset(vehicle({ condition: "used", valuer: "V", valDate: "2026-12-01", valAmount: 50000 }), [], TODAY), {});
  assert.equal(A.checkAsset(vehicle({ condition: "used", valuer: "V", valDate: "2026-12-13", valAmount: 1 }), [], TODAY).valDate, "ast.err.future");
  assert.equal(A.checkAsset(vehicle({ year: 2028 }), [], TODAY).year, "ast.err.year");
  assert.deepEqual(A.checkAsset(vehicle({ year: 2027 }), [], TODAY), {}, "next model year allowed");
  assert.equal(A.checkAsset(vehicle({ year: "20x4" }), [], TODAY).year, "ast.err.year");
  assert.equal(A.checkAsset(bg({ expiry: "2026-11-01" }), [], TODAY).expiry, "ast.err.expiryAfter");
  assert.equal(A.checkAsset(bg({ created: "2026-12-20", expiry: "2027-12-20" }), [], TODAY).created, "ast.err.future");
  assert.equal(A.checkAsset(lien({ maturity: "2026-12-12" }), [], TODAY).maturity, "ast.err.maturity");
  assert.equal(A.checkAsset(lien({ lienAmount: 25000 }), [], TODAY).lienAmount, "ast.err.lienOverBalance");
  assert.equal(A.checkAsset(house({ value: -1 }), [], TODAY).value, "ast.err.min0");
});

test("coverage 0–100; shared collateral cannot go over 100 % in total", () => {
  const A = as();
  assert.equal(A.checkAsset(house({ coverage: 101 }), [], TODAY).coverage, "ast.err.coverage");
  assert.equal(A.checkAsset(house({ coverage: 70, used: 40 }), [], TODAY).coverage, "ast.err.overUsed");
  assert.deepEqual(A.checkAsset(house({ coverage: 60, used: 40 }), [], TODAY), {});
  assert.equal(A.checkAsset(house({ coverage: 0, used: 100 }), [], TODAY).coverage, "ast.err.fullyUsed");
});

test("one record per collateral ID on the application", () => {
  const A = as();
  assert.equal(A.checkAsset(vehicle({ chassis: "abc 123" }), [vehicle({ id: 1, chassis: "ABC-123" })], TODAY).chassis, "ast.err.duplicate");
  assert.deepEqual(A.checkAsset(vehicle(), [vehicle({ id: 9 })], TODAY), {}, "itself");
  assert.deepEqual(A.checkAsset(house({ titleNo: "ABC-123" }), [vehicle({ id: 1 })], TODAY), {}, "other type");
});

test("Collateral Search: by ID or client ID; coverage used and left", () => {
  const A = as();
  let r = A.search({ type: "vehicle", idType: "chassis", id: "fs1elka 11520" });
  assert.equal(r.length, 1);
  assert.equal(r[0].used, 40);
  assert.equal(r[0].links[0].account, "LN-2022-004120");
  const rec = A.fromSearch(r[0]);
  assert.equal(rec.coverage, 60);
  assert.equal(rec.cover, "otherAccounts");
  assert.equal(rec.chassis, "FS1ELKA-11520");
  assert.deepEqual(A.checkAsset(Object.assign({ id: 1, owner: 0, charge: "others" }, rec), [], TODAY), {});
  // Fully used: 100 % on another loan
  r = A.search({ type: "vehicle", idType: "registry", id: "CERSAI-2024-003391" });
  assert.equal(r[0].used, 100);
  assert.equal(A.checkAsset(Object.assign({ id: 1, owner: 0, charge: "others" }, A.fromSearch(r[0])), [], TODAY).coverage, "ast.err.fullyUsed");
  assert.equal(A.search({ type: "realEstate", clientId: "LKVPE1190S" }).length, 1);
  assert.equal(A.search({ type: "realEstate", idType: "title", id: "nope" }).length, 0);
  assert.equal(A.search({ type: "lien" }).length, 0, "an ID or client ID is needed");
});

test("summary rows: amount = allocated, lien = coverage %", () => {
  const A = as();
  assert.deepEqual(A.toSummary([house({ value: 450000, coverage: 60 })]), [{ typeCode: "realEstate", subTypeCode: "residential", type: "realEstate", subType: "residential", value: 450000, amount: 270000, lien: 60 }]);
});

test("Application Summary and Credit Assessment use captured collateral", () => {
  const w = app(), A = w.LOS_APP, S = w.LOS_ASSET;
  ["11281", "11264", "11201", "11257", "11238", "11226", "11219"].forEach((id) => {
    const v = A.get(id), list = A.assets(v);
    assert.ok(list.length > 0, id + " has collateral");
    list.forEach((r) => assert.deepEqual(S.checkAsset(r, list, TODAY), {}, id + " " + S.key(r)));
    assert.equal(A.summary(v).collateral.length, list.length);
  });
  assert.equal(A.assets(A.get("11249")).length, 0, "unsecured, no collateral");
  // 11281: the house; saved changes reach the summary
  const v = A.get("11281");
  assert.equal(A.summary(v).collateral[0].amount, 32800000);
  const rec = S.store.save("11281", { assets: [Object.assign(A.assets(v)[0], { coverage: 50 })] });
  assert.equal(rec.assets[0].coverage, 50);
  assert.equal(A.summary(v).collateral[0].amount, 16400000);
  assert.equal(A.summary(v).collateral[0].lien, 50);
});
