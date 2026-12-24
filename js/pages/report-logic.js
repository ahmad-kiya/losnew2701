/* =============================================================================
 * REPORTS — calculation and policy logic (BRD §21.11). No DOM access.
 * -----------------------------------------------------------------------------
 * Plain functions so they can be unit tested in Node (tests/reports.test.js).
 * Data comes from js/pages/report-data.js (LOS_REPORT.dataset); the screens
 * are js/pages/reports-page.js and js/pages/report-view-page.js.
 *
 *   LOS_REPORT.periodRange(type, ref, from, to) → { start, end } (ms, end exclusive)
 *   LOS_REPORT.bucketUnit(type, range)          → "day" | "month" | "quarter"
 *   LOS_REPORT.buckets(range, unit)             → [{ key, start, end }]
 *   LOS_REPORT.stageAt(rec, t)                  → "lead" | stage id | "closed" | null
 *   LOS_REPORT.REPORTS                          report definitions (config)
 *   LOS_REPORT.run(id, data, params)            → { tiles, chart, rows }
 *   LOS_REPORT.evalRules(row, rules, columns)   exception rules (AND)
 *   LOS_REPORT.OPERATORS / opsFor(type)         operators per column type
 *
 * A report is a config entry: area, title / description keys, filters, default
 * period, typed columns, a sample exception rule and a compute function. A new
 * report is a new entry here — the viewer renders it without page changes.
 *
 * Record model (report-data.js):
 *   { id, appId, name, segment: "retail" | "corporate", branch, product, subProduct,
 *     amount, source, officer, createdAt, convertedAt, closedAt,
 *     outcome: null | "rejected" | "declined" | "disbursed", reason, disbursedAmount,
 *     stages: [{ id, start, end }] }        (times in ms; end null = current stage)
 * Audit event: { at, user, role, action, entity, entityId, field, oldValue, newValue, ip, branch }
 * ========================================================================== */
