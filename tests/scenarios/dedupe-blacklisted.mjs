/* Lead Creation dedupe: a blacklisted customer row has no radio and a light red background;
 * no Populate link (Exposure stays); the default selection skips it.
 * Run: node tests/screens.mjs tests/scenarios/dedupe-blacklisted.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
// TIN matches AMJAD (lead / app / active customer), mobile matches MARC TAYLOR (blacklisted)
const search = `(async () => {
  jQuery("#lcIdType").val("PAN").trigger("change");
  jQuery("#lcIdNumber").val("DEKPP1078G").trigger("input");
  jQuery("#lcMobile").val("2424376078").trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  const yes = document.getElementById("lcMatchYes");
  if (yes && yes.offsetParent) { yes.click(); ${sleep(500)}; }
  return true; })()`;

export default {
  name: "Dedupe blacklisted row",
  steps: [
    { label: "blacklisted row: no radio, red row; others keep their radio", go: "views/lead-creation.html",
      do: search,
      expect: `(() => {
        const rows = [...document.querySelectorAll("#lcDedupeTable .ag-center-cols-container .ag-row")];
        const bl = rows.filter((tr) => /Blacklisted/.test(tr.textContent));
        const ok = rows.filter((tr) => !/Blacklisted/.test(tr.textContent));
        if (!bl.length) return "no blacklisted row found";
        if (!ok.length) return "no other rows found";
        if (bl.some((tr) => tr.querySelector("input[type=radio]"))) return "blacklisted row has a radio";
        if (bl.some((tr) => !tr.classList.contains("is-exception"))) return "blacklisted row not tinted";
        if (bl.some((tr) => tr.querySelector("[data-lc-populate]"))) return "blacklisted row has Populate";
        if (bl.some((tr) => !tr.querySelector("[data-lc-exposure]"))) return "blacklisted row lost Exposure";
        if (ok.some((tr) => !tr.querySelector("[data-lc-populate]"))) return "other row lost Populate";
        if (ok.some((tr) => !tr.querySelector("input[type=radio]"))) return "other row lost its radio";
        if (ok.some((tr) => tr.classList.contains("is-exception"))) return "other row tinted";
        const bg = getComputedStyle(bl[0]).backgroundColor;
        if (!/rgba\\(220, 38, 38/.test(bg)) return "tint not applied: " + bg;
        if (!document.querySelector("#lcDedupeTable input[name=lcDedupeSel]:checked")) return "no default selection";
        return true; })()` }
  ]
};
