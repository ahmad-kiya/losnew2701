/* Screen checks in headless Edge, Chrome or Brave (Windows or macOS). No dependencies (Node 24 fetch / WebSocket + DevTools protocol).
 *
 *   node tests/screens.mjs tests/scenarios/<file>.mjs [more scenario files]  [--quick]
 *
 * Runs every scenario once per combination:
 *   Compact / Spacious × Light / Dark × EN / AR at 1366px, plus a 390px phone run.
 *   --quick: Compact · Light · EN only.
 *   --devices: instead, Compact · Light on every device size, portrait and landscape
 *     (phone, tablet, laptop, large, extra large), EN plus AR on three of them. Every page
 *     then also gets the layout checks (LAYOUT below): nothing past the screen edge or out
 *     of its card, no squeezed words, no controls on top of each other. Sizes run 6 at a time.
 *     --devices=390x844,768x1024ar runs only those sizes.
 *   --shots=<folder>: also save a full-page screenshot of every "go" step.
 * Each "go" step also runs the generic checks: no JS errors, no raw locale keys,
 * no "undefined" / "NaN" text, no sideways scrolling, preferences applied.
 * Output: one line per failure and a final summary (keeps the output small).
 *
 * Scenario file (ES module):
 *   export default { name: "…", steps: [
 *     { label: "…", go: "views/x.html?a=1",   // navigate (fresh page load)
 *       do: "js expression",                   // e.g. click / set a value
 *       wait: "js expression",                 // poll until truthy (5 s)
 *       expect: "js expression" }              // must return true, or a failure text
 *   ] }
 * Steps of one scenario share the tab, so sessionStorage (the lead store) carries over.
 *
 * CDN files (cdn.jsdelivr.net) are served from tests/.cdn-cache, filled on first use from
 * jsDelivr or, when it is slow or down, the same npm path on unpkg. The views are unchanged.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BROWSER = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"
].find((p) => fs.existsSync(p));

const args = process.argv.slice(2);
const quick = args.includes("--quick");
const opt = (name) => { const a = args.find((x) => x === name || x.startsWith(name + "=")); return a && (a.slice(name.length + 1) || true); };
const devices = opt("--devices"), shots = opt("--shots");
const files = args.filter((a) => !a.startsWith("--"));
if (!files.length || !BROWSER) {
  console.error(!BROWSER ? "No Edge, Chrome or Brave found" : "usage: node tests/screens.mjs <scenario.mjs …> [--quick]");
  process.exit(2);
}

const DEVICES = "320x568,390x844,390x844ar,600x960,844x390,768x1024,768x1024ar,820x1180,1024x768,1024x768ar,1180x820,1280x720,1366x768,1440x900,1920x1080,2560x1440";
const COMBOS = devices
  ? (devices === true ? DEVICES : devices).split(",").map((d) => {
      const m = d.match(/^(\d+)x(\d+)(ar|es)?$/);
      return { density: "compact", theme: "light", lang: m[3] || "en", width: +m[1], height: +m[2], device: d };
    })
  : quick
  ? [{ density: "compact", theme: "light", lang: "en", width: 1366 }]
  : [
      ...["compact", "spacious"].flatMap((density) => ["light", "dark"].flatMap((theme) =>
        ["en", "ar"].map((lang) => ({ density, theme, lang, width: 1366 })))),
      { density: "compact", theme: "light", lang: "en", width: 390 }
    ];
const comboName = (c) => c.device || `${c.density}/${c.theme}/${c.lang}${c.width < 600 ? "/390px" : ""}`;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ CDN cache */
const CDN = "https://cdn.jsdelivr.net/npm/";
const CACHE = path.join(ROOT, "tests", ".cdn-cache");
const MIRRORS = [CDN, "https://unpkg.com/"];
const TYPES = { ".js": "application/javascript", ".css": "text/css", ".map": "application/json", ".woff2": "font/woff2", ".woff": "font/woff" };
const loading = new Map();
function cdnFile(url) {
  const rel = url.slice(CDN.length).split(/[?#]/)[0];
  if (!loading.has(rel)) loading.set(rel, (async () => {
    const file = path.join(CACHE, ...rel.split("/"));
    if (fs.existsSync(file)) return fs.readFileSync(file);
    for (const base of MIRRORS) {
      try {
        const r = await fetch(base + rel, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) continue;
        const body = Buffer.from(await r.arrayBuffer());
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, body);
        return body;
      } catch { /* try the next mirror */ }
    }
    loading.delete(rel);
    return null;
  })());
  return loading.get(rel);
}

/* ------------------------------------------------------------------ Edge */
async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "los-edge-"));
  const proc = spawn(BROWSER, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--allow-file-access-from-files", `--user-data-dir=${dir}`, "--remote-debugging-port=0", "about:blank"], { stdio: "ignore" });
  const portFile = path.join(dir, "DevToolsActivePort");
  for (let i = 0; i < 300 && !fs.existsSync(portFile); i++) await pause(100);
  const port = fs.readFileSync(portFile, "utf8").split("\n")[0].trim();
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let seq = 0;
  const pending = new Map(), listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    } else if (msg.method) listeners.forEach((fn) => fn(msg));
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = ++seq; pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const close = async () => {
    try { await send("Browser.close"); } catch { /* already gone */ }
    proc.kill();
    await pause(300);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* Edge may still hold files */ }
  };
  return { send, on: (fn) => listeners.push(fn), close };
}

