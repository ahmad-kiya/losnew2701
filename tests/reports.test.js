/* Reports logic and demo data (js/pages/report-logic.js, report-data.js) — SF-11…14.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const FILES = ["js/pages/lead-data.js", "js/pages/app-data.js", "js/pages/report-logic.js", "js/pages/report-data.js"];
const win = () => load(FILES, { document: { body: null } });
const R = win().LOS_REPORT;
const NOW = new Date(2026, 11, 1, 10, 0).getTime(); // 1 Dec 2026, 10:00 local
const day = (s) => R.isoDay(s);
const DATA = R.dataset(NOW);
const params = (period, ref, extra) => Object.assign({ period, ref: ref || "2026-11-15", now: NOW, filters: {} }, extra);

/* ---------------------------------------------------------- Periods */
test("periodRange: day, month, quarter and year hold the reference date", () => {
  const span = (type, ref, from, to) => { const r = R.periodRange(type, ref, from, to); return [day(r.start), day(r.end - 1)]; };
  assert.deepEqual(span("daily", "2026-11-15"), ["2026-11-15", "2026-11-15"]);
  assert.deepEqual(span("monthly", "2026-02-10"), ["2026-02-01", "2026-02-28"]);
  assert.deepEqual(span("quarterly", "2026-12-31"), ["2026-10-01", "2026-12-31"]);
  assert.deepEqual(span("quarterly", "2026-04-01"), ["2026-04-01", "2026-06-30"]);
  assert.deepEqual(span("yearly", "2026-07-04"), ["2026-01-01", "2026-12-31"]);
  assert.deepEqual(span("adhoc", null, "2026-03-10", "2026-03-01"), ["2026-03-01", "2026-03-10"], "reversed ad-hoc dates are swapped");
  assert.equal(R.periodRange("monthly", ""), null);
  assert.equal(R.periodRange("adhoc", null, "2026-03-01", ""), null);
});

test("buckets: units per period and consecutive keys", () => {
  const month = R.periodRange("monthly", "2026-11-03");
  assert.equal(R.bucketUnit("monthly", month), "day");
  assert.equal(R.buckets(month, "day").length, 30);
  const year = R.periodRange("yearly", "2026-01-01");
  assert.equal(R.bucketUnit("yearly", year), "month");
  assert.deepEqual([...R.buckets(year, "month").map((b) => b.key).slice(0, 3)], ["2026-01", "2026-02", "2026-03"]);
  const long = R.periodRange("adhoc", null, "2025-01-01", "2026-12-31");
  assert.equal(R.bucketUnit("adhoc", long), "quarter");
  assert.deepEqual([...R.buckets(long, "quarter").map((b) => b.key).slice(-2)], ["2026-Q3", "2026-Q4"]);
  assert.equal(R.bucketUnit("adhoc", R.periodRange("adhoc", null, "2026-11-01", "2026-11-20")), "day");
});

/* ------------------------------------------------------------- Data */
// Generated history (ids from 5001). Lead store records follow the real clock.
const generated = (d) => d.records.filter((r) => r.id >= 5001);

test("dataset is repeatable and consistent", () => {
  const again = win().LOS_REPORT.dataset(NOW);
  assert.equal(JSON.stringify(generated(again)), JSON.stringify(generated(DATA)), "same data for the same day");
  assert.equal(again.events.filter((e) => e.action === "login").length, DATA.events.filter((e) => e.action === "login").length);
  assert.ok(generated(DATA).length === 320 && DATA.records.length > 320, "generated + lead store records");
  assert.ok(DATA.events.length > 1000);
  generated(DATA).forEach((r) => {
    assert.ok(r.createdAt <= NOW, "created in the past");
    if (r.convertedAt) assert.ok(r.convertedAt >= r.createdAt, "converted after created " + r.id);
    if (r.outcome === "disbursed") assert.equal(r.stages.length, 6, "all stages done " + r.id);
    r.stages.forEach((s, i) => {
      if (i) assert.equal(s.start, r.stages[i - 1].end, "stages follow each other " + r.id);
      if (s.end !== null) assert.ok(s.end <= NOW && s.end >= s.start);
    });
    if (r.outcome) assert.ok(r.closedAt && r.reason !== undefined);
  });
  DATA.events.forEach((e) => assert.ok(e.at <= NOW && e.user && e.action));
  assert.ok(DATA.records.some((r) => r.id === 299), "lead store merged in");
});

