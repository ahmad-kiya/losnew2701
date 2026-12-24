/* Documentation — Document Checklist (SF-79), upload form (SF-80), checklist
 * rules (SF-81), Mark Completed and feeds (SF-82), demo data (SF-83).
 * App 11281: Home Loan at Preliminary, Priya Nair + co-applicant Arun Nair:
 * 12 checklist rows, Arun's bank statement (mandatory) pending.
 * App 11226: expired driving licence, insurance at its expiry alert date.
 * Run: node tests/screens.mjs tests/scenarios/documentation.mjs [--quick] */
const DC = "views/documentation.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const count = `jQuery("#dcGrid").data("losDatatable").api.getDisplayedRowCount()`;
const err = (name) => `jQuery("#dcU_${name}").closest(".los-field").hasClass("los-field--error")`;
const errText = (name) => `jQuery("#dcU_${name}").closest(".los-field").find(".los-field__error").text()`;
const act = (a, key) => `jQuery('#dcGrid [data-dc-act="${a}"][data-key="${key}"]').trigger("click")`;
const save = `jQuery("#dcUploadSave").trigger("click")`;
const open = `jQuery("#dcUploadModal").hasClass("show")`;
const rowOf = (key) => `LOS_DOCS.checklist(LOS_APP.docContext(LOS_APP.get("11281")), LOS_DOCS.store.get("11281") ? LOS_DOCS.store.get("11281").uploads : LOS_APP.docs(LOS_APP.get("11281")).uploads).find((r) => r.key === "${key}")`;
const file = (name, type) => `(() => { const d = new DataTransfer(); d.items.add(new File(["%PDF-1.4 sample"], "${name}", { type: "${type}" }));
  const i = document.getElementById("dcU_file"); i.files = d.files; jQuery(i).trigger("change"); return true; })()`;
const isoIn = (days) => `((d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"))(new Date(Date.now() + ${days} * 864e5))`;