/* ------------------------------------------------------------------ Page */
async function openTab(edge, combo) {
  // Own storage per tab: parallel device runs use different languages
  const { browserContextId } = await edge.send("Target.createBrowserContext");
  const { targetId } = await edge.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await edge.send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => edge.send(m, p, sessionId);
  const errors = [];
  edge.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails;
      errors.push("JS error: " + ((d.exception && d.exception.description) || d.text).split("\n")[0]);
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push("console.error: " + msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 160));
    }
  });
  edge.on(async (msg) => {
    if (msg.sessionId !== sessionId || msg.method !== "Fetch.requestPaused") return;
    const { requestId, request } = msg.params;
    try {
      const body = await cdnFile(request.url);
      if (!body) return void await s("Fetch.failRequest", { requestId, errorReason: "Failed" });
      const type = TYPES[path.extname(request.url.split(/[?#]/)[0])] || "application/octet-stream";
      await s("Fetch.fulfillRequest", { requestId, responseCode: 200, body: body.toString("base64"),
        responseHeaders: [{ name: "Content-Type", value: type }, { name: "Access-Control-Allow-Origin", value: "*" }] });
    } catch { /* tab closed */ }
  });
  await s("Fetch.enable", { patterns: [{ urlPattern: CDN + "*" }] });
  await s("Runtime.enable");
  await s("Page.enable");
  await s("Emulation.setDeviceMetricsOverride", { width: combo.width, height: combo.height || 900, deviceScaleFactor: 1, mobile: combo.width < 600 });
  // Signed in as maker, with this combination's preferences, before any page script runs
  const prefs = JSON.stringify({ template: "custom", skin: "classic", theme: combo.theme, font: "sm", density: combo.density });
  await s("Page.addScriptToEvaluateOnNewDocument", { source: `try {
    if (!sessionStorage.getItem("los.session")) sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer", at: new Date().toISOString() }));
    localStorage.setItem("los.prefs.maker", ${JSON.stringify(prefs)});
    localStorage.setItem("los.lang", "${combo.lang}");
    localStorage.removeItem("los.theme");
  } catch (e) {}
  window.__layout = ${LAYOUT};` });

  async function evaluate(expr) {
    const r = await s("Runtime.evaluate", { expression: `(async () => (${expr}))()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text).split("\n")[0]);
    return r.result.value;
  }
  async function waitFor(expr, ms = 5000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try { if (await evaluate(expr)) return true; } catch { /* page still loading */ }
      await pause(100);
    }
    return false;
  }
  async function go(rel) {
    const url = pathToFileURL(path.join(ROOT, rel.split("?")[0])).href + (rel.includes("?") ? "?" + rel.split("?")[1] : "");
    await s("Page.navigate", { url });
    await pause(150);
    if (!(await waitFor(`document.readyState === "complete" && !!window.jQuery`, 45000))) return ["page did not load"];
    await pause(400); // let page scripts finish rendering
    if (combo.device) await pause(900); // several tabs at once: charts and the split layout settle later
    const probs = await evaluate(GENERIC);
    if (combo.device) probs.push(...await evaluate(`(${LAYOUT})(${combo.width})`));
    if (shots) await shoot(rel);
    return probs;
  }
  async function shoot(rel) {
    const h = Math.min(await evaluate("document.documentElement.scrollHeight"), 6000);
    const { data } = await s("Page.captureScreenshot", { format: "png", captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: combo.width, height: h, scale: 1 } });
    fs.mkdirSync(shots, { recursive: true });
    fs.writeFileSync(path.join(shots, `${path.basename(rel.split("?")[0], ".html")}_${comboName(combo).replace(/\W+/g, "-")}.png`), Buffer.from(data, "base64"));
  }
  return { evaluate, waitFor, go, errors, close: () => edge.send("Target.disposeBrowserContext", { browserContextId }) };
}

// Runs inside the page: returns a list of problems
const GENERIC = `(() => {
  const out = [], html = document.documentElement;
  if (html.scrollWidth > innerWidth + 1) out.push("sideways scroll (" + html.scrollWidth + "px > " + innerWidth + "px)");
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (el.offsetParent && el.textContent.trim() === k) out.push("raw locale key " + k);
  });
  const m = document.body.innerText.match(/\\b(undefined|NaN)\\b/);
  if (m) out.push("page text contains " + m[0]);
  return out;
})()`;

// Device runs only (scenario steps can call it as window.__layout(innerWidth)): layout problems the page width alone does not show. Returns at most 12.
const LAYOUT = String(function (vw) {
  const out = new Set();
  const name = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const shown = (el) => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !el.closest(".visually-hidden, .offcanvas, .offcanvas-lg, .app-sidebar, [aria-hidden=true], svg, .ag-root-wrapper, .los-ag-chart");
  // Scrolls (or is cut on purpose) inside an ancestor
  // Fixed layer (overlay, dialog) the element sits in: controls on different layers do not collide
  const layer = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === "fixed") return p; return null; };
  const inScroller = (el) => { for (let p = el.parentElement; p && p.id !== "appContent" && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return true; return false; };
  if (document.documentElement.scrollWidth > vw + 1) out.add("page is " + document.documentElement.scrollWidth + "px wide");
  const range = document.createRange(), controls = [];
  for (const el of document.body.querySelectorAll("*")) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (el.matches("a, button, input:not([type=hidden]), select, textarea") && getComputedStyle(el).position !== "fixed" && !el.closest(".app-header, .los-back-to-top, .los-fab")) controls.push([el, r]);
    const text = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!text.length) {
      if ((r.right > vw + 1 || r.left < -1) && el.matches("button, input, select, img, .los-card") && !inScroller(el)) out.add("past the edge: " + name(el));
      continue;
    }
    range.setStart(text[0], 0); range.setEnd(text.at(-1), text.at(-1).length);
    const t = range.getBoundingClientRect(), cs = getComputedStyle(el);
    const label = name(el) + ' "' + text.map((n) => n.textContent).join(" ").trim().slice(0, 30) + '"';
    const own = cs.overflowX !== "visible"; // shortened with "…" (or scrolls) itself
    if (!own && (t.right > vw + 1 || t.left < -1) && !inScroller(el)) out.add("past the edge: " + label);
    const lines = new Set([...range.getClientRects()].map((c) => Math.round(c.top / 4))).size;
    if (lines >= 4 && t.width < 100) out.add("squeezed: " + label + " " + Math.round(t.width) + "px");
    if (cs.overflowX === "hidden" && cs.textOverflow !== "ellipsis" && cs.whiteSpace === "nowrap" && el.scrollWidth > el.clientWidth + 2) out.add("cut: " + label);
    const card = el.closest(".los-card, .dash-card, .los-chart-card, .dash-stat, .dash-kpi, .los-panel--tinted, button, .btn");
    if (card && !own && !inScroller(el)) { const c = card.getBoundingClientRect(); if (t.right > c.right + 2 || t.left < c.left - 2) out.add("out of its box: " + label + " in " + name(card)); }
  }
  for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < Math.min(controls.length, i + 25); j++) {
    const [a, p] = controls[i], [b, q] = controls[j];
    if (a.contains(b) || b.contains(a) || layer(a) !== layer(b)) continue;
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 4 && h > 4 && getComputedStyle(a).position !== "absolute" && getComputedStyle(b).position !== "absolute" && !inScroller(a)) out.add("overlap: " + name(a) + " / " + name(b));
  }
  return [...out].slice(0, 12);
});

/* ------------------------------------------------------------------- Run */
const edge = await launch();
const failures = [];
let pages = 0, checks = 0;
try {
  for (const file of files) {
    const scenario = (await import(pathToFileURL(path.resolve(file)).href)).default;
    const queue = [...COMBOS];
    const runNext = async () => { for (let c; (c = queue.shift());) await runCombo(c); };
    const runCombo = async (combo) => {
      const tab = await openTab(edge, combo);
      const where = (label) => `${scenario.name} [${comboName(combo)}] ${label}`;
      let label = "";
      try {
        for (const [i, step] of scenario.steps.entries()) {
          label = step.label || `step ${i + 1}`;
          if (step.go) {
            pages++;
            const probs = await tab.go(step.go);
            const applied = await tab.evaluate(`[document.documentElement.dataset.density, document.documentElement.getAttribute("data-bs-theme"), document.documentElement.lang].join("/")`);
            if (applied !== `${combo.density}/${combo.theme}/${combo.lang}`) probs.push(`preferences not applied (${applied})`);
            probs.forEach((p) => failures.push(where(`${step.go}: ${p}`)));
          }
          if (step.do) await tab.evaluate(step.do);
          if (step.wait && !(await tab.waitFor(step.wait))) { failures.push(where(`${label}: timed out waiting`)); break; }
          if (step.expect) {
            checks++;
            const r = await tab.evaluate(step.expect);
            if (r !== true) failures.push(where(`${label}: ${typeof r === "string" ? r : "failed (" + JSON.stringify(r) + ")"}`));
          }
          tab.errors.splice(0).forEach((e) => failures.push(where(`${label}: ${e}`)));
        }
      } catch (e) {
        failures.push(where(`stopped at "${label}": ${e.message}`));
      }
      await tab.close();
    };
    // Device sizes only read the pages, so several tabs can share the browser
    await Promise.all(Array.from({ length: devices ? 6 : 1 }, runNext));
  }
} finally {
  await edge.close();
}

failures.forEach((f) => console.log("FAIL " + f));
console.log(`${pages} pages, ${checks} checks, ${COMBOS.length} combinations, ${failures.length} failures`);
process.exit(failures.length ? 1 : 0);