test("stageAt follows the record's lifecycle", () => {
  const r = DATA.records.find((x) => x.outcome === "disbursed");
  assert.equal(R.stageAt(r, r.createdAt - 1), null);
  assert.equal(R.stageAt(r, r.createdAt), "lead");
  assert.equal(R.stageAt(r, r.stages[2].start), "creditAssessment");
  assert.equal(R.stageAt(r, r.closedAt), "closed");
});

/* ---------------------------------------------------------- Reports */
test("pipeline: open work at the period end, by stage", () => {
  const out = R.run("pipeline", DATA, params("monthly"));
  const end = out.range.end - 1;
  const expected = DATA.records.filter((r) => { const s = R.stageAt(r, end); return s && s !== "closed"; }).length;
  assert.equal(out.rows.length, expected);
  const tiles = Object.fromEntries(out.tiles.map((t) => [t.key, t.value]));
  assert.equal(tiles["rep.tile.openApps"] + tiles["rep.tile.openLeads"], expected);
  const chartTotal = out.chart.series.reduce((a, s) => a + s.data.reduce((x, y) => x + y, 0), 0);
  assert.equal(chartTotal, expected, "chart counts every open record");
  out.rows.forEach((row) => assert.ok(row.daysInStage >= 0));
});

test("disbursement: totals match the rows; chart buckets add up", () => {
  const out = R.run("disbursement", DATA, params("yearly", "2026-06-01"));
  const total = out.rows.reduce((a, r) => a + r.disbursedAmount, 0);
  assert.ok(out.rows.length > 20);
  assert.equal(out.tiles[1].value, total);
  assert.equal(out.tiles[0].value, out.rows.length);
  assert.equal(out.chart.labels.length, 12);
  const chartTotal = out.chart.series.reduce((a, s) => a + s.data.reduce((x, y) => x + y, 0), 0);
  assert.ok(Math.abs(chartTotal - total) < 0.01);
  out.rows.forEach((r) => assert.ok(r.disbursedOn >= out.range.start && r.disbursedOn < out.range.end));
});

test("filters narrow the records (branch, product, segment)", () => {
  const all = R.run("disbursement", DATA, params("yearly")).rows;
  const corp = R.run("disbursement", DATA, params("yearly", null, { filters: { segment: "corporate" } })).rows;
  const b2 = R.run("disbursement", DATA, params("yearly", null, { filters: { branch: "2", product: "PF" } })).rows;
  assert.ok(corp.length > 0 && corp.length < all.length);
  corp.forEach((r) => assert.equal(r.segment, "corporate"));
  b2.forEach((r) => { assert.equal(r.branch, "2"); assert.equal(r.product, "PF"); });
});

test("conversion: per-branch rows add up to the cohort; percentages", () => {
  const out = R.run("conversion", DATA, params("yearly"));
  const leads = out.rows.reduce((a, r) => a + r.leads, 0);
  assert.equal(out.tiles[0].value, leads);
  out.rows.forEach((r) => {
    assert.ok(r.converted + r.rejected + r.open <= r.leads);
    assert.equal(r.conversionPct, Math.round(r.converted / r.leads * 1000) / 10);
  });
  const reasons = out.chart.series[0].data.reduce((a, b) => a + b, 0);
  assert.equal(reasons, out.tiles[2].value, "reasons cover every rejection");
});

test("TAT: breaches are visits over the stage target", () => {
  const out = R.run("tat", DATA, params("quarterly", "2026-10-01"));
  assert.ok(out.rows.length > 50);
  out.rows.forEach((r) => {
    assert.equal(r.target, DATA.tat[r.stage]);
    assert.equal(r.breached, r.hours > r.target);
    assert.equal(r.overBy, r.breached ? Math.round((r.hours - r.target) * 10) / 10 : 0);
  });
  const breached = out.rows.filter((r) => r.breached).length;
  assert.equal(out.tiles[2].value, breached);
  assert.equal(out.tiles[1].value + breached, out.rows.length);
  assert.ok(breached > 0 && breached < out.rows.length);
});

