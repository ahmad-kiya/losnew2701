/* Notes Manager (SF-137): link under the Progress panel of every application
 * screen opens a modal with Notes (grid) and Add Note (form). Same store as
 * Follow Up (SF-77). App 11281 has 2 demo notes; 11264 has the 4 default ones over 3 stages
 * (one long, cut after 3 lines).
 * Run: node tests/screens.mjs tests/scenarios/notes-manager.mjs [--quick] */
const APP = "11281";
const BI = `views/basic-info.html?app=${APP}`;
const FU = `views/follow-up.html?app=${APP}`;
const CH = `views/charges.html?app=${APP}`;
const TEXT = "Customer asked to move the site visit to Friday.";
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const count = (tbl) => `jQuery("${tbl}").data("losDatatable").api.getDisplayedRowCount()`;
const firstText = (tbl) => `jQuery("${tbl}").data("losDatatable").api.getDisplayedRowAtIndex(0).data.text`;
const err = (sel) => `jQuery(${JSON.stringify(sel)}).closest(".los-field").hasClass("los-field--error")`;
const shown = `jQuery("#losNotes").hasClass("show")`;
const gridReady = `(${shown} && !!jQuery("#losNotesTable").data("losDatatable") && jQuery("#losNotesTable .ag-row").length > 0)`;
const LONG = "Customer called about the valuation of the plot and asked for the report. ".repeat(12).trim();
const noteCell = `jQuery('#losNotesTable .ag-center-cols-container .ag-row[row-index="0"] .ag-cell[col-id="text"]')`;
const openNotes = `(jQuery("[data-los-notes]").first().trigger("click"), true)`;
// The modal's own text: no raw keys, undefined or NaN, nothing wider than the screen
const clean = `(() => {
  const m = document.getElementById("losNotes"), txt = m.innerText;
  if (/\\b(nm|fu|pd|wiz)\\.[a-zA-Z]/.test(txt)) return "raw key: " + txt.match(/\\b(nm|fu|pd|wiz)\\.[a-zA-Z.]+/)[0];
  if (/\\bundefined\\b|\\bNaN\\b/.test(txt)) return "undefined / NaN in modal";
  const d = m.querySelector(".modal-dialog").getBoundingClientRect();
  if (d.right > innerWidth + 1 || d.left < -1) return "modal wider than the screen: " + Math.round(d.width);
  if (document.documentElement.scrollWidth > innerWidth + 1) return "page scrolls sideways";
  return true; })()`;

