/* Lead Creation (SF-22): no Customer / Business Details panel on a new, opened or re-initiated lead (read-only leads
 * only); no Convert To App / Save / bottom Back (Reset is back beside Search: SF-53, meeting-1210.mjs). Search is disabled once it has a result (enabled again when
 * an identity field changes). The result message carries the next step at its end: no match → Create Lead (no results
 * table); a match → Populate. Both save the lead and open Lead Basic Info (SF-47).
 * Run: node tests/screens.mjs tests/scenarios/lead-dedupe-reveal.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const search = (idType, idNo, mobile) => `(async () => {
  jQuery("#lcIdType").val(${JSON.stringify(idType)}).trigger("change");
  jQuery("#lcIdNumber").val(${JSON.stringify(idNo)}).trigger("input");
  jQuery("#lcMobile").val(${JSON.stringify(mobile)}).trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  const yes = document.getElementById("lcMatchYes");
  if (yes && yes.offsetParent) { yes.click(); ${sleep(500)}; }
  return true; })()`;
// Every required Lead Creation field with a valid value (amount / tenure at the scheme minimum)
const fillLead = `(() => {
  const first = (id) => { const e = jQuery("#" + id); const o = e.find("option").filter((i, x) => x.value)[0]; e.val(o && o.value).trigger("change"); };
  ["lcAppType", "lcBranch", "lcNationality", "lcProduct", "lcSubProduct", "lcScheme"].forEach(first);
  const sch = LOS_LEAD.scheme(jQuery("#lcProduct").val(), jQuery("#lcSubProduct").val(), jQuery("#lcScheme").val());
  jQuery("#lcAmount").val(sch.amount[0]).trigger("input");
  jQuery("#lcTenure").val(sch.tenure[0]).trigger("input");
  document.querySelectorAll("#lcForm > .los-panel:first-of-type select[required]:enabled").forEach((e) => { if (!e.value) { const o = [...e.options].find((x) => x.value); if (o) jQuery(e).val(o.value).trigger("change"); } });
  document.querySelectorAll("#lcForm > .los-panel:first-of-type input[required]:enabled").forEach((e) => { if (!e.value) jQuery(e).val(e.id === "lcTin" || e.id === "lcIdNumber" ? "ABCDE1234F" : "Test").trigger("input"); });
  return true; })()`;
const hidden = (id) => `document.getElementById("${id}").hidden`;
const has = (id) => `!!document.getElementById("${id}")`;
const inMsg = (id) => `!!document.querySelector("#lcDedupeAlerts > .los-verdict > .los-verdict__action > #${id}")`;
const searchOff = `document.getElementById("lcSearch").disabled`;
const tableHidden = `document.getElementById("lcDedupeRecords").hidden`;

export default {
  name: "Lead dedupe reveal",
  steps: [
    { label: "new lead: no details, no buttons before the search", go: "views/lead-creation.html", expect: `(() => {
        if (!${hidden("lcCustPanel")}) return "details shown";
        if (${searchOff}) return "Search disabled before a search";
        if (${has("lcConvert")}) return "Convert still on the page";
        if (${has("lcCreateLead")} || ${has("lcPopulate")}) return "Create Lead / Populate shown before search";
        if (document.querySelector("[data-lc-save]")) return "Save still on the page";
        if (document.querySelector(".los-card__footer [data-lc-back], .los-card__footer a[href='lead-list.html']")) return "bottom Back still there";
        if (!document.querySelector(".page-header__crumbs > .page-header__back")) return "top chevron missing";
        if (!${hidden("lcFooter")}) return "empty button bar shown";
        return true; })()` },
    { label: "new customer: Create Lead in the message, no table, Search disabled", go: "views/lead-creation.html",
      do: search("PASSPORT", "ZX9081726", "9990001"),
      expect: `(() => {
        if (!${hidden("lcCustPanel")}) return "details shown after search";
        if (!${searchOff}) return "Search still enabled after the result";
        if (!${inMsg("lcCreateLead")}) return "Create Lead missing from the message";
        const icon = document.querySelector("#lcCreateLead .los-btn__icon");
        if (!icon || icon.dataset.icon !== "add" || !document.fonts.check('16px "Material Symbols Rounded"')) return "Create Lead plus icon not loaded";
        if (${has("lcPopulate")}) return "Populate shown for a new customer";
        if (!${tableHidden}) return "results table shown for a new customer";
        if (!${hidden("lcFooter")}) return "bottom button bar shown";
        return true; })()` },
    { label: "existing customer: Populate in the message, table shown", go: "views/lead-creation.html",
      do: search("PAN", "DEKPP1078G", "1234567"),
      expect: `(() => {
        if (!${hidden("lcCustPanel")}) return "details shown after search";
        if (!${searchOff}) return "Search still enabled after the result";
        if (!${inMsg("lcPopulate")}) return "Populate missing from the message";
        if (${has("lcCreateLead")}) return "Create Lead shown for an existing customer";
        if (${tableHidden}) return "results table hidden";
        return true; })()` },
    { label: "Populate fills the lead and goes on to the convert checks", do: `(document.getElementById("lcPopulate").click(), true)`,
      expect: `(() => {
        const filled = document.getElementById("lcSurname").value || document.getElementById("lcCompanyName").value;
        if (!filled) return "Populate did not fill the details";
        const stopped = document.querySelector("#lcAlertModal.show") || document.querySelector("#lcForm .los-field--error");
        return !!stopped || "no hard alert / field check before converting"; })()` },
    { label: "changing the ID after the search clears the result, enables Search",
      do: `(jQuery("#lcMobile").val("1234568").trigger("input"), true)`,
      expect: `(${hidden("lcDedupePanel")} || "result still shown") && (!${searchOff} || "Search still disabled")` },
    { label: "opened lead: no details, no buttons", go: "views/lead-creation.html?id=299",
      expect: `(${hidden("lcCustPanel")} || "details shown") && (${hidden("lcFooter")} || "bottom button bar shown") && (!${has("lcCreateLead")} && !${has("lcPopulate")} || "action shown without a search")` },
    { label: "opened lead: search gives the next step, values kept", do: `(document.getElementById("lcSearch").click(), new Promise((r) => setTimeout(() => { const y = document.getElementById("lcMatchYes"); if (y && y.offsetParent) y.click(); setTimeout(() => r(true), 500); }, 700)))`,
      expect: `(${hidden("lcCustPanel")} || "details shown after search") && (${searchOff} || "Search still enabled") && ((${inMsg("lcCreateLead")} || ${inMsg("lcPopulate")}) || "no Create Lead / Populate in the message") && (!!document.getElementById("lcSurname").value || !!document.getElementById("lcCompanyName").value || "lead values lost")` },
    { label: "read-only lead: details shown, only its own button", go: "views/lead-creation.html?id=134",
      expect: `(!${hidden("lcCustPanel")} || "details hidden on a read-only lead") && ((!${hidden("lcFooter")} && !${hidden("lcReinitiate")}) || "read-only buttons wrong")` },
    { label: "Create Lead saves and opens Basic Info", go: "views/lead-creation.html",
      do: `(async () => { ${fillLead}; await ${search("PASSPORT", "QQ7766551", "9912345")}; document.getElementById("lcCreateLead").click(); return true; })()`,
      wait: `/lead-basic-info\\.html/.test(location.pathname) && document.readyState === "complete"`,
      expect: `(() => {
        const lead = LOS_LEAD.store.get(new URLSearchParams(location.search).get("lead"));
        return (lead && lead.status === "active") || "lead not saved as active (" + (lead && lead.status) + ")"; })()` }
  ]
};
