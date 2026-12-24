/* Lead Creation: Calculate EMI button removed; Product, Sub Product, Scheme and Nearest Branch are optional.
 * Run: node tests/screens.mjs tests/scenarios/lead-no-emi-optional.mjs */
const IDS = ["lcProduct", "lcSubProduct", "lcScheme", "lcNearestBranch"];
export default {
  name: "Lead no EMI + optional product",
  steps: [
    { label: "no Calculate EMI, fields optional", go: "views/lead-creation.html", expect: `(() => {
        if (document.getElementById("lcCalcEmi")) return "Calculate EMI still on the page";
        for (const id of ${JSON.stringify(IDS)}) {
          const el = document.getElementById(id);
          if (!el) return id + " missing";
          if (el.required) return id + " still required";
          const lab = document.querySelector('label[for="' + id + '"]');
          if (!lab || lab.querySelector(".los-field__req")) return id + " still shows *";
          if (!lab.textContent.trim()) return id + " label empty";
        }
        return true; })()` },
    { label: "Search does not flag the optional fields", do: `document.getElementById("lcSearch").click()`,
      wait: `document.querySelector(".los-field--error")`,
      expect: `(() => {
        for (const id of ${JSON.stringify(IDS)}) if (document.getElementById(id).closest(".los-field").classList.contains("los-field--error")) return id + " flagged as an error";
        return true; })()` },
  ],
};
