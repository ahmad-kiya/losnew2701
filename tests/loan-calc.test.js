const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const LC = load(["js/components/loan-calc.js"]).LOS.loanCalc;

test("BRD example: 100,000 / 12 months / 18% gives a 9,168 instalment", () => {
  const sim = LC.simulate(100000, 12, "monthly", 18, "standard", "2026-01-15");
  assert.equal(sim.n, 12);
  assert.equal(sim.rows[0].amount, 9168);
  assert.equal(sim.rows[11].balance, 0);
});

test("breakdown splits the schedule into principal + interest = total paid", () => {
  for (const type of ["standard", "balloon", "flexi"]) {
    const sim = LC.simulate(250000, 36, "monthly", 12.5, type, "2026-01-15");
    const b = LC.breakdown(sim.rows);
    const paid = sim.rows.reduce((s, r) => s + r.amount, 0);
    assert.equal(b.principal, 250000, type + " principal");
    assert.equal(b.interest, sim.rows.at(-1).cumInterest, type + " interest");
    assert.ok(Math.abs(b.total - paid) < 0.005, type + " total = sum of instalments");
    assert.ok(Math.abs(b.principal + b.interest - b.total) < 0.005, type + " parts add up");
    assert.equal(b.firstInstalment, sim.rows[0].amount);
  }
});

test("breakdown changes with the inputs (chart data follows the values)", () => {
  const short = LC.breakdown(LC.simulate(100000, 12, "monthly", 18, "standard", "2026-01-15").rows);
  const long = LC.breakdown(LC.simulate(100000, 60, "monthly", 18, "standard", "2026-01-15").rows);
  assert.ok(long.interest > short.interest);
  assert.ok(long.interestPct > short.interestPct);
});

test("zero rate: no interest, 0% share", () => {
  const b = LC.breakdown(LC.simulate(12000, 12, "monthly", 0, "standard", "2026-01-15").rows);
  assert.equal(b.interest, 0);
  assert.equal(b.interestPct, 0);
  assert.equal(b.total, 12000);
});

test("monthly dates keep the day, clamped to month end", () => {
  assert.equal(LC.addPeriods("2026-01-31", "monthly", 1), "2026-02-28");
  assert.equal(LC.addPeriods("2026-01-15", "fortnightly", 2), "2026-02-12");
});

test("slider step: round values, about 200 stops, at least 1", () => {
  assert.equal(LC.sliderStep(10000, 500000), 2500);
  assert.equal(LC.sliderStep(5000, 250000), 2000);
  assert.equal(LC.sliderStep(50000, 1500000), 10000);
  assert.equal(LC.sliderStep(12, 84), 1);
  assert.equal(LC.sliderStep(100, 100), 1);
});

test("rate band: scheme rate ±5 points in 0.25 steps, never below 0", () => {
  assert.deepEqual({ ...LC.rateBand(18) }, { min: 13, max: 23, step: 0.25, base: 18 });
  assert.deepEqual({ ...LC.rateBand(7.75) }, { min: 2.75, max: 12.75, step: 0.25, base: 7.75 });
  const low = LC.rateBand(3.1);
  assert.equal(low.max, 8.1);
  assert.ok(low.min >= 0 && low.min < 0.25, "lower end near 0: " + low.min);
  // the scheme rate sits exactly on a slider stop
  assert.ok(Math.abs(((3.1 - low.min) / 0.25) % 1) < 1e-9);
});

test("a higher simulated rate gives more interest on the same loan", () => {
  const at = (r) => LC.breakdown(LC.simulate(100000, 12, "monthly", r, "standard", "2026-01-15").rows);
  assert.ok(at(20).interest > at(18).interest);
  assert.ok(at(13).interest < at(18).interest);
  assert.equal(at(20).principal, 100000);
});

test("Bullet: interest each period, the principal with the last instalment", () => {
  const sim = LC.simulate(12000, 12, "monthly", 12, "bullet", "2027-01-15");
  assert.equal(sim.rows[0].amount, 120);
  assert.equal(sim.rows[0].principal, 0);
  assert.equal(sim.rows[10].balance, 12000);
  assert.equal(sim.rows[11].amount, 12120);
  assert.equal(sim.rows[11].balance, 0);
});

test("Flat: interest on the original amount spread evenly, equal instalments", () => {
  const sim = LC.simulate(12000, 12, "monthly", 12, "standard", "2027-01-15", "flat");
  assert.equal(sim.rows[0].interest, 120);
  assert.equal(sim.rows[0].amount, 1120);
  assert.equal(sim.rows[11].cumInterest, 1440);
  assert.equal(sim.rows[11].balance, 0);
  assert.equal(LC.breakdown(sim.rows).total, 13440);
  // reducing is still the default
  assert.equal(LC.simulate(12000, 12, "monthly", 12, "standard", "2027-01-15").rows[11].cumInterest < 1440, true);
});
