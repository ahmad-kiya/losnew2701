/* Asset Details (SF-74 collateral by type, SF-75 coverage + LTV feed, SF-76
 * Collateral Search) and Follow Up (SF-77 notes + tasks), section flow (SF-78).
 * App 11281: Home Loan, house 820,000 (ratio 132.26%, min 130%).
 * App 11226: used Hilux, ratio 111.54% < 115% (warning). App 11264: Credit
 * Assessment, Ashok Leyland + warehouse share → LTV from the collateral.
 * Run: node tests/screens.mjs tests/scenarios/asset-followup.mjs [--quick] */
const AD = "views/asset-details.html?app=11281";
const FU = "views/follow-up.html?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const fill = (pre, o) => "(" + Object.entries(o).map(([k, v]) => setVal(`#${pre}_${k}`, v)).join(", ") + ", true)";
const count = (tbl) => `jQuery("${tbl}").data("losDatatable").api.getDisplayedRowCount()`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const errText = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").find(".los-field__error").text()`;
const hidden = (name) => `jQuery('#adAssetForm [data-field="${name}"]').prop("hidden")`;
const pad = `((n) => String(n).padStart(2, "0"))`;
const isoIn = (days) => `((d) => d.getFullYear() + "-" + ${pad}(d.getMonth() + 1) + "-" + ${pad}(d.getDate()))(new Date(Date.now() + ${days} * 864e5))`;
const search = (o) => `(${setVal("#adS_type", o.type)}, ${setVal("#adS_idType", o.idType || "")}, ${setVal("#adS_id", o.id || "")}, jQuery("#adSearchGo").trigger("click"), true)`;

