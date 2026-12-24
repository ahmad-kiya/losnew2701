const test = require("node:test");
const assert = require("node:assert");
const { load } = require("./helpers/browser.js");

const store = () => load(["js/components/table-store.js"]).LOS.tableStore;
const plain = (o) => JSON.parse(JSON.stringify(o));
const ROWS = [{ id: 1, desc: "Auto Loan", code: "AAL" }, { id: 2, desc: "Personal Loan", code: "APL" }];

test("no edits: rows come back as they are", () => {
  const s = store();
  const out = s.apply("pm", ROWS, "id");
  assert.strictEqual(out[0], ROWS[0]);
  assert.strictEqual(out[1], ROWS[1]);
});

test("an edit is laid over its row only, as a copy", () => {
  const s = store();
  s.set("pm", 2, "desc", "Personal Loan Plus");
  const out = s.apply("pm", ROWS, "id");
  assert.strictEqual(out[0], ROWS[0]);
  assert.notStrictEqual(out[1], ROWS[1]);
  assert.deepStrictEqual(plain(out[1]), { id: 2, desc: "Personal Loan Plus", code: "APL" });
  assert.strictEqual(ROWS[1].desc, "Personal Loan", "source row unchanged");
});

test("several fields and tables are kept apart; keys match as text", () => {
  const s = store();
  s.set("pm", "1", "desc", "A");
  s.set("pm", 1, "code", "B");
  s.set("other", 1, "desc", "C");
  assert.deepStrictEqual(plain(s.edits("pm")), { 1: { desc: "A", code: "B" } });
  assert.deepStrictEqual(plain(s.apply("pm", ROWS, "id")[0]), { id: 1, desc: "A", code: "B" });
  assert.deepStrictEqual(plain(s.edits("other")), { 1: { desc: "C" } });
});

test("clear one table or all; a missing key is ignored", () => {
  const s = store();
  s.set("pm", 1, "desc", "A");
  s.set("other", 1, "desc", "C");
  s.set("pm", undefined, "desc", "X");
  s.clear("pm");
  assert.deepStrictEqual(plain(s.edits("pm")), {});
  assert.deepStrictEqual(plain(s.edits("other")), { 1: { desc: "C" } });
  s.clear();
  assert.deepStrictEqual(plain(s.edits("other")), {});
});

test("broken storage reads as no edits", () => {
  const w = load(["js/components/table-store.js"]);
  w.sessionStorage.setItem("los.tableEdits", "{not json");
  assert.deepStrictEqual(plain(w.LOS.tableStore.edits("pm")), {});
});

test("clearRow drops one row's edits only", () => {
  const s = store();
  s.set("pm", 1, "desc", "A");
  s.set("pm", 2, "desc", "B");
  s.clearRow("pm", "1");
  s.clearRow("missing", 1);
  assert.deepStrictEqual(plain(s.edits("pm")), { 2: { desc: "B" } });
});
