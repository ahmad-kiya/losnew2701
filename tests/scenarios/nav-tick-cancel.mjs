/* Section menu tick badge and required (*) submenu items.
 * App 11238 has Basic Details, Asset Details and Documentation completed in the
 * demo seed (js/pages/section-progress.js).
 * Run: node tests/screens.mjs tests/scenarios/nav-tick-cancel.mjs [--quick] */
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const navReady = `document.readyState === "complete" && !!document.querySelector(".los-app-nav__list")`;

export default {
  name: "nav-tick-cancel",
  steps: [
    { label: "seeded sections show a filled green tick badge; others none", go: "views/basic-info.html?app=11238", wait: navReady,
      expect: `(() => {
        const tick = (href) => document.querySelector('.los-app-nav a[href^="' + href + '"] .los-app-nav__done');
        for (const h of ["basic-info.html", "asset-details.html", "documentation.html"]) {
          const el = tick(h);
          if (!el) return "no tick on " + h;
          const i = el.querySelector(".los-icon");
          if (!i || i.dataset.icon !== "check_circle" || !i.classList.contains("los-icon--filled")) return "tick icon on " + h;
        }
        if (tick("charges.html")) return "tick on Charges";
        const s = getComputedStyle(tick("basic-info.html"));
        if (s.borderRadius !== "50%") return "badge shape";
        return true; })()` },
    { label: "Income and Employment carry a red * (with hidden 'Required'); other items none",
      expect: `(() => {
        const item = (href) => document.querySelector('.los-app-nav .dropdown-item[href^="' + href + '"]');
        for (const h of ["income-details.html", "employment-details.html"]) {
          const r = item(h) && item(h).querySelector(".los-app-nav__req");
          if (!r || r.textContent !== "*") return "no * on " + h;
          if (!item(h).textContent.includes(${t("app.nav.required")})) return "no hidden Required text on " + h;
        }
        for (const h of ["personal-info.html", "address-details.html", "debt-details.html"]) if (item(h).querySelector(".los-app-nav__req")) return "* on " + h;
        return true; })()` }
  ]
};
