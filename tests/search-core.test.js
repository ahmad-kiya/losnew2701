// Kiya AI Spotlight search core (SF-124 / SF-125): ranking, question rules, answers.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const win = load(["js/locales.js", "js/pages/lead-data.js", "js/pages/app-data.js", "js/components/search-core.js"], { document: { body: null } });
const C = win.LOS.SearchCore, A = win.LOS_APP, L = win.LOS_LEAD, LOC = win.LOS_LOCALES;

const tr = (lang) => (k) => (LOC[lang][k] !== undefined ? LOC[lang][k] : LOC.en[k] !== undefined ? LOC.en[k] : k);
const t = tr("en");
const stages = (lang) => A.STAGES.map((s) => {
  const alias = tr(lang)("spotlight.alias." + s.id);
  return { id: s.id, names: [s.name, tr(lang)("appStage." + s.id)].concat(alias.startsWith("spotlight.") ? [] : alias.split("|")) };
});
const recs = C.records(A, L, t);
const apps = recs.filter((r) => r.type === "app"), leads = recs.filter((r) => r.type === "lead");

test("records: applications and non-converted leads, links to their pages", () => {
  assert.ok(apps.length > 0 && leads.length > 0);
  assert.ok(apps.every((r) => r.href.startsWith("app-overview.html?app=")));
  assert.ok(leads.every((r) => r.href.startsWith("lead-creation.html?id=")));
  assert.ok(!leads.some((r) => r.leadStatus === "converted"));
});

test("currency comes from the region pack (first lead currency)", () => {
  assert.equal(C.currency(L), L.CURRENCIES[0]);
  assert.equal(C.currency(null), "");
});

test("match: an exact application number is the top result", () => {
  const id = apps[0].id;
  const m = C.match(recs, [], id);
  assert.equal(m.top.id, id);
  assert.equal(m.top.type, "app");
});

test("match: ranking exact > starts with > contains", () => {
  const list = [
    { type: "lead", id: "1", keys: ["Mark Anderson"] },
    { type: "lead", id: "2", keys: ["Anderson"] },
    { type: "lead", id: "3", keys: ["Anders Lee"] }
  ];
  assert.deepEqual(C.match(list, [], "anderson").leads.map((r) => r.id), ["2", "1"]);
  assert.deepEqual(C.match(list, [], "ander").leads.map((r) => r.id), ["2", "3", "1"]);
});

test("match: mobile numbers match on digits only", () => {
  const list = [{ type: "lead", id: "9", keys: ["+91 912-3456"] }];
  assert.equal(C.match(list, [], "9123456").leads.length, 1);
  assert.equal(C.match(list, [], "912 34").leads.length, 1);
});

test("match: screens by name, menu path as a weaker match; under 2 characters nothing", () => {
  const screens = [{ id: "pm", label: "Product Master", parents: "Masters" }, { id: "sm", label: "Scheme Master", parents: "Masters" }];
  assert.equal(C.match([], screens, "product").top.id, "pm");
  assert.equal(C.match([], screens, "masters").screens.length, 2);
  assert.equal(C.match(recs, screens, "p").top, null);
});

test("intent: fixed question rules in EN, AR and ES", () => {
  const cases = [
    ["en", "pending applications", { type: "pending", stage: null }],
    ["en", "pending in underwriting", { type: "pending", stage: "creditAssessment" }],
    ["en", "total in credit assessment", { type: "total", stage: "creditAssessment" }],
    ["en", "rejected leads", { type: "rejected", stage: null }],
    ["en", "leads this week", { type: "newLeads", period: "week", stage: null }],
    ["en", "leads today", { type: "newLeads", period: "today", stage: null }],
    ["en", "disbursed loans", { type: "disbursed", stage: null }],
    ["en", "pending in disbursement", { type: "pending", stage: "disbursement" }],
    ["ar", "الطلبات المعلقة", { type: "pending", stage: null }],
    ["ar", "العملاء المحتملون المرفوضون", { type: "rejected", stage: null }],
    ["ar", "العملاء المحتملون هذا الأسبوع", { type: "newLeads", period: "week", stage: null }],
    ["es", "Solicitudes pendientes", { type: "pending", stage: null }],
    ["es", "Total en Evaluación de crédito", { type: "total", stage: "creditAssessment" }],
    ["es", "prospectos rechazados", { type: "rejected", stage: null }]
  ];
  for (const [lang, q, want] of cases) assert.deepEqual(JSON.parse(JSON.stringify(C.intent(q, tr(lang), stages(lang)))), want, lang + ": " + q);
  assert.equal(C.intent("Product Master", t, stages("en")), null);
  assert.equal(C.intent(apps[0].id, t, stages("en")), null);
});

