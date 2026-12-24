/* =============================================================================
 * COMPONENT — Dashboard layout (LOS.dashLayout)  ·  SF-61
 * -----------------------------------------------------------------------------
 * Order of the dashboard widgets (chart cards), saved per user. The order
 * logic is plain functions with no DOM, so it is unit tested in Node
 * (tests/dash-layout.test.js); the page wires drag-and-drop and keys to it.
 *
 *   LOS.dashLayout.parse("b,a")                       → ["b", "a"]
 *   LOS.dashLayout.normalize(saved, known)            → saved order, unknown ids
 *                                                       dropped, new ids appended
 *   LOS.dashLayout.place(order, id, refId, after)     → id moved before / after refId
 *   LOS.dashLayout.userKey("dashOrder", "sara")       → "dashOrder.sara"
 *
 * Split layout (views/dashboard.html): the Work Queue tiles are a full-width
 * strip at the top or bottom, the charts a 60% panel at the start or end side,
 * the other sections a two-column panel beside it.
 *   LOS.dashLayout.frame(order)                       → order with both at an edge
 *   LOS.dashLayout.snap(next, prev, movedId)          → same, after one move
 *   LOS.dashLayout.slots([folded, …])                 → grid place of each card
 *   LOS.dashLayout.inPeriod(when, "weekly", now)      → inside the chart period?
 * ========================================================================== */
(function (window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};

  /** "a,b,,c" → ["a", "b", "c"] (anything that is not a string → []) */
  function parse(str) {
    return typeof str === "string" ? str.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : [];
  }

  /**
   * The saved order made safe for the widgets that exist now: unknown and
   * duplicate ids are dropped, widgets missing from the saved order (e.g. added
   * in a later release) are appended in their default order.
   */
  function normalize(saved, known) {
    var out = [];
    (saved || []).forEach(function (id) {
      if (known.indexOf(id) > -1 && out.indexOf(id) === -1) out.push(id);
    });
    known.forEach(function (id) { if (out.indexOf(id) === -1) out.push(id); });
    return out;
  }

  /**
   * New order with `id` placed just before (after = false) or just after
   * (after = true) `refId`. Unknown id, or id === refId → copy of the order.
   */
  function place(order, id, refId, after) {
    var out = order.slice();
    var from = out.indexOf(id);
    if (from === -1 || id === refId || out.indexOf(refId) === -1) return out;
    out.splice(from, 1);
    var to = out.indexOf(refId) + (after ? 1 : 0);
    out.splice(to, 0, id);
    return out;
  }

  /** True when both orders list the same ids in the same order */
  function same(a, b) {
    return a.length === b.length && a.every(function (id, i) { return id === b[i]; });
  }

  /** Storage key per signed-in user ("base" when nobody is signed in) */
  function userKey(base, loginId) {
    return loginId ? base + "." + loginId : base;
  }

  /* ------------------------------------------------------- Split layout */
  var STRIP = "stats", MAIN = "charts";

  function build(order, stripFirst, mainFirst) {
    var side = order.filter(function (id) { return id !== STRIP && id !== MAIN; });
    var body = mainFirst ? [MAIN].concat(side) : side.concat(MAIN);
    return stripFirst ? [STRIP].concat(body) : body.concat(STRIP);
  }

  /** Any saved order → the nearest one the split layout can show */
  function frame(order) {
    var rest = order.filter(function (id) { return id !== STRIP; });
    return build(order, order.indexOf(STRIP) < order.length / 2, rest.indexOf(MAIN) < rest.length / 2);
  }

  /**
   * After `id` moved from `prev` (a framed order) to `next`: the strip and the
   * chart panel jump to the other edge instead of stopping in between, also
   * when another section is moved past them.
   */
  function snap(next, prev, id) {
    function before(order, a, b) { return order.indexOf(a) < order.indexOf(b); }
    function crossed(other) { return id !== other && before(next, id, other) !== before(prev, id, other); }
    var up = next.indexOf(id) < prev.indexOf(id);
    var stripFirst = prev[0] === STRIP;
    var mainFirst = prev[stripFirst ? 1 : 0] === MAIN;
    if (same(next, prev)) return prev.slice();

    if (id === STRIP) stripFirst = up;
    else if (crossed(STRIP)) stripFirst = !stripFirst;

    if (id === MAIN) {
      var pastSide = next.some(function (o) { return o !== STRIP && o !== MAIN && crossed(o); });
      if (pastSide) mainFirst = up;
    } else if (id !== STRIP && crossed(MAIN)) mainFirst = !mainFirst;

    return build(next, stripFirst, mainFirst);
  }

  /**
   * Grid place of each card in a panel of two columns. The panel has 7 row
   * tracks: head · gap · 1fr · gap · 1fr · gap · head, so a folded card keeps
   * only its head and the card above / below it takes the rest of the column.
   *   folded   [true | false, …] per visible card, in order
   *   returns  [{ col, span, from, to }] (1-based grid lines)
   */
  function slots(folded) {
    var n = folded.length;
    return folded.map(function (self, i) {
      var top = i < 2, mate = top ? i + 2 : i - 2, has = mate < n;
      var out = { col: i % 2 + 1, span: n === 1 ? 2 : 1 };
      if (top) {
        out.from = 1;
        out.to = self ? 2 : !has ? 8 : folded[mate] ? 6 : 4;
      } else {
        out.from = folded[mate] ? 3 : self ? 7 : 5;
        out.to = self && folded[mate] ? 4 : 8;
      }
      return out;
    });
  }

  /* -------------------------------------------------- Chart period */
  var HOURS = { daily: 24, weekly: 7 * 24, monthly: 30 * 24, yearly: 365 * 24 };

  /**
   * Is `when` (Date, timestamp or "YYYY-MM-DD") inside the rolling period that
   * ends at `now`? daily = last 24 hours, weekly = 7 days, monthly = 30 days,
   * yearly = 365 days. No period → always; no date → never.
   */
  function inPeriod(when, period, now) {
    if (!HOURS[period]) return true;
    if (when === null || when === undefined || when === "") return false;
    var ms = new Date(when).getTime();
    return !isNaN(ms) && ms >= now - HOURS[period] * 36e5;
  }

  LOS.dashLayout = { inPeriod: inPeriod, parse: parse, normalize: normalize, place: place, same: same, userKey: userKey,
    frame: frame, snap: snap, slots: slots };

})(window);
