/* Lead Creation: ID Number follows the region pack's format for the chosen ID Type
 * (India: Aadhaar = 12 digits). Letters are dropped while typing, max 12, and Search
 * shows "Aadhaar must be 12 digits" until all 12 digits are entered. New and existing lead.
 * Run: node tests/screens.mjs tests/scenarios/lead-aadhaar-format.mjs */
const setType = (v) => `(jQuery("#lcIdType").val("${v}").trigger("change"), true)`;
const type = (v) => `(() => { const el = document.getElementById("lcIdNumber"); el.value = "${v}";
    el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`;
const search = `(document.getElementById("lcSearch").click(), true)`;
const field = `document.getElementById("lcIdNumber").closest(".los-field")`;
const hasError = `${field}.classList.contains("los-field--error")`;
const errText = `${field}.querySelector(".los-field__error").textContent`;

const steps = (label, go) => [
  { label: label + ": Aadhaar keeps digits, max 12", go, do: setType("AADHAAR") + " && " + type("12ab-34"),
    expect: `(() => { const el = document.getElementById("lcIdNumber");
      if (el.value !== "1234") return "value " + el.value;
      if (el.maxLength !== 12) return "maxlength " + el.maxLength;
      if (el.inputMode !== "numeric") return "inputmode " + el.inputMode;
      return true; })()` },
  { label: label + ": short Aadhaar blocks Search", do: search,
    expect: `${hasError} && /12/.test(${errText}) || "no format error: " + ${errText}` },
  { label: label + ": 12 digits clears the error", do: type("234567890123") + " && " + search,
    expect: `!${hasError} || "still in error: " + ${errText}` },
  { label: label + ": switching to Passport lifts the 12 limit", do: setType("PASSPORT") + " && " + type("N0417733"),
    expect: `document.getElementById("lcIdNumber").maxLength === 30 && document.getElementById("lcIdNumber").value === "N0417733"` }
];

export default {
  name: "Lead Aadhaar format",
  steps: [
    ...steps("new lead", "views/lead-creation.html"),
    ...steps("existing lead", "views/lead-creation.html?id=299")
  ]
};
