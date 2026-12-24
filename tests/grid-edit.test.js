// Edit checks of the datatable (js/components/datatable.js → LOS.dtEdit), loaded
// with a stub jQuery: the plugin wiring is not run here, only the pure checks.
const test = require("node:test");
const assert = require("node:assert");
const { load } = require("./helpers/browser.js");

function edit() {
  const $ = () => ({ on() {}, each() {} });
  $.fn = {};
  return load(["js/components/datatable.js"], { jQuery: $, document: {} }).LOS.dtEdit;
}
const plain = (o) => JSON.parse(JSON.stringify(o));

test("coerce: numbers from text, blanks, trimmed text", () => {
  const E = edit();
  assert.strictEqual(E.coerce({ type: "number" }, "1,250.5"), 1250.5);
  assert.strictEqual(E.coerce({ type: "number" }, ""), null);
  assert.ok(Number.isNaN(E.coerce({ type: "number" }, "abc")));
  assert.strictEqual(E.coerce({ type: "text" }, "  Priya "), "Priya");
  assert.strictEqual(E.coerce({}, null), "");
});

test("check: required, number, range, length", () => {
  const E = edit();
  assert.deepStrictEqual(plain(E.check({ required: true }, "")), { key: "dt.edit.required" });
  assert.deepStrictEqual(plain(E.check({ type: "number" }, NaN)), { key: "dt.edit.number" });
  assert.deepStrictEqual(plain(E.check({ type: "number", min: 0, max: 100 }, 120)), { key: "dt.edit.range", vars: { min: 0, max: 100 } });
  assert.strictEqual(E.check({ type: "number", min: 0, max: 100 }, 100), null);
  assert.deepStrictEqual(plain(E.check({ maxLength: 3 }, "abcd")), { key: "dt.edit.tooLong", vars: { max: 3 } });
  assert.strictEqual(E.check({ required: false }, ""), null);
});

test("check: select must be a listed value; page validate runs last", () => {
  const E = edit();
  assert.deepStrictEqual(plain(E.check({ type: "select", options: ["a", "b"] }, "c")), { key: "dt.edit.option" });
  assert.strictEqual(E.check({ type: "select", options: (row) => row.allowed }, "x", { allowed: ["x"] }), null);
  const v = { validate: (val, row) => (val === row.bad ? "lead.err.alpha" : null) };
  assert.deepStrictEqual(plain(E.check(v, "9", { bad: "9" })), { key: "lead.err.alpha" });
  assert.strictEqual(E.check(v, "ok", { bad: "9" }), null);
});