export default {
  name: "asset-followup",
  steps: [
    /* --------------------------------------------------------- Asset Details */
    { label: "Asset Details opens with the house and a coverage that meets the 130% minimum", go: AD,
      expect: `(() => {
        if (${count("#adAssetTable")} !== 1) return "rows " + ${count("#adAssetTable")};
        if (jQuery("#adCoverAlert .los-alert--success").length !== 1) return "alert";
        if (!["asset-details.html", "follow-up.html"].every((h) => jQuery('.los-app-nav a[href^="' + h + '"]').length && !jQuery('.los-app-nav a[href^="' + h + '"]').is("[data-los-soon]"))) return "menu";
        return true; })()` },
    { label: "the form follows the Collateral Type",
      do: `(${setVal("#adAsset_type", "vehicle")}, true)`,
      expect: `(!${hidden("chassis")} && ${hidden("titleNo")} && ${hidden("billRef")} && !${hidden("valuer")} && jQuery("#adAsset_subType option").length === 5
        && jQuery("#adAsset_titleNo").prop("disabled")) || "vehicle fields"` },
    { label: "a used vehicle needs a valuation",
      do: `(${fill("adAsset", { subType: "passenger", charge: "others", value: "30000", coverage: "100", make: "Toyota", model: "Vitz", year: "2018", chassis: "KSP130-0011", condition: "used" })},
        jQuery("#adAssetForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${err("#adAsset_valuer")} && ${count("#adAssetTable")} === 1) || "valuation"` },
    { label: "Real Estate shows the property fields and the region's land types",
      do: `(${setVal("#adAsset_type", "realEstate")}, true)`,
      expect: `(!${hidden("titleNo")} && ${hidden("chassis")} && jQuery("#adAsset_landType option").length === 4 && jQuery("#adAsset_town option").length > 2) || "real estate"` },
    /* --------------------------------------------------- Collateral Search */
    { label: "Collateral Search: nothing found shows the BRD message",
      do: `(jQuery("#adSearchBtn").trigger("click"), ${search({ type: "vehicle", id: "NO-SUCH-1" })})`,
      expect: `jQuery("#adSearchResults").text().includes(${t("ast.search.none")}) || "none"` },
    { label: "a fully used collateral (PPSR, 100%) is refused",
      do: search({ type: "vehicle", idType: "registry", id: "CERSAI-2024-003391" }),
      wait: `jQuery("[data-ad-pick]").length === 1`,
      expect: `(jQuery("[data-ad-pick=0]").trigger("click"), jQuery("#adSearchResults").text().includes(${t("ast.err.fullyUsed")}) && jQuery("#adAsset_chassis").val() !== "NZE161-7120934") || "fully used"` },
    { label: "the Ashok Leyland (40% used) fills the form with the 60% left",
      do: `(${search({ type: "vehicle", id: "FS1ELKA-11520" })}, jQuery("[data-ad-pick=0]").trigger("click"), true)`,
      expect: `(() => {
        if (jQuery("#adAsset_chassis").val() !== "FS1ELKA-11520" || jQuery("#adAsset_make").val() !== "Ashok Leyland") return "fields " + jQuery("#adAsset_chassis").val();
        if (Number(jQuery("#adAsset_coverage").val()) !== 60 || ${hidden("used")} || jQuery("#adAsset_cover").val() !== "otherAccounts") return "coverage";
        return true; })()` },
    { label: "more than the share left is refused",
      do: `(${setVal("#adAsset_coverage", "70")}, jQuery("#adAssetForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${err("#adAsset_coverage")} && ${errText("#adAsset_coverage")} === ${t("ast.err.overUsed")}) || "over used"` },
    { label: "added at 60%",
      do: `(${setVal("#adAsset_coverage", "60")}, jQuery("#adAssetForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${count("#adAssetTable")} === 2) || "added"` },
    { label: "Mark Completed saves the collateral and completes the section",
      do: `(jQuery(".los-card__footer [data-flow=complete]").trigger("click"), true)`,
      wait: `LOS_ASSET.store.get("11281")`,
      expect: `(LOS_ASSET.store.get("11281").assets.length === 2 && LOS_PROGRESS.isDone("11281", "asset", "all")) || "completed"` },
    { label: "the Summary reads the saved collateral", go: "views/app-summary.html?app=11281",
      expect: `(LOS_APP.summary(LOS_APP.get("11281")).collateral.length === 2 && jQuery("main").text().includes(${t("ast.type.vehicle")})) || "summary"` },
    { label: "11226: coverage below the 115% minimum shows a warning", go: "views/asset-details.html?app=11226",
      expect: `(jQuery("#adCoverAlert .los-alert--warning").length === 1) || "warning"` },
    { label: "Credit Assessment collateral comes from Asset Details (11264)", go: "views/app-stage.html?stage=creditAssessment&app=11264",
      expect: `(LOS_APP.summary(LOS_APP.get("11264")).collateral.reduce((n, c) => n + (c.amount || 0), 0) === 44400000) || "collateral"` },
    /* ------------------------------------------------------------ Follow Up */
    { label: "the floating Comments action opens Follow Up", go: AD,
      do: `(jQuery('[data-los-app-action="comments"]').trigger("click"), true)`,
      wait: `location.pathname.endsWith("follow-up.html") && window.jQuery && !!jQuery("#fuNoteTable").data("losDatatable")`,
      expect: `location.search.includes("app=11281") || "comments action"` },
    { label: "Follow Up shows the notes, tasks and an overdue task", go: FU,
      expect: `(() => {
        if (${count("#fuNoteTable")} !== 2 || ${count("#fuTaskTable")} !== 3) return "rows";
        if (!jQuery("#fuTaskTable").text().includes(${t("fu.overdue")})) return "overdue marker";
        if (jQuery("#fuN_stage").val() !== ${t("appStage.preliminary")}) return "stage";
        return true; })()` },
    { label: "an empty note is refused",
      do: `(jQuery("#fuNoteForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${err("#fuN_text")} && ${count("#fuNoteTable")} === 2) || "empty note"` },
    { label: "a note is added with stage and user, and kept at once",
      do: `(${fill("fuN", { type: "comment", sub: "internal", text: "Ashok Leyland CERSAI search requested." })}, jQuery("#fuNoteForm [data-subform-add]").trigger("click"), true)`,
      expect: `(() => { const r = LOS_FOLLOWUP.store.get("11281"); const n = r && r.notes[r.notes.length - 1];
        if (!n || n.text !== "Ashok Leyland CERSAI search requested." || n.stage !== "preliminary" || !n.user) return "stored " + JSON.stringify(n);
        if (${count("#fuNoteTable")} !== 3 || jQuery("#fuN_text").val() !== "") return "table";
        return true; })()` },
    { label: "a new open task cannot be due in the past",
      do: `(${fill("fuTask", { action: "call", assignee: "Kavya Raj", status: "open" })}, ${setVal("#fuTask_due", "2020-01-01")}, jQuery("#fuTaskForm [data-subform-add]").trigger("click"), true)`,
      expect: `(${err("#fuTask_due")} && ${errText("#fuTask_due")} === ${t("fu.err.pastDue")}) || "past due"` },
    { label: "a task is added and saved",
      do: `(jQuery("#fuTask_due").val(${isoIn(5)}).trigger("change"), jQuery("#fuTaskForm [data-subform-add]").trigger("click"), jQuery("#fuSave").trigger("click"), true)`,
      expect: `(${count("#fuTaskTable")} === 4 && LOS_FOLLOWUP.store.get("11281").tasks.length === 4 && LOS_FOLLOWUP.store.get("11281").notes.length === 3) || "task"` },
    { label: "Previous goes back to Asset Details",
      do: `(jQuery(".los-card__footer [data-flow=prev]").trigger("click"), true)`,
      wait: `location.pathname.endsWith("asset-details.html")`,
      expect: "true" }
  ]
};