export default {
  name: "notes-manager",
  steps: [
    { label: "the link sits under the Progress panel; nothing extra is loaded until it is used", go: BI,
      expect: `(() => {
        const $b = jQuery(".los-app-summary__progress .los-app-summary__foot [data-los-notes]");
        if ($b.length !== 1) return "link " + $b.length;
        if (!$b.text().trim() || $b.text().includes("nm.")) return "label";
        if (LOS.notesManager || window.agGrid) return "loaded early";
        return true; })()` },
    { label: "opening it loads the grid and lists the 2 demo notes, newest first, on the Notes tab",
      do: `(jQuery(".los-app-summary__toggle").first().trigger("click"), ${openNotes})`,
      wait: gridReady,
      expect: `(() => {
        if (${count("#losNotesTable")} !== 2) return "rows " + ${count("#losNotesTable")};
        if (!jQuery("#losNotesTabList").hasClass("active")) return "Notes tab not first";
        if (jQuery("[data-nm-count]").text() !== "2") return "count";
        if (jQuery("#losNotesTable .ag-header-cell-text").length < 5) return "columns";
        if (!jQuery(".los-notes__app").text().includes("${APP}")) return "app no";
        return ${clean}; })()` },
    { label: "Add Note: date today and stage, read-only; Code and SubCode are lookups",
      do: `(jQuery("#losNotesTabAdd").trigger("click"), true)`,
      wait: `jQuery("#losNotesAdd").hasClass("active show")`,
      expect: `(() => {
        if (!jQuery("#losNoteDate").val() || !jQuery("#losNoteDate").prop("readOnly")) return "date";
        if (!jQuery("#losNoteStage").val() || jQuery("#losNoteStage").val() === "—") return "stage";
        if (jQuery("#losNotesForm .los-field__search").length !== 2) return "lookups";
        if (jQuery("#losNotesForm button[type=submit]").length !== 1 || jQuery("[data-nm-cancel]").length !== 1) return "buttons";
        return ${clean}; })()` },
    { label: "Save with nothing entered shows the required errors and adds nothing",
      do: `(jQuery("#losNotesForm").trigger("submit"), true)`,
      expect: `(${err("#losNoteCode")} && ${err("#losNoteSub")} && ${err("#losNoteText")} && jQuery("[data-nm-count]").text() === "2") || "errors"` },
    { label: "the lookup opens above the Notes modal",
      do: `(jQuery("#losNoteCode").closest(".los-field").find(".los-field__search").trigger("click"), true)`,
      wait: `jQuery("#losLookup").hasClass("show") && jQuery(".los-lookup__backdrop").length > 0`,
      expect: `(() => {
        const z = (el) => +getComputedStyle(el).zIndex;
        if (!jQuery("#losLookup").hasClass("los-lookup--stacked")) return "not stacked";
        if (!(z(document.getElementById("losLookup")) > z(document.getElementById("losNotes")))) return "z-index";
        if (!(z(jQuery(".los-lookup__backdrop")[0]) > z(document.getElementById("losNotes")))) return "backdrop under";
        return true; })()` },
    { label: "picking Comment fills Note Code and leaves the Notes modal open",
      do: `(jQuery("#losLookupList .los-lookup__item").first().trigger("click"), true)`,
      wait: `!jQuery("#losLookup").hasClass("show") && !jQuery(".los-lookup__backdrop").length`,
      expect: `(jQuery("#losNoteCode").val() === "comment" && ${shown} && document.body.classList.contains("modal-open") && !${err("#losNoteCode")}) || "pick"` },
    { label: "Save adds the note on top of the list and returns to Notes",
      do: `(${setVal("#losNoteSub", "external")}, ${setVal("#losNoteText", TEXT)}, jQuery("#losNotesForm").trigger("submit"), true)`,
      wait: `jQuery("#losNotesList").hasClass("active show") && ${count("#losNotesTable")} === 3`,
      expect: `(() => {
        if (${firstText("#losNotesTable")} !== ${JSON.stringify(TEXT)}) return "first row " + ${firstText("#losNotesTable")};
        if (jQuery("[data-nm-count]").text() !== "3") return "count";
        if (jQuery("#losNoteText").val() || jQuery("#losNoteCode").val()) return "form not cleared";
        const row = jQuery("#losNotesTable").data("losDatatable").api.getDisplayedRowAtIndex(0).data;
        if (row.type !== "comment" || row.sub !== "external" || !row.user || !row.stage) return "row " + JSON.stringify(row);
        return ${clean}; })()` },
    { label: "Cancel clears the form and goes back to Notes",
      do: `(jQuery("#losNotesTabAdd").trigger("click"), ${setVal("#losNoteText", "draft")}, jQuery("[data-nm-cancel]").trigger("click"), true)`,
      wait: `jQuery("#losNotesList").hasClass("active show")`,
      expect: `(jQuery("#losNoteText").val() === "" && ${count("#losNotesTable")} === 3) || "cancel"` },
    { label: "the Follow Up screen lists the note added in Notes Manager", go: FU,
      expect: `(${count("#fuNoteTable")} === 3 && ${firstText("#fuNoteTable")} === ${JSON.stringify(TEXT)}) || "follow up " + ${count("#fuNoteTable")}` },
    { label: "a note added on Follow Up shows in Notes Manager there too",
      do: `(${setVal("#fuN_type", "note")}, ${setVal("#fuN_sub", "internal")}, ${setVal("#fuN_text", "Added on Follow Up")}, jQuery("#fuNoteForm [data-subform-add]").trigger("click"), ${openNotes})`,
      wait: `${gridReady} && ${count("#losNotesTable")} === 4`,
      expect: `(${firstText("#losNotesTable")} === "Added on Follow Up" && ${count("#fuNoteTable")} === 4) || "shared"` },
    { label: "a note saved in the modal on Follow Up refreshes the page's list",
      do: `(jQuery("#losNotesTabAdd").trigger("click"), ${setVal("#losNoteCode", "note")}, ${setVal("#losNoteSub", "internal")}, ${setVal("#losNoteText", "From the modal")}, jQuery("#losNotesForm").trigger("submit"), true)`,
      wait: `${count("#fuNoteTable")} === 5`,
      expect: `(${firstText("#fuNoteTable")} === "From the modal") || "page list"` },
    { label: "Charges (another screen, no lookup on the page) opens it the same way", go: CH,
      do: openNotes,
      wait: `${gridReady} && ${count("#losNotesTable")} === 5`,
      expect: `(jQuery("#losNotesForm .los-field__search").length === 2) ? ${clean} : "lookups on Charges"` },
    { label: "Note is the widest column; Processing Stage is highlighted",
      expect: `(() => {
        const w = (id) => jQuery('#losNotesTable .ag-header-cell[col-id="' + id + '"]').outerWidth();
        const min = innerWidth < 576 ? 230 : 340;
        if (!(w("text") >= min)) return "note width " + w("text");
        if (["type", "date", "user", "stage"].some((id) => w(id) >= w("text"))) return "note not widest";
        if (!jQuery('#losNotesTable .ag-header-cell[col-id="stage"]').hasClass("is-highlight")) return "stage header";
        const $c = jQuery('#losNotesTable .ag-cell[col-id="stage"]');
        if (!$c.length || $c.not(".is-highlight").length) return "stage cells";
        if (getComputedStyle($c[0]).backgroundColor === getComputedStyle(jQuery('#losNotesTable .ag-cell[col-id="user"]')[0]).backgroundColor) return "no tint";
        return true; })()` },
    { label: "a short note shows in full with no popover on hover",
      do: `(${noteCell}.find(".los-dt__clamp")[0].dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body })), true)`,
      expect: `(${noteCell}.find(".los-dt__clamp").length === 1 && !jQuery(".los-dt-popover").length) || "short note popover"` },
    { label: "a long note is cut after 3 lines and shows in full in a popover on hover",
      do: `(jQuery("#losNotesTabAdd").trigger("click"), ${setVal("#losNoteCode", "note")}, ${setVal("#losNoteSub", "internal")}, ${setVal("#losNoteText", LONG)}, jQuery("#losNotesForm").trigger("submit"), true)`,
      wait: `jQuery("#losNotesList").hasClass("active show") && ${count("#losNotesTable")} === 6 && ${noteCell}.text().startsWith("Customer called")`,
      expect: `(() => {
        const el = ${noteCell}.find(".los-dt__clamp")[0];
        const lh = parseFloat(getComputedStyle(el).lineHeight);
        if (!(el.scrollHeight > el.clientHeight + 1)) return "not cut";
        if (el.clientHeight > lh * 3 + 20) return "taller than 3 lines: " + el.clientHeight;
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
        const $p = jQuery(".los-dt-popover");
        if ($p.length !== 1) return "popover " + $p.length;
        if ($p.find(".popover-body").text().trim() !== ${JSON.stringify(LONG)}) return "popover text";
        const r = $p[0].getBoundingClientRect();
        if (r.left < 0 || r.right > innerWidth + 1) return "popover off screen";
        if (+getComputedStyle($p[0]).zIndex <= +getComputedStyle(document.getElementById("losNotes")).zIndex) return "popover under modal";
        el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
        if (jQuery(".los-dt-popover").length) return "popover stays";
        return ${clean}; })()` },
    { label: "closing the modal leaves no popover behind",
      do: `(${noteCell}.find(".los-dt__clamp")[0].dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body })), bootstrap.Modal.getInstance(document.getElementById("losNotes")).hide(), true)`,
      wait: `!jQuery("#losNotes").hasClass("show")`,
      expect: `!jQuery(".los-dt-popover").length || "popover left"` },
    { label: "an application without its own notes opens with 4 default notes over 3 stages; the long one is cut and shows in a popover",
      go: "views/basic-info.html?app=11264",
      do: `(jQuery(".los-app-summary__toggle").first().trigger("click"), ${openNotes})`,
      wait: `${gridReady} && ${count("#losNotesTable")} === 4`,
      expect: `(() => {
        if (jQuery("[data-nm-count]").text() !== "4") return "count";
        const api = jQuery("#losNotesTable").data("losDatatable").api, stages = new Set();
        api.forEachNode((n) => stages.add(n.data.stage));
        if (stages.size < 3) return "stages " + [...stages];
        if (jQuery('#losNotesTable .ag-cell[col-id="sr"], #losNotesTable .ag-header-cell[col-id="sr"]').length) return "No column still shown";
        if (api.getAllDisplayedColumns()[0].getColId() !== "date") return "first column not Date";
        if (jQuery("[data-los-notes]").first().text().trim() !== LOS.I18n.t("nm.title")) return "button text";
        if (!jQuery("#losNotesTitle").text().includes(LOS.I18n.t("nm.title"))) return "modal title";
        const el = [...document.querySelectorAll('#losNotesTable .ag-cell[col-id="text"] .los-dt__clamp')].find((c) => c.textContent.startsWith("Customer called"));
        if (!el) return "no long note";
        if (!(el.scrollHeight > el.clientHeight + 1)) return "long note not cut";
        // Exactly 3 lines visible: no part of a 4th line under the "…"
        const lh = parseFloat(getComputedStyle(el).lineHeight);
        if (Math.abs(el.clientHeight - lh * 3) > 1.5) return "visible height " + el.clientHeight + " for 3 lines of " + lh;
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, relatedTarget: document.body }));
        if (jQuery(".los-dt-popover").length !== 1) return "popover";
        el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
        return ${clean}; })()` }
  ]
};
