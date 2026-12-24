/* Lead Basic Info: customer fields (PROGRESS §68, §69; SF-65).
 * Open Individual lead of a new customer (populated customers: read-only, SF-134): Name Title, Surname / Last Name, First Name, Mobile Number
 * (code + number) and Gender editable in Customer Details, prefilled from the lead, required, names letters only,
 * mobile 7–10 digits, checked on Submit (no confirm while invalid); edits survive a language change; Yes saves
 * them before converting. Converted leads: read-only.
 * Run: node tests/screens.mjs tests/scenarios/lead-basic-info-names.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const modalShown = `document.getElementById("lbiConfirmModal").classList.contains("show")`;
const setVal = (id, v) => `jQuery("#${id}").val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const NEW_ID = `sessionStorage.getItem("t.lbiNames")`;
const FIELDS = ["lbiTitle", "lbiSurname", "lbiFirstName", "lbiMobile", "lbiGender"];
// Read-only fact value by its label key
const fact = (key) => `([...document.querySelectorAll("#lbiCustomerBody .app-facts__item")].find((i) => i.querySelector("dt").textContent === LOS.I18n.t("${key}")) || { querySelector: () => ({ textContent: "" }) }).querySelector("dd").textContent`;

export default {
  name: "Lead Basic Info – customer fields",
  steps: [
    // Lead 299 is an existing (populated) customer: read-only since SF-134 (lead-existing-customer.mjs).
    // Same customer without the Populate source → the SF-65 fields
    { label: "customer fields editable, prefilled", go: "views/lead-basic-info.html",
      do: `(() => { const s = { ...LOS_LEAD.store.get(299), id: null, populatedFrom: "", cif: "" }; delete s.status; const l = LOS_LEAD.store.save(s); location.search = "?lead=" + l.id; return true; })()`,
      wait: `/[?&]lead=\\d+/.test(location.search) && document.readyState === "complete" && !!document.getElementById("lbiFirstName")`,
      expect: `(() => {
        for (const id of ${JSON.stringify(FIELDS)}) {
          const el = document.getElementById(id);
          if (!el || !el.closest("#lbiCustomerBody")) return id + " not in Customer Details";
          if (!el.required) return id + " not required";
        }
        const v = (id) => document.getElementById(id).value;
        if (v("lbiFirstName") !== "Madhuri" || v("lbiSurname") !== "Patil") return "names not prefilled";
        if (v("lbiMobile") !== "9877458123" || !v("lbiMobileCc")) return "mobile not prefilled";
        if (${fact("lead.firstName")}) return "First Name also listed read-only";
        if (${fact("lbi.mobileNumber")}) return "mobile also listed read-only";
        if (${fact("bi.dob")} || ${fact("lead.nationality")}) return "Date of Birth / Nationality still shown";
        if (document.getElementById("lbiContactBody") || document.getElementById("lbiProductBody") || document.getElementById("lbiSourceBody")) return "removed panels shown";
        return true; })()` },

    { label: "new customer: blank fields, mobile from the search", do: `(() => {
        const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", branch: "1", idType: "PASSPORT", idNumber: "ZZ7766554", mobileCc: "+91", mobile: "9988772" });
        sessionStorage.setItem("t.lbiNames", l.id);
        location.search = "?lead=" + l.id; return true; })()`,
      wait: `!!document.getElementById("lbiFirstName") && document.readyState === "complete"`,
      expect: `(() => {
        const v = (id) => document.getElementById(id).value;
        if (v("lbiFirstName") || v("lbiSurname") || v("lbiTitle") || v("lbiGender")) return "fields not blank";
        if (v("lbiMobile") !== "9988772") return "mobile not prefilled";
        return true; })()` },

    { label: "invalid fields block Submit", do: `(async () => {
        ${setVal("lbiFirstName", "  ")}; ${setVal("lbiSurname", "P3rera")}; ${setVal("lbiMobile", "12")};
        document.getElementById("lbiSubmit").click(); ${sleep(400)}; return true; })()`,
      expect: `(() => {
        if (${modalShown}) return "confirm shown with invalid fields";
        const errs = document.querySelectorAll("#lbiCustomerBody .los-field--error").length;
        if (errs !== 5) return "expected 5 errors, got " + errs;
        const m = document.getElementById("lbiMobile").closest(".los-field").querySelector(".los-field__error").textContent;
        if (m !== LOS.I18n.t("lead.err.mobile")) return "mobile error text: " + m;
        return true; })()` },

    { label: "edits survive a language change", do: `(async () => {
        ${setVal("lbiFirstName", "Mere")}; ${setVal("lbiSurname", "Tui-Lagi")}; ${setVal("lbiMobile", "9988773")};
        ${setVal("lbiTitle", "ms")}; ${setVal("lbiGender", "female")}; ${setVal("lbiMobileCc", "+61")};
        LOS.I18n.setLanguage("es"); ${sleep(300)}; LOS.I18n.setLanguage("en"); ${sleep(300)}; return true; })()`,
      expect: `(() => {
        const v = (id) => document.getElementById(id).value;
        const got = [v("lbiFirstName"), v("lbiSurname"), v("lbiMobile"), v("lbiTitle"), v("lbiGender"), v("lbiMobileCc")].join("|");
        return got === "Mere|Tui-Lagi|9988773|ms|female|+61" || "edits lost on language change: " + got; })()` },

    { label: "Yes saves the fields, then converts", do: `(async () => {
        document.getElementById("lbiSubmit").click(); ${sleep(500)};
        if (!${modalShown}) throw new Error("confirm not shown");
        document.getElementById("lbiConfirmYes").click(); return true; })()`,
      wait: `/inbox\\.html/.test(location.pathname) && document.readyState === "complete"`,
      expect: `(() => {
        const l = LOS_LEAD.store.get(${NEW_ID});
        if (l.status !== "converted") return "not converted";
        const got = [l.firstName, l.surname, l.mobile, l.title, l.gender, l.mobileCc].join("|");
        return got === "Mere|Tui-Lagi|9988773|ms|female|+61" || "fields not saved: " + got; })()` },

    { label: "converted lead: read-only", go: "views/lead-basic-info.html",
      do: `(location.search = "?lead=" + ${NEW_ID}, true)`,
      wait: `/[?&]lead=\\d+/.test(location.search) && document.readyState === "complete" && !!document.getElementById("lbiCustomerBody")`,
      expect: `(!document.querySelector("#lbiPanels input, #lbiPanels select") && ${fact("lead.firstName")} === "Mere") || "converted lead not read-only" ` }
  ]
};
