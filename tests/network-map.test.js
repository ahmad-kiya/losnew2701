/* Login network map maths (js/components/network-map.js): projection, land mask, fitting, routes. */
const test = require("node:test");
const assert = require("node:assert");
const { load } = require("./helpers/browser.js");

const M = load(["js/components/network-map.js"]).LOS.networkMapMath;
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test("Hammer projection: centre, edges, poles; north is up", () => {
  const c = M.project(0, 20);
  assert.ok(near(c.x, 0) && near(c.y, 0), "central meridian 20°E at the centre");
  assert.ok(near(M.project(0, -160 + 1e-9).x, -1, 1e-6), "west edge");
  assert.ok(near(M.project(0, 199.999999).x, 1, 1e-6), "east edge");
  assert.ok(near(M.project(90, 0).y, -1) && near(M.project(-90, 0).y, 1));
  assert.ok(M.project(51.5, -0.1).x < M.project(19.1, 72.9).x, "London west of Mumbai");
  for (const [lat, lon] of [[51, -114], [-34, 151], [70, 170]]) {
    const p = M.project(lat, lon);
    assert.ok(p.x * p.x + p.y * p.y <= 1 + 1e-9, "inside the unit ellipse");
  }
});

test("land mask: continents land, oceans sea", () => {
  assert.ok(M.isLand(20, 78), "India");
  assert.ok(M.isLand(-15, -55), "Brazil");
  assert.ok(M.isLand(-25, 135), "Australia");
  assert.ok(M.isLand(45, -100), "North America");
  assert.ok(!M.isLand(0, -30), "Atlantic");
  assert.ok(!M.isLand(-20, 80), "Indian Ocean");
  assert.ok(!M.isLand(0, -150), "Pacific");
  assert.ok(!M.isLand(-75, 0), "outside the stored band");
  const cells = M.landCells();
  assert.ok(cells.length > 3000 && cells.length < 4500, "cell count " + cells.length);
  assert.ok(cells.every((c) => M.isLand(c.lat, c.lon)));
});

test("fit keeps the ellipse inside the box", () => {
  for (const [w, h] of [[700, 500], [400, 600], [900, 260]]) {
    const b = M.fit(w, h, 10);
    assert.ok(b.rx * 2 <= w - 20 + 1e-9 && b.ry * 2 <= h - 20 + 1e-9, w + "x" + h);
    assert.ok(near(b.ry / b.rx, .75), "ellipse 4 : 3");
  }
  assert.strictEqual(M.fit(0, 0, 8).rx, 0);
});

test("routes bow upward and end on both hubs", () => {
  const a = { x: 100, y: 200 }, b = { x: 300, y: 260 };
  for (const [p, q] of [[a, b], [b, a]]) {
    const c = M.routeControl(p, q, .28);
    assert.ok(c.y < (p.y + q.y) / 2, "control above the chord");
    const s = M.quad(p, c, q, 0), e = M.quad(p, c, q, 1);
    assert.ok(near(s.x, p.x) && near(e.y, q.y));
  }
});
