/* Documentation: Document Checklist (§15.7.1) — checklist per product / role /
 * stage, upload rules, status and deferral, expiry flags, completion, seed
 * (js/pages/doc-data.js) — SF-79…83. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser.js");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/debt-data.js", "js/pages/id-data.js", "js/pages/address-data.js",
  "js/pages/extra-data.js", "js/pages/asset-data.js", "js/pages/doc-data.js", "js/pages/app-data.js"];
const dc = () => load(["js/pages/doc-data.js"]).LOS_DOCS;
const app = () => load(APP, { document: { body: null } });
const plain = (x) => JSON.parse(JSON.stringify(x));
const TODAY = "2026-12-12";

const IND = { idx: 0, role: "primary", category: "individual", name: "Priya" };
const CO = { idx: 1, role: "coApplicant", category: "individual", name: "Arun" };
const GUAR_CO = { idx: 1, role: "guarantor", category: "corporate", name: "Holdings" };
const ctx = (o) => Object.assign({ product: "PF", subProduct: "HL", stage: "preliminary", assetTypes: [], customers: [IND] }, o);
const docsOf = (rows, cust) => plain(rows.filter((r) => cust === undefined || r.cust === cust).map((r) => r.doc).sort());

test("every rule's document has a group; groups and types are unique", () => {
  const D = dc();
  D.rules().forEach((r) => assert.ok(D.groupOf(r.doc), r.doc));
  const all = D.GROUPS.flatMap((g) => D.TYPES[g]);
  assert.equal(new Set(all).size, all.length);
});

test("checklist: individual Home Loan at Preliminary", () => {
  const rows = dc().checklist(ctx({ customers: [IND, CO], assetTypes: ["realEstate"] }), []);
  assert.deepEqual(docsOf(rows, 0), ["aadhaar", "bankStatement", "pan", "payslips", "photo", "titleDeed", "utilityBill"]);
  assert.deepEqual(docsOf(rows, 1), ["aadhaar", "bankStatement", "pan", "payslips", "photo"]);
  assert.ok(rows.every((r) => r.status === "pending" && r.verification === ""));
  const deed = rows.find((r) => r.doc === "titleDeed");
  assert.equal(deed.key, "titleDeed#app");
  assert.equal(deed.numberReq, true);
});

test("checklist: later-stage documents appear once the application reaches the stage (OQ-95)", () => {
  const D = dc();
  const at = (stage) => docsOf(D.checklist(ctx({ stage, assetTypes: ["realEstate"] }), []));
  assert.ok(!at("preliminary").includes("valuation"));
  assert.ok(at("verification").includes("valuation"));
  assert.ok(!at("creditAssessment").includes("offerLetter"));
  assert.ok(at("offering").includes("offerLetter"));
  assert.ok(at("preDisbursement").includes("loanAgreement") && at("preDisbursement").includes("insurance"));
});

test("checklist: driving licence only for the MVF primary; UPL employment letter; company and guarantor documents", () => {
  const D = dc();
  assert.ok(docsOf(D.checklist(ctx({ subProduct: "MVF", customers: [IND, CO] }), []), 0).includes("dl"));
  assert.ok(!docsOf(D.checklist(ctx({ subProduct: "MVF", customers: [IND, CO] }), []), 1).includes("dl"));
  assert.ok(!docsOf(D.checklist(ctx({ subProduct: "HL" }), [])).includes("dl"));
  assert.ok(docsOf(D.checklist(ctx({ subProduct: "UPL" }), [])).includes("employmentLetter"));
  const corp = D.checklist(ctx({ product: "BF", subProduct: "EF", stage: "creditAssessment", customers: [{ idx: 0, role: "primary", category: "corporate", name: "Co" }, GUAR_CO] }), []);
  assert.deepEqual(docsOf(corp, 0), ["boardResolution", "certIncorp", "companyPan", "financials", "gstCert"]);
  assert.deepEqual(docsOf(corp, 1), ["certIncorp", "companyPan", "financials", "gstCert", "guaranteeDeed"]);
});

test("collateral documents follow the Asset Details types", () => {
  const D = dc();
  const docs = (types) => docsOf(D.checklist(ctx({ assetTypes: types }), []));
  assert.ok(docs(["vehicle"]).includes("vehicleQuote") && !docs(["vehicle"]).includes("titleDeed"));
  assert.ok(docs(["lien"]).includes("depositCert"));
  assert.ok(docs(["guarantee"]).includes("guaranteeCopy"));
  assert.ok(!docs([]).some((d) => ["vehicleQuote", "titleDeed", "depositCert", "guaranteeCopy"].includes(d)));
});

test("status: uploaded, deferred until the defer stage, then pending again (OQ-98)", () => {
  const D = dc();
  assert.equal(D.status(null, "preliminary"), "pending");
  assert.equal(D.status({ file: { name: "a.pdf" } }, "preliminary"), "uploaded");
  assert.equal(D.status({ sample: true }, "preliminary"), "uploaded");
  assert.equal(D.status({ deferStage: "verification" }, "preliminary"), "deferred");
  assert.equal(D.status({ deferStage: "verification" }, "verification"), "pending");
});

test("uploads merge into the checklist; the latest upload wins; others are extra rows", () => {
  const D = dc();
  const ups = [
    { id: 1, cust: 0, doc: "pan", file: { name: "old.pdf" } },
    { id: 2, cust: 0, doc: "pan", file: { name: "new.pdf" }, verification: "verified" },
    { id: 3, cust: 0, doc: "otherDoc", group: "other", file: { name: "letter.pdf" } }
  ];
  const rows = D.checklist(ctx(), ups);
  const pan = rows.find((r) => r.doc === "pan");
  assert.equal(pan.upload.file.name, "new.pdf");
  assert.equal(pan.verification, "verified");
  const extra = rows.find((r) => r.doc === "otherDoc");
  assert.equal(extra.inChecklist, false);
  assert.equal(extra.mandatory, false);
  assert.equal(extra.verification, "pending");
});

test("checkFile: PDF / JPG / PNG up to 5 MB (OQ-96)", () => {
  const D = dc();
  assert.deepEqual(plain(D.checkFile(null)), { file: "wiz.required" });
  assert.deepEqual(plain(D.checkFile({ name: "a.PDF", size: 1000 })), {});
  assert.deepEqual(plain(D.checkFile({ name: "a.jpeg", size: 1000 })), {});
  assert.deepEqual(plain(D.checkFile({ name: "a.docx", size: 1000 })), { file: "doc.err.fileType" });
  assert.deepEqual(plain(D.checkFile({ name: "a.png", size: 6 * 1024 * 1024 })), { file: "doc.err.fileSize" });
});

test("checkUpload: number and expiry by the checklist rule; expiry not past; alert before expiry", () => {
  const D = dc();
  const rule = { numberReq: true, expiry: true };
  const base = { custType: "primary", cust: "0", group: "identity", doc: "dl", file: { name: "dl.jpg", size: 1000 } };
  assert.deepEqual(plain(D.checkUpload(base, { stage: "preliminary", rule, today: TODAY })), { number: "wiz.required", expiry: "wiz.required" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, base, { number: "DL-1", expiry: "2026-01-01" }), { stage: "preliminary", rule, today: TODAY })), { expiry: "doc.err.expired" });
  const ok = Object.assign({}, base, { number: "DL-1", expiry: "2028-01-01" });
  assert.deepEqual(plain(D.checkUpload(ok, { stage: "preliminary", rule, today: TODAY })), {});
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { alert: "yes" }), { stage: "preliminary", rule, today: TODAY })), { alertDate: "wiz.required" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { alert: "yes", alertDate: "2028-02-01" }), { stage: "preliminary", rule, today: TODAY })), { alertDate: "doc.err.alertBefore" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { alert: "yes", alertDate: "2027-12-01" }), { stage: "preliminary", rule, today: TODAY })), {});
  // no file and none kept
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { file: null }), { stage: "preliminary", rule, today: TODAY })), { file: "wiz.required" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { file: null, hasFile: true }), { stage: "preliminary", rule, today: TODAY })), {});
  // required fields and coordinates
  assert.deepEqual(plain(D.checkUpload({ file: { name: "a.pdf", size: 1 } }, { stage: "preliminary", today: TODAY })), { custType: "wiz.required", cust: "wiz.required", group: "wiz.required", doc: "wiz.required" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { lat: "-18.14", lng: "178.44" }), { stage: "preliminary", rule, today: TODAY })), {});
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, ok, { lat: "95", lng: "200" }), { stage: "preliminary", rule, today: TODAY })), { lat: "doc.err.lat", lng: "doc.err.lng" });
});

test("checkUpload: a deferral goes to a later stage, needs remarks, no file", () => {
  const D = dc();
  const u = { custType: "primary", cust: "0", group: "income", doc: "payslips", file: null };
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, u, { deferStage: "preliminary" }), { stage: "preliminary", today: TODAY })), { deferStage: "doc.err.deferStage", remarks: "doc.err.deferRemarks" });
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, u, { deferStage: "verification", remarks: "Next week" }), { stage: "preliminary", rule: { numberReq: true, expiry: true }, today: TODAY })), {});
  assert.deepEqual(plain(D.checkUpload(Object.assign({}, u, { deferStage: "verification", remarks: "x".repeat(101) }), { stage: "preliminary", today: TODAY })), { remarks: "fu.err.tooLong" });
});

test("flag, counts and completion", () => {
  const D = dc();
  const row = (o) => Object.assign({ status: "uploaded", mandatory: true }, o);
  assert.equal(D.flag(row({ upload: { expiry: "2026-12-01" } }), TODAY), "expired");
  assert.equal(D.flag(row({ upload: { expiry: "2027-12-01", alert: "yes", alertDate: "2026-12-12" } }), TODAY), "expiring");
  assert.equal(D.flag(row({ upload: { expiry: "2027-12-01", alert: "yes", alertDate: "2027-01-01" } }), TODAY), "");
  assert.equal(D.flag(row({ status: "pending", upload: null }), TODAY), "");
  const rows = [row({ upload: { expiry: "2026-01-01" } }), row({ status: "pending" }), row({ status: "deferred" }), row({ status: "pending", mandatory: false })];
  assert.deepEqual(plain(D.counts(rows, TODAY)), { required: 3, uploaded: 1, pending: 2, deferred: 1, expired: 1 });
  assert.equal(D.completionIssues(rows).length, 1);
});

test("seed: relative dates, deferred rows without a file, sample files", () => {
  const D = dc();
  const rec = D.seed([{ doc: "dl", number: "D1", expiresIn: -1, file: "dl.jpg" }, { cust: 1, doc: "financials", deferStage: "offering", remarks: "Later" }], new Date(2026, 11, 12));
  assert.equal(rec.uploads[0].expiry, "2026-12-11");
  assert.equal(rec.uploads[0].file.type, "image/jpeg");
  assert.equal(rec.uploads[0].sample, true);
  assert.equal(rec.uploads[0].group, "identity");
  assert.equal(rec.uploads[1].file, null);
  assert.equal(rec.uploads[1].verification, "");
});

test("seeded applications: 11281 has one mandatory document pending; 11226 has an expired licence; 11264 a deferral", () => {
  const w = app(), A = w.LOS_APP, D = w.LOS_DOCS;
  const rows = (id) => { const v = A.get(id); return D.checklist(A.docContext(v), A.docs(v).uploads); };
  const r81 = rows("11281");
  assert.deepEqual(plain(D.completionIssues(r81).map((r) => r.doc + "#" + r.cust)), ["bankStatement#1"]);
  const r26 = rows("11226");
  assert.equal(D.completionIssues(r26).length, 0);
  assert.equal(r26.filter((r) => D.flag(r) === "expired").map((r) => r.doc).join(), "dl");
  assert.equal(r26.filter((r) => D.flag(r) === "expiring").map((r) => r.doc).join(), "insurance");
  const r64 = rows("11264");
  assert.equal(D.completionIssues(r64).length, 0);
  assert.equal(r64.filter((r) => r.status === "deferred").map((r) => r.doc + "#" + r.cust).join(), "financials#1");
  // every seeded upload is on its checklist (no stray extra rows)
  ["11281", "11264", "11257", "11249", "11226"].forEach((id) => assert.ok(rows(id).every((r) => r.inChecklist), id));
  // documentation is in the Data Verification list
  assert.equal(A.VERIFY_FORMS.find((f) => f.id === "documentation").href, "documentation.html");
});