export default {
  name: "documentation",
  steps: [
    { label: "the checklist lists every customer's documents up to Preliminary", go: DC,
      expect: `(() => {
        if (${count} !== 12) return "rows " + ${count};
        if (!jQuery("#dcGrid").text().includes(${t("doc.type.titleDeed")})) return "title deed";
        const a = jQuery('.los-app-nav a[href^="documentation.html"]');
        if (!a.length || a.is("[data-los-soon]")) return "menu";
        return true; })()` },
    { label: "the customer filter narrows the list",
      do: `(${setVal("#dcFilter", "1")}, true)`,
      expect: `(${count} === 5 && (${setVal("#dcFilter", "")}, ${count} === 12)) || "filter"` },
    { label: "Mark Completed is refused while Arun's bank statement is pending",
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      expect: `(!LOS_PROGRESS.isDone("11281", "documentation", "all")) || "completed"` },
    { label: "Upload on a row fixes the customer and document; no file is refused",
      do: `(${act("upload", "bankStatement#1")}, true)`,
      wait: open,
      expect: `(jQuery("#dcU_doc").val() === "bankStatement" && jQuery("#dcU_cust").val() === "1" && jQuery("#dcU_doc").prop("disabled")
        && (${save}, ${err("file")})) || "fixed / file"` },
    { label: "Defer without remarks is refused",
      do: `(${setVal("#dcU_deferStage", "verification")}, ${save}, true)`,
      expect: `(${err("remarks")} && ${errText("remarks")} === ${t("doc.err.deferRemarks")} && !${err("file")}) || "remarks"` },
    { label: "Deferred to Verification with remarks",
      do: `(${setVal("#dcU_remarks", "Bank will issue the statement next week")}, ${save}, true)`,
      wait: `!document.querySelector(".modal.show, .modal-backdrop")`,
      expect: `(${rowOf("bankStatement#1")}.status === "deferred" && jQuery("#dcGrid").text().includes(${t("doc.status.deferred")})) || "deferred"` },
    { label: "Mark Completed now passes (deferred is allowed)",
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_PROGRESS.isDone("11281", "documentation", "all")`,
      expect: "true" },
    { label: "Add New Document: a wrong file type is refused",
      do: `(jQuery("#dcAddBtn").trigger("click"), true)`,
      wait: open,
      expect: `(!jQuery("#dcU_doc").prop("disabled") && ${file("passport.docx", "application/octet-stream")} && ${err("file")} && ${errText("file")} === ${t("doc.err.fileType")}) || "file type"` },
    { label: "a past expiry date is refused",
      do: `(${setVal("#dcU_custType", "primary")}, ${setVal("#dcU_cust", "0")}, ${setVal("#dcU_group", "identity")}, ${setVal("#dcU_doc", "passport")},
        ${file("passport.pdf", "application/pdf")}, ${setVal("#dcU_number", "Z1234567")}, ${setVal("#dcU_expiry", "2020-01-01")}, ${save}, true)`,
      expect: `(${err("expiry")} && ${errText("expiry")} === ${t("doc.err.expired")}) || "expired"` },
    { label: "the passport is added as an extra row, with OSV and the file kept",
      do: `(jQuery("#dcU_expiry").val(${isoIn(900)}).trigger("change"), jQuery("#dcU_osv").prop("checked", true), true)`,
      wait: `(() => { const s = document.getElementById("dcU_file"); return !!(s && s.files.length); })()`,
      expect: `(() => { ${save}; return true; })()` },
    { label: "the new row is uploaded, pending verification",
      wait: `${count} === 13 && !document.querySelector(".modal.show, .modal-backdrop")`,
      expect: `(() => { const r = LOS_DOCS.store.get("11281").uploads.find((u) => u.doc === "passport");
        if (!r || r.osv !== "yes" || r.number !== "Z1234567" || r.verification !== "pending" || !r.file || r.file.name !== "passport.pdf") return "stored " + JSON.stringify(r);
        if (!r.file.data) return "file data";
        return true; })()` },
    { label: "View shows the details and a preview; Download is enabled",
      do: `(jQuery('#dcGrid [data-dc-act="view"]').filter((i, b) => /^u[0-9]+$/.test(b.getAttribute("data-key"))).first().trigger("click"), true)`,
      wait: `jQuery("#dcViewModal").hasClass("show")`,
      expect: `(jQuery("#dcViewBody iframe, #dcViewBody img").length === 1 && !jQuery("#dcViewDownload").prop("disabled") && jQuery("#dcViewBody").text().includes("Z1234567")) || "view"` },
    { label: "a seeded document shows the sample note, no download",
      do: `(bootstrap.Modal.getInstance("#dcViewModal").hide(), ${act("view", "pan#0")}, true)`,
      wait: `jQuery("#dcViewBody [data-dc-sample]").length === 1`,
      expect: `jQuery("#dcViewDownload").prop("disabled") || "download"` },
    { label: "Delete removes the extra document",
      do: `(bootstrap.Modal.getInstance("#dcViewModal").hide(), jQuery('#dcGrid [data-dc-act="delete"]').filter((i, b) => /^u[0-9]+$/.test(b.getAttribute("data-key"))).first().trigger("click"), true)`,
      wait: `jQuery("#finDeleteModal").hasClass("show")`,
      expect: `(jQuery("#finDeleteYes").trigger("click"), true)` },
    { label: "back to 12 rows",
      wait: `${count} === 12`,
      expect: `!LOS_DOCS.store.get("11281").uploads.some((u) => u.doc === "passport") || "deleted"` },
    { label: "a re-upload checks the checklist's mandatory number",
      do: `(${act("upload", "titleDeed#app")}, true)`,
      wait: open,
      expect: `(${setVal("#dcU_number", "")}, ${save}, ${err("number")} && !${err("file")}) || "number"` },
    { label: "11226: expired licence and expiring insurance are flagged", go: "views/documentation.html?app=11226",
      expect: `(jQuery("#dcGrid [data-dc-flag=expired]").length === 1 && jQuery("#dcGrid [data-dc-flag=expiring]").length === 1 && jQuery("#dcFlags .los-alert--warning").length === 1
        && jQuery("#dcGrid").text().includes(${t("doc.ver.verified")})) || "flags"` },
    { label: "Data Verification opens Documentation", go: "views/app-stage.html?stage=verification&app=11257",
      expect: `(!!document.querySelector('#stVerDvBody a[href^="documentation.html?app=11257"]:not([data-los-soon])')) || "dv link"` },
    { label: "Previous from Documentation goes to Follow Up", go: DC,
      do: `(jQuery(".los-card__footer [data-flow=prev]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("follow-up.html")`,
      expect: "true" }
  ]
};
