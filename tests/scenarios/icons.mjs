/* SF-133 — one icon system (Material Symbols Rounded). On each page:
 *   - the icon font has loaded and every glyph on the page is in the subset
 *     (a known ligature measures one em wide; a missing one measures as text)
 *   - no icon has text content (the glyph comes from data-icon via CSS)
 *   - icons are aria-hidden, or role="img" with a label
 *   - icon-only buttons and links have an accessible name
 *   - no <img> still points at the old icon folders (file-type badges excepted)
 * Login is left out, as in sweep.mjs (no density preference there).
 * Run: node tests/screens.mjs tests/scenarios/icons.mjs [--quick] */
const CHECK = `(() => {
  if (!document.fonts.check('24px "Material Symbols Rounded"')) return "icon font not loaded";
  const icons = [...document.querySelectorAll(".los-icon")];
  if (!icons.length) return "no icons";
  const c = document.createElement("canvas").getContext("2d");
  c.font = '24px "Material Symbols Rounded"';
  const names = [...new Set(icons.map((i) => i.dataset.icon).filter(Boolean))];
  const missing = names.filter((n) => c.measureText(n).width > 30);
  if (missing.length) return "glyphs not in the font subset: " + missing.join(", ");
  const texty = icons.filter((i) => i.textContent.trim());
  if (texty.length) return texty.length + " icons with text content";
  const noA11y = icons.filter((i) => i.getAttribute("aria-hidden") !== "true" && !(i.getAttribute("role") === "img" && i.getAttribute("aria-label")));
  if (noA11y.length) return noA11y.length + " icons neither hidden nor labelled";
  const blank = icons.filter((i) => !i.dataset.icon && !i.classList.contains("los-alert__icon"));
  if (blank.length) return blank.length + " icons without data-icon";
  const nameless = [...document.querySelectorAll("button, a")].filter((b) => b.querySelector(".los-icon") && !b.textContent.trim() &&
    !b.getAttribute("aria-label") && !b.getAttribute("aria-labelledby") && !b.getAttribute("title"));
  if (nameless.length) return nameless.length + " icon-only controls without a name (" + (nameless[0].id || nameless[0].className) + ")";
  const old = [...document.images].filter((i) => /assets\\/images\\/(svg|icons)\\//.test(i.src) && !/(Csv|Excel|Pdf|Txt|Xml|Png)\\.svg$/.test(i.src));
  if (old.length) return "old icon images: " + old.map((i) => i.src.split("/").pop()).join(", ");
  return true; })()`;
const FONT = `document.fonts.status === "loaded" && document.fonts.check('24px "Material Symbols Rounded"')`;

const PAGES = ["dashboard", "inbox", "lead-creation", "basic-info", "app-summary", "app-stage", "app-overview",
  "documentation", "loan-details", "components", "dashboard-configuration", "product-definition", "reports"];

export default {
  name: "Icon system (Material Symbols)",
  steps: PAGES.map((p) => ({ label: p + ": icons render from the font", go: "views/" + p + ".html", wait: FONT, expect: CHECK }))
    .concat([
      { label: "alert icon follows the tone", go: "views/lead-creation.html", wait: FONT,
        expect: `(() => {
          const box = document.createElement("div"); box.className = "los-alert los-alert--danger";
          box.innerHTML = '<span class="los-icon los-alert__icon" aria-hidden="true"></span>'; document.body.appendChild(box);
          const glyph = getComputedStyle(box.firstChild, "::before").content; box.remove();
          return glyph === '"error"' || "danger alert glyph " + glyph; })()` },
      { label: "colour theme spot check (Indigo): header icons take the theme primary, no image filters left", go: "views/dashboard.html", wait: FONT,
        do: `(document.documentElement.setAttribute("data-skin", "indigo"), true)`,
        expect: `(() => {
          const ico = document.querySelector(".header-icon-btn .los-icon");
          const probe = document.createElement("span"); probe.style.color = "var(--los-primary)"; document.querySelector(".app-header").appendChild(probe);
          const want = getComputedStyle(probe).color; probe.remove();
          if (getComputedStyle(ico).color !== want) return "header icon " + getComputedStyle(ico).color + " vs primary " + want;
          const nav = document.querySelector(".app-nav__icon");
          if (nav && getComputedStyle(nav).filter !== "none") return "sidebar icon still filtered";
          return true; })()` },
      { label: "active sidebar module icon is filled", go: "views/inbox.html", wait: FONT,
        expect: `(() => { const i = document.querySelector(".app-nav__item.is-active-trail > .app-nav__link .app-nav__icon, .app-nav__link.is-active .app-nav__icon");
          return !i || getComputedStyle(i).getPropertyValue("--los-icon-fill").trim() === "1" || "active icon not filled"; })()` }
    ])
};
