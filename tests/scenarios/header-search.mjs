/* Header search bar (P§173, P§174): order logo · Home · context selects · search bar ·
 * utility icons. The bar opens the Spotlight; it types sample searches once a day (then only on the Dashboard).
 * Phones keep the icon-only Kiya AI button.
 * Run: node tests/screens.mjs tests/scenarios/header-search.mjs */
const RESET = `(Object.keys(localStorage).filter((k) => k.startsWith("los.searchHint.")).forEach((k) => localStorage.removeItem(k)),
  LOS.Search.hintStop(false), LOS.Search.hint(), true)`;

export default {
  name: "Header search bar",
  steps: [
    { label: "order: logo, Home, context selects, bar, icons; placeholder and Ctrl K", go: "views/inbox.html",
      wait: `window.LOS && LOS.Search && LOS.Search.$root`,
      expect: `(() => {
        const b = document.getElementById("globalSearchToggle"), t = LOS.I18n.t.bind(LOS.I18n);
        if (!b || !b.hasAttribute("data-los-spotlight")) return "no search trigger";
        if (b.closest(".app-header__actions")) return "still in the right-hand actions";
        const r = b.getBoundingClientRect();
        if (innerWidth < 992) {
          if (r.width > 32) return "phone: bar not icon-only (" + r.width + "px)";
          return getComputedStyle(b.querySelector(".search-trigger__text")).display === "none" || "phone: text shown";
        }
        // Reading-order positions (start edge), mirrored in RTL
        const rtl = document.dir === "rtl", pos = (el) => { const q = el.getBoundingClientRect(); return rtl ? innerWidth - q.right : q.left; };
        const ctx = document.querySelector(".app-header__context");
        const order = [document.querySelector(".app-header__logo"), document.querySelector(".app-header__quick .header-icon-btn"),
          ctx.offsetParent ? ctx : null, b, document.querySelector(".app-header__actions")].filter(Boolean).map(pos);
        if (order.some((x, i) => i && x <= order[i - 1])) return "header order wrong: " + order.map(Math.round).join(" ");
        if (r.width < 160) return "bar too narrow: " + r.width;
        if (Math.round(r.width) !== 240) return "desktop bar not 240px: " + r.width;
        if (b.querySelector(".search-trigger__idle").textContent !== t("spotlight.placeholder")) return "placeholder text";
        if (b.querySelector(".search-trigger__kbd").textContent !== t("header.searchKey")) return "key badge";
        if (b.getAttribute("aria-label") !== t("spotlight.placeholder")) return "aria-label";
        return true; })()` },

    { label: "hint types a sample search", do: RESET,
      wait: `innerWidth < 992 || document.querySelector(".search-trigger__typed").textContent.length > 2`,
      expect: `(() => {
        const b = document.getElementById("globalSearchToggle");
        if (innerWidth < 992) return !b.classList.contains("search-trigger--hint") || "phone: hint started";
        const t = LOS.I18n.t.bind(LOS.I18n), C = LOS.SearchCore;
        const samples = C.hintSamples(C.records(LOS_APP, LOS_LEAD, t), t);
        const lead = b.querySelector(".search-trigger__lead").textContent, typed = b.querySelector(".search-trigger__typed").textContent;
        if (!b.classList.contains("search-trigger--hint")) return "no hint class";
        if (!b.querySelector(".search-trigger__idle").hidden) return "resting text still shown";
        if (!samples.some((s) => s.lead === lead && s.text.startsWith(typed))) return "typed text is not a sample: " + lead + " " + typed;
        if (getComputedStyle(b).animationName !== "none") return "search box itself animates";
        if (Math.round(b.getBoundingClientRect().width) !== 240) return "width changes while typing";
        const r = b.getBoundingClientRect(), txt = b.querySelector(".search-trigger__text").getBoundingClientRect();
        return (txt.right <= r.right + 1 && txt.left >= r.left - 1) || "text outside the bar"; })()` },

    { label: "click opens Spotlight and ends the hint for today", do: `document.getElementById("globalSearchToggle").click()`,
      wait: `!document.getElementById("losSpotlight").hidden`,
      expect: `(() => {
        const b = document.getElementById("globalSearchToggle");
        if (b.classList.contains("search-trigger--hint")) return "hint still running";
        if (b.querySelector(".search-trigger__idle").hidden) return "resting text hidden";
        if (localStorage.getItem(LOS.Search.hintUserKey()) !== LOS.SearchCore.dayKey(new Date())) return "today not stored";
        return document.activeElement.id === "spotlightInput" || "focus not in the field"; })()` },

    { label: "Spotlight: same samples typed over the empty field; Esc key shown",
      wait: `document.querySelector("#spotlightHint .search-trigger__typed").textContent.length > 2`,
      expect: `(() => {
        const h = document.getElementById("spotlightHint"), t = LOS.I18n.t.bind(LOS.I18n), C = LOS.SearchCore;
        if (h.hidden) return "field hint hidden";
        const samples = C.hintSamples(C.records(LOS_APP, LOS_LEAD, t), t);
        const lead = h.querySelector(".search-trigger__lead").textContent, typed = h.querySelector(".search-trigger__typed").textContent;
        if (!samples.some((s) => s.lead === lead && s.text.startsWith(typed))) return "field hint is not a sample: " + lead + " " + typed;
        const hr = h.getBoundingClientRect(), fr = h.parentElement.getBoundingClientRect();
        if (hr.left < fr.left - 1 || hr.right > fr.right + 1) return "hint outside the field";
        const esc = document.querySelector(".los-spotlight__esc");
        if (innerWidth >= 768) {
          if (!esc.offsetParent) return "Esc key not shown";
          if (esc.textContent !== t("spotlight.escKey")) return "Esc label";
        } else if (esc.offsetParent) return "phone: Esc key shown";
        return true; })()` },

    { label: "Spotlight: typing hides the field hint", do: `(() => { const i = document.getElementById("spotlightInput"); i.value = "ab"; i.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`,
      expect: `document.getElementById("spotlightHint").hidden || "hint over typed text"` },

    { label: "Spotlight: Esc key closes it", do: `document.querySelector(".los-spotlight__esc").click()`,
      wait: `document.getElementById("losSpotlight").hidden`,
      expect: `(!LOS.Search.fieldTimer && document.getElementById("spotlightHint").hidden) || "field hint still running"` },

    { label: "seen today: no hint on another page", go: "views/inbox.html",
      wait: `(window.__t0 = window.__t0 || performance.now(), performance.now() - window.__t0 > 900)`,
      expect: `!document.getElementById("globalSearchToggle").classList.contains("search-trigger--hint") || "hint replayed"` },

    { label: "Indigo Modern spot check: hint caret follows the colour theme", go: "views/dashboard.html",
      do: `(document.documentElement.setAttribute("data-skin", "indigo"), ${RESET})`,
      wait: `innerWidth < 992 || document.querySelector(".search-trigger__typed").textContent.length > 2`,
      expect: `(() => {
        if (innerWidth < 992) return true;
        const probe = document.createElement("span"); probe.style.color = "var(--los-primary)"; document.body.appendChild(probe);
        const want = getComputedStyle(probe).color; probe.remove();
        const got = getComputedStyle(document.querySelector("#globalSearchToggle .search-trigger__caret")).backgroundColor;
        return got === want || "caret " + got + " vs " + want; })()` }
  ]
};