test("audit: period, user, action and entity filters; newest first", () => {
  const out = R.run("audit", DATA, params("monthly"));
  assert.ok(out.rows.length > 100);
  for (let i = 1; i < out.rows.length; i++) assert.ok(out.rows[i - 1].at >= out.rows[i].at);
  const john = R.run("audit", DATA, params("monthly", null, { filters: { user: "John Mathew", action: "approve" } })).rows;
  assert.ok(john.length > 0);
  john.forEach((e) => { assert.equal(e.user, "John Mathew"); assert.equal(e.action, "approve"); });
  const one = R.run("audit", DATA, params("yearly", null, { filters: { entityId: "5001" } })).rows;
  assert.ok(one.length > 0 && one.every((e) => e.entityId.includes("5001")));
});

test("unknown report or bad period → null", () => {
  assert.equal(R.run("nope", DATA, params("monthly")), null);
  assert.equal(R.run("tat", DATA, params("adhoc", null, { from: "", to: "" })), null);
});

/* ------------------------------------------------- Exception rules */
test("evalRules: every operator, per column type", () => {
  const cols = [{ key: "n", type: "money" }, { key: "d", type: "datetime" }, { key: "s", type: "text" }, { key: "e", type: "enum" }];
  const row = { n: 500, d: new Date(2026, 10, 15, 13).getTime(), s: "Coromandel Logistics", e: "reject" };
  const ok = (field, op, value, value2) => R.evalRules(row, [{ field, op, value, value2 }], cols);
  assert.ok(ok("n", "gt", "499") && !ok("n", "gt", "500") && ok("n", "ge", "500"));
  assert.ok(ok("n", "lt", "501") && ok("n", "le", "500") && ok("n", "eq", "500") && ok("n", "ne", "1"));
  assert.ok(ok("n", "between", "600", "400"), "between accepts reversed bounds");
  assert.ok(!ok("n", "between", "501", "900") && !ok("n", "between", "100", ""));
  assert.ok(ok("d", "eq", "2026-11-15") && ok("d", "gt", "2026-11-14") && ok("d", "between", "2026-11-01", "2026-11-30"));
  assert.ok(ok("s", "contains", "mandel") && !ok("s", "contains", "reef") && ok("s", "eq", "coromandel logistics"));
  assert.ok(ok("e", "eq", "reject") && ok("e", "ne", "approve"));
  // AND across rules; empty values are ignored; nothing usable → no exception
  assert.ok(R.evalRules(row, [{ field: "n", op: "gt", value: "100" }, { field: "e", op: "eq", value: "reject" }], cols));
  assert.ok(!R.evalRules(row, [{ field: "n", op: "gt", value: "100" }, { field: "e", op: "eq", value: "approve" }], cols));
  assert.ok(R.evalRules(row, [{ field: "n", op: "gt", value: "100" }, { field: "e", op: "eq", value: "" }], cols));
  assert.ok(!R.evalRules(row, [{ field: "n", op: "gt", value: "" }], cols));
  assert.ok(!R.evalRules(row, [], cols));
  assert.ok(!R.evalRules({ n: null }, [{ field: "n", op: "lt", value: "5" }], cols), "blank cells never match");
});

test("operators per type", () => {
  assert.ok(R.opsFor("money").includes("between"));
  assert.deepEqual([...R.opsFor("enum")], ["eq", "ne"]);
  assert.ok(R.opsFor("text").includes("contains"));
});

test("every report's sample rule is valid and flags some rows in a year", () => {
  R.REPORTS.forEach((def) => {
    const out = R.run(def.id, DATA, params("yearly"));
    def.sampleRule.rules.forEach((r) => {
      const col = def.columns.find((c) => c.key === r.field);
      assert.ok(col, def.id + ": rule field is a column");
      assert.ok(R.opsFor(col.type).includes(r.op), def.id + ": operator fits the column");
    });
    const hits = out.rows.filter((row) => R.evalRules(row, def.sampleRule.rules, def.columns)).length;
    assert.ok(hits > 0 && hits < out.rows.length, def.id + ": sample rule flags " + hits + " of " + out.rows.length);
  });
});
