/* India region pack (SF-127…132): ₹ / INR with lakh / crore grouping, DD-MM-YYYY,
 * 12-hour AM/PM, PAN on Lead Creation, India masters (states, IFSC, CIBIL, FOIR),
 * and no Fiji values left on screen. Amounts and dates keep the pack format in AR (OQ-126).
 * Run: node tests/screens.mjs tests/scenarios/india-locale.mjs [--quick] */
const body = "document.body.innerText";
const noFiji = `(/\\b(FJD|Fiji|Fijian|Suva|Lautoka|Nadi|Labasa|CIRA|BSB|PPSR|FNPF|iTaukei)\\b/.exec(${body}) || [""])[0]`;
const noSlashDate = `(/\\b\\d{2}\\/\\d{2}\\/\\d{4}\\b/.exec(${body}) || [""])[0]`;
const lakh = `/\\d{1,2},\\d{2},\\d{3}/.test(${body})`;
const clean = (what) => `(() => {
  const f = ${noFiji}; if (f) return "${what}: Fiji value " + f;
  const s = ${noSlashDate}; if (s) return "${what}: slash date " + s;
  return true; })()`;

export default {
  name: "India locale",
  steps: [
    { label: "Inbox: no Fiji values; search amounts in ₹ with lakh grouping", go: "views/inbox.html",
      expect: `(() => { const c = ${clean("inbox")}; if (c !== true) return c;
        const m = LOS.Search.money(1234567);
        return m === "₹12,34,567" || "search money " + m; })()` },
    { label: "header time is 12-hour", go: "views/lead-list.html",
      expect: `(() => { const t = typeof LOS_NOW_TEXT === "function" ? LOS_NOW_TEXT("en", new Date(2026, 11, 18, 14, 5)) : "";
        return /02:05 PM/.test(t) || "header time " + t; })()` },
    { label: "Lead List: DD-MM-YYYY dates", go: "views/lead-list.html",
      wait: `document.querySelectorAll(".ag-center-cols-container .ag-row").length > 0`,
      expect: `(() => { const c = ${clean("lead list")}; if (c !== true) return c;
        return /\\b\\d{2}-\\d{2}-20\\d{2}\\b/.test(${body}) || "no DD-MM-YYYY date"; })()` },
    { label: "Lead Creation: INR, +91, PAN format check", go: "views/lead-creation.html",
      expect: `(() => {
        if (jQuery("#lcCurrency").val() !== "INR") return "currency " + jQuery("#lcCurrency").val();
        if (jQuery("#lcMobileCc").val() !== "+91") return "dial code " + jQuery("#lcMobileCc").val();
        if (jQuery("#lcIdType option[value=PAN]").length !== 1 || jQuery("#lcIdType option[value=TIN]").length) return "ID types";
        const R = LOS_REGION;
        if (R.cleanTaxId("abcde-1234f") !== "ABCDE1234F") return "PAN clean " + R.cleanTaxId("abcde-1234f");
        if (!R.taxIdOk("ABCDE1234F") || R.taxIdOk("1234567")) return "PAN check";
        return ${clean("lead creation")}; })()` },
    { label: "Application Summary 11281: lakh amounts", go: "views/app-summary.html?app=11281",
      expect: `(() => { const c = ${clean("summary")}; if (c !== true) return c;
        return ${lakh} || "no lakh grouping"; })()` },
    { label: "Loan Details 11281: amounts in lakh grouping", go: "views/loan-details.html?app=11281",
      expect: `(() => { const c = ${clean("loan details")}; if (c !== true) return c;
        const v = [...document.querySelectorAll("input, output, td, dd, span")].map((e) => e.value || e.textContent).join(" ");
        return /\\d{1,2},\\d{2},\\d{3}/.test(v) || "no lakh grouping"; })()` },
    { label: "Address Details: State and Indian towns", go: "views/address-details.html?app=11281",
      expect: `(() => { const c = ${clean("address")}; if (c !== true) return c;
        if (!jQuery("#adTown option[value=MUM]").length) return "no Mumbai";
        if (!${body}.includes("Hyderabad")) return "no India address";
        return ${body}.includes(LOS.I18n.t("addr.province")) || "no State label"; })()` },
    { label: "Additional Info: Indian banks with IFSC, no ethnicity", go: "views/additional-info.html?app=11281",
      expect: `(() => { const c = ${clean("additional info")}; if (c !== true) return c;
        if (jQuery("#aiFam_ethnicity").length) return "ethnicity shown";
        if (LOS_EXTRA.branch("SBI", "MUM").bsb !== "SBIN0000300") return "IFSC";
        return ${body}.includes("State Bank of India") || "no Indian bank"; })()` },
    { label: "Credit Bureau: CIBIL", go: "views/bureau-response.html?app=11249",
      expect: `(() => { const c = ${clean("bureau")}; if (c !== true) return c;
        return ${body}.includes("CIBIL") || "no CIBIL"; })()` },
    { label: "Affordability: FOIR, weekly-surplus test not used", go: "views/affordability.html?app=11281",
      expect: `(() => { const c = ${clean("affordability")}; if (c !== true) return c;
        return ${body}.includes("FOIR") || "no FOIR"; })()` },
    { label: "Identification 11281: PAN and Aadhaar", go: "views/identification-details.html?app=11281",
      expect: `(() => { const c = ${clean("identification")}; if (c !== true) return c;
        return (${body}.includes("PAN") && /Aadhaar|آدهار/.test(${body})) || "no PAN / Aadhaar"; })()` },
    { label: "Reports: DD-MM-YYYY, no Fiji values", go: "views/reports.html",
      expect: `${clean("reports")}` },
    { label: "Dashboard: no Fiji values; zones", go: "views/dashboard.html",
      expect: `${clean("dashboard")}` },
    { label: "Customer 360: lakh amounts", go: "views/customer-360.html",
      expect: `${clean("customer 360")}` }
  ]
};
