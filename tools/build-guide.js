/* =============================================================================
 * PROJECT GUIDE — GENERATOR
 * -----------------------------------------------------------------------------
 *   node tools/build-guide.js          (run from 1-Html; plain Node, no install)
 *
 * Reads the project's own files and writes:
 *   ../0-Guide/data.js           window.GUIDE_DATA for the guide page
 *   docs/screen-inventory.md     every view and "Soon" entry with its status
 *
 * Sources: PROGRESS.md, docs/gaps.md, views/*.html, js/menu.js,
 * js/components/application.js (LOS_APP_NAV), js/pages/app-data.js (STAGES),
 * js/pages/login-page.js (SAMPLE_USERS), js/locales.js, js/shell.js, tests/,
 * and the hand-written ../0-Guide/content.js.
 * Run it in the Sync step of every build (CLAUDE.md step 7).
 * ========================================================================== */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const P = require("./guide-parse.js");

const ROOT = path.join(__dirname, "..");
const GUIDE = path.join(ROOT, "..", "0-Guide");
const PROTO = "../" + path.basename(ROOT) + "/"; // link prefix from the guide folder
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const warnings = [];

/* ------------------------------------------------------------ Helpers */
// Design mock-ups (e.g. dashboard-option1.html) are not product screens: left out of the guide
const MOCKUP = /-option\d+\.html$/;
const views = fs.readdirSync(path.join(ROOT, "views")).filter((f) => f.endsWith(".html") && !MOCKUP.test(f)).sort();

