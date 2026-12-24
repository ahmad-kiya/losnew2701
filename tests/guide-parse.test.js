/* Project Guide parsers (tools/guide-parse.js). Run: node --test --test-reporter=dot tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const P = require("../tools/guide-parse.js");

const ROOT = path.join(__dirname, "..");

test("expandIds: single IDs, … ranges, sorted and unique", () => {
  assert.deepEqual(P.expandIds("SF-04…06 and OQ-29, again SF-05"), ["OQ-29", "SF-04", "SF-05", "SF-06"]);
  assert.deepEqual(P.expandIds("OQ-25...27"), ["OQ-25", "OQ-26", "OQ-27"]);
  assert.deepEqual(P.expandIds("SF-09 - built"), ["SF-09"]); // a hyphen is not a range
  assert.deepEqual(P.expandIds("no ids here"), []);
});

test("parseProgress: number, title, date, summary, ids, screens", () => {
  const md = [
    "# Title", "intro",
    "## 1. Spacing (global)", "- **Header:** smaller icons", "",
    "## 2. Lead: Re-Initiate (2026-11-27)",
    "Build 1 (SF-04…05) on `views/lead-creation.html`.",
    "- **Re-Initiate creates a new lead (SF-04):**", "  - nested detail",
    "- **Sync:** dragging a slider fills the box",
    "- plain bullet text",
    "## Open items", "moved"
  ].join("\n");
  const s = P.parseProgress(md, { views: ["lead-creation.html"] });
  assert.equal(s.length, 2, "non-numbered sections are skipped");
  assert.equal(s[0].date, null);
  assert.equal(s[1].n, 2);
  assert.equal(s[1].title, "Lead: Re-Initiate");
  assert.equal(s[1].date, "2026-11-27");
  assert.deepEqual(s[1].ids, ["SF-04", "SF-05"]);
  assert.deepEqual(s[1].screens, ["lead-creation.html"]);
  assert.deepEqual(s[1].modules, ["lead"]);
  assert.deepEqual(s[1].summary, [
    { lead: "Re-Initiate creates a new lead (SF-04)", text: "" },
    { lead: "Sync", text: "dragging a slider fills the box" },
    { lead: "", text: "plain bullet text" }
  ]);
  assert.match(s[1].html, /<ul><li><strong>Re-Initiate[^]*<ul><li>nested detail<\/li><\/ul>/);
});

test("mdToHtml: escapes HTML, renders tables, code links and rewritten links", () => {
  const html = P.mdToHtml("Text <b> & `inbox.html` [gaps](docs/gaps.md)\n\n| A | B |\n|---|---|\n| `x|y` | 2 |", {
    viewHref: (c) => (c === "inbox.html" ? "../1-Html/views/inbox.html" : null),
    link: (u) => "../1-Html/" + u
  });
  assert.match(html, /&lt;b&gt; &amp;/);
  assert.match(html, /<a href="\.\.\/1-Html\/views\/inbox\.html"[^>]*><code>inbox\.html<\/code><\/a>/);
  assert.match(html, /<a href="\.\.\/1-Html\/docs\/gaps\.md"/);
  assert.match(html, /<td><code>x\|y<\/code><\/td><td>2<\/td>/, "a pipe inside code does not split the cell");
});

test("parseGaps: SF rows, grouped OQ rows, actions and history", () => {
  const md = [
    "## 7. Register", "### 7.1 Scope features (SF)",
    "| ID | Feature | Segment | Ref | Build order | Status | Notes |", "|---|---|---|---|---|---|---|",
    "| SF-01 | **Reallocation** | Both | P§22 | — | Proposed | x |",
    "### 7.2 Open questions (OQ)", "**Lead (BRD §13)**", "",
    "| ID | Question | Built as now | Segment | Ref | Status |", "|---|---|---|---|---|---|",
    "| OQ-01 | TIN length? | Max 14 | Both | §13 | Open |", "",
    "**Workflow**", "",
    "| ID | Question | Built as now | Segment | Ref | Status |", "|---|---|---|---|---|---|",
    "| OQ-14 | Steps? | One Submit | Both | §11 | Answered |",
    "### 7.3 Other actions", "- [ ] Review wording", "- [x] Done thing",
    "## 8. History", "- 2026-11-27: SF-01…02 added."
  ].join("\n");
  const g = P.parseGaps(md);
  assert.equal(g.sf[0].id, "SF-01");
  assert.equal(g.sf[0].text, "Reallocation");
  assert.equal(g.sf[0].status, "Proposed");
  assert.deepEqual(g.oq.map((q) => [q.id, q.group, q.status]), [["OQ-01", "Lead (BRD §13)", "Open"], ["OQ-14", "Workflow", "Answered"]]);
  assert.deepEqual(g.actions.map((a) => a.done), [false, true]);
  assert.deepEqual(g.history, [{ date: "2026-11-27", html: "SF-01…02 added.", ids: ["SF-01", "SF-02"] }]);
});

test("extractLiteral: finds the literal, skipping brackets in strings and comments", () => {
  const src = 'var A = [ { a: "x]y" }, // note ]\n { b: [1, 2] } ];\nvar B = 1;';
  assert.deepEqual(eval("(" + P.extractLiteral(src, "var A =") + ")"), [{ a: "x]y" }, { b: [1, 2] }]);
  assert.equal(P.extractLiteral(src, "var C ="), null);
});

test("real project files parse: every PROGRESS section, SF and OQ is read", () => {
  const progress = fs.readFileSync(path.join(ROOT, "PROGRESS.md"), "utf8");
  const gaps = fs.readFileSync(path.join(ROOT, "docs/gaps.md"), "utf8");
  const headings = (progress.match(/^## \d+\./gm) || []).length;
  assert.equal(P.parseProgress(progress).length, headings);
  const g = P.parseGaps(gaps);
  assert.equal(g.sf.length, (gaps.match(/^\| SF-\d{2,} \|/gm) || []).length);
  assert.equal(g.oq.length, (gaps.match(/^\| OQ-\d{2,} \|/gm) || []).length);
  g.oq.forEach((q) => assert.ok(q.group, q.id + " has a group"));
});
