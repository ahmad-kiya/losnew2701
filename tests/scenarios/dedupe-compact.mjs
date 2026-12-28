/* Compact dedupe result (fast-path tweak): smaller verdict banner, the matching-records grid ends after its
 * last row (no AG Grid 150px minimum), footer "Powered by" centred on the Kiya logo.
 * Run: node tests/screens.mjs tests/scenarios/dedupe-compact.mjs [--quick] */
// Opens Lead Conversion on a new lead holding these numbers with the Dedupe Check done
const search = (idType, idNo, mobile) => `(() => {
  LOS_LEAD.store.reset();
  const l = LOS_LEAD.store.save({ category: "individual", appType: "new", customerType: "main", firstName: "Test", surname: "Lead", product: "BF",
    idType: ${JSON.stringify(idType)}, idNumber: ${JSON.stringify(idNo)}, mobileCc: "+91", mobile: ${JSON.stringify(mobile)} });
  LOS_LEAD.store.save({ id: l.id, dedupe: LOS_LEAD.dedupeStamp(l) });
  location.href = "lead-conversion.html?lead=" + l.id; return true; })()`;
const result = `/lead-conversion/.test(location.pathname) && document.readyState === "complete" && !!document.querySelector("#cvVerdict .los-verdict")`;

export default {
  name: "Dedupe result compact",
  steps: [
    { label: "match: compact banner, grid ends after its rows", go: "views/lead-list.html",
      do: search("PAN", "ZUMPZ7510J", "9877458123"), wait: `${result} && !!document.querySelector("#cvTable .ag-center-cols-container .ag-row")`,
      expect: `(() => {
        const b = document.querySelector(".los-verdict__badge");
        if (!b) return "no verdict";
        if (b.offsetWidth > 46) return "badge " + b.offsetWidth + "px";
        const tt = parseFloat(getComputedStyle(document.querySelector(".los-verdict__title")).fontSize);
        if (tt > 20) return "title " + tt + "px";
        const body = document.querySelector("#cvTable .ag-body");
        const rows = [...document.querySelectorAll("#cvTable .ag-center-cols-container .ag-row")];
        if (!rows.length) return "no rows";
        const rowsH = rows.reduce((s, r) => s + r.offsetHeight, 0);
        const vp = document.querySelector("#cvTable .ag-center-cols-viewport").offsetHeight;
        if (vp - rowsH > 4) return "grid gap " + (vp - rowsH) + "px below rows";
        return true; })()` },
    { label: "footer: Powered by on the logo wordmark, smaller text", expect: `(() => {
        const p = document.querySelector(".app-footer__powered"); if (!p) return true;
        const img = p.querySelector("img"), txt = p.querySelector(".app-footer__powered-text");
        if (!img || !txt) return "footer Powered by text or logo missing";
        const a = txt.getBoundingClientRect(), c = img.getBoundingClientRect();
        const k = ((a.top + a.bottom) / 2 - c.top) / c.height;
        if (k < .5 || k > .75) return "Powered by off the wordmark (centre at " + Math.round(k * 100) + "% of the logo)";
        const fs = parseFloat(getComputedStyle(txt).fontSize), ff = parseFloat(getComputedStyle(p.closest(".app-footer")).fontSize);
        return fs < ff || "Powered by not smaller than the footer text"; })()` },
  ],
};
