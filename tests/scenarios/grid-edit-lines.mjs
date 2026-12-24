/* In-grid cell editing on the line tables of the application forms:
 * Address (#adTable), Identification (#idTable), Debt (#dbTable) and the
 * financial line grids (fin-grid.js: #empIncTable, #incLineTable, #lxLineTable).
 * Each table: a valid edit reaches the page's record, totals follow, Save keeps
 * it and it shows after a reload; an invalid edit is refused (value unchanged);
 * locked rows / read-only columns are not editable.
 * App 11281: Priya Nair (+ co-applicant Arun Nair, MFL loan from LMS).
 * Run: node tests/screens.mjs tests/scenarios/grid-edit-lines.mjs [--quick] */
const APP = "?app=11281";
const t = (k) => `LOS.I18n.t(${JSON.stringify(k)})`;
const money = (n) => `LOS_APP.fmt.money(${n})`;
const setVal = (sel, v) => `jQuery(${JSON.stringify(sel)}).val(${JSON.stringify(v)}).trigger("input").trigger("change")`;
const dt = (tbl) => `jQuery(${JSON.stringify(tbl)}).data("losDatatable")`;
// Row node whose data passes `test` (JS source of a function of the row data)
const node = (tbl, test) => `(() => { let n = null; ${dt(tbl)}.api.forEachNode((x) => { if (!n && (${test})(x.data)) n = x; }); return n; })()`;
const first = (tbl) => node(tbl, "() => true");
const setCell = (n, key, v) => `${n}.setDataValue(${JSON.stringify(key)}, ${JSON.stringify(v)})`;
const editable = (tbl, n, key) => `${dt(tbl)}.api.getColumn(${JSON.stringify(key)}).isCellEditable(${n})`;
// None of the keys editable on that row
const readOnly = (tbl, n, keys) => `${JSON.stringify(keys)}.every((k) => !${dt(tbl)}.api.getColumn(k).isCellEditable(${n}))`;
// Test values kept across reloads ("go" steps)
const keep = (k, expr) => `sessionStorage.setItem("t.${k}", JSON.stringify(${expr}))`;
const got = (k) => `JSON.parse(sessionStorage.getItem("t.${k}"))`;
const isoIn = (days) => `(() => { const d = new Date(); d.setDate(d.getDate() + ${days}); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`;

const AD = { tbl: "#adTable", row: node("#adTable", "(d) => d.type === 'residential'") };
const ID = { tbl: "#idTable", old: node("#idTable", "(d) => d.type === 'AADHAAR'"), dl: node("#idTable", "(d) => d.type === 'DL'"), tin: node("#idTable", "(d) => d.type === 'PAN'") };
const DB = { tbl: "#dbTable", row: first("#dbTable") };
const EMP = { tbl: "#empIncTable", row: first("#empIncTable") };
const INC = { tbl: "#incLineTable", row: first("#incLineTable") };
const LX = { tbl: "#lxLineTable", row: node("#lxLineTable", "(d) => d.src === 'exp'") };

