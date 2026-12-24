/* Lead: SF-04 (re-initiate → new linked lead), SF-05 (Customer Type fixed), SF-06 (Group title).
 * Create Lead / Populate in the dedupe result saves the linked lead and opens Basic Info; Submit + Yes converts it (SF-47–49).
 * Run: node tests/screens.mjs tests/scenarios/lead-reinit-custtype-group.mjs */
const hasCell = (id) => `[...document.querySelectorAll("td, .ag-cell")].some((td) => td.textContent.trim() === String(${id}))`;
const NEW_ID = `sessionStorage.getItem("t.newId")`;

export default {
  name: "Lead SF-04/05/06",
  steps: [
    { label: "134 on Rejected Lead List", go: "views/rejected-lead-list.html", expect: `${hasCell(134)} || "lead 134 missing"` },

    { label: "re-initiate form", go: "views/lead-creation.html?reinit=134", expect: `(() => {
        if (!document.getElementById("lcLeadIdChip").hidden) return "Lead ID chip shown before Convert";
        if (document.getElementById("lcModeAlert").hidden) return "re-initiate alert missing";
        if (!document.getElementById("lcCustPanel").hidden) return "details shown on a re-initiated lead";
        if (document.getElementById("lcCreateLead") || document.getElementById("lcPopulate")) return "Create Lead / Populate shown before the dedupe search";
        const o = [...document.querySelectorAll("#lcCustType option")];
        if (o[0].value !== "main" || !o[0].selected) return "Main Applicant not selected";
        if (!o[1].disabled || !o[2].disabled) return "Joint / Guarantor can be chosen";
        if (!document.getElementById("lcCustTypeNote").textContent.trim()) return "Customer Type note missing";
        return true; })()` },

    { label: "dedupe search + Create Lead / Populate", do: `(async () => {
        document.getElementById("lcSearch").click();
        await new Promise((r) => setTimeout(r, 700));
        const yes = document.getElementById("lcMatchYes");
        if (yes && yes.offsetParent) { yes.click(); await new Promise((r) => setTimeout(r, 500)); }
        const go = document.getElementById("lcCreateLead") || document.getElementById("lcPopulate");
        if (!go) throw new Error("no Create Lead / Populate after the search");
        go.click();
        return true; })()`,
      wait: `/lead-basic-info\\.html/.test(location.pathname) && /[?&]lead=\\d+/.test(location.search) && document.readyState === "complete"`,
      expect: `(() => {
        const id = new URLSearchParams(location.search).get("lead");
        sessionStorage.setItem("t.newId", id);
        if (id === "134") return "saved over lead 134";
        const lead = LOS_LEAD.store.get(id);
        if (!lead || String(lead.reinitFrom) !== "134") return "new lead not linked to 134";
        if (lead.status !== "active") return "new lead not saved as active (" + lead.status + ")";
        return true; })()` },

    { label: "Basic Info Submit + Yes converts", do: `(async () => {
        document.getElementById("lbiSubmit").click();
        await new Promise((r) => setTimeout(r, 500));
        document.getElementById("lbiConfirmYes").click();
        return true; })()`,
      wait: `/inbox\\.html/.test(location.pathname) && document.readyState === "complete"`,
      expect: `(LOS_LEAD.store.get(${NEW_ID}).status === "converted") || "new lead not converted"` },

    { label: "134 gone from Rejected Lead List", go: "views/rejected-lead-list.html", expect: `!${hasCell(134)} || "lead 134 still listed"` },

    { label: "134 links to new lead", go: "views/lead-creation.html?id=134", expect: `(() => {
        if (!document.querySelector('#lcModeMsg a[href*="id=' + ${NEW_ID} + '"]')) return "no link to the new lead";
        if (!document.getElementById("lcReinitiate").hidden) return "Re-Initiate still offered";
        return true; })()` },

    { label: "second re-initiate refused", go: "views/lead-creation.html?reinit=134", expect: `(() => {
        if (!document.getElementById("lcCategory").disabled) return "form editable";
        if (!document.getElementById("lcReinitiate").hidden) return "Re-Initiate still offered";
        return true; })()` },

    { label: "new lead opens read-only as converted", go: `views/lead-creation.html`, do: `(location.search = "?id=" + ${NEW_ID}, true)`,
      wait: `/[?&]id=\\d+/.test(location.search) && document.readyState === "complete" && !document.getElementById("lcModeAlert").hidden`,
      expect: `(document.getElementById("lcCategory").disabled && !document.getElementById("lcOpenApp").hidden) || "not read-only / no View Application"` },

    { label: "Group title", go: "views/lead-creation.html",
      do: `(jQuery("#lcCategory").val("group").trigger("change"), document.getElementById("lcCustPanel").hidden = false, true)`, expect: `(() => {
        const title = document.getElementById("lcCustTitle").textContent.trim();
        if (title !== LOS.I18n.t("lc.groupDetails")) return "title is " + title;
        if (!document.getElementById("lcCompanyName").offsetParent) return "Corporate fields hidden";
        jQuery("#lcCategory").val("corporate").trigger("change");
        if (document.getElementById("lcCustTitle").textContent.trim() !== LOS.I18n.t("lc.bizDetails")) return "Corporate title wrong";
        return true; })()` }
  ]
};
