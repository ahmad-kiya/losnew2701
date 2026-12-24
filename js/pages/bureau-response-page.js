/* =============================================================================
 * PAGE — Policy Review › Credit Bureau Response (views/bureau-response.html?app=…)
 * BRD §15.9.3.1 (Credit Bureau Exposure Check) · SF-115 · D10 (mock bureau)
 * -----------------------------------------------------------------------------
 * Per customer: Fetch from Bureau (the region pack's bureau: CIBIL in India)
 * returns score, grade and the facilities the bureau reports; lines can be
 * edited and added by hand (summary-level capture of the bureau report).
 * Feeds Policy Check (bureau score, write-offs, arrears) and the Score Card.
 * Data: LOS_APP.bureau(v, idx) → LOS_BUREAU.store. Replace Fetch with the
 * bureau API (POST /api/bureau/enquiry).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, B = window.LOS_BUREAU;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var DASH = "—";
  var money = function (n) { return A.fmt.money(n); };
  var TONE = { current: "success", arrears: "warning", writtenOff: "danger", closed: "plain" };
  var GRADE_TONE = { A: "success", B: "info", C: "warning", D: "danger" };
  var L = B.LABEL;

  var v, applicants, idx = 0, rec, ed, flow;

  function pill(tone, text) { return '<span class="los-status los-status--' + tone + '">' + esc(text) + "</span>"; }
  function label(prefix) { return function (c) { return c ? t(prefix + c) : DASH; }; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  var FIELDS = [
    { name: "lender", key: "bur.lender", type: "text", req: true, max: 100 },
    { name: "product", key: "bur.product", type: "select", req: true, codes: B.PRODUCT, prefix: L.PRODUCT },
    { name: "financed", key: "bur.financed", type: "num", req: true },
    { name: "instalment", key: "bur.instalment", type: "num", help: "bur.instalmentHelp" },
    { name: "collateral", key: "bur.collateral", type: "select", codes: B.COLLATERAL, prefix: L.COLLATERAL },
    { name: "collValue", key: "bur.collValue", type: "num" },
    { name: "balance", key: "bur.balance", type: "num", req: true },
    { name: "overdue", key: "bur.overdue", type: "num" },
    { name: "dpd", key: "bur.dpd", type: "int" },
    { name: "status", key: "bur.status", type: "select", req: true, codes: B.STATUS, prefix: L.STATUS }
  ];
  // New lines are the user's own (src "manual"); an edited line keeps its source
  var BLANK = { src: "manual", collateral: "unsecured", status: "current", dpd: "0", overdue: "0" };

  function custName(i) { var a = applicants[i]; return a ? a.name + " · " + t("pi." + (a.role || "primary")) : ""; }

  /* ------------------------------------------------------------ Summary */
  function summary() {
    var tt = B.totals({ lines: ed.list });
    var reg = B.region();
    $("[data-bur=bureau]").text(reg.bureau);
    $("[data-bur=score]").text(rec.score !== null && rec.score !== undefined ? String(rec.score) : DASH);
    $("[data-bur=grade]").html(rec.grade ? pill(GRADE_TONE[rec.grade] || "plain", rec.grade) : DASH);
    $("[data-bur=open]").text(String(tt.open));
    $("[data-bur=exposure]").text(money(tt.exposure));
    $("[data-bur=instalments]").text(money(tt.instalments));
    $("[data-bur=worstDpd]").text(String(tt.worstDpd));
    $("[data-bur=writtenOff]").text(String(tt.writtenOff));
    $("#burMeta").text(rec.fetchedAt
      ? t("bur.fetchedOn").replace("{bureau}", reg.bureau).replace("{ref}", rec.ref).replace("{date}", A.fmt.date(rec.fetchedAt)).replace("{n}", rec.enquiries)
      : t("bur.notFetched").replace("{bureau}", reg.bureau));
    var warn = [];
    if (tt.writtenOff) warn.push(t("bur.warn.writtenOff").replace("{n}", tt.writtenOff));
    if (tt.arrears) warn.push(t("bur.warn.arrears").replace("{n}", tt.arrears));
    $("#burWarn").html(warn.length ? '<div class="los-alert los-alert--warning mb-2" role="status" data-bur-warn><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(warn.join(" ")) + "</span></div></div>" : "");
  }
  function refresh() { summary(); if (flow) flow.render(); }

  /* -------------------------------------------------------------- Fetch */
  function fetch() {
    var $b = $("#burFetch").prop("disabled", true);
    $("#burMeta").text(t("bur.fetching").replace("{bureau}", B.region().bureau));
    window.setTimeout(function () {
      var r = B.fetch(A.bureauSource(v, idx), today());
      // Lines added by hand stay; the bureau's own lines are replaced
      var manual = ed.list.filter(function (l) { return l.src === "manual"; });
      var n = r.lines.length;
      manual.forEach(function (l) { l.id = ++n; });
      rec = Object.assign({}, rec, r, { remarks: $("#burRemarks").val(), lines: r.lines.concat(manual) });
      ed.setList(rec.lines);
      $b.prop("disabled", false);
      refresh();
      if (flow) flow.render();
      LOS.toast({ type: "success", title: t("app.nav.bureauResponse"), message: t("bur.fetched").replace("{bureau}", B.region().bureau).replace("{n}", r.lines.length) });
    }, 500);
  }

  function save(opts) {
    opts = opts || {};
    if (opts.complete && !rec.fetchedAt) {
      LOS.toast({ type: "error", title: t("app.nav.bureauResponse"), message: t("bur.err.notFetched") });
      return false;
    }
    rec.lines = JSON.parse(JSON.stringify(ed.list));
    rec.remarks = String($("#burRemarks").val() || "").trim();
    rec = B.store.save(v.appId, idx, rec);
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("app.nav.bureauResponse"), message: t("bur.saved") });
    return true;
  }

  function load(i) {
    idx = i;
    rec = A.bureau(v, idx);
    ed.setList(rec.lines);
    $("#burRemarks").val(rec.remarks || "");
    ed.reset();
    refresh();
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#burForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#burAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    applicants = A.summary(v).applicants;
    $("#burBack").attr("href", "charges.html?app=" + encodeURIComponent(v.appId));
    $("#burCust").html(applicants.map(function (a, i) { return '<option value="' + i + '">' + esc(custName(i)) + "</option>"; }).join(""));
    $("#burBureauName").text(t(B.region().nameKey));

    ed = LOS.recordEditor($("#burEditor"), {
      id: "burLine", title: "bur.sec.lines", fields: FIELDS, blank: BLANK, exportName: "credit-bureau-response",
      check: function (r, list) { return B.check(r, list); },
      row: function (r) {
        return { src: r.src || "manual", lender: r.lender, product: r.product, financed: Number(r.financed) || 0, instalment: Number(r.instalment) || 0,
          balance: Number(r.balance) || 0, overdue: Number(r.overdue) || 0, dpd: Number(r.dpd) || 0, status: r.status };
      },
      columns: [
        { key: "src", titleKey: "bur.src", format: function (s) { return t("bur.src." + s); },
          render: function (s) { return pill(s === "bureau" ? "info" : "plain", t("bur.src." + s)); } },
        { key: "lender", titleKey: "bur.lender" },
        { key: "product", titleKey: "bur.product", format: label(L.PRODUCT) },
        { key: "financed", titleKey: "bur.financed", num: true, format: money },
        { key: "instalment", titleKey: "bur.instalment", num: true, format: money },
        { key: "balance", titleKey: "bur.balance", num: true, format: money },
        { key: "overdue", titleKey: "bur.overdue", num: true, format: money },
        { key: "dpd", titleKey: "bur.dpd", num: true },
        { key: "status", titleKey: "bur.status", format: label(L.STATUS), render: function (s) { return pill(TONE[s] || "plain", t(L.STATUS + s)); } }
      ],
      onChange: refresh
    });

    load(0);
    $("#burCust").on("change", function () {
      if (flow && flow.dirty && flow.dirty()) save({ quiet: true });
      load(Number($(this).val()) || 0);
    });
    $("#burFetch").on("click", fetch);
    $("#burRemarks").on("input", function () { if (flow) flow.render(); });

    flow = LOS.sectionFlow({
      section: "policy.bureau", top: $("#burSaveTop"), bottom: $("#burSave"), complete: true,
      save: save, state: function () { return [ed.list, $("#burRemarks").val(), rec.fetchedAt]; }
    });
    $("#burForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      ed.relabel();
      $("#burCust option").each(function (i) { $(this).text(custName(i)); });
      $("#burBureauName").text(t(B.region().nameKey));
      refresh();
    });
  });

})(window.jQuery, window);
