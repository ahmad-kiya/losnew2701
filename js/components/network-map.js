/* =============================================================================
 * COMPONENT — Network map (login brand panel)
 * -----------------------------------------------------------------------------
 * A dotted world map on an elliptical (Hammer) projection with a graticule,
 * regional hubs and glowing connection routes; a light travels along each
 * route and the hubs pulse. Drawn on a <canvas>; decorative (aria-hidden).
 *
 *   var m = LOS.networkMap(canvasEl, { labels: { london: "London", … } });   m.stop();
 *
 * The canvas fills its parent box; the map is fitted inside it.
 * Colours: canvas `color` (dots / lines / labels), --map-route (routes),
 * --map-hub (hubs). prefers-reduced-motion: one still frame.
 * Land: 2° cells, Natural Earth 1:110m land (public domain) via world-atlas,
 * lat 82°N…58°S, one hex row per 2° of latitude (bit = land, west → east).
 * The maths (LOS.networkMapMath) is plain functions, unit tested in tests/network-map.test.js.
 * ========================================================================== */
(function (window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var RAD = Math.PI / 180;

  var LAND_STEP = 2, LAND_TOP = 82;
  var LAND = [
    "000000000017ff3fffffe000000000000040000000000",
    "00000000061df0ffffff0000f8000000003c000000000",
    "000000030027c3ffffff8000200000000006000000000",
    "0000000038afc007ffff00000000030007ffc001d8000",
    "0000000e88b7b003fffe000000000c003ffffec000000",
    "80180009fc33fc00fffa00000300041dff000010037fe",
    "00fe04018da270ff0007ffffe00fff120000000000020",
    "1f0000000000783e007fffff800140020000000000000",
    "ce0000000002e07f03fe1fff061400000000000000000",
    "00fffffffff8034078000003e7fffffffffffffffffff",
    "01fdffffffe01e0038000007e7ffffffffffffffff2f0",
    "007807ffffe01e4000000007e3ffffffffffffff82200",
    "001001fffff80fe000000182c7fffffffffffffe00f00",
    "0080007fffff9ff8000003820ffffffffffffffc00e00",
    "0000007fffff9ffc000006cfffffffffffffffffc0800",
    "0000003ffffffffc000000dfffffffffffffffff40000",
    "00000017ffffff460000007fffffffffffffffff40000",
    "0000000fffffffc10000007ffffffffffffffffe40000",
    "0000000fffffff600000007f7f97cffffffffffc00000",
    "0000000ffffffe00000007f19f03cffffffffff8c0000",
    "0000000ffffffc00000003c26f7fe7ffffffffe080000",
    "0000000ffffff000000007c02dffe7fffffff84080000",
    "00000007fffff0000000018740ffe7fffffffe6300000",
    "00000003fffff000000001fe022ffffffffffc4f00000",
    "00000001ffffc000000003ff000ffffffffffc1800000",
    "00000000ffff8000000007ffef7ffffffffffe0000000",
    "000000003fc04000000007ffffffdffffffffe0000000",
    "000000005f80400000001fffffefe7fffffffc0000000",
    "000000002f80000000001fffffe7f41ffffffc0000000",
    "000000000780c00000003ffffff7ff07fffff20000000",
    "000000000786100000007ffffffbfe07fcff000000000",
    "0000000003cc020000003ffffff9fe03f07e800000000",
    "0000000000fc000000003ffffff9f801e07f020000000",
    "00000000000f000000007ffffffde001c01f020000000",
    "000000000003000000003ffffffe8001c01f820000000",
    "0000000000010f0000003fffffff3000c013008000000",
    "000000000000aff000001fffffffe000a012000000000",
    "0000000000001ff800000fffffffe0002000008000000",
    "0000000000001fff00000687ffffc000002c180000000",
    "0000000000001fff80000001ffff80000014380000000",
    "0000000000003fff80000001ffff000000187a0000000",
    "0000000000003fffe0000003fffe0000000c781800000",
    "0000000000003ffffc000001fffc00000006762b80000",
    "0000000000007fffff000000fffc000000020101e0000",
    "0000000000003fffff800000fffc00000001c001f0800",
    "0000000000001fffff000000fffc000000000880d0200",
    "0000000000001ffffe0000007ffc00000000000000000",
    "0000000000000ffffe000000fffc20000000001c40000",
    "0000000000000ffffe000000fffc2000000000fc60040",
    "00000000000003fffc000000fff8e000000001fe60000",
    "00000000000001fffc000000fff0e000000001ffe0000",
    "00000000000001fffc0000007ff0c00000000ffff8080",
    "00000000000001fff00000007ff0c00000001ffff8000",
    "00000000000001ffc00000007fe0800000001ffffc000",
    "00000000000001ffc00000003fc0000000001ffffe000",
    "00000000000003ff800000003fc0000000001ffffe000",
    "00000000000003ff800000001f80000000000ffffe000",
    "00000000000003ff000000001f00000000000f07fc000",
    "00000000000003f8000000000000000000000801f8008",
    "00000000000007fc000000000000000000000000f8004",
    "00000000000007e000000000000000000000000000006",
    "00000000000007a00000000000000000000000003000c",
    "00000000000003c000000000000000000000000010018",
    "000000000000078000000000000000000000000000030",
    "000000000000078000000000000000000000000000000",
    "0000000000000f0000000000000000080000000000000",
    "0000000000000e0000000000000000000000000000000",
    "000000000000070000000000000000000000000000000",
    "000000000000030000000000000000000000000000000",
    "000000000000000000000000000000000000000000000",
    "000000000000000000000000000000000000000000000"
  ];

  /* ------------------------------------------------------------- Maths */
  var LON0 = 20;          // central meridian (Americas left, Australia right)
  var Y_STRETCH = 1.5;    // Hammer is 2:1; the map ellipse is rounder (height = 0.75 × width)

  // Hammer projection, unit coordinates: x −1…1 (west → east), y −1…1 (north = −1, screen-down positive)
  function project(lat, lon) {
    var l = ((lon - LON0 + 540) % 360 - 180) * RAD, p = lat * RAD;
    var d = Math.sqrt(1 + Math.cos(p) * Math.cos(l / 2));
    return { x: Math.cos(p) * Math.sin(l / 2) / d, y: -Math.sin(p) / d };
  }

  // Land cell centres as { lat, lon }
  function landCells() {
    var out = [];
    LAND.forEach(function (row, r) {
      for (var c = 0; c < row.length * 4; c++) {
        if ((parseInt(row.charAt(c >> 2), 16) >> (3 - (c & 3))) & 1) {
          out.push({ lat: LAND_TOP - r * LAND_STEP - LAND_STEP / 2, lon: -180 + c * LAND_STEP + LAND_STEP / 2 });
        }
      }
    });
    return out;
  }

  // Is (lat, lon) land? (cells outside the stored band are sea)
  function isLand(lat, lon) {
    var r = Math.floor((LAND_TOP - lat) / LAND_STEP), c = Math.floor((((lon + 180) % 360 + 360) % 360) / LAND_STEP);
    var row = LAND[r];
    if (!row) return false;
    return !!((parseInt(row.charAt(c >> 2), 16) >> (3 - (c & 3))) & 1);
  }

  // Map box that fits a w × h area (ellipse 2 : Y_STRETCH), centred
  function fit(w, h, pad) {
    var aw = w - pad * 2, ah = h - pad * 2;
    var rx = Math.max(0, Math.min(aw / 2, ah / Y_STRETCH));
    return { cx: w / 2, cy: h / 2, rx: rx, ry: rx * Y_STRETCH / 2 };
  }

  // Route from a to b (screen points) as a quadratic curve bowed "up" the screen
  function routeControl(a, b, bow) {
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1, nx = dy / len, ny = -dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; }        // always bow upward
    return { x: mx + nx * len * bow, y: my + ny * len * bow };
  }

  function quad(a, c, b, t) {
    var u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  }

  LOS.networkMapMath = { project: project, landCells: landCells, isLand: isLand, fit: fit, routeControl: routeControl, quad: quad };

  /* ------------------------------------------------------------ Content */
  // Hubs: key → lat, lon, label side on screen (left / right / up / down and pairs); the map is never mirrored
  var HUBS = {
    calgary:   [51.0, -114.1, "left-up"],
    newJersey: [40.2, -74.5, "left"],
    london:    [51.5, -0.1, "up"],
    dubai:     [25.2, 55.3, "left-down"],
    mumbai:    [19.1, 72.9, "right-down"],
    singapore: [1.35, 103.8, "right"],
    sydney:    [-33.9, 151.2, "right-down"],
    capeTown:  [-33.9, 18.4, "right-down"],
    saoPaulo:  [-23.6, -46.6, "left"]
  };
  // [from, to, strong?]
  var ROUTES = [
    ["calgary", "london", 1], ["london", "dubai", 1], ["dubai", "mumbai", 1], ["mumbai", "singapore", 1],
    ["singapore", "sydney", 1], ["newJersey", "saoPaulo", 1], ["newJersey", "london", 0],
    ["saoPaulo", "capeTown", 0], ["capeTown", "mumbai", 0]
  ];
  var ROUTE_TIME = 3.2;   // seconds for a light to cross a route

  LOS.networkMap = function (canvas, opts) {
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return { stop: function () {} };
    opts = opts || {};
    var labels = opts.labels || {};

    var cells = landCells();
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var W = 0, H = 0, dpr = 1, raf = 0, box = null, base = null, hubs = {}, routes = [];
    var ink = "#fff", route = "#7dd3fc", hub = "#9be15d", font = "sans-serif";

    function pt(lat, lon) {
      var p = project(lat, lon);
      return { x: box.cx + p.x * box.rx, y: box.cy + p.y * box.ry };
    }

    function readStyle() {
      var cs = window.getComputedStyle(canvas);
      ink = cs.color || ink;
      route = (cs.getPropertyValue("--map-route") || "").trim() || route;
      hub = (cs.getPropertyValue("--map-hub") || "").trim() || hub;
      font = cs.fontFamily || font;
    }

    // Static layer: ellipse, graticule, axes, land dots
    function paintBase() {
      base = document.createElement("canvas");
      base.width = Math.round(W * dpr); base.height = Math.round(H * dpr);
      var b = base.getContext("2d");
      b.setTransform(dpr, 0, 0, dpr, 0, 0);
      var cx = box.cx, cy = box.cy, rx = box.rx, ry = box.ry;

      // Soft halo + body
      var halo = b.createRadialGradient(cx, cy, ry * .2, cx, cy, rx * 1.05);
      halo.addColorStop(0, "rgba(56, 142, 255, .16)"); halo.addColorStop(1, "rgba(56, 142, 255, 0)");
      b.fillStyle = halo;
      b.beginPath(); b.ellipse(cx, cy, rx * 1.05, ry * 1.12, 0, 0, Math.PI * 2); b.fill();

      // Outer rings
      b.strokeStyle = route; b.lineWidth = 1;
      b.globalAlpha = .45; b.beginPath(); b.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); b.stroke();
      b.globalAlpha = .18; b.beginPath(); b.ellipse(cx, cy, rx * 1.05, ry * 1.08, 0, 0, Math.PI * 2); b.stroke();

      // Graticule
      b.strokeStyle = ink; b.globalAlpha = .08; b.lineWidth = .8;
      var lat, lon, p;
      b.beginPath();
      for (lon = -180; lon <= 180; lon += 30) {
        for (lat = -90; lat <= 90; lat += 3) {
          p = pt(lat, lon + LON0 + (lon === 180 ? -.001 : 0));
          if (lat === -90) b.moveTo(p.x, p.y); else b.lineTo(p.x, p.y);
        }
      }
      for (lat = -60; lat <= 60; lat += 30) {
        for (lon = -180; lon <= 180; lon += 3) {
          p = pt(lat, LON0 + Math.max(-179.999, Math.min(179.999, lon)));
          if (lon === -180) b.moveTo(p.x, p.y); else b.lineTo(p.x, p.y);
        }
      }
      b.stroke();

      // Dotted axes through the centre
      b.globalAlpha = .22; b.setLineDash([1.5, 4]);
      b.beginPath();
      b.moveTo(cx - rx * 1.1, cy); b.lineTo(cx + rx * 1.1, cy);
      b.moveTo(cx, cy - ry * 1.15); b.lineTo(cx, cy + ry * 1.15);
      b.stroke(); b.setLineDash([]);

      // Land dots: brighter toward the centre
      // (one dot per screen cell, so the bunched-up cells near the poles don't form dashes)
      var size = Math.max(1, Math.min(2, rx / 200)), gridPx = Math.max(2.5, rx / 115), seen = {};
      b.fillStyle = ink;
      cells.forEach(function (c) {
        var q = pt(c.lat, c.lon), key = Math.round(q.x / gridPx) + ":" + Math.round(q.y / gridPx);
        if (seen[key]) return;
        seen[key] = 1;
        var k = 1 - Math.min(1, Math.hypot((q.x - cx) / rx, (q.y - cy) / ry));
        b.globalAlpha = .22 + k * .3;
        b.fillRect(q.x - size / 2, q.y - size / 2, size, size);
      });
      b.globalAlpha = 1;
    }

    function layout() {
      var host = canvas.parentElement || canvas;
      W = host.clientWidth; H = host.clientHeight;
      if (!W || !H) return;
      dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      readStyle();
      box = fit(W, H, Math.max(8, W * .02));
      hubs = {};
      Object.keys(HUBS).forEach(function (k) { hubs[k] = pt(HUBS[k][0], HUBS[k][1]); });
      routes = ROUTES.map(function (r, i) {
        var a = hubs[r[0]], b = hubs[r[1]];
        return { a: a, b: b, c: routeControl(a, b, .28), strong: !!r[2], delay: i * .45 };
      });
      paintBase();
      if (still) draw(0);
    }

    function label(key, p) {
      var text = labels[key];
      if (!text) return;
      var side = HUBS[key][2], gap = 10, x = p.x, y = p.y;
      ctx.textAlign = /left/.test(side) ? "right" : /right/.test(side) ? "left" : "center";
      ctx.textBaseline = "middle";
      if (/left/.test(side)) x -= gap;
      if (/right/.test(side)) x += gap;
      if (/up/.test(side)) y -= gap + (side === "up" ? 4 : 2);
      if (/down/.test(side)) y += gap + (side === "down" ? 4 : 2);
      ctx.fillText(text, x, y);
    }

    function draw(time) {
      if (!W || !base) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";

      // Routes: glow pass + line
      routes.forEach(function (r) {
        ctx.strokeStyle = route;
        ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.quadraticCurveTo(r.c.x, r.c.y, r.b.x, r.b.y);
        if (r.strong) {
          ctx.globalAlpha = .18; ctx.lineWidth = 6; ctx.stroke();
          ctx.globalAlpha = .9; ctx.lineWidth = 1.6; ctx.stroke();
        } else {
          ctx.globalAlpha = .35; ctx.lineWidth = 1; ctx.stroke();
        }
      });

      // Travelling lights
      ctx.fillStyle = "#fff";
      routes.forEach(function (r) {
        var t = still ? .5 : ((time - r.delay) % ROUTE_TIME + ROUTE_TIME) % ROUTE_TIME / ROUTE_TIME;
        var p = quad(r.a, r.c, r.b, t), fade = Math.sin(Math.PI * t);
        ctx.globalAlpha = (r.strong ? .95 : .6) * fade;
        ctx.beginPath(); ctx.arc(p.x, p.y, r.strong ? 2.4 : 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = .25 * fade;
        ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      });

      // Hubs: pulse ring, halo, core
      Object.keys(hubs).forEach(function (k, i) {
        var p = hubs[k], pulse = still ? .4 : (time * .5 + i * .23) % 1;
        ctx.fillStyle = hub;
        ctx.globalAlpha = .3 * (1 - pulse);
        ctx.beginPath(); ctx.arc(p.x, p.y, 5 + pulse * 12, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = .28;
        ctx.beginPath(); ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = hub; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 7.5, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      });

      // Labels
      ctx.globalAlpha = .92; ctx.fillStyle = ink;
      ctx.font = "500 " + Math.max(10, Math.min(13, box.rx / 26)).toFixed(1) + "px " + font;
      ctx.direction = document.documentElement.dir === "rtl" ? "rtl" : "ltr";
      Object.keys(hubs).forEach(function (k) { label(k, hubs[k]); });
      ctx.globalAlpha = 1;
    }

    function loop(ts) {
      // Skip the work while the panel is hidden (phones / tablets)
      if (canvas.offsetParent !== null) {
        if (!W && canvas.parentElement && canvas.parentElement.clientWidth) layout();
        draw(ts / 1000);
      }
      raf = window.requestAnimationFrame(loop);
    }

    layout();
    window.addEventListener("resize", layout);
    // Labels use the page font: redraw once web fonts are in
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (still) draw(0); });
    if (!still) raf = window.requestAnimationFrame(loop);

    return {
      stop: function () {
        window.cancelAnimationFrame(raf);
        window.removeEventListener("resize", layout);
      }
    };
  };

})(window);
