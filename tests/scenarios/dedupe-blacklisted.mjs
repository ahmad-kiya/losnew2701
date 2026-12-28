/* Lead Conversion search: a blacklisted customer row has no radio and a light red background;
 * View Details stays; the default selection skips it.
 * Run: node tests/screens.mjs tests/scenarios/dedupe-blacklisted.mjs [--quick] */
// TIN matches AMJAD (lead / app / active customer), mobile matches MARC TAYLOR (blacklisted)
// Opens Lead Conversion on a new lead holding these numbers with the Dedupe Check done
const search = (idType, idNo, mobile) => `(() => {
  LOS_LEAD.store.reset();
  const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", firstName: "Test", surname: "Lead", product: "BF",
    idType: ${JSON.stringify(idType)}, idNumber: ${JSON.stringify(idNo)}, mobileCc: "+91", mobile: ${JSON.stringify(mobile)} });
  LOS_LEAD.store.save({ id: l.id, dedupe: LOS_LEAD.dedupeStamp(l) });
  location.href = "lead-conversion.html?lead=" + l.id; return true; })()`;
const result = `/lead-conversion/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector("#cvVerdict .los-verdict")`;

export default {
  name: "Dedupe blacklisted row",
  steps: [
    { label: "blacklisted row: no radio, red row; others keep their radio", go: "views/lead-list.html",
      do: search("PAN", "DEKPP1078G", "2424376078"), wait: `${result} && !!document.querySelector("#cvTable .ag-row")`,
      expect: `(() => {
        const rows = [...document.querySelectorAll("#cvTable .ag-center-cols-container .ag-row")];
        const bl = rows.filter((tr) => tr.textContent.includes(LOS.I18n.t("lcv.rel.blacklisted")));
        const ok = rows.filter((tr) => !tr.textContent.includes(LOS.I18n.t("lcv.rel.blacklisted")));
        if (!bl.length) return "no blacklisted row found";
        if (!ok.length) return "no other rows found";
        if (bl.some((tr) => tr.querySelector("input[type=radio]"))) return "blacklisted row has a radio";
        if (bl.some((tr) => !tr.classList.contains("is-exception"))) return "blacklisted row not tinted";
        if (bl.some((tr) => !tr.querySelector("[data-cv-details]"))) return "blacklisted row lost View Details";
        if (ok.some((tr) => !tr.querySelector("input[type=radio]"))) return "other row lost its radio";
        if (ok.some((tr) => tr.classList.contains("is-exception"))) return "other row tinted";
        const bg = getComputedStyle(bl[0]).backgroundColor;
        if (!/rgba\\(220, 38, 38/.test(bg)) return "tint not applied: " + bg;
        if (!document.querySelector("#cvTable input[name=cvPick]:checked")) return "no default selection";
        return true; })()` }
  ]
};
