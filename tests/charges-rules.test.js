/* Charges (§15.6.4): sample master, waiver rules, totals, Send for Payment (mock
 * LMS), Offering gate, merge and seed (js/pages/charges-data.js) — SF-90…95. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const ch = () => load(["js/pages/charges-data.js"]).LOS_CHARGES;
const plain = (x) => JSON.parse(JSON.stringify(x));
const HOME = { product: "PF", subProduct: "HL", finance: 18000000, secured: true, today: "2026-12-12" };
const UPL = { product: "PF", subProduct: "UPL", finance: 720000, secured: false, today: "2026-12-12" };

test("standard: % with min / max, flat per product, secured-only and sub-product charges", () => {
  const C = ch();
  const h = plain(C.standard(HOME)).reduce((o, r) => (o[r.code] = r, o), {});
  assert.equal(h["12"].amount, 180000);        // 1 % of 1,80,00,000
  assert.equal(h["3"].amount, 240000);
  assert.equal(h["27"].amount, 50000);
  assert.equal(h["31"].amount, 18000);         // secured
  assert.equal(h["40"].amount, 90000);         // stamp duty 0.5 % (HL)
  const u = plain(C.standard(UPL)).map((r) => r.code);
  assert.deepEqual(u, ["12", "3", "27"]);
  assert.equal(C.standard(UPL)[0].amount, 10000); // 7,200 → minimum 10,000
  assert.equal(C.standard(Object.assign({}, HOME, { finance: 36000000 }))[0].amount, 200000); // maximum
  assert.equal(C.standard({ product: "BF", subProduct: "EF", finance: 4000000, secured: true })[1].amount, 300000);
});

test("checkRow: waiver within the master's limit, remarks when waived, not waivable, paid ≤ net", () => {
  const C = ch();
  const row = (o) => Object.assign({ id: "s12", code: "12", amount: 4500, waived: 0, mode: "upfront", waiverRemarks: "", paid: 0 }, o);
  assert.deepEqual(plain(C.checkRow(row())), {});
  assert.equal(C.checkRow(row({ waived: 5000, waiverRemarks: "x" })).waived, "chg.err.waivedOver");
  const lim = C.checkRow(row({ waived: 2300, waiverRemarks: "x" }));
  assert.equal(lim.waived, "chg.err.waiveLimit");
  assert.equal(lim.vars.pct, 50);
  assert.deepEqual(plain(C.checkRow(row({ waived: 2250, waiverRemarks: "Staff" }))), {});
  assert.equal(C.checkRow(row({ waived: 100 })).waiverRemarks, "chg.err.waiverRemarks");
  assert.equal(C.checkRow(row({ code: "27", amount: 1250, waived: 10, waiverRemarks: "x" })).waived, "chg.err.notWaivable");
  assert.equal(C.checkRow(row({ amount: 0 })).amount, "chg.err.amount");
  assert.equal(C.checkRow(row({ paid: 4600 })).paid, "chg.err.paidOver");
  assert.equal(C.checkRow(row({ mode: "x" })).mode, "val.required");
});

test("totals: net = charge − waived, split by mode, unpaid upfront", () => {
  const C = ch();
  const rows = [
    { code: "12", amount: 4500, waived: 1000, mode: "upfront", status: "paid" },
    { code: "31", amount: 450, waived: 0, mode: "upfront", status: "notPaid" },
    { code: "3", amount: 6000, waived: 1500, mode: "deduct", status: "notPaid" },
    { code: "27", amount: 1250, waived: 0, mode: "amortize", status: "notPaid" }];
  const t = plain(C.totals(rows));
  assert.equal(t.charges, 12200);
  assert.equal(t.waived, 2500);
  assert.equal(t.net, 9700);
  assert.equal(t.upfront, 3950);
  assert.equal(t.upfrontUnpaid, 450);
  assert.equal(t.deduct, 4500);
  assert.equal(t.amortize, 1250);
  assert.equal(t.paid, 3500);
});

test("Send for Payment: needs a selected, valid, unpaid Pay Upfront charge; refresh marks it paid", () => {
  const C = ch();
  const rows = plain(C.standard(HOME));
  assert.equal(C.sendable(rows, []).error, "chg.err.selectOne");
  assert.equal(C.sendable(rows, ["s3"]).error, "chg.err.noUpfront");
  rows[0].waived = 100;                                   // no remarks
  assert.equal(C.sendable(rows, ["s12"]).error, "chg.err.fixRows");
  rows[0].waiverRemarks = "Loyal customer";
  const r = C.send(rows, ["s12", "s31", "s3"], "2026-12-12");
  assert.equal(r.error, "");
  assert.deepEqual(r.rows.map((x) => x.id), ["s12", "s31"]);
  assert.equal(rows[0].status, "requested");
  assert.equal(rows[1].status, "notPaid");                // deduct: not sent
  assert.equal(C.offeringIssues(rows).length, 2);         // requested is not paid
  assert.equal(C.refresh(rows, "2026-12-13"), 2);
  assert.equal(rows[0].status, "paid");
  assert.equal(rows[0].paid, 179900);
  assert.equal(C.offeringIssues(rows).length, 0);
  assert.equal(C.sendable(rows, ["s12"]).error, "chg.err.noUpfront");
});

test("merge: unlocked amounts follow the loan; locked ones stay; ad hoc kept; new charges added", () => {
  const C = ch();
  const rec = { rows: plain(C.standard(Object.assign({}, UPL, { finance: 1600000 }))), seq: 1 };
  rec.rows[0].status = "paid";                            // processing fee 16,000, paid
  rec.rows[1].waived = 1500; rec.rows[1].waiverRemarks = "x";
  rec.rows.push({ id: "a1", code: "51", adhoc: true, amount: 35, waived: 0, mode: "upfront", status: "notPaid" });
  const m = plain(C.merge(rec, Object.assign({}, HOME, { finance: 12000000 })));
  const by = m.rows.reduce((o, r) => (o[r.id] = r, o), {});
  assert.equal(by.s12.amount, 16000);                     // paid: unchanged
  assert.equal(by.s3.waived, 1500);
  assert.ok(by.s31 && by.s40);                            // secured, home loan
  assert.equal(by.s40.amount, 60000);
  assert.ok(by.a1);
  assert.equal(m.seq, 1);
  const dropped = plain(C.merge(m, UPL)).rows.map((r) => r.id);
  assert.ok(dropped.indexOf("s40") < 0 && dropped.indexOf("s31") < 0);
});

test("seed: waivers, paid / requested, ad hoc rows; ad hoc types only", () => {
  const C = ch();
  const r = plain(C.seed(HOME, { waive: { "3": [1500, "Relationship pricing"] }, paid: ["12"], requested: ["31"],
    adhoc: [{ code: "51", amount: 35, remarks: "Title deed courier" }] }));
  const by = r.rows.reduce((o, x) => (o[x.id] = x, o), {});
  assert.equal(by.s3.waived, 1500);
  assert.equal(by.s12.status, "paid");
  assert.equal(by.s12.paid, 180000);
  assert.equal(by.s31.status, "requested");
  assert.equal(by.a1.code, "51");
  assert.equal(by.a1.adhoc, true);
  assert.equal(r.seq, 1);
  assert.ok(C.adhocTypes().every((m) => m.adhoc));
  assert.equal(C.nameKey("40"), "chg.type.stampDuty");
  const all = plain(C.seed(UPL, { paid: "all" }));
  assert.ok(all.rows.every((x) => x.status === "paid"));
});
