/* Compact dedupe result (fast-path tweak): smaller verdict banner, the matching-records grid ends after its
 * last row (no AG Grid 150px minimum), footer "Powered by" centred on the Kiya logo.
 * Run: node tests/screens.mjs tests/scenarios/dedupe-compact.mjs [--quick] */
const sleep = (ms) => `await new Promise((r) => setTimeout(r, ${ms}))`;
const search = (idType, idNo, mobile) => `(async () => {
  jQuery("#lcIdType").val(${JSON.stringify(idType)}).trigger("change");
  jQuery("#lcIdNumber").val(${JSON.stringify(idNo)}).trigger("input");
  jQuery("#lcMobile").val(${JSON.stringify(mobile)}).trigger("input");
  document.getElementById("lcSearch").click();
  ${sleep(700)};
  const yes = document.getElementById("lcMatchYes");
  if (yes && yes.offsetParent) { yes.click(); ${sleep(900)}; }
  return true; })()`;

export default {
  name: "Dedupe result compact",
  steps: [
    { label: "match: compact banner, grid ends after its rows", go: "views/lead-creation.html",
      do: search("PAN", "ZUMPZ7510J", "9877458123"),
      expect: `(() => {
        const b = document.querySelector(".los-verdict__badge");
        if (!b) return "no verdict";
        if (b.offsetWidth > 46) return "badge " + b.offsetWidth + "px";
        const tt = parseFloat(getComputedStyle(document.querySelector(".los-verdict__title")).fontSize);
        if (tt > 20) return "title " + tt + "px";
        const body = document.querySelector("#lcDedupeTable .ag-body");
        const rows = [...document.querySelectorAll("#lcDedupeTable .ag-center-cols-container .ag-row")];
        if (!rows.length) return "no rows";
        const rowsH = rows.reduce((s, r) => s + r.offsetHeight, 0);
        const vp = document.querySelector("#lcDedupeTable .ag-center-cols-viewport").offsetHeight;
        if (vp - rowsH > 4) return "grid gap " + (vp - rowsH) + "px below rows";
        return true; })()` },
    { label: "footer: Powered by centred on the logo", expect: `(() => {
        const p = document.querySelector(".app-footer__powered"); if (!p) return true;
        const img = p.querySelector("img"), txt = [...p.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()) || p.querySelector("span");
        if (!img || !txt) return true;
        const r = document.createRange(); txt.nodeType === 3 ? r.selectNode(txt) : r.selectNodeContents(txt);
        const a = r.getBoundingClientRect(), c = img.getBoundingClientRect();
        const d = Math.abs((a.top + a.bottom) / 2 - (c.top + c.bottom) / 2);
        return d <= 2 || "text off centre by " + d.toFixed(1) + "px"; })()` },
  ],
};
