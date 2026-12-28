/* Lead Creation → Lead Conversion → application (SF-138…141).
 * Creation: Basic Details + optional More Details; Save stays, Convert opens Lead Conversion.
 * Conversion: OTP on mobile and ID (wrong code, lock after 3, right code locks the field), verified values survive
 * a reload and Populate; Dedupe Check finds LOS, LMS and core banking; Submit disabled until verified and checked, then → Inbox.
 * Run: node tests/screens.mjs tests/scenarios/lead-conversion.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const set = (id, v) => `jQuery("#${id}").val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const err = (id) => `document.getElementById("${id}").closest(".los-field").classList.contains("los-field--error")`;
const otpOpen = `!!document.querySelector("#losOtpModal.show")`;
const openOtp = (what) => `document.querySelector('[data-cv-otp="${what}"]').click(); ${sleep(500)}`;
const enter = (code) => `jQuery("#losOtpCode").val("${code}").trigger("input"); document.getElementById("losOtpSubmit").click(); ${sleep(500)}`;
const ID = `sessionStorage.getItem("t.cvLead")`;
const ready = `/lead-conversion\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector("#cvLeadFacts dd")`;
const check = `document.getElementById("cvDedupe").click(); ${sleep(500)}`;
const submitOff = `document.getElementById("cvSubmit").disabled && !document.getElementById("cvSubmitHint").hidden`;

export default {
  name: "Lead conversion",
  steps: [
    { label: "creation: fields and required marks", go: "views/lead-creation.html", expect: `(() => {
        const ids = [...document.querySelectorAll("#lcForm .los-field")].filter((f) => f.offsetParent).map((f) => f.querySelector("[name]:not([name=mobileCc]):not([name=currency])").name).join();
        const want = "category,title,firstName,middleName,surname,mobile,email,appType,idType,idNumber,product,subProduct,scheme,amount,tenure,source,nearestBranch";
        if (ids !== want) return "fields: " + ids;
        const req = [...document.querySelectorAll("#lcForm .los-field__req")].filter((e) => e.offsetParent).map((e) => e.closest(".los-field").querySelector("input[name], select[name]:not([name=mobileCc])").name).join();
        if (req !== "category,firstName,surname,mobile") return "required: " + req;
        const btns = [...document.querySelectorAll("#lcFooter .los-btn")].filter((b) => b.offsetParent).map((b) => b.id).join();
        return btns === "lcReset,lcSave,lcConvert" && document.getElementById("lcConvert").textContent === LOS.I18n.t("lead.proceedConversion") || "buttons: " + btns; })()` },
    { label: "creation: Convert flags only the required fields", do: `(async () => { document.getElementById("lcConvert").click(); ${sleep(500)}; return true; })()`,
      expect: `(() => { const e = [...document.querySelectorAll("#lcForm .los-field--error input[name]")].map((x) => x.name).join();
        return e === "firstName,surname,mobile" || "errors: " + e; })()` },
    { label: "creation: ID type and number go together; corporate shows Company Name", do: `(async () => {
        ${set("lcIdType", "AADHAAR")}; document.getElementById("lcSave").click(); ${sleep(300)}; return true; })()`,
      expect: `(() => { if (!${err("lcIdNumber")}) return "ID number not asked for";
        ${set("lcCategory", "corporate")};
        const ok = document.getElementById("lcCompanyName").offsetParent && !document.getElementById("lcFirstName").offsetParent;
        ${set("lcCategory", "individual")}; ${set("lcIdType", "")};
        return !!ok || "corporate name fields"; })()` },
    { label: "creation: Save stays on the page", do: `(async () => {
        ${set("lcFirstName", "Richard")}; ${set("lcMiddleName", "John")}; ${set("lcSurname", "Miles")}; ${set("lcMobile", "3432435345")}; ${set("lcNearestBranch", "2")};
        document.getElementById("lcSave").click(); ${sleep(300)}; return true; })()`,
      expect: `(() => { const id = new URLSearchParams(location.search).get("id"), l = id && LOS_LEAD.store.get(id);
        if (!l) return "lead not saved";
        sessionStorage.setItem("t.cvLead", id);
        if (l.middleName !== "John" || l.branch !== "2" || l.source !== "branch" || l.status !== "active") return JSON.stringify(l);
        return LOS_LEAD.leadName(l) === "Richard John Miles" || "name"; })()` },
    { label: "Proceed opens Lead Conversion: fields as designed, no search yet", do: `(document.getElementById("lcConvert").click(), true)`, wait: ready,
      expect: `(() => {
        if (new URLSearchParams(location.search).get("lead") !== ${ID}) return "other lead";
        if (LOS_LEAD.store.active().filter((l) => l.surname === "Miles").length !== 1) return "saved twice";
        if (jQuery("#cvBranch").val() !== "2") return "branch not from Nearest Branch";
        const ids = [...document.querySelectorAll("#cvForm .los-field")].filter((f) => f.offsetParent).map((f) => f.querySelector("[name]:not([name=mobileCc]):not([name=currency])").name).join();
        const want = "appType,title,surname,firstName,middleName,gender,mobile,email,idType,idNumber,product,subProduct,scheme,amount,tenure,branch";
        if (ids !== want) return "fields: " + ids;
        if (document.getElementById("cvAppType").value !== "new" || document.getElementById("cvAppType").disabled) return "application type";
        if (document.getElementById("cvIdType").value !== "AADHAAR") return "ID type not preselected";
        const btns = [...document.querySelectorAll("#cvFooter .los-btn")].map((b) => b.id).join();
        if (btns !== "cvBack,cvSave,cvDedupe,cvSubmit") return "buttons: " + btns;
        if (!document.getElementById("cvRecords").hidden || !document.getElementById("cvCustChip").hidden || document.getElementById("cvSearchHint").hidden) return "searched before Dedupe Check";
        if (document.getElementById("cvDedupe").disabled) return "Dedupe Check disabled";
        if (document.getElementById("cvSubmitHint").textContent !== LOS.I18n.t("lcv.submitHint")) return "hint";
        return (${submitOff}) || "Submit enabled"; })()` },
    { label: "Dedupe Check with nothing verified: toast and field errors", do: `(async () => { ${check}; return true; })()`,
      expect: `(() => { const e = (id) => { const f = document.getElementById(id).closest(".los-field"); return f.classList.contains("los-field--error") ? f.querySelector(".los-field__error").textContent : ""; };
        const toast = [...document.querySelectorAll(".los-toast")].pop();
        if (!toast || !toast.textContent.includes(LOS.I18n.t("lcv.verifyBoth"))) return "toast";
        if (e("cvMobile") !== LOS.I18n.t("lcv.verifyMobile")) return "mobile: " + e("cvMobile");
        if (!e("cvIdNumber")) return "ID number not flagged";
        return (document.getElementById("cvVerdict").hidden && ${submitOff}) || "searched without verification"; })()` },
    { label: "OTP: short, wrong, then locked after 3", do: `(async () => { ${openOtp("mobile")}; return true; })()`,
      expect: `(async () => { if (!${otpOpen}) return "popup not open";
        const e = () => document.getElementById("losOtpError").textContent;
        if (!document.getElementById("losOtpMsg").textContent.includes("5345") || document.getElementById("losOtpMsg").textContent.includes("343243")) return "number not masked";
        ${enter("12")}; if (e() !== LOS.I18n.t("otp.short").replace("{n}", 6)) return "short: " + e();
        ${enter("000000")}; if (e() !== LOS.I18n.t("otp.wrong").replace("{n}", 2)) return "wrong: " + e();
        ${enter("000000")}; ${enter("000000")}; if (e() !== LOS.I18n.t("otp.locked")) return "lock: " + e();
        if (!document.getElementById("losOtpSubmit").disabled || document.getElementById("losOtpResend").disabled) return "lock state";
        document.getElementById("losOtpResend").click(); ${sleep(200)};
        return (!document.getElementById("losOtpCode").disabled && !e()) || "resend"; })()` },
    { label: "OTP: right code locks the mobile", do: `(async () => { ${enter("123456")}; ${sleep(400)}; return true; })()`,
      expect: `(() => { if (${otpOpen}) return "popup still open";
        const m = document.getElementById("cvMobile"), f = m.closest(".los-field");
        if (!m.disabled || !document.getElementById("cvMobileCc").disabled) return "not locked";
        if (!f.classList.contains("los-field--verified") || f.classList.contains("los-field--error") || !/svg/.test(getComputedStyle(m).backgroundImage)) return "no green tick";
        if (!f.textContent.includes(LOS.I18n.t("lcv.verified"))) return "no Verified tag";
        if (!/^calc\\(100%/.test(getComputedStyle(m).backgroundPosition)) return "tick over the number (phone inputs are always LTR)";
        const c = document.querySelector(".los-combo__chevron").getBoundingClientRect(), b = document.querySelector(".los-combo__toggle").getBoundingClientRect();
        if ((c.left < b.left + b.width / 2) !== (document.documentElement.dir === "rtl")) return "select arrow on the text side";
        return LOS_LEAD.verification(LOS_LEAD.store.get(${ID})).mobile || "not stored"; })()` },
    { label: "mobile alone is not enough", do: `(${set("cvIdNumber", "444433332222")}, document.getElementById("cvIdNumber").dispatchEvent(new Event("blur")), true)`,
      expect: `(async () => {
        if (!(${submitOff})) return "enabled with an unverified ID";
        if (document.getElementById("cvIdNumber").value !== "XXXX XXXX 2222") return "ID not masked";
        const off = document.querySelector('[data-cv-verify=id] .los-verify__btn');
        if (!off) return "no Verify link under ID Number";
        const gap = (id) => { const f = document.getElementById(id).closest(".los-field"); return parseFloat(getComputedStyle(f).marginBottom); };
        if (gap("cvMobile") !== gap("cvGender") || gap("cvIdNumber") !== gap("cvGender")) return "verification adds space between the rows";
        for (const v of document.querySelectorAll(".los-verify")) { const a = v.getBoundingClientRect();
          for (const l of document.querySelectorAll("#cvForm .los-field__label")) { const b = l.getBoundingClientRect();
            if (b.width && a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1) return "verification touches the label " + l.textContent; } }
        return true; })()` },
    { label: "Dedupe Check with only the ID left: says so", do: `(async () => { ${check}; return true; })()`,
      expect: `(() => { const f = document.getElementById("cvIdNumber").closest(".los-field"), m = document.getElementById("cvMobile").closest(".los-field");
        const toast = [...document.querySelectorAll(".los-toast")].pop();
        if (!toast || !toast.textContent.includes(LOS.I18n.t("lcv.verifyId"))) return "toast";
        if (m.classList.contains("los-field--error")) return "verified mobile flagged";
        if (!f.classList.contains("los-field--error") || f.querySelector(".los-field__error").textContent !== LOS.I18n.t("lcv.verifyId")) return "ID error";
        return !!f.querySelector(".los-verify__btn") || "no Verify link beside the error"; })()` },
    { label: "ID by OTP; a reload keeps both", do: `(async () => { ${openOtp("id")}; ${enter("123456")}; ${sleep(400)}; location.reload(); return true; })()`,
      wait: `${ready} && document.querySelectorAll(".los-field--verified").length === 2`,
      expect: `(${submitOff} && document.getElementById("cvIdNumber").disabled && document.getElementById("cvIdType").disabled && document.getElementById("cvIdNumber").value === "XXXX XXXX 2222") || "ID not locked"` },
    { label: "Dedupe Check finds LOS, LMS and core banking", do: `(async () => { ${check}; return true; })()`, wait: `!!document.querySelector("#cvTable .ag-row")`,
      expect: `(() => {
        if (jQuery("#cvCustChip").text() !== LOS.I18n.t("lcv.existing")) return "chip";
        const v = document.querySelector("#cvVerdict .los-verdict--warning");
        if (!v || !v.offsetParent || !v.querySelector(".los-verdict__title").textContent.trim() || !v.querySelector(".los-verdict__reason")) return "no result banner";
        if (!(v.compareDocumentPosition(document.getElementById("cvSearchPanel")) & Node.DOCUMENT_POSITION_FOLLOWING)) return "banner not above the results";
        const cif = [...document.querySelectorAll("#cvTable .ag-center-cols-container .ag-row [col-id=cif]")].map((c) => c.textContent.trim()).join();
        if (cif !== "CIF-00125,CIF-00125,CIF-00125") return "CIF: " + cif;
        if (document.querySelector("input[name=cvPick]:checked").value !== "C00125") return "LMS customer not preselected";
        if (document.getElementById("cvSubmit").disabled || !document.getElementById("cvSubmitHint").hidden) return "Submit still disabled";
        const src = [...document.querySelectorAll("#cvTable .ag-center-cols-container .ag-row [col-id=origin]")].map((c) => c.textContent.trim()).join();
        if (src !== "LOS,LMS," + LOS.I18n.t("lcv.src.CBS")) return "sources: " + src;
        return true; })()` },
    { label: "View Exposure and View Details", do: `(async () => { document.querySelectorAll("[data-cv-details]")[1].click(); ${sleep(600)}; document.getElementById("cvViewExposure").click(); ${sleep(1100)}; return true; })()`,
      expect: `(async () => { if (!document.querySelector("#cvExposureModal.show") || !/LN-2024-007216/.test(document.getElementById("cvExposureTable").textContent)) return "exposure";
        bootstrap.Modal.getInstance("#cvExposureModal").hide(); ${sleep(600)};
        document.querySelector("[data-cv-details]").click(); ${sleep(600)};
        const ok = document.querySelector("#cvDetailsModal.show") && /XXXX XXXX 2222/.test(document.getElementById("cvDetails").textContent);
        bootstrap.Modal.getInstance("#cvDetailsModal").hide(); ${sleep(600)};
        return !!ok || "details"; })()` },
    { label: "Submit after verification: required fields still checked", do: `(async () => { if (document.getElementById("cvSubmit").disabled) throw new Error("Submit still disabled"); document.getElementById("cvSubmit").click(); ${sleep(500)}; return true; })()`,
      expect: `(() => { for (const id of ["cvGender", "cvProduct", "cvSubProduct", "cvAmount", "cvTenure"]) if (!document.getElementById(id).closest(".los-field").classList.contains("los-field--error")) return id + " not flagged";
        if (document.getElementById("cvScheme").closest(".los-field").classList.contains("los-field--error")) return "Scheme flagged (optional)";
        return !document.querySelector("#cvConfirmModal.show") || "confirm shown"; })()` },
    { label: "Populate fills the customer, keeps the verified mobile, ID masked", do: `(async () => { document.getElementById("cvPopulate").click(); ${sleep(400)}; return true; })()`,
      expect: `(() => { const v = (id) => document.getElementById(id).value;
        if (v("cvGender") !== "male" || v("cvEmail") !== "richard@example.com" || v("cvIdType") !== "AADHAAR") return "not filled";
        if (v("cvIdNumber") !== "XXXX XXXX 2222") return "ID not masked: " + v("cvIdNumber");
        if (!document.getElementById("cvMobile").disabled || v("cvMobile") !== "3432435345") return "verified mobile changed";
        return !document.getElementById("cvSubmit").disabled || "check not kept"; })()` },
    { label: "a changed email makes the check due again", expect: `(async () => {
        ${set("cvEmail", "other@example.com")};
        if (!document.getElementById("cvRecords").hidden || !document.getElementById("cvVerdict").hidden || document.getElementById("cvSearchHint").hidden) return "old result kept";
        if (!(${submitOff}) || document.getElementById("cvDedupe").disabled) return "Submit / Dedupe Check state";
        ${set("cvEmail", "richard@example.com")}; ${sleep(200)};
        return !document.getElementById("cvRecords").hidden || "result not back for the checked numbers"; })()` },
    { label: "Back with edits asks; Save keeps the lead open", do: `(async () => {
        ${set("cvTitle", "mr")}; ${set("cvGender", "male")}; ${set("cvProduct", "PF")}; ${set("cvSubProduct", "UPL")}; ${set("cvScheme", "UP01")}; ${set("cvAmount", "500000")}; ${set("cvTenure", "36")};
        ${set("cvAppType", "topUp")}; document.getElementById("cvBack").click(); ${sleep(500)}; return true; })()`,
      expect: `(async () => { if (!document.querySelector("#cvCancelModal.show")) return "did not ask";
        bootstrap.Modal.getInstance("#cvCancelModal").hide(); ${sleep(500)};
        ${set("cvEmail", "richard@example.com")}; ${check}; if (document.getElementById("cvSubmit").disabled) return "Submit still disabled";
        document.getElementById("cvSave").click(); ${sleep(300)};
        const l = LOS_LEAD.store.get(${ID});
        return (l.appType === "topUp" && l.amount === 500000 && l.tenure === 36 && l.idNumber === "444433332222" && l.mobile === "3432435345" && l.status === "active") || JSON.stringify(l); })()` },
    { label: "Submit asks, Yes creates the application", do: `(async () => { document.getElementById("cvSubmit").click(); ${sleep(600)};
        if (!document.querySelector("#cvConfirmModal.show")) throw new Error("no confirm; errors: " + [...document.querySelectorAll("#cvForm .los-field--error")].map((f) => f.textContent.trim().slice(0, 60)).join(" | ") + " alert: " + document.getElementById("cvAlertBoxMsg").textContent); document.getElementById("cvConfirmYes").click(); return true; })()`,
      wait: `/inbox\\.html/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector(".los-toast")`,
      expect: `(() => { const l = LOS_LEAD.store.get(${ID});
        if (l.status !== "converted" || l.idNumber !== "444433332222") return "not converted";
        sessionStorage.setItem("t.cvApp", l.appId);
        if (l.allocatedTo !== LOS_LEAD.currentUser()) return "not allocated to the converting user";
        if (!document.querySelector(".los-toast").textContent.includes(l.appId)) return "message";
        const row = document.querySelector("#inboxTable .ag-row.is-selected");
        return (row && row.textContent.includes(l.appId)) || "new row not highlighted"; })()` },
    { label: "Basic Details shows the names and ID", go: "views/basic-info.html", do: `(location.search = "?app=" + sessionStorage.getItem("t.cvApp"), true)`,
      wait: `/app=\\d/.test(location.search) && document.readyState === "complete" && !!jQuery("#biFirstName").val()`,
      expect: `(jQuery("#biFirstName").val() === "Richard" && jQuery("#biFamilyName").val() === "Miles" && jQuery("#biIdNumber").val() === "444433332222") || "names / ID"` },
    { label: "a stored lead without an ID opens as an application", go: "views/inbox.html", do: `(() => {
        const l = LOS_LEAD.store.save({ category: "individual", appType: "new", branch: "1", title: "ms", firstName: "Asha", middleName: "Devi", surname: "Nair", gender: "female", mobileCc: "+91", mobile: "9000011122", product: "PF", subProduct: "UPL", scheme: "UP01", amount: 100000, tenure: 12 });
        location.href = "basic-info.html?app=" + LOS_LEAD.store.convert([l.id])[0].appId; return true; })()`,
      wait: `/basic-info/.test(location.pathname) && document.readyState === "complete" && !!jQuery("#biFirstName").val()`,
      expect: `jQuery("#biMiddleName").val() === "Devi" || "middle name"` },
    { label: "converted lead: read-only, no actions", go: "views/lead-conversion.html", do: `(location.search = "?lead=" + ${ID}, true)`,
      wait: `/lead=\\d/.test(location.search) && document.readyState === "complete" && !document.getElementById("cvAlert").hidden`,
      expect: `(!document.querySelector("#cvForm input:enabled, #cvForm select:enabled") && document.getElementById("cvSubmit").hidden && document.getElementById("cvSearchPanel").hidden) || "still editable"` },
    { label: "unknown lead", go: "views/lead-conversion.html?lead=99999", expect: `(document.getElementById("cvForm").hidden && !document.getElementById("cvAlert").hidden) || "not handled"` },
    { label: "corporate lead", go: "views/lead-conversion.html?lead=305", wait: ready,
      expect: `(!!document.getElementById("cvCompanyName").offsetParent && !document.getElementById("cvFirstName").offsetParent && !document.getElementById("cvGender").offsetParent) || "corporate fields"` },
    { label: "Lead List: Convert needs exactly one lead", go: "views/lead-list.html", wait: `document.querySelectorAll("#leadTable .ag-center-cols-container .ag-row").length > 2`,
      do: `(async () => { const b = [...document.querySelectorAll("#leadTable .ag-row .ag-checkbox-input")]; b[0].click(); ${sleep(200)};
        const one = !document.getElementById("llConvert").disabled; b[1].click(); ${sleep(200)};
        window.tOk = one && document.getElementById("llConvert").disabled && !document.getElementById("llReject").disabled; b[1].click(); ${sleep(200)};
        document.getElementById("llConvert").dataset.ok = window.tOk; sessionStorage.setItem("t.ok", window.tOk); document.getElementById("llConvert").click(); return true; })()`,
      wait: ready, expect: `sessionStorage.getItem("t.ok") === "true" || "Convert enabled for several leads"` }
  ]
};
