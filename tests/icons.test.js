/* SF-133 — icon system (js/icons.js): LOS.icon() markup, font request, and
 * the glyph list. Every icon name used in views, scripts and CSS must be in
 * LOS.icon.names (the font is subset to that list), and every listed name must
 * be used somewhere (no glyphs loaded for nothing). */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { load } = require("./helpers/browser.js");

const ROOT = path.join(__dirname, "..");
const icon = load([]).LOS.icon;
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const list = (dir, ext) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => dir + "/" + f);

test("decorative icon: span, data-icon, aria-hidden, no text content", () => {
  assert.equal(icon("home"), '<span class="los-icon" data-icon="home" aria-hidden="true"></span>');
});

test("options map to classes; unknown size / tone are ignored", () => {
  const html = icon("check_circle", { size: "sm", tone: "success", filled: true, directional: true, cls: "x-y" });
  assert.match(html, /class="los-icon los-icon--sm los-icon--success los-icon--filled los-icon--directional x-y"/);
  assert.equal(icon("add", { size: "huge", tone: "pink" }), icon("add"));
  assert.match(icon("add", { active: true, disabled: true }), /is-active is-disabled/);
});

test("meaningful icon: role=img with an escaped label, not aria-hidden", () => {
  const html = icon("info", { label: 'Rate "A" & <b>' });
  assert.match(html, /role="img" aria-label="Rate &quot;A&quot; &amp; &lt;b&gt;"/);
  assert.doesNotMatch(html, /aria-hidden/);
});

test("font URL: Rounded only, fill + weight axes, sorted subset, display=block", () => {
  const url = icon.fontUrl();
  assert.match(url, /family=Material\+Symbols\+Rounded:opsz,wght,FILL,GRAD@20\.\.24,300\.\.500,0\.\.1,0/);
  assert.doesNotMatch(url, /Outlined|Sharp/);
  assert.match(url, /&display=block$/);
  const names = url.match(/icon_names=([^&]+)/)[1].split(",");
  assert.deepEqual(names, [...names].sort());
  assert.equal(new Set(names).size, names.length);
});

/** Every icon name the app asks for, from markup, scripts and CSS */
function usedNames() {
  const used = new Set();
  const add = (re, text) => { for (const m of text.matchAll(re)) used.add(m[1]); };
  for (const f of list("views", ".html")) add(/data-icon="([a-z0-9_]+)"/g, read(f));
  const scripts = ["js/app.js", "js/shell.js", "js/menu.js"].concat(list("js/components", ".js"), list("js/pages", ".js"));
  for (const f of scripts) {
    const t = read(f);
    add(/LOS\.icon\("([a-z0-9_]+)"/g, t);                     // LOS.icon("x")
    // menu / stage / action / quick-link data; on the Dashboard these are keys of its ICONS map
    const keys = (t.match(/var ICONS = \{([\s\S]*?)\};/) || ["", ""])[1].match(/"?[a-z-]+"?(?=: ")/g) || [];
    for (const m of t.matchAll(/\bicon: "([a-z0-9_-]+)"/g)) if (!keys.map((k) => k.replace(/"/g, "")).includes(m[1])) used.add(m[1]);
    const toggle = t.match(/"data-icon", show \? "([a-z0-9_]+)" : "([a-z0-9_]+)"/);
    if (toggle) { used.add(toggle[1]); used.add(toggle[2]); }
    add(/(?:actionBtn|btn)\("[a-z]+", "([a-z0-9_]+)"/g, t);  // grid row buttons
    // name maps: var ICONS / SP_ICONS = { key: "glyph", … }
    for (const m of t.matchAll(/var (?:ICONS|SP_ICONS) = \{([\s\S]*?)\};/g)) add(/: "([a-z0-9_]+)"/g, m[1]);
  }
  add(/icon\("([a-z0-9_]+)"/g, read("js/shell.js"));           // shell's own icon() helper
  add(/notifItem\("([a-z0-9_]+)"/g, read("js/shell.js"));
  add(/(?:los-alert__icon|los-verdict__[a-z-]+(?: \.los-icon)?)::before \{\s*content: "([a-z0-9_]+)"/g, read("css/styles.css"));   // tone glyphs
  return used;
}

test("every icon used is in the font subset (LOS.icon.names)", () => {
  const missing = [...usedNames()].filter((n) => !icon.has(n));
  assert.deepEqual(missing, [], "add these to NAMES in js/icons.js");
});

test("every name in the font subset is used", () => {
  const used = usedNames();
  const unused = [...icon.names].filter((n) => !used.has(n));
  assert.deepEqual(unused, [], "remove these from NAMES in js/icons.js");
});

test("no UI icon still points at the old image folders", () => {
  const files = list("views", ".html").concat(list("js/components", ".js"), list("js/pages", ".js"), ["js/shell.js", "js/app.js"]);
  const hits = [];
  for (const f of files) {
    for (const m of read(f).matchAll(/assets\/images\/(?:svg|icons)\/[^"']*/g)) {
      // Kept on purpose: coloured file-type badges (export menu, upload list)
      if (/\/(Csv|Excel|Pdf|Txt|Xml|Png)\.svg$|svg\/" \+ (?:EXPORT_ICONS|badge)|images\/svg\/$/.test(m[0])) continue;
      hits.push(f + ": " + m[0]);
    }
  }
  assert.deepEqual(hits, []);
});