(function (window) {
  "use strict";

  var DAY = 864e5, HOUR = 36e5;
  var STAGE_IDS = ["preliminary", "verification", "creditAssessment", "offering", "preDisbursement", "disbursement"];

  /* -------------------------------------------------------------- Dates */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  /** Local "YYYY-MM-DD" for a time (ms) */
  function isoDay(t) { var d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  /** Local midnight (ms) for "YYYY-MM-DD" */
  function parseDay(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : NaN;
  }

  /**
   * Period covered by a report.
   *   daily | monthly | quarterly | yearly → the day / month / quarter / year holding `ref`
   *   adhoc → from … to (inclusive; swapped when reversed)
   */
  function periodRange(type, ref, from, to) {
    if (type === "adhoc") {
      var a = parseDay(from), b = parseDay(to);
      if (isNaN(a) || isNaN(b)) return null;
      if (a > b) { var x = a; a = b; b = x; }
      return { start: a, end: new Date(new Date(b).getFullYear(), new Date(b).getMonth(), new Date(b).getDate() + 1).getTime() };
    }
    var r = parseDay(ref);
    if (isNaN(r)) return null;
    var d = new Date(r), y = d.getFullYear(), m = d.getMonth();
    switch (type) {
      case "daily": return { start: r, end: new Date(y, m, d.getDate() + 1).getTime() };
      case "monthly": return { start: new Date(y, m, 1).getTime(), end: new Date(y, m + 1, 1).getTime() };
      case "quarterly": var q = Math.floor(m / 3) * 3; return { start: new Date(y, q, 1).getTime(), end: new Date(y, q + 3, 1).getTime() };
      case "yearly": return { start: new Date(y, 0, 1).getTime(), end: new Date(y + 1, 0, 1).getTime() };
    }
    return null;
  }

  /** Chart granularity for a period */
  function bucketUnit(type, range) {
    if (type === "daily" || type === "monthly") return "day";
    if (type === "quarterly" || type === "yearly") return "month";
    var days = Math.round((range.end - range.start) / DAY);
    return days <= 31 ? "day" : days <= 400 ? "month" : "quarter";
  }

  /** Bucket key for a time: "2026-11-03" | "2026-11" | "2026-Q4" */
  function bucketKey(t, unit) {
    var d = new Date(t);
    if (unit === "day") return isoDay(t);
    if (unit === "month") return d.getFullYear() + "-" + pad(d.getMonth() + 1);
    return d.getFullYear() + "-Q" + (Math.floor(d.getMonth() / 3) + 1);
  }

  /** Consecutive buckets covering the range */
  function buckets(range, unit) {
    var out = [], d = new Date(range.start);
    while (d.getTime() < range.end) {
      var next = unit === "day" ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
        : unit === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1)
        : new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3 + 3, 1);
      out.push({ key: bucketKey(d.getTime(), unit), start: d.getTime(), end: Math.min(next.getTime(), range.end) });
      d = next;
    }
    return out;
  }

  function inRange(t, range) { return t !== null && t !== undefined && t >= range.start && t < range.end; }

  /* ------------------------------------------------------------ Records */
  /** Where a record stood at time t */
  function stageAt(rec, t) {
    if (t < rec.createdAt) return null;
    if (rec.closedAt !== null && rec.closedAt !== undefined && t >= rec.closedAt) return "closed";
    if (!rec.convertedAt || t < rec.convertedAt) return "lead";
    for (var i = 0; i < rec.stages.length; i++) {
      var s = rec.stages[i];
      if (t >= s.start && (s.end === null || t < s.end)) return s.id;
    }
    return rec.stages.length ? rec.stages[rec.stages.length - 1].id : "lead";
  }

  /** Start of the stage the record is in at time t */
  function stageStart(rec, t) {
    var at = stageAt(rec, t);
    if (at === "lead") return rec.createdAt;
    var s = rec.stages.filter(function (x) { return x.id === at && t >= x.start; }).pop();
    return s ? s.start : rec.createdAt;
  }

  /** Branch / product / segment filters ("" or missing = all) */
  function applyFilters(rows, f) {
    f = f || {};
    return rows.filter(function (r) {
      return (!f.branch || r.branch === f.branch) && (!f.product || r.product === f.product) &&
        (!f.segment || r.segment === f.segment);
    });
  }

  function sum(rows, key) { return rows.reduce(function (a, r) { return a + (+r[key] || 0); }, 0); }
  function round(n, dp) { var p = Math.pow(10, dp || 0); return Math.round(n * p) / p; }
  function pct(a, b) { return b ? round(a / b * 100, 1) : 0; }
  function count(rows, fn) { return rows.filter(fn).length; }

  /* ---------------------------------------------------------- Rules */
  // Operators per column type (exception reporting)
  var OPERATORS = {
    number: ["gt", "ge", "lt", "le", "eq", "ne", "between"],
    date: ["gt", "ge", "lt", "le", "eq", "ne", "between"],
    text: ["contains", "eq", "ne"],
    enum: ["eq", "ne"]
  };
  function kind(type) {
    if (type === "money" || type === "num" || type === "hours" || type === "pct" || type === "days") return "number";
    if (type === "date" || type === "datetime") return "date";
    return type === "enum" ? "enum" : "text";
  }
  function opsFor(type) { return OPERATORS[kind(type)]; }

  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  /** One rule against one row. Rules with an empty value never match. */
  function evalRule(row, rule, col) {
    if (!col || rule.value === "" || rule.value === null || rule.value === undefined) return false;
    var k = kind(col.type), v = row[rule.field], a, b, c;
    if (v === null || v === undefined || v === "") return false;
    if (k === "number") { a = +v; b = +rule.value; c = +rule.value2; if (isNaN(a) || isNaN(b)) return false; }
    else if (k === "date") { a = typeof v === "number" ? isoDay(v) : String(v).slice(0, 10); b = String(rule.value); c = String(rule.value2 || ""); }
    else { a = String(v).toLowerCase(); b = String(rule.value).toLowerCase(); }
    switch (rule.op) {
      case "eq": return cmp(a, b) === 0;
      case "ne": return cmp(a, b) !== 0;
      case "gt": return cmp(a, b) > 0;
      case "ge": return cmp(a, b) >= 0;
      case "lt": return cmp(a, b) < 0;
      case "le": return cmp(a, b) <= 0;
      case "contains": return a.indexOf(b) > -1;
      case "between":
        if (c === "" || (typeof c === "number" && isNaN(c))) return false;
        var lo = cmp(b, c) <= 0 ? b : c, hi = lo === b ? c : b;
        return cmp(a, lo) >= 0 && cmp(a, hi) <= 0;
    }
    return false;
  }

  /** All rules must match (AND). No usable rules → no exceptions. */
  function evalRules(row, rules, columns) {
    var byKey = {};
    (columns || []).forEach(function (c) { byKey[c.key] = c; });
    var usable = (rules || []).filter(function (r) { return byKey[r.field] && r.value !== "" && r.value !== undefined && r.value !== null; });
    if (!usable.length) return false;
    return usable.every(function (r) { return evalRule(row, r, byKey[r.field]); });
  }

  /* ------------------------------------------------------------ Reports */
  //   type: text | enum | money | num | pct | hours | days | date | datetime
  //   label: locale-key prefix for enum values (value appended), or "map:<name>"
  //          for values the page translates through a lookup (branch, product …)
  function col(key, titleKey, type, extra) {
    var c = { key: key, titleKey: titleKey, type: type || "text" };
    for (var k in extra) c[k] = extra[k];
    return c;
  }

  function recRow(r) {
    return { leadId: r.id, appId: r.appId || "", name: r.name, segment: r.segment, branch: r.branch, product: r.product,
      subProduct: r.subProduct, amount: r.amount, officer: r.officer };
  }

  var REPORTS = [
    /* ---- Daily Pipeline: open work as at the end of the period, by stage */
    {
      id: "pipeline", area: "application", menuId: "reports.daily",
      titleKey: "nav.reports.daily", descKey: "rep.desc.pipeline", defaultPeriod: "daily",
      filters: ["branch", "product", "segment"],
      columns: [
        col("leadId", "rep.col.leadId", "num"), col("appId", "rep.col.appId"), col("name", "rep.col.customer"),
        col("segment", "pd.segment", "enum", { label: "pd.segment." }), col("branch", "lead.branch", "enum", { label: "map:branch" }),
        col("subProduct", "lead.subProduct", "enum", { label: "map:subProduct" }), col("amount", "rep.col.amount", "money"),
        col("stage", "rep.col.stage", "enum", { label: "map:stage" }), col("stageSince", "rep.col.stageSince", "date"),
        col("daysInStage", "rep.col.daysInStage", "days"), col("officer", "rep.col.officer")
      ],
      sampleRule: { nameKey: "rep.sample.pipeline", rules: [{ field: "daysInStage", op: "gt", value: "5" }] },
      compute: function (data, p) {
        var at = p.range.end - 1;
        var recs = applyFilters(data.records, p.filters);
        var open = recs.filter(function (r) { var s = stageAt(r, at); return s && s !== "closed"; });
        var rows = open.map(function (r) {
          var since = stageStart(r, at);
          return Object.assign(recRow(r), { stage: stageAt(r, at), stageSince: since, daysInStage: Math.floor((Math.min(at, p.now) - since) / DAY) });
        });
        var labels = ["lead"].concat(STAGE_IDS);
        function series(seg) { return labels.map(function (s) { return count(rows, function (r) { return r.stage === s && r.segment === seg; }); }); }
        return {
          tiles: [
            { key: "rep.tile.openApps", value: count(rows, function (r) { return r.stage !== "lead"; }), fmt: "num" },
            { key: "rep.tile.openLeads", value: count(rows, function (r) { return r.stage === "lead"; }), fmt: "num" },
            { key: "rep.tile.pipelineAmount", value: sum(rows, "amount"), fmt: "money" },
            { key: "rep.tile.newInPeriod", value: count(recs, function (r) { return inRange(r.createdAt, p.range); }), fmt: "num" }
          ],
          chart: { type: "bar", stacked: true, titleKey: "rep.chart.byStage", labels: labels.map(function (s) { return { map: "stage", v: s }; }),
            series: [{ labelKey: "pd.segment.retail", color: "blue", data: series("retail") },
                     { labelKey: "pd.segment.corporate", color: "amber", data: series("corporate") }] },
          rows: rows
        };
      }
    },

    /* ---- Disbursement Summary */
    {
      id: "disbursement", area: "disbursement", menuId: "reports.disbursed",
      titleKey: "nav.reports.disbursed", descKey: "rep.desc.disbursement", defaultPeriod: "monthly",
      filters: ["branch", "product", "segment"],
      columns: [
        col("appId", "rep.col.appId"), col("name", "rep.col.customer"), col("segment", "pd.segment", "enum", { label: "pd.segment." }),
        col("branch", "lead.branch", "enum", { label: "map:branch" }), col("subProduct", "lead.subProduct", "enum", { label: "map:subProduct" }),
        col("amount", "rep.col.sanctioned", "money"), col("disbursedAmount", "rep.col.disbursed", "money"),
        col("disbursedOn", "rep.col.disbursedOn", "date"), col("tatDays", "rep.col.tatDays", "days"), col("officer", "rep.col.officer")
      ],
      sampleRule: { nameKey: "rep.sample.disbursement", rules: [{ field: "disbursedAmount", op: "gt", value: "200000" }] },
      compute: function (data, p) {
        var done = applyFilters(data.records, p.filters).filter(function (r) { return r.outcome === "disbursed" && inRange(r.closedAt, p.range); });
        var rows = done.map(function (r) {
          return Object.assign(recRow(r), { disbursedAmount: r.disbursedAmount, disbursedOn: r.closedAt,
            tatDays: Math.round((r.closedAt - r.convertedAt) / DAY) });
        });
        var bs = buckets(p.range, p.unit);
        function series(prod) {
          return bs.map(function (b) { return round(sum(rows.filter(function (r) { return r.product === prod && inRange(r.disbursedOn, b); }), "disbursedAmount"), 2); });
        }
        var total = sum(rows, "disbursedAmount");
        return {
          tiles: [
            { key: "rep.tile.disbCount", value: rows.length, fmt: "num" },
            { key: "rep.tile.disbTotal", value: total, fmt: "money" },
            { key: "rep.tile.disbAvg", value: rows.length ? round(total / rows.length, 2) : 0, fmt: "money" },
            { key: "rep.tile.disbLargest", value: rows.reduce(function (a, r) { return Math.max(a, r.disbursedAmount); }, 0), fmt: "money" }
          ],
          chart: { type: "bar", stacked: true, titleKey: "rep.chart.disbByPeriod", labels: bs.map(function (b) { return { bucket: b.key, unit: p.unit }; }),
            series: [{ label: "map:product:PF", color: "blue", data: series("PF") }, { label: "map:product:BF", color: "amber", data: series("BF") }] },
          rows: rows
        };
      }
    },

    /* ---- Lead Conversion / Rejection: leads created in the period, by branch */
    {
      id: "conversion", area: "lead", menuId: "reports.conversion",
      titleKey: "nav.reports.conversion", descKey: "rep.desc.conversion", defaultPeriod: "monthly",
      filters: ["branch", "product", "segment"],
      columns: [
        col("branch", "lead.branch", "enum", { label: "map:branch" }), col("leads", "rep.col.leads", "num"),
        col("converted", "rep.col.converted", "num"), col("rejected", "rep.col.rejectedLead", "num"),
        col("declined", "rep.col.declined", "num"), col("open", "rep.col.openLeads", "num"),
        col("conversionPct", "rep.col.conversionPct", "pct"), col("rejectionPct", "rep.col.rejectionPct", "pct")
      ],
      sampleRule: { nameKey: "rep.sample.conversion", rules: [{ field: "conversionPct", op: "lt", value: "65" }] },
      compute: function (data, p) {
        var cohort = applyFilters(data.records, p.filters).filter(function (r) { return inRange(r.createdAt, p.range); });
        var branches = [];
        cohort.forEach(function (r) { if (branches.indexOf(r.branch) < 0) branches.push(r.branch); });
        branches.sort(function (a, b) { return +a - +b; });
        function tally(rs) {
          var conv = count(rs, function (r) { return !!r.convertedAt; });
          var rej = count(rs, function (r) { return r.outcome === "rejected"; });
          return { leads: rs.length, converted: conv, rejected: rej, declined: count(rs, function (r) { return r.outcome === "declined"; }),
            open: count(rs, function (r) { return !r.convertedAt && !r.outcome; }),
            conversionPct: pct(conv, rs.length), rejectionPct: pct(rej, rs.length) };
        }
        var rows = branches.map(function (b) {
          return Object.assign({ branch: b }, tally(cohort.filter(function (r) { return r.branch === b; })));
        });
        var all = tally(cohort);
        var reasons = {};
        cohort.forEach(function (r) { if (r.outcome === "rejected" || r.outcome === "declined") reasons[r.reason] = (reasons[r.reason] || 0) + 1; });
        var keys = Object.keys(reasons).sort(function (a, b) { return reasons[b] - reasons[a] || cmp(a, b); });
        return {
          tiles: [
            { key: "rep.tile.leads", value: all.leads, fmt: "num" },
            { key: "rep.tile.converted", value: all.converted, fmt: "num" },
            { key: "rep.tile.rejected", value: all.rejected + all.declined, fmt: "num" },
            { key: "rep.tile.conversionPct", value: all.conversionPct, fmt: "pct" }
          ],
          chart: { type: "doughnut", titleKey: "rep.chart.reasons", labels: keys.map(function (k) { return { map: "reason", v: k }; }),
            series: [{ labelKey: "rep.tile.rejected", palette: true, data: keys.map(function (k) { return reasons[k]; }) }] },
          rows: rows
        };
      }
    },

    /* ---- TAT by Stage: stage visits completed in the period vs the stage TAT */
    {
      id: "tat", area: "application", menuId: "reports.tat",
      titleKey: "nav.reports.tat", descKey: "rep.desc.tat", defaultPeriod: "monthly",
      filters: ["branch", "product", "segment"],
      columns: [
        col("appId", "rep.col.appId"), col("name", "rep.col.customer"), col("stage", "rep.col.stage", "enum", { label: "map:stage" }),
        col("start", "rep.col.started", "datetime"), col("end", "rep.col.completed", "datetime"),
        col("hours", "rep.col.hoursTaken", "hours"), col("target", "rep.col.tatTarget", "hours"),
        col("overBy", "rep.col.overBy", "hours"), col("branch", "lead.branch", "enum", { label: "map:branch" })
      ],
      sampleRule: { nameKey: "rep.sample.tat", rules: [{ field: "overBy", op: "gt", value: "24" }] },
      compute: function (data, p) {
        var tat = data.tat || {};
        var rows = [];
        applyFilters(data.records, p.filters).forEach(function (r) {
          r.stages.forEach(function (s) {
            if (s.end === null || !inRange(s.end, p.range)) return;
            var h = round((s.end - s.start) / HOUR, 1), target = tat[s.id] || 0;
            rows.push({ appId: r.appId, name: r.name, stage: s.id, start: s.start, end: s.end, hours: h, target: target,
              overBy: round(Math.max(0, h - target), 1), breached: h > target, branch: r.branch, segment: r.segment, product: r.product });
          });
        });
        var breached = count(rows, function (r) { return r.breached; });
        var avg = STAGE_IDS.map(function (id) {
          var rs = rows.filter(function (r) { return r.stage === id; });
          return rs.length ? round(sum(rs, "hours") / rs.length, 1) : 0;
        });
        return {
          tiles: [
            { key: "rep.tile.stageVisits", value: rows.length, fmt: "num" },
            { key: "wl.withinTat", value: rows.length - breached, fmt: "num" },
            { key: "wl.beyondTat", value: breached, fmt: "num" },
            { key: "rep.tile.breachPct", value: pct(breached, rows.length), fmt: "pct" }
          ],
          chart: { type: "bar", titleKey: "rep.chart.tatByStage", labels: STAGE_IDS.map(function (s) { return { map: "stage", v: s }; }),
            series: [{ labelKey: "rep.series.avgHours", color: "blue", data: avg },
                     { labelKey: "rep.col.tatTarget", color: "red", line: true, data: STAGE_IDS.map(function (id) { return tat[id] || 0; }) }] },
          rows: rows
        };
      }
    },

    /* ---- Audit Trail */
    {
      id: "audit", area: "audit", menuId: "reports.audit",
      titleKey: "nav.reports.audit", descKey: "rep.desc.audit", defaultPeriod: "monthly",
      filters: ["branch", "user", "action", "entityId"],
      columns: [
        col("at", "rep.col.at", "datetime"), col("user", "rep.col.user", "enum"), col("role", "rep.col.role", "enum", { label: "role." }),
        col("action", "rep.col.action", "enum", { label: "rep.action." }), col("entity", "rep.col.entity", "enum", { label: "rep.entity." }),
        col("entityId", "rep.col.entityId"), col("field", "rep.col.field", "enum", { label: "map:field" }),
        col("oldValue", "rep.col.oldValue"), col("newValue", "rep.col.newValue"), col("ip", "rep.col.ip")
      ],
      sampleRule: { nameKey: "rep.sample.audit", rules: [{ field: "action", op: "eq", value: "reject" }] },
      compute: function (data, p) {
        var f = p.filters || {}, q = String(f.entityId || "").trim().toLowerCase();
        var rows = data.events.filter(function (e) {
          return inRange(e.at, p.range) && (!f.branch || e.branch === f.branch) && (!f.user || e.user === f.user) &&
            (!f.action || e.action === f.action) && (!q || String(e.entityId).toLowerCase().indexOf(q) > -1);
        }).sort(function (a, b) { return b.at - a.at; });
        var users = {}, actions = {};
        rows.forEach(function (e) { users[e.user] = 1; actions[e.action] = (actions[e.action] || 0) + 1; });
        var keys = Object.keys(actions).sort(function (a, b) { return actions[b] - actions[a] || cmp(a, b); });
        return {
          tiles: [
            { key: "rep.tile.events", value: rows.length, fmt: "num" },
            { key: "rep.tile.users", value: Object.keys(users).length, fmt: "num" },
            { key: "rep.tile.changes", value: count(rows, function (e) { return e.action === "update"; }), fmt: "num" },
            { key: "rep.tile.decisions", value: count(rows, function (e) { return e.action === "approve" || e.action === "reject" || e.action === "decline"; }), fmt: "num" }
          ],
          chart: { type: "bar", horizontal: true, titleKey: "rep.chart.byAction", labels: keys.map(function (k) { return { key: "rep.action." + k }; }),
            series: [{ labelKey: "rep.tile.events", color: "blue", data: keys.map(function (k) { return actions[k]; }) }] },
          rows: rows
        };
      }
    }
  ];

  // Shown in the catalogue as "Soon" (left behind for now: gaps §5, OQ-31)
  var SOON = [
    { id: "scheduled", area: "custom", titleKey: "rep.soon.scheduled", descKey: "rep.desc.scheduled" },
    { id: "builder", area: "custom", titleKey: "rep.soon.builder", descKey: "rep.desc.builder" },
    { id: "regulatory", area: "custom", titleKey: "nav.reports.regulatory", descKey: "rep.desc.regulatory" }
  ];
  var AREAS = ["lead", "application", "disbursement", "audit", "custom"];

  function get(id) { return REPORTS.filter(function (r) { return r.id === id; })[0] || null; }

  /**
   * Run a report.
   *   params: { period, ref, from, to, filters, now }
   * → { def, range, unit, tiles, chart, rows } or null for an unknown report / bad period
   */
  function run(id, data, params) {
    var def = get(id);
    var range = def && periodRange(params.period, params.ref, params.from, params.to);
    if (!range) return null;
    var unit = bucketUnit(params.period, range);
    var out = def.compute(data, { range: range, unit: unit, filters: params.filters || {}, now: params.now || Date.now() });
    out.def = def; out.range = range; out.unit = unit;
    return out;
  }

  var R = window.LOS_REPORT = window.LOS_REPORT || {};
  R.DAY = DAY; R.HOUR = HOUR; R.STAGE_IDS = STAGE_IDS;
  R.isoDay = isoDay; R.parseDay = parseDay;
  R.periodRange = periodRange; R.bucketUnit = bucketUnit; R.bucketKey = bucketKey; R.buckets = buckets;
  R.stageAt = stageAt; R.applyFilters = applyFilters;
  R.OPERATORS = OPERATORS; R.opsFor = opsFor; R.kind = kind; R.evalRule = evalRule; R.evalRules = evalRules;
  R.REPORTS = REPORTS; R.SOON = SOON; R.AREAS = AREAS; R.get = get; R.run = run;
})(window);