test("suggestion chips are recognised questions in every language", () => {
  for (const lang of ["en", "ar", "es"]) {
    for (const k of ["pending", "rejected", "week", "total", "disbursed"]) {
      assert.ok(C.intent(tr(lang)("spotlight.suggest." + k), tr(lang), stages(lang)), lang + " " + k);
    }
  }
});

test("answer: counts and totals match the seed data", () => {
  const open = apps.filter((r) => r.open);
  const p = C.answer({ type: "pending", stage: null }, recs);
  assert.equal(p.kind, "count");
  assert.equal(p.value, open.length);
  assert.ok(p.items.length <= 5);

  const ca = open.filter((r) => r.stageId === "creditAssessment");
  const tot = C.answer({ type: "total", stage: "creditAssessment" }, recs);
  assert.equal(tot.kind, "sum");
  assert.equal(tot.count, ca.length);
  assert.equal(tot.value, ca.reduce((n, r) => n + r.amount, 0));

  const rej = C.answer({ type: "rejected" }, recs);
  assert.equal(rej.value, leads.filter((r) => r.leadStatus === "rejected").length);
  assert.ok(rej.value > 0);

  const d = C.answer({ type: "disbursed" }, recs);
  assert.equal(d.count, apps.filter((r) => r.closed === "disbursed").length);
  assert.equal(C.answer(null, recs), null);
});

test("answer: leads this week / today with a fixed date", () => {
  const list = [
    { type: "lead", createdOn: "2026-12-14", amount: 1 },
    { type: "lead", createdOn: "2026-12-08", amount: 1 },
    { type: "lead", createdOn: "2026-12-07", amount: 1 },
    { type: "app", createdOn: "2026-12-10", amount: 1 }
  ];
  const now = new Date(2026, 11, 14, 10, 0);
  const w = C.answer({ type: "newLeads", period: "week" }, list, now);
  assert.equal(w.value, 3);
  assert.deepEqual(w.items.map((r) => r.createdOn), ["2026-12-14", "2026-12-10", "2026-12-08"]);
  assert.equal(C.answer({ type: "newLeads", period: "today" }, list, now).value, 1);
});

test("intent: English question words also work in AR / ES (second translator)", () => {
  assert.equal(C.intent("pending", tr("ar"), stages("ar")), null);
  assert.equal(C.intent("pending", tr("ar"), stages("ar"), tr("en")).type, "pending");
  assert.equal(C.intent("rejected leads", tr("es"), stages("es"), tr("en")).type, "rejected");
});

// Header search bar typing hint (P§173)
test("hint samples: a real lead name, a real application number, two questions", () => {
  const s = C.hintSamples(recs, t);
  assert.equal(s.length, 4);
  assert.equal(s.map((x) => x.lead).join("|"), [t("searchHint.find"), t("searchHint.open"), t("searchHint.ask"), t("searchHint.ask")].join("|"));
  assert.ok(leads.some((r) => r.name === s[0].text), "lead name from the data");
  assert.ok(apps.some((r) => r.id === s[1].text) && s[1].mono, "application number, monospace");
  assert.equal(s[2].text, t("spotlight.suggest.pending"));
  // AR: translated lead-ins and questions, same records
  const ar = C.hintSamples(recs, tr("ar"));
  assert.equal(ar[2].text, LOC.ar["spotlight.suggest.pending"]);
  assert.equal(ar[1].text, s[1].text);
  // No data: only the questions
  assert.equal(C.hintSamples([], t).length, 2);
});

test("hint frames: type, hold, erase, gap; 3 loops", () => {
  const H = C.HINT, f = C.hintFrames([3, 2], 1);
  assert.equal(JSON.stringify(f.map((x) => [x.i, x.n, x.delay])), JSON.stringify([
    [0, 1, H.type], [0, 2, H.type], [0, 3, H.hold], [0, 2, H.erase], [0, 1, H.erase], [0, 0, H.gap],
    [1, 1, H.type], [1, 2, H.hold], [1, 1, H.erase], [1, 0, H.gap]
  ]));
  assert.equal(C.hintFrames([3, 2]).length, 3 * f.length);
  assert.equal(C.hintFrames([]).length, 0);
});

test("hint due: once a day, then only on the Dashboard", () => {
  const today = C.dayKey(new Date(2026, 11, 3));
  assert.equal(today, "2026-12-03");
  assert.equal(C.hintDue(null, today, false), true);
  assert.equal(C.hintDue("2026-12-02", today, false), true);
  assert.equal(C.hintDue(today, today, false), false);
  assert.equal(C.hintDue(today, today, true), true);
});
