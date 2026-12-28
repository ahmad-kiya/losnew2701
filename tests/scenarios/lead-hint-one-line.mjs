/* Field hints (PROGRESS §179–180): every .los-field__helper stays on one line; a cut hint shows its
 * full text on hover in the Notes Manager popover (.los-dt-popover), a hint that fits shows none.
 * Touch: a tap opens the popover, a second tap or a tap elsewhere closes it (§181).
 * Run: node tests/screens.mjs tests/scenarios/lead-hint-one-line.mjs */
const hover = (el, type) => `${el}.dispatchEvent(new MouseEvent("${type}", { bubbles: true, relatedTarget: document.body }))`;
const hints = `[...document.querySelectorAll(".los-field__helper")].filter((h) => h.offsetParent && h.textContent.trim())`;

// Every visible hint: one line; hover → popover with the full text only when cut; leave → gone
const check = `(() => {
    const list = ${hints};
    if (!list.length) return "no hints";
    for (const h of list) {
      const s = getComputedStyle(h);
      if (s.whiteSpace !== "nowrap" || s.textOverflow !== "ellipsis") return "hint not one-line style";
      if (h.getBoundingClientRect().height > parseFloat(s.lineHeight) * 1.5) return "hint wraps: " + h.textContent.trim().slice(0, 30);
      const cut = h.scrollWidth > h.clientWidth + 1;
      ${hover("h", "mouseover")};
      const $p = jQuery(".los-dt-popover");
      if (cut) {
        if ($p.length !== 1) return "cut hint: popover " + $p.length;
        if ($p.find(".popover-body").text().trim() !== h.textContent.trim()) return "popover text";
        const r = $p[0].getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth + 1) return "popover off screen";
      } else if ($p.length) return "popover on a hint that fits";
      ${hover("h", "mouseout")};
      if (jQuery(".los-dt-popover").length) return "popover stays";
    }
    return true; })()`;

// Narrow the Required Amount hint so it is cut at every width (the test needs one cut hint)
const forceCut = `(document.getElementById("lcAmountHelp").style.maxWidth = "6rem", true)`;

export default {
  name: "Field hints one line",
  steps: [
    { label: "lead creation: hints", go: "views/lead-creation.html?id=299", expect: check },
    { label: "lead creation: cut hint shows popover", do: forceCut, expect: `(() => {
        const h = document.getElementById("lcAmountHelp");
        if (!(h.scrollWidth > h.clientWidth + 1)) return "not cut";
        return ${check}; })()` },
    { label: "lead creation: tap opens, tap again / elsewhere closes", expect: `(() => {
        const h = document.getElementById("lcAmountHelp");
        const tap = (el) => { for (const t of ["pointerdown", "pointerup"]) el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: "touch" }));
          el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body })); };
        const n = () => jQuery(".los-dt-popover").length;
        tap(h);
        if (n() !== 1) return "tap: popover " + n();
        if (jQuery(".los-dt-popover .popover-body").text().trim() !== h.textContent.trim()) return "tap: popover text";
        tap(h);
        if (n()) return "second tap: popover stays";
        tap(h);
        tap(document.querySelector(".los-card__body") || document.body);
        if (n()) return "tap elsewhere: popover stays";
        return true; })()` },
    { label: "basic info: hints", go: "views/basic-info.html?app=11273", expect: check },
    { label: "identification: hints", go: "views/identification-details.html?app=11273", expect: check },
    { label: "living expenses: hints", go: "views/living-expenses.html?app=11273", expect: check },
    { label: "address: hints", go: "views/address-details.html?app=11273", expect: check }
  ]
};
