/* =============================================================================
 * PAGE — Report Viewer (views/report-view.html?r=<id>) · BRD §21.11
 * -----------------------------------------------------------------------------
 * One screen for every report in LOS_REPORT.REPORTS (js/pages/report-logic.js):
 *   - criteria: period (ad hoc range / daily / monthly / quarterly / yearly)
 *     and the report's filters (SF-11)
 *   - summary tiles, a chart (Image / PNG export) and the datatable with
 *     PDF / Excel / CSV / Text / XML export (SF-12, SF-13, SF-15)
 *   - exception rules: field / condition / value rows (AND); matching rows are
 *     flagged and get an "Exceptions" filter chip. Rule sets are saved per
 *     report in localStorage; each report ships a sample set (SF-14)
 * Data: LOS_REPORT.dataset() (js/pages/report-data.js), computed once per load.
 * Calculations stay in report-logic.js (plain functions, unit tested).
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS;
  var R = window.LOS_REPORT;
  var LD = window.LOS_LEAD;
  var esc = LOS.util.escapeHtml;
  function t(k, vars) {
    var s = LOS.I18n.t(k);
    return vars ? s.replace(/\{(\w+)\}/g, function (m, x) { return vars[x] !== undefined ? vars[x] : m; }) : s;
  }

  var RULES_KEY = "los.report.rules";
  var ACTIONS = ["create", "update", "convert", "reject", "submit", "verify", "approve", "decline", "accept", "disburse", "return", "login"];
  var PALETTE = ["blue", "amber", "green", "red", "purple", "cyan", "orange", "navy", "gray", "sky"];

  var id = (/[?&]r=([^&#]+)/.exec(window.location.search) || [])[1];
  var def = R.get(decodeURIComponent(id || ""));
  // Highlight the report's own menu item (read by the sidebar on DOM ready)
  if (def && def.menuId) document.body.setAttribute("data-active-menu", def.menuId);

  /* ------------------------------------------------------------ Format */
  // Region-pack formats (India: DD-MM-YYYY, 12-hour AM/PM, lakh / crore grouping)
  var RF = window.LOS_REGION.fmt;
  function fmtDate(ms) { return ms === null || ms === undefined || ms === "" ? "" : RF.date(new Date(ms)); }
  function fmtDateTime(ms) { return ms ? RF.dateTime(new Date(ms)) : ""; }
  function fmtMoney(n) { return RF.money(+n || 0); }
  function fmtNum(n) { return RF.number(+n || 0); }
  function fmtPct(n) { return (+n || 0).toFixed(1) + "%"; }
  function fmtHours(n) { return (+n || 0).toFixed(1); }
  function intlLang() { return (LOS.I18n.lang === "ar" ? "ar" : LOS.I18n.lang) + "-u-nu-latn"; }

  /** Display text for an enum value (locale key prefix or a master lookup) */
  function label(c, v, row) {
    if (v === "" || v === null || v === undefined) return "";
    var how = c.label;
    if (!how) return String(v);
    if (how.indexOf("map:") !== 0) return t(how + v);
    switch (how.slice(4)) {
      case "branch": return LD.branchName(v) || String(v);
      case "subProduct": var s = LD.subProduct(row ? row.product : "", v) || subByCode(v); return s ? s.name : String(v);
      case "stage": return v === "lead" ? t("rep.stage.lead") : t("appStage." + v);
      case "field": return R.FIELD_KEYS[v] ? t(R.FIELD_KEYS[v]) : String(v);
    }
    return String(v);
  }
  function subByCode(code) {
    var hit = null;
    LD.PRODUCTS.forEach(function (p) { p.subs.forEach(function (s) { if (s.code === code) hit = s; }); });
    return hit;
  }

  function cellText(c, v, row) {
    switch (c.type) {
      case "money": return fmtMoney(v);
      case "num": case "days": return v === "" || v === null || v === undefined ? "" : fmtNum(v);
      case "pct": return fmtPct(v);
      case "hours": return fmtHours(v);
      case "date": return fmtDate(v);
      case "datetime": return fmtDateTime(v);
      case "enum": return label(c, v, row);
    }
    return v === null || v === undefined ? "" : String(v);
  }

  function tileText(tile) {
    return tile.fmt === "money" ? fmtMoney(tile.value) : tile.fmt === "pct" ? fmtPct(tile.value) : fmtNum(tile.value);
  }

  /** Chart label descriptor → text */
  function chartLabel(l) {
    if (l.key) return t(l.key);
    if (l.map === "stage") return label({ label: "map:stage" }, l.v);
    if (l.map === "reason") return R.REASON_KEYS[l.v] ? t(R.REASON_KEYS[l.v]) : l.v;
    if (l.bucket) {
      if (l.unit === "day") return RF.dayMonth(l.bucket);
      if (l.unit === "month") {
        var p = l.bucket.split("-");
        return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(intlLang(), { month: "short", year: "2-digit" });
      }
      return l.bucket.replace(/^(\d{4})-(Q\d)$/, "$2 $1");
    }
    return String(l.v || "");
  }
  function seriesLabel(s) {
    if (s.labelKey) return t(s.labelKey);
    var m = /^map:product:(\w+)$/.exec(s.label || "");
    if (m) { var p = LD.product(m[1]); return p ? p.name : m[1]; }
    return s.label || "";
  }

  function periodText(range) {
    var last = range.end - 1;
    return fmtDate(range.start) === fmtDate(last) ? fmtDate(range.start) : fmtDate(range.start) + " – " + fmtDate(last);
  }

  /* ------------------------------------------------------------ State */
  var DATA = null;
  var state = { result: null, rows: [], rules: [], applied: [], ruleSet: "" };
  var dt = null, chartMade = false;

  /* --------------------------------------------------------- Criteria */
  function today() { return R.isoDay(Date.now()); }
  function monthStart() { var d = new Date(); return R.isoDay(new Date(d.getFullYear(), d.getMonth(), 1).getTime()); }

  function fillSelect($sel, items, allKey) {
    var cur = $sel.val();
    $sel.html('<option value="">' + esc(t(allKey || "pm.all")) + "</option>" + items.map(function (it) {
      return '<option value="' + esc(it.v) + '">' + esc(it.t) + "</option>";
    }).join(""));
    if (cur !== null && cur !== undefined) $sel.val(cur);
    if (LOS.selectSearch && $sel.is("[data-los-select-search]")) LOS.selectSearch.refresh($sel[0]);
  }

  function fillFilterOptions() {
    fillSelect($("#repBranch"), LD.BRANCHES.map(function (b) { return { v: b.code, t: b.name }; }));
    fillSelect($("#repProduct"), LD.PRODUCTS.map(function (p) { return { v: p.code, t: p.name }; }));
    fillSelect($("#repUser"), R.USERS.map(function (u) { return { v: u.name, t: u.name }; }));
    fillSelect($("#repAction"), ACTIONS.map(function (a) { return { v: a, t: t("rep.action." + a) }; }));
  }

  function syncPeriodFields() {
    var adhoc = $("#repPeriod").val() === "adhoc";
    LOS.toggleFields($("[data-rep-adhoc]"), adhoc);
    LOS.toggleFields($("#repRefCol"), !adhoc);
  }

  // Default Report Date: today for daily reports; the last day of the previous
  // month for monthly ones, so they open on a complete month (month-end MIS)
  function defaultRef() {
    if (def.defaultPeriod === "daily") return today();
    var d = new Date();
    return R.isoDay(new Date(d.getFullYear(), d.getMonth(), 0).getTime());
  }

  function resetCriteria() {
    $("#repPeriod").val(def.defaultPeriod);
    $("#repRef").val(defaultRef());
    $("#repFrom").val(monthStart());
    $("#repTo").val(today());
    $("#repBranch, #repProduct, #repSegment, #repUser, #repAction").val("").trigger("change");
    $("#repEntityId").val("");
    $("#repForm .los-field--error").removeClass("los-field--error");
    syncPeriodFields();
  }

  function params() {
    var f = {};
    def.filters.forEach(function (k) {
      var map = { branch: "#repBranch", product: "#repProduct", segment: "#repSegment", user: "#repUser", action: "#repAction", entityId: "#repEntityId" };
      f[k] = String($(map[k]).val() || "").trim();
    });
    return { period: $("#repPeriod").val(), ref: $("#repRef").val(), from: $("#repFrom").val(), to: $("#repTo").val(), filters: f, now: DATA.now };
  }

  /* --------------------------------------------------------- Generate */
  function generate() {
    var out = R.run(def.id, DATA, params());
    if (!out) return false;
    state.result = out;
    state.rows = out.rows;
    flag();
    renderResult();
    return true;
  }

  function flag() {
    var rules = state.applied;
    state.rows.forEach(function (r) { r._exc = rules.length ? R.evalRules(r, rules, def.columns) : false; });
  }

  function excCount() { return state.rows.filter(function (r) { return r._exc; }).length; }

  function renderMeta() {
    if (!state.result) return;
    $("#repMeta").text(t("rep.meta", { period: periodText(state.result.range), at: fmtDateTime(Date.now()), user: LD.currentUser() }));
  }

  function renderTiles() {
    var out = state.result;
    var accents = ["", "los-kpi--info", "los-kpi--success", "los-kpi--warning"];
    var tiles = out.tiles.map(function (tile, i) {
      return '<div class="los-kpi ' + accents[i % 4] + '"><div><div class="los-kpi__label">' + esc(t(tile.key)) +
        '</div><div class="los-kpi__value">' + esc(tileText(tile)) + "</div></div></div>";
    });
    if (state.applied.length) {
      tiles.push('<div class="los-kpi rep-kpi--exception"><div><div class="los-kpi__label">' + esc(t("rep.exc.only")) +
        '</div><div class="los-kpi__value" id="repExcTile">' + esc(fmtNum(excCount())) + "</div></div></div>");
    }
    $("#repTiles").html(tiles.join(""));
  }

  function chartFactory(ctx) {
    var c = state.result.chart;
    var labels = c.labels.map(chartLabel);
    if (c.type === "doughnut") {
      var s = c.series[0];
      var colors = s.data.map(function (v, i) { return ctx.color(PALETTE[i % PALETTE.length]); });
      return {
        type: "doughnut",
        data: { labels: labels, datasets: [{ label: seriesLabel(s), data: s.data, backgroundColor: colors, borderColor: ctx.tokens.surface, borderWidth: 2 }] },
        options: { cutout: "58%" }
      };
    }
    var scales = LOS.charts.axes(ctx, { horizontal: !!c.horizontal });
    if (c.stacked) { scales.x.stacked = true; scales.y.stacked = true; }
    if (c.horizontal) scales.y.ticks.callback = function (v, i) { return LOS.charts.wrap(labels[i], 18); };
    return {
      type: "bar",
      data: {
        labels: labels,
        datasets: c.series.map(function (s) {
          var col = ctx.color(s.color);
          return s.line
            ? { type: "line", label: seriesLabel(s), data: s.data, borderColor: col, backgroundColor: col, pointRadius: 3, borderDash: [5, 4], borderWidth: 2, order: 0 }
            : { label: seriesLabel(s), data: s.data, backgroundColor: col, borderRadius: 3, maxBarThickness: 34, order: 1 };
        })
      },
      options: { indexAxis: c.horizontal ? "y" : "x", scales: scales, plugins: { tooltip: { mode: "index", intersect: false } } }
    };
  }

  function renderChart() {
    var c = state.result.chart;
    var total = c.series.reduce(function (a, s) { return a + s.data.reduce(function (x, y) { return x + y; }, 0); }, 0);
    $("#repChartTitle").text(t(c.titleKey));
    $("#repChartEmpty").prop("hidden", total > 0);
    $("#repChart").css("visibility", total > 0 ? "" : "hidden");
    if (!chartMade) { LOS.charts.create("repChart", chartFactory); chartMade = true; }
    else LOS.charts.refresh();
  }

  function columns() {
    return def.columns.map(function (c, i) {
      var num = ["money", "num", "pct", "hours", "days"].indexOf(c.type) > -1;
      var col = {
        key: c.key, titleKey: c.titleKey, num: num,
        format: function (v, row) { return cellText(c, v, row); },
        sortValue: function (row) { var v = row[c.key]; return c.type === "enum" ? cellText(c, v, row) : v === null || v === undefined ? "" : v; }
      };
      // First column carries the exception flag for screen readers
      if (i === 0) col.render = function (v, row) {
        return (row._exc ? '<span class="visually-hidden">' + esc(t("rep.exc.flag")) + ": </span>" : "") + esc(cellText(c, v, row));
      };
      if (c.key === "overBy") col.cellClass = function (row) { return row.breached ? "is-alert" : ""; };
      return col;
    });
  }

  function stats(rows) {
    var list = [{ labelKey: "pm.all", value: rows.length, variant: "success" }];
    if (def.id === "tat") list.push({ labelKey: "wl.beyondTat", value: rows.filter(function (r) { return r.breached; }).length, variant: "warning", filter: function (r) { return r.breached; } });
    if (state.applied.length) list.push({ labelKey: "rep.exc.only", value: rows.filter(function (r) { return r._exc; }).length, variant: "danger", filter: function (r) { return r._exc; } });
    return list;
  }

  function exportName() {
    return (def.id + "-" + R.isoDay(state.result.range.start) + (state.result.range.end - state.result.range.start > R.DAY ? "-to-" + R.isoDay(state.result.range.end - 1) : ""));
  }

  function renderTable() {
    if (!dt) {
      dt = $("#repTable").losDatatable({
        columns: columns(),
        data: state.rows,
        pageSize: 10,
        exports: ["pdf", "xls", "csv", "txt", "xml"],
        exportName: exportName(),
        exportTitle: t(def.titleKey) + " · " + periodText(state.result.range),
        tableClass: "los-table--hover los-table--compact",
        collapsible: false,
        stats: stats,
        rowClass: function (row) { return row._exc ? "is-exception" : ""; }
      }).data("losDatatable");
    } else {
      dt.opts.exportName = exportName();
      dt.opts.exportTitle = t(def.titleKey) + " · " + periodText(state.result.range);
      dt.setData(state.rows);
    }
  }

  function renderResult() {
    renderMeta();
    renderTiles();
    renderChart();
    renderTable();
  }

  /* ---------------------------------------------------- Exception rules */
  function colOf(key) { return def.columns.filter(function (c) { return c.key === key; })[0]; }

  // Values offered for an enum column: those present in the data, sorted by label
  function enumOptions(c) {
    var seen = {}, list = [];
    var src = c.key in (state.rows[0] || {}) ? state.rows : [];
    src.forEach(function (r) { var v = r[c.key]; if (v !== "" && v !== null && v !== undefined && !seen[v]) { seen[v] = 1; list.push({ v: v, row: r }); } });
    if (c.key === "action") ACTIONS.forEach(function (a) { if (!seen[a]) { seen[a] = 1; list.push({ v: a }); } });
    if (c.key === "stage") ["lead"].concat(R.STAGE_IDS).forEach(function (s) { if (!seen[s]) { seen[s] = 1; list.push({ v: s }); } });
    return list.map(function (x) { return { v: String(x.v), t: label(c, x.v, x.row) }; })
      .sort(function (a, b) { return a.t.localeCompare(b.t); });
  }

  function valueControl(c, rule, n, which) {
    var idAttr = "repRule" + n + "-" + which;
    var val = which === "v2" ? rule.value2 : rule.value;
    var k = R.kind(c.type);
    if (k === "enum") {
      return '<select class="los-field__control" id="' + idAttr + '" data-rule-input="' + which + '">' +
        '<option value="">' + esc(t("pd.select")) + "</option>" +
        enumOptions(c).map(function (o) { return '<option value="' + esc(o.v) + '"' + (String(val) === o.v ? " selected" : "") + ">" + esc(o.t) + "</option>"; }).join("") +
        "</select>";
    }
    var type = k === "number" ? "number" : k === "date" ? "date" : "text";
    return '<input type="' + type + '" class="los-field__control" id="' + idAttr + '" data-rule-input="' + which + '"' +
      (type === "number" ? ' step="any"' : "") + ' value="' + esc(val === undefined ? "" : val) + '" autocomplete="off">';
  }

  function ruleRow(rule, n) {
    var c = colOf(rule.field) || def.columns[0];
    var ops = R.opsFor(c.type);
    if (ops.indexOf(rule.op) < 0) rule.op = ops[0];
    var between = rule.op === "between";
    function field(labelKey, idAttr, control, extraCls) {
      return '<div class="' + (extraCls || "col-sm-6 col-xl-3") + '"><div class="los-field">' +
        '<label class="los-field__label" for="' + idAttr + '">' + esc(t(labelKey)) + "</label>" + control +
        '<div class="los-field__meta"><span class="los-field__error">' + esc(t("wiz.required")) + "</span></div></div></div>";
    }
    return '<div class="row gx-4 rep-rule" data-rule="' + n + '">' +
      field("rep.exc.field", "repRule" + n + "-f",
        '<select class="los-field__control" id="repRule' + n + '-f" data-rule-input="field">' + def.columns.map(function (col) {
          return '<option value="' + esc(col.key) + '"' + (col.key === c.key ? " selected" : "") + ">" + esc(t(col.titleKey)) + "</option>";
        }).join("") + "</select>") +
      field("rep.exc.op", "repRule" + n + "-o",
        '<select class="los-field__control" id="repRule' + n + '-o" data-rule-input="op">' + ops.map(function (o) {
          return '<option value="' + o + '"' + (o === rule.op ? " selected" : "") + ">" + esc(t("rep.op." + o)) + "</option>";
        }).join("") + "</select>") +
      field("rep.exc.value", "repRule" + n + "-v1", valueControl(c, rule, n, "v1"), between ? "col-6 col-xl-2" : "col-sm-6 col-xl-3") +
      (between ? field("rep.exc.value2", "repRule" + n + "-v2", valueControl(c, rule, n, "v2"), "col-6 col-xl-2") : "") +
      '<div class="col-auto rep-rule__remove"><button type="button" class="los-btn los-btn--tertiary los-btn--icon" data-rule-remove aria-label="' +
        esc(t("rep.exc.remove")) + '" title="' + esc(t("rep.exc.remove")) + '">' + LOS.icon("close", { size: "xs" }) + "</button></div>" +
      "</div>";
  }

  function renderRules() {
    $("#repRules").html(state.rules.map(ruleRow).join(""));
    var n = state.applied.length;
    $("#repRuleCount").prop("hidden", !n).text(n);
  }

  function savedSets() {
    try { return (JSON.parse(window.localStorage.getItem(RULES_KEY) || "{}")[def.id]) || []; } catch (e) { return []; }
  }
  function writeSets(list) {
    var all;
    try { all = JSON.parse(window.localStorage.getItem(RULES_KEY) || "{}"); } catch (e) { all = {}; }
    all[def.id] = list;
    try { window.localStorage.setItem(RULES_KEY, JSON.stringify(all)); } catch (e) { /* storage full / blocked */ }
  }

  function renderRuleSets() {
    var $s = $("#repRuleSet");
    $s.html('<option value="">' + esc(t("pd.select")) + "</option>" +
      '<option value="sample">' + esc(t(def.sampleRule.nameKey)) + "</option>" +
      savedSets().map(function (s, i) { return '<option value="s' + i + '">' + esc(s.name) + "</option>"; }).join(""));
    $s.val(state.ruleSet);
    $("#repRuleSetDelete").prop("disabled", !/^s\d+$/.test(state.ruleSet));
  }

  function copyRules(list) { return list.map(function (r) { return { field: r.field, op: r.op, value: r.value === undefined ? "" : String(r.value), value2: r.value2 === undefined ? "" : String(r.value2) }; }); }

  function loadSet(key) {
    state.ruleSet = key;
    if (key === "sample") state.rules = copyRules(def.sampleRule.rules);
    else if (/^s\d+$/.test(key)) state.rules = copyRules((savedSets()[+key.slice(1)] || {}).rules || []);
    applyRules(true);
  }

  /** Validate the rule rows and apply them. quiet: no toast (on load) */
  function blank(v) { return String(v === undefined || v === null ? "" : v).trim() === ""; }
  function ruleComplete(r) { return !blank(r.value) && (r.op !== "between" || !blank(r.value2)); }

  function applyRules(quiet) {
    var ok = state.rules.every(ruleComplete);
    if (!ok) {
      markIncomplete();
      if (!quiet) LOS.toast({ type: "warning", title: t("rep.exc.title"), message: t("rep.exc.incomplete") });
      $("#repRules .los-field--error").first().find("[data-rule-input]").trigger("focus");
      return false;
    }
    state.applied = copyRules(state.rules);
    renderRules();
    flag();
    if (state.result) { renderTiles(); dt.refresh(); }
    return true;
  }

  // Error state on empty value boxes of the rule rows
  function markIncomplete() {
    $("#repRules .rep-rule").each(function () {
      var rule = state.rules[+$(this).data("rule")], $r = $(this);
      [["v1", rule.value], ["v2", rule.value2]].forEach(function (p) {
        var $i = $r.find('[data-rule-input="' + p[0] + '"]');
        if (!$i.length) return;
        $i.attr("aria-invalid", blank(p[1]) ? "true" : null).closest(".los-field").toggleClass("los-field--error", blank(p[1]));
      });
    });
  }

  function bindRules() {
    var $box = $("#repRules");
    $box.on("change input", "[data-rule-input]", function (e) {
      var n = +$(this).closest(".rep-rule").data("rule"), rule = state.rules[n], which = $(this).data("rule-input");
      if (which === "field") { if (e.type !== "change") return; rule.field = this.value; rule.op = R.opsFor(colOf(rule.field).type)[0]; rule.value = ""; rule.value2 = ""; renderRules(); return; }
      if (which === "op") { if (e.type !== "change") return; rule.op = this.value; renderRules(); return; }
      if (which === "v1") rule.value = this.value; else rule.value2 = this.value;
      if (String(this.value).trim()) $(this).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
    });
    $box.on("click", "[data-rule-remove]", function () {
      state.rules.splice(+$(this).closest(".rep-rule").data("rule"), 1);
      renderRules();
    });
    $("#repRuleAdd").on("click", function () {
      var c = def.columns.filter(function (x) { return R.kind(x.type) === "number"; })[0] || def.columns[0];
      state.rules.push({ field: c.key, op: R.opsFor(c.type)[0], value: "", value2: "" });
      renderRules();
      $("#repRules .rep-rule").last().find('[data-rule-input="v1"]').trigger("focus");
    });
    $("#repRuleClear").on("click", function () {
      state.rules = []; state.ruleSet = "";
      renderRuleSets();
      applyRules(true);
    });
    $("#repRuleApply").on("click", function () { applyRules(false); });
    $("#repRuleSet").on("change", function () { loadSet(this.value); renderRuleSets(); });
    $("#repRuleSetDelete").on("click", function () {
      if (!/^s\d+$/.test(state.ruleSet)) return;
      var list = savedSets(), gone = list.splice(+state.ruleSet.slice(1), 1)[0];
      writeSets(list);
      state.ruleSet = "";
      renderRuleSets();
      if (gone) LOS.toast({ type: "success", title: t("rep.exc.title"), message: t("rep.exc.deletedMsg", { name: gone.name }) });
    });
    $("#repRuleSaveForm").on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($(this))) return;
      if (!applyRules(false)) return;
      var name = String($("#repRuleName").val()).trim();
      var list = savedSets().filter(function (s) { return s.name !== name; });
      list.push({ name: name, rules: copyRules(state.rules) });
      writeSets(list);
      state.ruleSet = "s" + (list.length - 1);
      renderRuleSets();
      $("#repRuleName").val("");
      LOS.toast({ type: "success", title: t("rep.exc.title"), message: t("rep.exc.savedMsg", { name: name }) });
    });
  }

  /* -------------------------------------------------------------- Boot */
  function renderHeader() {
    $("#repTitle, #repCrumb").attr("data-i18n", def.titleKey).text(t(def.titleKey));
    $("#repDesc").attr("data-i18n", def.descKey).text(t(def.descKey));
  }

  $(function () {
    if (!def) {
      $("#repUnknown").prop("hidden", false);
      return;
    }
    DATA = R.dataset();
    renderHeader();
    $("#repBody").prop("hidden", false);

    // Only the report's own filters are shown (and sent)
    $("[data-rep-filter]").each(function () { LOS.toggleFields($(this), def.filters.indexOf($(this).data("rep-filter")) > -1); });
    fillFilterOptions();
    resetCriteria();

    $("#repPeriod").on("change", syncPeriodFields);
    $("#repForm").on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($(this))) return;
      generate();
    });
    $("#repReset").on("click", function () { resetCriteria(); generate(); });
    $("#repChartPng").on("click", function () { if (state.result) LOS.charts.toPng("repChart", exportName()); });

    bindRules();
    generate();
    // The report's sample rule set is loaded and applied, so exceptions show from the start
    loadSet("sample");
    renderRuleSets();

    $(document).on("los:languagechange", function () {
      fillFilterOptions();
      renderRules();
      renderRuleSets();
      if (state.result) { renderMeta(); renderTiles(); $("#repChartTitle").text(t(state.result.chart.titleKey)); dt.opts.exportTitle = t(def.titleKey) + " · " + periodText(state.result.range); }
    });
  });
})(window.jQuery, window, document);
