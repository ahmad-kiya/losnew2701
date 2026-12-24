/* Page card header: the top Back is a chevron ahead of the breadcrumb (not moved to the title row); no Back icon in the
 * right-hand actions. Bottom text Back buttons are unchanged.
 * Run: node tests/screens.mjs tests/scenarios/back-chevron.mjs */
const PAGES = [
  ["views/app-overview.html", "inbox.html"],
  ["views/app-stage.html", "app-overview.html"],
  ["views/app-summary.html", "app-overview.html"],
  ["views/basic-info.html", "inbox.html"],
  ["views/lead-basic-info.html?lead=299", "lead-creation.html?id=299"],
  ["views/customer-360.html", null],                 // chevron hidden unless opened from an application
  ["views/lead-creation.html", "lead-list.html"],
  ["views/personal-info-detail.html", "personal-info.html"],
  ["views/product-definition.html", "product-master.html"],
  ["views/scheme-definition.html", "scheme-master.html"],
  ["views/sub-product-definition.html", "sub-productmaster.html"]
];
const check = (href) => `(() => {
  const head = document.querySelector(".page-header");
  if (head.querySelector(".page-header__actions [aria-label='Back'], .page-header__actions [data-i18n-attr*='pd.back']")) return "Back still in actions";
  if (document.querySelector(".dash-greeting .breadcrumb")) return "breadcrumb moved to the title row";
  const row = head;
  const back = row.querySelector(".page-header__crumbs > .page-header__back");
  const nav = row.querySelector(".page-header__crumbs > nav");
  if (!back || !nav) return "no chevron / breadcrumb row";
  if (back.nextElementSibling !== nav) return "chevron not directly before the breadcrumb";
  if (!back.getAttribute("aria-label") || !back.getAttribute("data-bs-title")) return "chevron label/tooltip missing";
  ${href === null ? `if (!back.hidden) return "c360 chevron shown without ?app=";` : `
  if (!back.getAttribute("href").startsWith(${JSON.stringify(href)})) return "href " + back.getAttribute("href");
  const b = back.getBoundingClientRect(), n = nav.getBoundingClientRect();
  if (b.width < 20 || b.height < 20) return "chevron size " + b.width + "x" + b.height;
  const rtl = document.documentElement.dir === "rtl";
  if (rtl ? b.left < n.right - 1 : b.right > n.left + 1) return "chevron not ahead of breadcrumb";
  if (Math.abs((b.top + b.bottom) / 2 - (n.top + n.bottom) / 2) > 6) return "chevron not on the breadcrumb row";
  if (rtl && getComputedStyle(back.querySelector(".los-icon")).transform === "none") return "chevron not mirrored in RTL";`}
  return true; })()`;

export default {
  name: "Back chevron before breadcrumb",
  steps: [
    ...PAGES.map(([go, href]) => ({ label: go, go, expect: check(href) })),
    { label: "c360 from an application shows chevron", go: "views/customer-360.html?app=APP-0001",
      expect: `(() => { const b = document.getElementById("c3Back");
        return b.hidden ? true : (b.getAttribute("href").startsWith("app-overview.html?app=") || "href " + b.getAttribute("href")); })()` }
  ]
};
