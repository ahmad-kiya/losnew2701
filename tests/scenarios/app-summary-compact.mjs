/* Same title row and Quick launch on Dashboard 01, Inbox and Basic Details; Basic Details:
 * compact summary bar with the % completed in the Progress button. PROGRESS §124, §125.
 * Run: node tests/screens.mjs tests/scenarios/app-summary-compact.mjs [--quick] */
// Row height and position only: inside pages use the round button style for Quick launch (with Home)
const measure = `(() => {
  const g = document.querySelector(".dash-greeting"), r = g.getBoundingClientRect();
  const next = [...g.parentElement.children].slice([...g.parentElement.children].indexOf(g) + 1).find((e) => e.offsetParent && e.getBoundingClientRect().height > 2);
  const v = [];
  if (innerWidth >= 1200) v.push(r.height, r.top, next.getBoundingClientRect().top - r.bottom);
  return v.map((x) => Math.round(x * 2) / 2).join(); })()`;
const same = `(() => { const m = ${measure}, a = sessionStorage.getItem("t.greet"); return m === a || "dashboard " + a + " here " + m; })()`;
export default {
  name: "Title row + compact summary bar",
  steps: [
    { label: "dashboard", go: "views/dashboard.html", wait: `!!document.querySelector("#dashAlerts li")`, do: `(sessionStorage.setItem("t.greet", ${measure}), true)`, expect: "true" },
    { label: "inbox: same title row", go: "views/inbox.html", expect: same },
    { label: "basic details: same title row, compact bar", go: "views/basic-info.html?app=11201",
      expect: `(() => { const s = ${same}; if (s !== true) return s; const h = document.querySelector(".los-app-summary__bar").getBoundingClientRect().height; return innerWidth < 1200 || h <= 48 || "bar " + h; })()` },
    { label: "Progress button shows the Inbox's % completed; the stepper opens under it",
      do: `(document.querySelector(".los-app-summary__toggle").click(), await new Promise((r) => setTimeout(r, 600)), true)`,
      expect: `(() => {
        const p = document.querySelector(".los-app-summary__toggle .los-app-summary__pct");
        if (!p || !p.offsetWidth || p.textContent !== LOS_APP.get("11201").pct + "%") return "percent " + (p && p.textContent);
        const st = document.querySelectorAll("ol.los-app-pipeline > .los-app-pipeline__step");
        return st.length === 6 && st[0].offsetHeight > 0 || "pipeline"; })()` }
  ]
};
