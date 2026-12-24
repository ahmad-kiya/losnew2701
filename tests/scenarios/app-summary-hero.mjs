/* Application summary bar: avatar + large customer name first, the other facts (App No, Product, Amount)
 * as "Label: value" pills; still fits at 390px (sideways scroll is a generic check). PROGRESS §91.
 * Run: node tests/screens.mjs tests/scenarios/app-summary-hero.mjs [--quick] */
const layout = `(() => {
        const bar = document.querySelector(".los-app-summary__bar");
        if (!bar) return "no summary bar";
        if (!bar.querySelector(".los-app-summary__avatar :is(.los-icon, img:not([hidden]))")) return "no avatar (photo or person icon)";
        const facts = [...bar.querySelectorAll(".los-app-summary__fact")];
        if (facts.length !== 4) return facts.length + " facts";
        if (!facts[0].classList.contains("los-app-summary__fact--hero")) return "customer is not first";
        const dd = facts[0].querySelector("dd"), pill = facts[1].querySelector("dd");
        if (!dd.textContent.trim()) return "empty customer name";
        const big = parseFloat(getComputedStyle(dd).fontSize), small = parseFloat(getComputedStyle(pill).fontSize);
        if (big <= small * 1.2) return "name not larger (" + big + " vs " + small + ")";
        if (getComputedStyle(facts[1]).borderTopStyle === "none") return "facts are not pills";
        return true; })()`;
const ready = `!!document.querySelector(".los-app-summary__fact--hero dd")`;

export default {
  name: "Application summary hero",
  steps: [
    { label: "basic info: hero layout", go: "views/basic-info.html?app=11281", wait: ready, expect: layout },
    { label: "income details: same layout", go: "views/income-details.html", wait: ready, expect: layout }
  ]
};
