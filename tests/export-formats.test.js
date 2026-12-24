/* Datatable export serialisers (LOS.dtFormats in js/components/datatable.js) — SF-15.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

// datatable.js is a jQuery plugin: a stub jQuery is enough to load its pure part
const $ = Object.assign(() => ({ on() { return this; } }), { fn: {} });
const F = load(["js/components/datatable.js"], { jQuery: $, document: {} }).LOS.dtFormats;
const M = { head: ["Id", "Name", "Amount"], body: [["1", "A & B <x>", "1,000.00"], ["22", "Café \"Q\" 'x'", "5.00"]] };

test("txt: title, aligned columns and a rule under the header", () => {
  const lines = F.txt(M, "Disbursement Summary").split("\r\n");
  assert.equal(lines[0], "Disbursement Summary");
  assert.equal(lines[1], "");
  assert.equal(lines[2], "Id  Name          Amount");
  assert.equal(lines[3], "--  ------------  --------");
  assert.equal(lines[4], "1   A & B <x>     1,000.00");
  assert.equal(lines[2].indexOf("Amount"), lines[4].indexOf("1,000.00"), "columns line up");
  assert.ok(!/\s$/.test(lines[5]), "no trailing spaces");
});

test("txt: line breaks inside a cell are flattened", () => {
  const out = F.txt({ head: ["A"], body: [["x\ny"]] });
  assert.ok(out.includes("x y") && !out.startsWith("\r\n"));
});

test("xml: escaped, one <row> per record, row count", () => {
  const xml = F.xml(M, "R&D <test>");
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('<report name="R&amp;D &lt;test&gt;" rows="2">'));
  assert.equal((xml.match(/<row>/g) || []).length, 2);
  assert.ok(xml.includes('<field name="Name">A &amp; B &lt;x&gt;</field>'));
  assert.ok(xml.includes("Café &quot;Q&quot; &apos;x&apos;"));
  assert.ok(!/[\u0000-\u0008]/.test(F.xml({ head: ["A"], body: [["a\u0001b"]] })), "control characters removed");
  assert.equal(F.xml({ head: ["A"], body: [] }, "E"), '<?xml version="1.0" encoding="UTF-8"?>\n<report name="E" rows="0">\n</report>\n');
});

test("csv: quoted cells, doubled quotes", () => {
  assert.equal(F.csv(M).split("\r\n")[2], '"22","Café ""Q"" \'x\'","5.00"');
});
