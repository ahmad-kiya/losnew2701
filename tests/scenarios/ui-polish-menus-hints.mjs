/* UI polish (PROGRESS §177): section submenus (Customer ▾ on Basic Details) on the card surface with
 * the user-menu look; every dropdown on the surface with a shadow; footer "Powered by" on the logo
 * baseline; field hints (e.g. Customer Type on Lead Creation) stay on one line (cut with "…", §180) and never run into the next field label.
 * Run: node tests/screens.mjs tests/scenarios/ui-polish-menus-hints.mjs [--quick] */

// No visible hint overlaps any field label, and every hint is one line
const hintsClear = `(() => {
    const vis = (el) => el.offsetParent !== null && el.getClientRects().length;
    const hints = [...document.querySelectorAll(".los-field__helper")].filter((h) => vis(h) && h.textContent.trim());
    const labels = [...document.querySelectorAll(".los-field__label")].filter(vis);
    for (const h of hints) {
      const a = h.getBoundingClientRect();
      if (a.height > parseFloat(getComputedStyle(h).lineHeight) * 1.5) return "hint wraps: " + h.textContent.trim().slice(0, 30);
      for (const l of labels) {
        if (l.closest(".los-field") === h.closest(".los-field")) continue;
        const b = l.getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
          return "hint '" + h.textContent.trim().slice(0, 30) + "' overlaps label '" + l.textContent.trim().slice(0, 20) + "'";
      }
    }
    return true; })()`;

const footerAligned = `(() => {
        const p = document.querySelector(".app-footer__powered"); if (!p) return true;
        const img = p.querySelector("img"), txt = p.querySelector(".app-footer__powered-text");
        if (!img || !txt) return "footer Powered by text or logo missing";
        const a = txt.getBoundingClientRect(), c = img.getBoundingClientRect();
        const k = ((a.top + a.bottom) / 2 - c.top) / c.height;
        if (k < .5 || k > .75) return "Powered by off the wordmark (centre at " + Math.round(k * 100) + "% of the logo)";
        const fs = parseFloat(getComputedStyle(txt).fontSize), ff = parseFloat(getComputedStyle(p.closest(".app-footer")).fontSize);
        return fs < ff || "Powered by not smaller than the footer text"; })()`;

export default {
  name: "UI polish: submenus, footer, field hints",
  steps: [
    { label: "basic info: open the Customer submenu", go: "views/basic-info.html?app=11273",
      do: `(document.querySelector(".los-app-nav .dropdown-toggle").click(), true)`,
      wait: `!!document.querySelector(".los-app-nav .dropdown-menu.show")`,
      expect: `(() => {
        const m = document.querySelector(".los-app-nav .dropdown-menu.show"), s = getComputedStyle(m);
        const card = getComputedStyle(document.querySelector(".los-card")).backgroundColor;
        if (s.backgroundColor !== card) return "submenu bg " + s.backgroundColor + " ≠ card " + card;
        if (s.boxShadow === "none") return "no shadow";
        if (s.borderTopWidth !== "3px") return "no primary top edge";
        const act = m.querySelector(".dropdown-item.active");
        if (act && getComputedStyle(act, "::before").transform === "none") return "no rail on the current item";
        return true; })()` },
    { label: "basic info: footer logo aligned", expect: footerAligned },
    { label: "basic info: hints clear of labels", expect: hintsClear },
    { label: "lead creation: scheme limit hints clear", go: "views/lead-creation.html?id=299",
      wait: `!!document.getElementById("lcAmountHelp")?.offsetParent`, expect: hintsClear },
    { label: "identification: hints clear", go: "views/identification-details.html?app=11273", expect: hintsClear },
    { label: "employment: hints clear", go: "views/employment-details.html?app=11273", expect: hintsClear },
    { label: "personal detail: hints clear", go: "views/personal-info-detail.html?app=11281", expect: hintsClear },
    { label: "dashboard: footer logo aligned", go: "views/dashboard.html", expect: footerAligned }
  ]
};
