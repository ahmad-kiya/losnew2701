/* SF-134: Lead Basic Info for an existing customer (lead filled by Populate from a dedupe match).
 * Customer Details read-only like Lead Details; a read-only Employment Details panel shows the customer's
 * employment from the customer master (CIF). New customers (Create Lead) keep the editable fields (SF-65) and
 * get no Employment panel. Populated from an earlier lead without a CIF: the panel says "Not captured yet".
 * Run: node tests/screens.mjs tests/scenarios/lead-existing-customer.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const controls = `document.querySelectorAll("#lbiPanels input, #lbiPanels select, #lbiPanels textarea").length`;
// Read-only fact value in a panel by its label key ("" when not shown)
const fact = (panel, key) => `((([...document.querySelectorAll("#lbi${panel}Body .app-facts__item")].find((i) => i.querySelector("dt").textContent === LOS.I18n.t("${key}")) || {}).lastElementChild || {}).textContent || "")`;
const openLead = (make) => `(() => { const l = LOS_LEAD.store.save(${make}); location.search = "?lead=" + l.id; return true; })()`;
const ready = `/[?&]lead=\\d+/.test(location.search) && document.readyState === "complete" && !!document.getElementById("lbiCustomerBody")`;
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
const BASE = `{ category: "individual", appType: "new", customerType: "main", branch: "1", idType: "PASSPORT", mobileCc: "+91", title: "mr", firstName: "Ravi", surname: "Kumar", gender: "male"`;

export default {
  name: "Lead Basic Info – existing customer",
  steps: [
    { label: "populated lead: Customer Details read-only, Employment shown", go: "views/lead-basic-info.html?lead=299",
      expect: `(() => {
        if (${controls}) return "editable controls shown for an existing customer";
        if (${fact("Customer", "lead.firstName")} !== "Madhuri") return "First Name not listed read-only";
        if (!${fact("Customer", "lbi.mobileNumber")}) return "mobile not listed read-only";
        if (!document.getElementById("lbiEmploymentBody")) return "Employment Details panel missing";
        if (${fact("Employment", "bi.employer")} !== "Tata Consultancy Services") return "employer: " + ${fact("Employment", "bi.employer")};
        if (${fact("Employment", "bi.empNature")} !== LOS.I18n.t("bi.emp.salaried")) return "nature not translated";
        if (${fact("Employment", "emp.doj")} !== LOS_REGION.fmt.date("2016-08-01")) return "date not in region format";
        if (!${fact("Employment", "emp.experience")} || !${fact("Employment", "bi.income")}) return "experience / income missing";
        if (document.getElementById("lbiSubmit").hidden) return "Submit hidden";
        return true; })()` },

    { label: "AR: employment labels translated", do: `(async () => { LOS.I18n.setLanguage("ar"); ${sleep(300)}; return true; })()`,
      expect: `(() => {
        const ok = document.getElementById("lbiEmploymentTitle").textContent === LOS.I18n.t("bi.sec.employment")
          && ${fact("Employment", "emp.position")} === "Business Analyst";
        LOS.I18n.setLanguage("en");
        return ok || "employment panel not re-rendered in AR"; })()` },

    { label: "new customer: fields editable, no Employment panel", go: "views/lead-basic-info.html",
      do: openLead(`${BASE}, idNumber: "ZZ5511001", mobile: "9988001" }`), wait: ready,
      expect: `(${controls} > 0 || "new customer not editable") && (!document.getElementById("lbiEmploymentBody") || "Employment panel shown for a new customer")` },

    { label: "populated from an earlier lead without CIF: 'Not captured yet'", go: "views/lead-basic-info.html",
      do: openLead(`${BASE}, idNumber: "ZZ5511002", mobile: "9988002", populatedFrom: "lead", sourceLead: 271, cif: "" }`), wait: ready,
      expect: `(() => {
        if (${controls}) return "editable controls shown";
        const body = document.getElementById("lbiEmploymentBody");
        if (!body) return "Employment panel missing";
        return body.textContent.includes(LOS.I18n.t("inc.noEmployment")) || "empty note missing"; })()` },

    { label: "Lead Creation Populate (CIF) saves the source", go: "views/lead-creation.html",
      do: `(async () => {
        ${fillLead};
        jQuery("#lcIdType").val("PAN").trigger("change");
        jQuery("#lcIdNumber").val("PSFPY8237Z").trigger("input");
        jQuery("#lcMobile").val("9870001112").trigger("input");
        document.getElementById("lcSearch").click(); ${sleep(700)};
        const yes = document.getElementById("lcMatchYes"); if (yes && yes.offsetParent) { yes.click(); ${sleep(500)}; }
        const btn = document.querySelector('[data-lc-populate="C61037"]');
        if (!btn) throw new Error("CIF 61037 not in the dedupe result");
        btn.click(); return true; })()`,
      wait: `(/lead-basic-info\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.getElementById("lbiCustomerBody")) || !!document.querySelector("#lcAlertModal.show, #lcForm .los-field--error")`,
      expect: `(() => {
        if (!/lead-basic-info/.test(location.pathname)) return "stopped on Lead Creation (hard alert / field check)";
        const l = LOS_LEAD.store.get(+new URLSearchParams(location.search).get("lead"));
        if (l.populatedFrom !== "cif" || l.cif !== "61037") return "source not saved: " + l.populatedFrom + "/" + l.cif;
        if (${controls}) return "editable controls shown";
        return ${fact("Employment", "bi.employer")} === "Infosys Limited" || "employment not from the CIF"; })()` }
  ]
};
