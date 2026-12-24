/* =============================================================================
 * PAGE — Insurance › Quotation (views/insurance-quotation.html?app=…)
 * SF-106 · D10 (mock insurer adapter)
 * -----------------------------------------------------------------------------
 * A quote request (customer, cover, term, premium frequency, sum insured —
 * the collateral value, or the loan amount for Life) goes to the region's
 * insurers (LOS_INSURANCE.quote: sample rate table). The quotes are compared
 * side by side (cheapest marked); Select marks it Selected (the others Not
 * Selected) and opens Insurance Info with the policy prefilled. Every request
 * is kept in Quote History; open quotes past their date show as Expired.
 * Data: LOS_APP.insurance(v).quotes → LOS_INSURANCE.store. Replace with the
 * insurer quotation API (POST /api/insurance/quotes).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, I = window.LOS_INSURANCE, AS = window.LOS_ASSET, RE = LOS.recordEditor;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var money = function (n) { return A.fmt.money(n); };
  var TONE = { open: "info", selected: "success", notSelected: "plain", expired: "danger" };
  var PREFILL_KEY = "los.insurance.prefill";
  var L = I.LABEL;

  var v, ctx, applicants, rec, current = null, dt, histDt, flow;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function general(vals) { return vals.insType === "general" || vals.insType === "lifeGeneral"; }
  function assetOf(k) { return ctx.assets.filter(function (a) { return AS.key(a) === k; })[0] || null; }
  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function coverText(inp) { return t(L.INS_TYPE + inp.insType) + (general(inp) && inp.genType ? " · " + t(L.GEN_TYPE + inp.genType) : ""); }

  /* -------------------------------------------------------------- Fields */
  var FIELDS = [
    { name: "custType", key: "ins.custType", type: "select", req: true, noBlank: true, prefix: L.CUST_TYPE,
      codes: function () { return I.CUST_TYPE.filter(function (r) { return applicants.some(function (a) { return a.role === r; }); }); } },
    { name: "custName", key: "ins.custName", type: "select", req: true, noBlank: true, text: function (c) { return c; },
      codes: function (vals) { return applicants.filter(function (a) { return a.role === vals.custType; }).map(function (a) { return a.name; }); } },
    { name: "insType", key: "ins.insType", type: "select", req: true, noBlank: true, codes: I.INS_TYPE, prefix: L.INS_TYPE },
    { name: "genType", key: "ins.genType", type: "select", req: true, noBlank: true, codes: I.GEN_TYPE, prefix: L.GEN_TYPE, when: general },
    { name: "coverage", key: "ins.coverage", type: "select", req: true, noBlank: true, codes: I.COVERAGE, prefix: L.COVERAGE, when: general },
    { name: "collateral", key: "ins.collateral", type: "select", req: true, when: general,
      codes: function () { return ctx.assets.map(function (a) { return AS.key(a); }); },
      text: function (k) { var a = assetOf(k); return a ? k + " · " + t("ast.type." + a.type) : k; } },
    { name: "year", key: "ins.year", type: "select", req: true, noBlank: true, codes: I.YEARS, text: function (c) { return t("ins.yearN").replace("{n}", c); } },
    { name: "premiumFreq", key: "ins.premiumFreq", type: "select", req: true, noBlank: true, codes: I.FREQ, prefix: L.FREQ },
    { name: "sumInsured", key: "ins.sumInsured", type: "num", req: true, step: "0.01", help: "insq.sumHelp" }
  ];
  function $f(name) { return $("#insqF_" + name); }
  function values() {
    var o = {};
    FIELDS.forEach(function (f) { o[f.name] = String($f(f.name).val() || "").trim(); });
    if (!general(o)) { o.genType = ""; o.coverage = ""; o.collateral = ""; }
    return o;
  }
  /** Lists that depend on other fields; General-only fields shown for General cover */
  function sync() {
    var vals = values(), cur = $f("custName").val();
    var f = FIELDS[1];
    $f("custName").html(RE.optionsHtml(f, vals));
    $f("custName").val(f.codes(vals).indexOf(cur) > -1 ? cur : f.codes(vals)[0] || "");
    ["genType", "coverage", "collateral"].forEach(function (n) {
      $("#insqFields [data-field=" + n + "]").prop("hidden", !general(vals));
      $f(n).prop("disabled", !general(vals));
    });
  }
  /** Sum insured: the collateral value, or the amount financed for Life */
  function defaultSum() {
    var vals = values(), a = general(vals) ? assetOf(vals.collateral) : null;
    $f("sumInsured").val(String(a ? a.value : A.terms(v).amount));
  }
  function build() {
    $("#insqFields").html(FIELDS.map(function (f) { return RE.fieldHtml(f, "insqF"); }).join(""));
    if (LOS.formSections) LOS.formSections.applyPlaceholders($("#insqFields"));
  }
  function fillDefaults() {
    var needs = ctx.assets.filter(function (a) { return I.needsCover(ctx.subProduct, a); });
    $f("custType").val("primary");
    sync();
    $f("insType").val(needs.length ? "general" : "life");
    $f("genType").val("comprehensive");
    $f("coverage").val("agency");
    $f("collateral").val(needs.length ? AS.key(needs[0]) : (ctx.assets[0] ? AS.key(ctx.assets[0]) : ""));
    $f("year").val("1");
    $f("premiumFreq").val("annually");
    sync();
    defaultSum();
  }

  /* ------------------------------------------------------------- Quotes */
  function quoteRows() {
    if (!current) return [];
    return current.quotes.map(function (q, i) {
      return { idx: i, name: q.name, cheapest: q.cheapest, pct: q.pct, annual: q.annual, premium: q.premium, total: q.total,
        validUntil: q.validUntil, status: I.quoteStatus(q, today()), freq: current.input.premiumFreq };
    });
  }
  function histRows() {
    return rec.quotes.slice().reverse().map(function (s) {
      var sel = s.quotes.filter(function (q) { return q.status === "selected"; })[0];
      var status = sel ? "selected" : s.quotes.every(function (q) { return I.quoteStatus(q, today()) === "expired"; }) ? "expired" : "open";
      return { id: s.id, date: s.date, cover: coverText(s.input), collateral: s.input.collateral || DASH, sumInsured: Number(s.input.sumInsured),
        selected: sel ? sel.name : DASH, status: status };
    });
  }
  function render() {
    dt.setData(quoteRows());
    histDt.setData(histRows());
  }

  function getQuotes() {
    var input = values();
    var e = I.checkQuoteInput(input), first = null;
    FIELDS.forEach(function (f) { LOS.fieldError($f(f.name), e[f.name] || ""); if (e[f.name] && !first) first = f.name; });
    if (first) { $f(first).trigger("focus"); return; }
    var $btn = $("#insqGet").prop("disabled", true);
    $("#insqStatus").text(t("insq.loading"));
    // Mock insurer adapter (D10): a short wait, then the quotes
    window.setTimeout(function () {
      var qs = I.quote(input, today());
      var id = rec.quotes.reduce(function (m, s) { return Math.max(m, s.id || 0); }, 0) + 1;
      current = { id: id, date: today(), input: input, quotes: qs };
      rec.quotes.push(current);
      rec = I.store.save(v.appId, rec);
      current = rec.quotes[rec.quotes.length - 1];
      $btn.prop("disabled", false);
      $("#insqStatus").text(qs.length ? t("insq.received").replace("{n}", qs.length) : t("insq.none"));
      render();
      if (flow) flow.refresh();
    }, 500);
  }

  /** Select: Selected / Not Selected, then Insurance Info with the policy prefilled */
  function select(i) {
    var q = current && current.quotes[i];
    if (!q || I.quoteStatus(q, today()) !== "open") return;
    current.quotes.forEach(function (x, k) { x.status = k === i ? "selected" : "notSelected"; });
    rec.quotes = rec.quotes.map(function (s) { return s.id === current.id ? current : s; });
    rec = I.store.save(v.appId, rec);
    try {
      window.sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ appId: v.appId, insurer: q.name, values: I.fromQuote(q, current.input, today()) }));
    } catch (e) { /* private mode */ }
    LOS.toast({ type: "success", title: t("app.nav.quotation"), message: t("insq.selected").replace("{insurer}", q.name) });
    window.location.href = "insurance-details.html?app=" + encodeURIComponent(v.appId);
  }

  function save(opts) {
    opts = opts || {};
    rec = I.store.save(v.appId, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.quotation"), message: t("insq.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#insqForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#insqAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    ctx = A.insuranceContext(v);
    applicants = A.summary(v).applicants;
    rec = A.insurance(v);
    current = rec.quotes.length ? rec.quotes[rec.quotes.length - 1] : null;
    $("#insqBack").attr("href", "loan-details.html?app=" + encodeURIComponent(v.appId));

    build();
    fillDefaults();

    dt = $("#insqGrid").losDatatable({
      columns: [
        { key: "name", titleKey: "insq.insurer",
          render: function (n, r) { return esc(n) + (r.cheapest ? " " + pill("success", t("insq.cheapest")) : ""); } },
        { key: "pct", titleKey: "insq.rate", num: true, format: function (x) { return Number(x).toFixed(2) + "%"; } },
        { key: "annual", titleKey: "insq.annual", num: true, format: money },
        { key: "premium", titleKey: "insq.premium", num: true, format: money,
          render: function (x, r) { return esc(money(x)) + " <small>" + esc(t(L.FREQ + r.freq)) + "</small>"; } },
        { key: "total", titleKey: "insq.total", num: true, format: money },
        { key: "validUntil", titleKey: "insq.validUntil", format: function (d) { return A.fmt.date(d); } },
        { key: "status", titleKey: "ins.status", format: function (s) { return t("insq.status." + s); },
          render: function (s) { return pill(TONE[s] || "plain", t("insq.status." + s)); } },
        { key: "idx", titleKey: "fin.actions", sortable: false, filter: false,
          render: function (i, r) {
            return '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-insq-select="' + i + '"' + (r.status === "open" ? "" : " disabled") +
              ' aria-label="' + esc(t("insq.selectAria").replace("{insurer}", r.name)) + '">' + esc(t("insq.select")) + "</button>";
          } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 25, tableClass: "los-table--compact", exportName: "insurance-quotes"
    }).data("losDatatable");
    histDt = $("#insqHistGrid").losDatatable({
      columns: [
        { key: "date", titleKey: "insq.date", format: function (d) { return A.fmt.date(d); } },
        { key: "cover", titleKey: "insq.cover" },
        { key: "collateral", titleKey: "ins.collateral" },
        { key: "sumInsured", titleKey: "ins.sumInsured", num: true, format: money },
        { key: "selected", titleKey: "insq.selectedInsurer" },
        { key: "status", titleKey: "ins.status", format: function (s) { return t("insq.status." + s); },
          render: function (s) { return pill(TONE[s] || "plain", t("insq.status." + s)); } }
      ],
      data: [], toolbar: false, collapsible: false, selectable: false, rowDrag: false, pageSize: 10, tableClass: "los-table--compact", exportName: "insurance-quote-history",
      // A row opens that request's quotes above
      onRowClick: function (row) {
        current = rec.quotes.filter(function (s) { return s.id === row.id; })[0] || current;
        dt.setData(quoteRows());
        document.getElementById("insqResTitle").scrollIntoView({ block: "start" });
      },
      rowClass: function () { return "is-clickable"; }
    }).data("losDatatable");
    render();

    $("#insqFields").on("change", ".los-field__control", function () {
      if (String($(this).val() || "") !== "") LOS.fieldError($(this), "");
      sync();
      if (this.id === "insqF_collateral" || this.id === "insqF_insType") defaultSum();
    });
    $("#insqGet").on("click", getQuotes);
    $("#insqGrid").on("click", "[data-insq-select]", function () { select(Number($(this).attr("data-insq-select"))); });

    flow = LOS.sectionFlow({
      section: "insurance.quotation", top: $("#insqSaveTop"), bottom: $("#insqSave"), complete: true,
      save: save, state: function () { return rec.quotes.length; }
    });
    $("#insqForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      var keep = values();
      build();
      Object.keys(keep).forEach(function (k) { $f(k).val(keep[k]); });
      sync();
      Object.keys(keep).forEach(function (k) { if (keep[k]) $f(k).val(keep[k]); });
      render();
    });
  });

})(window.jQuery, window);
