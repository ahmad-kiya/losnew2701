/* Lead store rules (js/pages/lead-data.js). Run: node --test --test-reporter=dot tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const store = () => load(["js/pages/lead-data.js"]).LOS_LEAD.store;
const ids = (rows) => rows.map((l) => l.id);
// Form data as Lead Creation would send it (copied from the rejected lead)
const formData = (lead) => ({ ...lead, id: null, status: undefined, reinitTo: undefined });

test("SF-04: re-initiating a rejected lead creates a new lead linked both ways", () => {
  const s = store();
  const old = s.get(134);
  assert.equal(old.status, "rejected");

  const lead = s.reinitiate(134, formData(old));
  assert.ok(lead, "new lead returned");
  assert.notEqual(lead.id, 134);
  assert.equal(lead.status, "active");
  assert.equal(lead.reinitFrom, 134);
  assert.equal(lead.rejectReason, "");
  assert.equal(lead.mobile, old.mobile, "details carried over");
  assert.equal(s.get(134).reinitTo, lead.id);
});

test("SF-04: the old lead still counts as rejected but leaves the Rejected Lead List", () => {
  const s = store();
  const lead = s.reinitiate(134, formData(s.get(134)));
  assert.equal(s.get(134).status, "rejected");
  assert.ok(ids(s.rejected()).includes(134), "reports still count it");
  assert.ok(!ids(s.rejectedOpen()).includes(134), "not on the Rejected Lead List");
  assert.ok(ids(s.active()).includes(lead.id), "new lead on the Lead List");
});

test("SF-04: a lead can be re-initiated only once, and only when rejected", () => {
  const s = store();
  assert.ok(s.reinitiate(134, formData(s.get(134))));
  assert.equal(s.reinitiate(134, formData(s.get(134))), null, "second time refused");
  const active = s.active()[0];
  assert.equal(s.reinitiate(active.id, formData(active)), null, "active lead refused");
  assert.equal(s.reinitiate(99999, {}), null, "unknown lead refused");
});

test("rejectedOpen() equals rejected() when nothing was re-initiated", () => {
  const s = store();
  assert.deepEqual(ids(s.rejectedOpen()), ids(s.rejected()));
});

test("SF-66: a converted lead is review-pending until markReviewed; seeded applications never are", () => {
  const s = store();
  s.all().filter((l) => l.status === "converted").forEach((l) => assert.ok(!l.reviewPending, "seed " + l.appId));
  const id = s.active()[0].id;
  const [done] = s.convert([id]);
  assert.equal(s.byApp(done.appId).id, id);
  assert.equal(s.byApp(done.appId).reviewPending, true);
  assert.ok(s.markReviewed(done.appId));
  assert.equal(s.byApp(done.appId).reviewPending, false);
  assert.equal(s.markReviewed("99999"), null);
});

test("SF-134: populated lead = existing customer, employment from its CIF", () => {
  const LD = load(["js/pages/lead-data.js"]).LOS_LEAD;
  const l = LD.store.get(299);
  assert.equal(LD.isPopulated(l), true);
  assert.equal(LD.employmentOf(l).employer, "Tata Consultancy Services");
  // New customer: not populated, no employment
  assert.equal(LD.isPopulated(LD.store.get(271)), false);
  assert.equal(LD.employmentOf(LD.store.get(271)), null);
  // Populated from an earlier lead without a CIF: existing, employment not captured
  assert.equal(LD.isPopulated({ populatedFrom: "lead", cif: "" }), true);
  assert.equal(LD.employmentOf({ populatedFrom: "lead", cif: "" }), null);
  // Every CIF carries an employment record with a known nature code
  const natures = load(["js/pages/income-data.js"]).LOS_INCOME.NATURES;
  LD.CIFS.forEach((c) => assert.ok(c.employment && natures.includes(c.employment.nature), "CIF " + c.cif));
});
