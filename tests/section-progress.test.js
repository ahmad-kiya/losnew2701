/* Section flow: Previous / Next order and Mark Completed state
 * (js/pages/section-progress.js) — SF-34, SF-35.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const P = () => load(["js/pages/section-progress.js"]).LOS_PROGRESS;
const plain = (x) => JSON.parse(JSON.stringify(x));
const NAV = [
  { id: "summary", key: "s", href: "app-summary.html" },
  { id: "basic", key: "b", href: "basic-info.html" },
  { id: "customer", key: "c", children: [
    { id: "customer.personal", key: "p", href: "personal-info.html" },
    { id: "customer.identification", key: "i", href: "identification-details.html" },
    { id: "customer.address", key: "a", href: "#" }
  ] },
  { id: "asset", key: "x", href: "#" },
  { id: "charges", key: "ch", href: "charges.html" }
];

test("neighbours follow the menu order across groups; Soon entries are skipped", () => {
  const p = P();
  assert.deepEqual(plain(p.neighbours(NAV, "basic")), { prev: { id: "summary", key: "s", href: "app-summary.html" }, next: { id: "customer.personal", key: "p", href: "personal-info.html" } });
  assert.equal(p.neighbours(NAV, "customer.personal").prev.id, "basic");
  assert.equal(p.neighbours(NAV, "customer.identification").next.id, "charges");
  assert.equal(p.neighbours(NAV, "charges").prev.id, "customer.identification");
  assert.equal(p.neighbours(NAV, "charges").next, null);
  assert.equal(p.neighbours(NAV, "summary").prev, null);
  assert.deepEqual(plain(p.neighbours(NAV, "nope")), { prev: null, next: null });
});

test("neighbours: skip(item) also skips entries (plan screens not in use, SF-100)", () => {
  const p = P(), skip = (x) => x.id === "customer.identification";
  assert.equal(p.neighbours(NAV, "charges", skip).prev.id, "customer.personal");
  assert.equal(p.neighbours(NAV, "customer.personal", skip).next.id, "charges");
  assert.equal(p.neighbours(NAV, "charges").prev.id, "customer.identification");
});

test("a section is done once every customer it applies to is completed", () => {
  const p = P();
  p.mark("1", "customer.income", 0, 2);
  assert.equal(p.isDone("1", "customer.income", 0), true);
  assert.equal(p.isDone("1", "customer.income", 1), false);
  assert.equal(p.sectionDone("1", "customer.income"), false);
  p.mark("1", "customer.income", 1, 2);
  assert.equal(p.sectionDone("1", "customer.income"), true);
  p.unmark("1", "customer.income", 0);
  assert.equal(p.sectionDone("1", "customer.income"), false);
  assert.equal(p.sectionDone("2", "customer.income"), false, "other application untouched");
});

test("single-record sections use 'all'; a group is done when its tracked sections are", () => {
  const p = P();
  p.mark("1", "basic", "all", 1);
  assert.equal(p.sectionDone("1", "basic"), true);
  const ids = ["customer.personal", "customer.income", "customer.employment", "customer.identification", "customer.address", "customer.references"];
  ["customer.income", "customer.employment"].forEach((s) => p.mark("1", s, 0, 1));
  assert.equal(p.groupDone("1", ids), false);
  p.mark("1", "customer.identification", 0, 1);
  assert.equal(p.groupDone("1", ids), false, "Address still open");
  p.mark("1", "customer.address", 0, 1);
  assert.equal(p.groupDone("1", ids), false, "References still open (tracked since SF-73)");
  p.mark("1", "customer.references", 0, 1);
  assert.equal(p.groupDone("1", ids), true, "Personal Info is not tracked");
  assert.equal(p.groupDone("1", ["customer.personal"]), false, "no tracked section → no tick");
});

test("percent: whole share of tracked sections completed, only those the application uses", () => {
  const p = P();
  assert.equal(p.percent("A9"), 0);
  p.mark("A9", "basic", "all", 1);
  p.mark("A9", "charges", "all", 1);
  assert.equal(p.percent("A9"), Math.round(200 / p.TRACKED.length));
  // Only Basic + Charges + Asset used → 2 of 3
  const used = ["basic", "charges", "asset"];
  assert.equal(p.percent("A9", (id) => used.includes(id)), 67);
  p.mark("A9", "asset", "all", 1);
  assert.equal(p.percent("A9", (id) => used.includes(id)), 100);
  // Partly done (1 of 2 customers) does not count
  p.mark("A9", "customer.income", 0, 2);
  assert.equal(p.percent("A9", (id) => id === "customer.income"), 0);
  assert.equal(p.percent("A9", () => false), 0);
});

test("demo seed: 11238 has Basic Details, Asset Details and Documentation completed until something is marked", () => {
  const p = P();
  for (const id of ["basic", "asset", "documentation"]) assert.equal(p.sectionDone("11238", id), true, id);
  assert.equal(p.isDone("11238", "basic", "all"), true);
  assert.equal(p.sectionDone("11238", "charges"), false);
  assert.equal(p.sectionDone("11281", "basic"), false);
  // Marking another section keeps the seeded ones; Reopen removes one
  p.mark("11238", "charges", "all", 1);
  assert.equal(p.sectionDone("11238", "basic"), true);
  assert.equal(p.sectionDone("11238", "charges"), true);
  p.unmark("11238", "asset", "all");
  assert.equal(p.sectionDone("11238", "asset"), false);
  assert.equal(p.sectionDone("11238", "documentation"), true);
});
