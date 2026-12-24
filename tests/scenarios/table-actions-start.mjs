/* List pages: breadcrumb at the start edge of the card header; the table's own controls on the
 * end side, just before Help and the collapse arrow at the end edge. PROGRESS §113, §144.
 * Run: node tests/screens.mjs tests/scenarios/table-actions-start.mjs */
const PAGES = { "inbox": "inboxViewSwitch", "lead-list": "llReject", "product-master": "pmCopy", "scheme-master": "smCopy",
  "sub-productmaster": "spmAdd", "personal-info": "piDelete" };
const check = (id) => `(() => {
  const h = document.querySelector(".page-header"), H = h.getBoundingClientRect(), rtl = document.documentElement.dir === "rtl";
  const edge = (el, start) => { const r = el.getBoundingClientRect(); return start !== rtl ? Math.abs(r.left - H.left) : Math.abs(r.right - H.right); };
  const bc = h.querySelector(".breadcrumb"), first = document.getElementById("${id}"), arrow = h.querySelector(".page-header__actions .los-table-toggle--docked");
  if (!bc || edge(bc.closest(".page-header__crumbs") || bc, true) > 2) return "breadcrumb not at the start edge";
  if (!first || !first.closest(".page-header__start")) return "controls missing";
  const S = h.querySelector(".page-header__start").getBoundingClientRect(), A = h.querySelector(".page-header__actions").getBoundingClientRect();
  if (innerWidth > 767 && (rtl ? S.left < A.right - 1 || A.left - H.left > 2 : S.right > A.left + 1 || H.right - A.right > 2)) return "controls not on the end side before help";
  if (!arrow || !h.querySelector(".page-header__actions .page-header__help")) return "help / arrow missing at the end";
  if (edge(arrow, false) > 2) return "arrow not at the end edge";
  return true; })()`;
export default {
  name: "Breadcrumb at the start, table controls at the end",
  steps: Object.entries(PAGES).map(([p, id]) => ({ label: p, go: "views/" + p + ".html",
    wait: `document.querySelector(".page-header .los-table-toggle--docked")`, expect: check(id) }))
};
