/* Unknown application number (?app= not in the store, e.g. one converted in an
 * earlier session): every application screen shows "Application {app} not
 * found." with a link to the Inbox, and no summary bar, pipeline, menu or
 * actions of the sample application. A known application keeps the segmented
 * bar + current-stage card.
 * Run: node tests/screens.mjs tests/scenarios/app-not-found.mjs [--quick] */
const VIEWS = ["additional-info","address-details","affordability","app-stage","app-summary","asset-details","basic-info","bureau-response","charges","credit-score","debt-details","documentation","down-payment","employment-details","follow-up","identification-details","income-details","insurance-details","insurance-quotation","living-expenses","loan-details","loan-free-format","loan-kit","loan-step","offer-details","personal-info-detail","personal-info","policy-check","policy-exception","references","repayment"];
const MISSING = "99999";
const notFound = `(() => {
  const $a = jQuery(".los-alert--danger:visible");
  if ($a.length !== 1) return "alerts " + $a.length;
  if (!$a.text().includes("${MISSING}") || !$a.find('a[href="inbox.html"]').length) return "text / link: " + $a.text().trim();
  if (jQuery(".los-app-summary:visible, .los-app-pipeline:visible, .los-app-nav:visible, .los-fab:visible").length) return "sample application still shown";
  return true; })()`;

export default {
  name: "app-not-found",
  steps: [
    ...VIEWS.map((v) => ({ label: v + ": unknown application", go: `views/${v}.html?app=${MISSING}`, expect: notFound })),
    { label: "a known application keeps the segmented bar and stage card", go: "views/basic-info.html?app=11281",
      expect: `(jQuery(".los-app-pipeline--bar").length === 1 && jQuery(".los-stage-detail").length === 1 && !jQuery("[data-los-app-missing]").length) || "known app"` }
  ]
};
