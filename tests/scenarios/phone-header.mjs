/* Phone header tweaks + app font:
 *   every page uses Poppins
 *   Inbox Grid / Tile switch: icons only below 576px, icon and text above
 *   Basic Details (opened from the Inbox): below 576px the page-header actions
 *   fold behind a chevron (closed by default, open on click); wider screens show
 *   them and no chevron
 * Run: node tests/screens.mjs tests/scenarios/phone-header.mjs --devices=390x844,390x844ar,320x568,768x1024,1366x768 */
const settle = "new Promise((r) => setTimeout(r, 400))";
const phone = "(innerWidth < 576)";

export default {
  name: "phone-header",
  steps: [
    { label: "sign in", go: "views/dashboard.html",
      do: `(sessionStorage.setItem("los.session", JSON.stringify({ loginId: "maker", name: "Sara Ahmed", role: "lendingOfficer" })), LOS_LEAD.store.reset(), true)`,
      expect: `true` },
    { label: "font is Poppins", expect: `/^"?Poppins/.test(getComputedStyle(document.body).fontFamily) || getComputedStyle(document.body).fontFamily` },

    { label: "inbox: view switch text only on wider screens", go: "views/inbox.html",
      expect: `(() => {
        const spans = [...document.querySelectorAll(".los-view-switch__btn span:not(.los-icon)")];
        const icons = [...document.querySelectorAll(".los-view-switch__btn .los-icon")];
        if (!icons.every((i) => i.offsetParent)) return "icon hidden";
        const vis = spans.filter((s) => s.offsetParent).length;
        return (${phone} ? vis === 0 : vis === spans.length) || vis + " labels visible at " + innerWidth; })()` },

    { label: "basic details: actions folded on a phone", go: "views/basic-info.html", wait: `!!document.querySelector(".page-header__actions-toggle")`,
      expect: `(() => {
        const tg = document.querySelector(".page-header__actions-toggle"), act = document.querySelector(".page-header__actions");
        if (!tg) return "no toggle";
        if (!${phone}) return (!tg.offsetParent && !!act.offsetParent) || "toggle shown / actions hidden on wide screen";
        if (!tg.offsetParent) return "toggle hidden on phone";
        if (act.offsetParent) return "actions open by default";
        if (tg.getAttribute("aria-label") !== LOS.I18n.t("ph.showActions")) return "label " + tg.getAttribute("aria-label");
        return true; })()` },
    { label: "basic details: chevron opens the actions", do: `(${phone} && document.querySelector(".page-header__actions-toggle").click(), ${settle})`,
      expect: `(() => {
        if (!${phone}) return true;
        const tg = document.querySelector(".page-header__actions-toggle"), act = document.querySelector(".page-header__actions");
        if (!act.offsetParent) return "actions still hidden";
        if (tg.getAttribute("aria-expanded") !== "true") return "aria-expanded not true";
        const c = document.querySelector(".page-header__crumbs").getBoundingClientRect(), t = tg.getBoundingClientRect();
        if (Math.abs((c.top + c.bottom) / 2 - (t.top + t.bottom) / 2) > 12) return "toggle not on the breadcrumb row";
        return document.documentElement.scrollWidth <= innerWidth + 1 || "page scrolls sideways"; })()` },
  ],
};