function viewHref(code) {
  const m = /^(?:views\/)?([\w-]+\.html)(\?[^\s]*)?$/.exec(code);
  return m && views.includes(m[1]) ? PROTO + "views/" + m[1] + (m[2] || "") : null;
}
function linker(baseDir) {
  return (url) => {
    if (/^(https?:|mailto:|#)/.test(url)) return url;
    const abs = path.normalize(path.join(ROOT, baseDir, url));
    return PROTO + path.relative(ROOT, abs).split(path.sep).join("/");
  };
}
const evalLiteral = (src, marker, file) => {
  const lit = P.extractLiteral(src, marker);
  if (!lit) { warnings.push(`${file}: "${marker}" not found`); return null; }
  return vm.runInNewContext("(" + lit + ")");
};
const runScript = (file, ctx) => {
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  return ctx;
};

/* ------------------------------------------------------------ Sources */
const progress = P.parseProgress(read("PROGRESS.md"), { views, md: { link: linker("."), viewHref } });
const gaps = P.parseGaps(read("docs/gaps.md"), { md: { link: linker("docs"), viewHref } });

const locales = runScript(path.join(ROOT, "js/locales.js"), {}).LOS_LOCALES;
const en = locales.en || {};
const label = (key) => en[key] || key;
const keySets = Object.keys(locales).map((l) => Object.keys(locales[l]).filter((k) => k !== "dir" && k !== "name").sort().join("|"));

const menu = runScript(path.join(ROOT, "js/menu.js"), {}).LOS_MENU || [];
const appNav = evalLiteral(read("js/components/application.js"), "window.LOS_APP_NAV = window.LOS_APP_NAV ||", "application.js") || [];
const stages = evalLiteral(read("js/pages/app-data.js"), "var STAGES =", "app-data.js") || [];
const users = evalLiteral(read("js/pages/login-page.js"), "var SAMPLE_USERS =", "login-page.js") || [];

const contentFile = path.join(GUIDE, "content.js");
const content = fs.existsSync(contentFile) ? runScript(contentFile, {}).GUIDE_CONTENT : { screens: {} };

/* ------------------------------------------------- Menu → leaves */
function leaves(items, trail, area) {
  return items.flatMap((it) => {
    const p = trail.concat(label(it.key));
    if (it.children) return leaves(it.children, p, area);
    return [{ path: p.join(" › "), href: it.href || "#", area }];
  });
}
const menuLeaves = leaves(menu, [], "Sidebar").concat(leaves(appNav, ["Application"], "Application section menu"));

// Header / page items marked data-los-soon (label from the i18n key on that line)
const otherSoon = [];
[["js/shell.js", "Header"]].concat(views.map((v) => ["views/" + v, v])).forEach(([file, area]) => {
  read(file).split("\n").forEach((line) => {
    if (!/data-los-soon/.test(line) || /\[data-los-soon\]/.test(line)) return;
    const k = /(?:data-i18n="|title:|i18n\(")([\w.]+)/.exec(line);
    if (k) otherSoon.push({ path: label(k[1]), href: "#", area });
  });
});

/* ------------------------------------------------- Screen inventory */
const screens = views.map((v) => {
  const meta = (content.screens || {})[v];
  if (!meta) warnings.push(`content.js: no screens entry for views/${v}`);
  const inMenu = menuLeaves.filter((l) => l.href === v).map((l) => l.path);
  return {
    file: v, title: meta ? meta.title : v, module: meta ? meta.module : "", brd: meta ? meta.brd : "",
    purpose: meta ? meta.purpose : "", internal: !!(meta && meta.internal), menu: inMenu,
    history: progress.filter((s) => s.screens.includes(v)).map((s) => s.n)
  };
});
Object.keys(content.screens || {}).forEach((v) => {
  if (!views.includes(v)) warnings.push(`content.js: screens entry for ${v}, but views/${v} does not exist`);
});
const soon = menuLeaves.filter((l) => !l.href || l.href === "#").concat(otherSoon);

/* ------------------------------------------------------------- Tests */
const testDir = path.join(ROOT, "tests");
const unitFiles = fs.readdirSync(testDir).filter((f) => f.endsWith(".test.js"));
const unitTests = unitFiles.reduce((n, f) => n + (fs.readFileSync(path.join(testDir, f), "utf8").match(/^\s*test\(/gm) || []).length, 0);
const scenarios = fs.readdirSync(path.join(testDir, "scenarios")).filter((f) => f.endsWith(".mjs"));

/* ------------------------------------------------------------- Output */
const count = (rows, key) => rows.reduce((o, r) => ((o[r[key]] = (o[r[key]] || 0) + 1), o), {});
const data = {
  generatedAt: new Date().toISOString(),
  protoPath: PROTO,
  modules: P.MODULES.map((m) => ({ id: m.id, label: m.label })),
  progress,
  gaps,
  // role is a role.* locale key (SF-18): the guide shows the English name
  users: users.map((u) => ({ loginId: u.loginId, password: u.password, name: u.name, role: label("role." + u.role) })),
  stages: stages.map((s) => ({
    id: s.id, name: s.name, tat: s.tat, pool: s.pool, href: s.href,
    activities: (s.activities || []).map((a) => label("appAct." + a))
  })),
  screens,
  soon,
  stats: {
    views: views.length,
    screensBuilt: screens.filter((s) => !s.internal).length,
    soon: soon.length,
    sf: count(gaps.sf, "status"),
    oq: count(gaps.oq, "status"),
    localeKeys: Object.fromEntries(Object.keys(locales).map((l) => [l, Object.keys(locales[l]).length])),
    localesIdentical: keySets.every((s) => s === keySets[0]),
    unitTests, unitFiles: unitFiles.length, scenarios: scenarios.length,
    progressSections: progress.length,
    lastBuild: progress.filter((s) => s.date).slice(-1).map((s) => ({ n: s.n, title: s.title, date: s.date }))[0] || null
  }
};

fs.mkdirSync(GUIDE, { recursive: true });
fs.writeFileSync(path.join(GUIDE, "data.js"),
  "/* GENERATED by 1-Html/tools/build-guide.js on " + data.generatedAt.slice(0, 10) + ". Do not edit; run the generator. */\n" +
  "window.GUIDE_DATA = " + JSON.stringify(data) + ";\n");

/* --------------------------------------- docs/screen-inventory.md */
const md = [
  "# LOS 2026 – Screen inventory",
  "",
  "Generated by `node tools/build-guide.js`. Do not edit by hand: screen titles and descriptions live in `../0-Guide/content.js`; the rest comes from `views/`, `js/menu.js` and the application section menu.",
  "",
  "Generated: " + data.generatedAt.slice(0, 10),
  "",
  "## 1. Built screens (" + screens.length + ")",
  "",
  "| View | Title | Module | BRD § | Menu path | Built in (P§) | Purpose |",
  "|---|---|---|---|---|---|---|",
  ...screens.map((s) => `| \`${s.file}\` | ${s.title}${s.internal ? " (internal)" : ""} | ${(P.MODULES.find((m) => m.id === s.module) || { label: "" }).label} | ${s.brd || "—"} | ${s.menu.join("<br>") || "—"} | ${s.history.join(", ") || "—"} | ${s.purpose} |`),
  "",
  "## 2. Soon: visible but not built (" + soon.length + ")",
  "",
  "| Where | Entry |",
  "|---|---|",
  ...soon.map((s) => `| ${s.area} | ${s.path} |`),
  ""
];
fs.writeFileSync(path.join(ROOT, "docs", "screen-inventory.md"), md.join("\n"));

/* ------------------------------------------------------------ Report */
console.log(`guide: ${progress.length} history sections, ${gaps.sf.length} SF, ${gaps.oq.length} OQ, ${screens.length} views, ${soon.length} soon, ${stages.length} stages, ${users.length} users`);
warnings.forEach((w) => console.log("warning: " + w));