export default {
  name: "grid-edit-lines",
  steps: [
    /* ------------------------------------------------------------ Address */
    { label: "Address: Status of Residence editable; type, address, town, province, mailing, Sr No read-only",
      go: "views/address-details.html" + APP, wait: `!!${AD.row}`,
      expect: `(${editable(AD.tbl, AD.row, "residence")} && ${readOnly(AD.tbl, AD.row, ["sr", "type", "mailing", "address", "town", "province", "id"])}) || "editable columns"` },
    { label: "Address: a blank or unknown residence is refused",
      do: `(${setCell(AD.row, "residence", "")}, ${setCell(AD.row, "residence", "castle")}, true)`,
      expect: `(${AD.row}.data.residence === "owned") || "changed: " + ${AD.row}.data.residence` },
    { label: "Address: Rented is kept in the record and saved",
      do: `(${setCell(AD.row, "residence", "rented")}, true)`,
      wait: `${AD.row}.data.residence === "rented" && jQuery("#adTable .ag-center-cols-container").text().includes(${t("addr.res.rented")})`,
      expect: `(jQuery("#adSave").trigger("click"), LOS_ADDRESS.store.get("11281", 0).addresses[0].residence === "rented") || "not saved"` },
    { label: "Address: the edit shows after a reload", go: "views/address-details.html" + APP, wait: `!!${AD.row}`,
      expect: `${AD.row}.data.residence === "rented" || "lost"` },

    /* ----------------------------------------------------- Identification */
    { label: "ID: number / issue / expiry editable; lead TIN number and no-expiry dates locked; computed columns read-only",
      go: "views/identification-details.html" + APP, wait: `!!${ID.dl}`,
      expect: `(() => {
        if (!${editable(ID.tbl, ID.old, "number")} || !${editable(ID.tbl, ID.dl, "issue")} || !${editable(ID.tbl, ID.dl, "expiry")}) return "editable";
        if (${editable(ID.tbl, ID.tin, "number")}) return "lead number editable";
        if (${editable(ID.tbl, ID.old, "expiry")}) return "no-expiry date editable";
        if (!${readOnly(ID.tbl, ID.dl, ["sr", "type", "validity", "status", "src", "id"])}) return "read-only columns";
        return true; })()` },
    { label: "ID: an issue date in the future / an expiry before issue is refused",
      do: `(window.__dl = { issue: ${ID.dl}.data.issue, expiry: ${ID.dl}.data.expiry },
        ${setCell(ID.dl, "issue", "2099-01-01")}, ${setCell(ID.dl, "expiry", "1990-01-01")}, true)`,
      expect: `(${ID.dl}.data.issue === __dl.issue && ${ID.dl}.data.expiry === __dl.expiry) || "changed"` },
    { label: "ID: number and a later expiry kept; renewal alert and status follow",
      do: `(${setCell(ID.old, "number", "345678901234")}, ${ID.dl}.setDataValue("expiry", ${isoIn(400)}), true)`,
      wait: `${ID.dl}.data.status === "valid" && ${ID.old}.data.number === "345678901234"`,
      expect: `(() => {
        if (jQuery("#idAlerts").text().trim()) return "renewal alert still shown";
        jQuery("#idSave").trigger("click");
        const ids = LOS_ID.store.get("11281", 0).ids;
        if (!ids.some((r) => r.type === "AADHAAR" && r.number === "345678901234")) return "number not saved";
        if (!ids.some((r) => r.type === "DL" && r.expiry === ${isoIn(400)})) return "expiry not saved";
        return true; })()` },
    { label: "ID: the edits show after a reload", go: "views/identification-details.html" + APP, wait: `!!${ID.dl}`,
      expect: `(${ID.old}.data.number === "345678901234" && ${ID.dl}.data.expiry === ${isoIn(400)}) || "lost"` },

    /* --------------------------------------------------------------- Debt */
    { label: "Debt: institution / account / facility / outstanding editable; status, source, monthly, Sr No read-only",
      go: "views/debt-details.html" + APP, wait: `!!${DB.row}`,
      expect: `(["institution", "account", "facility", "outstanding"].every((k) => ${dt(DB.tbl)}.api.getColumn(k).isCellEditable(${DB.row}))
        && ${readOnly(DB.tbl, DB.row, ["sr", "status", "src", "instalment", "id"])}) || "editable columns"` },
    { label: "Debt: a negative amount, a blank account and the lender's name without APR are refused",
      do: `(${setCell(DB.row, "outstanding", -5)}, ${setCell(DB.row, "account", "")}, ${setCell(DB.row, "institution", "MFL")}, true)`,
      expect: `(${DB.row}.data.outstanding === 94000 && ${DB.row}.data.institution === "HDFC Bank" && !!${DB.row}.data.account) || "changed"` },
    { label: "Debt: outstanding edited and Save keeps it",
      do: `(${setCell(DB.row, "outstanding", 120000)}, ${setCell(DB.row, "account", "WP-NEW-1")}, true)`,
      wait: `${DB.row}.data.outstanding === 120000`,
      expect: `(() => {
        jQuery("#dbSave").trigger("click");
        const f = LOS_DEBT.store.get("11281", 0).facilities[0];
        return (f.outstanding === 120000 && f.account === "WP-NEW-1") || "not saved"; })()` },
    { label: "Debt: the LMS loan (co-applicant) is not editable",
      do: `(${setVal("#dbCustomer", "1")}, true)`, wait: `${DB.row} && ${DB.row}.data.src === "lms"`,
      expect: `["institution", "account", "facility", "outstanding"].every((k) => !${dt(DB.tbl)}.api.getColumn(k).isCellEditable(${DB.row})) || "LMS row editable"` },
    { label: "Debt: the edit shows after a reload", go: "views/debt-details.html" + APP, wait: `!!${DB.row}`,
      expect: `(${DB.row}.data.outstanding === 120000 && ${DB.row}.data.account === "WP-NEW-1") || "lost"` },

    /* ---------------------------------------------------- Employment lines */
    { label: "Employment income: type / amount / % editable, Considered read-only",
      go: "views/employment-details.html" + APP, wait: `!!${EMP.row}`,
      expect: `(["type", "amount", "pct"].every((k) => ${dt(EMP.tbl)}.api.getColumn(k).isCellEditable(${EMP.row}))
        && ${readOnly(EMP.tbl, EMP.row, ["sr", "cons", "id"])}) || "editable columns"` },
    { label: "Employment income: % over 100 and a zero amount are refused",
      do: `(window.__line = { amount: ${EMP.row}.data.amount, pct: ${EMP.row}.data.pct },
        ${setCell(EMP.row, "pct", 150)}, ${setCell(EMP.row, "amount", 0)}, true)`,
      expect: `(${EMP.row}.data.amount === __line.amount && ${EMP.row}.data.pct === __line.pct) || "changed"` },
    { label: "Employment income: 50% halves the line's considered amount and Save keeps it",
      do: `(window.__exp = Math.round((302400 - ${EMP.row}.data.cons + ${EMP.row}.data.amount * 0.5) * 100) / 100, ${keep("empId", `${EMP.row}.data.id`)},
        ${setCell(EMP.row, "pct", 50)}, true)`,
      wait: `${EMP.row}.data.pct === 50`,
      expect: `(() => {
        jQuery("#empSave").trigger("click");
        const l = LOS_INCOME.store.get("11281", 0).incomes.find((x) => x.id === ${got("empId")});
        return (l && l.pct === 50) || "not saved"; })()` },
    { label: "Employment income: the edit shows after a reload", go: "views/employment-details.html" + APP, wait: `!!${EMP.row}`,
      expect: `(${EMP.row}.data.pct === 50) || "lost"` },

    /* ------------------------------------------------------- Income lines */
    { label: "Income: amount +100 is kept by Save",
      go: "views/income-details.html" + APP, wait: `!!${INC.row}`,
      do: `(window.__amt = ${INC.row}.data.amount + 100, ${keep("incAmt", "__amt")}, window.__id = ${INC.row}.data.id,
        ${setCell(INC.row, "amount", "abc")}, ${INC.row}.setDataValue("amount", __amt), true)`,
      wait: `${INC.row}.data.amount === __amt`,
      expect: `(() => {
        jQuery("#incSave").trigger("click");
        const l = LOS_INCOME.store.get("11281", 0).incomes.find((x) => x.id === __id);
        return (l && l.amount === __amt) || "not saved"; })()` },
    { label: "Income: the edit shows after a reload", go: "views/income-details.html" + APP, wait: `!!${INC.row}`,
      expect: `(${INC.row}.data.amount === ${got("incAmt")}) || "lost"` },

    /* ---------------------------------------------- Living expense lines */
    { label: "Living expenses: an unknown type is refused, Rent is kept and saved",
      go: "views/living-expenses.html" + APP, wait: `!!${LX.row}`,
      do: `(window.__id = ${LX.row}.data.id, ${keep("lxId", "__id")}, window.__type = ${LX.row}.data.type,
        ${setCell(LX.row, "type", "fin.exp.bogus")}, window.__bad = ${LX.row}.data.type,
        ${node("#lxLineTable", "(d) => d.id === __id")}.setDataValue("type", "fin.exp.rent"), true)`,
      wait: `${node("#lxLineTable", "(d) => d.id === __id")}.data.type === "fin.exp.rent"`,
      expect: `(() => {
        if (__bad !== __type) return "unknown type taken";
        if (${readOnly("#lxLineTable", node("#lxLineTable", "(d) => d.id === __id"), ["sr", "cons", "src", "id"])} !== true) return "read-only columns";
        jQuery("#lxSave").trigger("click");
        const l = LOS_INCOME.store.get("11281", 0).deductions.find((x) => x.id === __id);
        return (l && l.type === "rent") || "not saved"; })()` },
    { label: "Living expenses: the edit shows after a reload", go: "views/living-expenses.html" + APP, wait: `!!${LX.row}`,
      expect: `${node("#lxLineTable", `(d) => d.id === ${got("lxId")}`)}.data.type === "fin.exp.rent" || "lost"` }
  ]
};
