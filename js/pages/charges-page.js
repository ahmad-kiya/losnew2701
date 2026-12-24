/* =============================================================================
 * PAGE — Charges Details (views/charges.html?app=…)
 * BRD §15.6.4 · SF-90 (screen), SF-91 (master), SF-92 (ad hoc), SF-93 (payment),
 * SF-95 (flow)
 * -----------------------------------------------------------------------------
 * The application's standard charges come from the Charges Master and the amount
 * financed (mock of the LMS / CBS fetch, D10). Waived Amount, Mode of Payment,
 * Waiver Remarks and Remarks are edited in the grid (double-click) until the
 * charge is sent for payment. Ad hoc charges are added below. Send for Payment
 * sends the selected Pay Upfront charges to the (mock) LMS; Refresh Status
 * brings back Paid. Offering cannot be submitted while a Pay Upfront charge is
 * not Paid (app-stage-page.js). Saved charges feed LOS_APP.terms() (SF-94).
 * Data: LOS_APP.chargeRecord(v) → LOS_CHARGES.store.
 * Replace with GET / PUT /api/applications/{appNo}/charges and
 * POST /api/applications/{appNo}/charges/payment-requests.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP, CH = window.LOS_CHARGES;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var money = function (n) { return n === null || n === undefined || n === "" ? "" : A.fmt.money(n); };
  var DASH = "—";

  var v, std = [], seq = 0, dt, ed, flow;

  function pad(n) { return String(n).padStart(2, "0"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function typeName(code) { return code + " - " + t(CH.nameKey(code)); }
  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }

  /* ------------------------------------------------------------ Rows */
  // Ad hoc rows live in the record editor with numeric ids; in the record "a<n>"
  function adhocRow(a) {
    return Object.assign({ waiverRemarks: "", remarks: "", status: "notPaid", requestedOn: "", paidOn: "" }, a,
      { id: "a" + a.id, adhoc: true, amount: num(a.amount), waived: num(a.waived), paid: num(a.paid) });
  }
  function allRows() { return std.concat((ed ? ed.list : []).map(adhocRow)); }
  function record() {
    return { rows: allRows().map(function (r) { var x = Object.assign({}, r); delete x.sr; return x; }), seq: seq };
  }
  /** Statuses changed on the combined rows go back to the ad hoc list */
  function writeBack(rows) {
    rows.forEach(function (r) {
      if (!r.adhoc) return;
      var a = ed.find(Number(r.id.slice(1)));
      if (a) ["status", "paid", "requestedOn", "paidOn"].forEach(function (k) { a[k] = r[k]; });
    });
    ed.refresh();
  }
  function issues(rows) {
    return rows.filter(function (r) { return !CH.valid(r); });
  }

  /* ---------------------------------------------------------- Display */
  function statusPill(c) {
    var tone = c === "paid" ? "success" : c === "requested" ? "info" : "warning";
    return '<span class="los-status los-status--' + tone + '" data-ch-status="' + esc(c || "") + '">' + esc(c ? t("chg.status." + c) : DASH) + "</span>";
  }
  function totals() {
    var rows = allRows(), s = CH.totals(rows);
    ["charges", "waived", "net", "upfrontUnpaid"].forEach(function (k) { $('[data-ch-total="' + k + '"]').text(money(s[k])); });
    $("#chSplit").text(t("chg.split").replace("{upfront}", money(s.upfront)).replace("{deduct}", money(s.deduct)).replace("{amortize}", money(s.amortize)));
    var bad = issues(rows), un = CH.offeringIssues(rows), html = "";
    if (bad.length) {
      html += '<div class="los-alert los-alert--danger mb-2" role="status" data-ch-issues><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("chg.issues")) + "</strong> " +
        esc(bad.map(function (r) { var e = CH.checkRow(r); delete e.vars; return typeName(r.code) + ": " + t(e[Object.keys(e)[0]]); }).join(" · ")) + "</div></div>";
    }
    if (un.length) {
      html += '<div class="los-alert los-alert--warning mb-2" role="status" data-ch-unpaid><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><span>' + esc(t("chg.unpaidNote").replace("{list}", un.map(function (r) { return typeName(r.code); }).join(", "))) + "</span></div></div>";
    }
    $("#chIssues").html(html);
    $("#chRefreshBtn").prop("disabled", !rows.some(function (r) { return r.status === "requested"; }));
  }
  function gridRows() { return allRows(); }
  function redraw() { dt.setData(gridRows()); totals(); }

  /* ------------------------------------------------------------- Grid */
  function editable(row) { return row && !row.adhoc && !CH.locked(row); }
  function columns() {
    return [
      { key: "code", titleKey: "chg.type", format: typeName },
      { key: "adhoc", titleKey: "chg.kind", format: function (x) { return t(x ? "chg.kind.adhoc" : "chg.kind.standard"); } },
      { key: "amount", titleKey: "chg.amount", num: true, format: money },
      { key: "maxWaiver", titleKey: "chg.maxWaiver", num: true, sortable: false, filter: false,
        render: function (_, r) { var m = CH.master(r.code); return esc(m ? m.waivePct + "%" : DASH); } },
      { key: "waived", titleKey: "chg.waived", num: true, format: money,
        edit: { type: "number", min: 0, when: function (r) { var m = CH.master(r.code); return editable(r) && m && m.waivePct > 0; } } },
      { key: "net", titleKey: "chg.net", num: true, sortable: false, filter: false, render: function (_, r) { return esc(money(CH.net(r))); } },
      { key: "mode", titleKey: "chg.modeLabel", format: function (c) { return c ? t("chg.mode." + c) : DASH; },
        edit: { type: "select", required: true, options: CH.MODES, when: editable } },
      { key: "waiverRemarks", titleKey: "chg.waiverRemarks", edit: { type: "text", maxLength: 100, when: editable } },
      { key: "status", titleKey: "chg.statusLabel", render: statusPill },
      { key: "remarks", titleKey: "chg.remarks", edit: { type: "text", maxLength: 200, when: editable } }
    ];
  }
  /** In-grid edit: refused once sent for payment; else the field's own rule
   *  (missing Waiver Remarks are flagged above the grid, not refused) */
  function onEdit(row, key, value) {
    if (row.adhoc || CH.locked(row)) return "chg.err.locked";
    if (key === "waiverRemarks") return undefined;
    var cand = Object.assign({}, row);
    cand[key] = value;
    return CH.checkRow(cand)[key] || undefined;
  }

  /* ------------------------------------------------------- Ad hoc panel */
  function adhocFields() {
    return [
      { name: "code", key: "chg.type", type: "select", req: true, codes: CH.adhocTypes().map(function (m) { return m.code; }), text: typeName },
      { name: "amount", key: "chg.amount", type: "num", req: true, step: "0.01" },
      { name: "waived", key: "chg.waived", type: "num", step: "0.01" },
      { name: "waiverRemarks", key: "chg.waiverRemarks", type: "text", max: 100 },
      { name: "mode", key: "chg.modeLabel", type: "select", req: true, codes: CH.MODES, prefix: "chg.mode." },
      { name: "paid", key: "chg.paidAmount", type: "num", step: "0.01", help: "chg.paidHelp" },
      { name: "remarks", key: "chg.remarks", type: "text", max: 200 }
    ];
  }

  /* ------------------------------------------------------------ Actions */
  function sendForPayment() {
    var rows = allRows(), ids = dt.getSelected().map(function (r) { return r.id; });
    var r = CH.send(rows, ids, today());
    if (r.error) { LOS.toast({ type: "error", title: t("chg.send"), message: t(r.error) }); return; }
    std = rows.filter(function (x) { return !x.adhoc; });
    writeBack(rows);
    persist();
    redraw();
    LOS.toast({ type: "success", title: t("chg.send"), message: t("chg.sent").replace("{n}", r.rows.length) });
  }
  function refreshStatus() {
    var rows = allRows(), n = CH.refresh(rows, today());
    std = rows.filter(function (x) { return !x.adhoc; });
    writeBack(rows);
    persist();
    redraw();
    LOS.toast({ type: n ? "success" : "info", title: t("chg.refresh"), message: n ? t("chg.refreshed").replace("{n}", n) : t("chg.nothingNew") });
  }
  /** Payment requests and replies are kept at once (they reach the LMS) */
  function persist() { CH.store.save(v.appId, record()); }

  /* ----------------------------------------------------------------- Save */
  // Draft: as entered. Save and Mark Completed: every row passes its rules.
  function save(opts) {
    opts = opts || {};
    if (!opts.draft && issues(allRows()).length) {
      if (!opts.quiet || opts.complete) LOS.toast({ type: "error", title: t("chg.title"), message: t("chg.err.fix") });
      totals();
      return false;
    }
    persist();
    if (flow) flow.clean();
    if (!opts.quiet) LOS.toast({ type: "success", title: t("chg.title"), message: t("chg.saved") });
    return true;
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    v = A.get(A.currentId());
    if (!v) {
      $("#chPageForm, .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
      $("#chAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", A.currentId())) + "</strong> " +
        '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
      return;
    }
    A.remember(v.appId);
    $("#chBack").attr("href", "loan-details.html?app=" + encodeURIComponent(v.appId));

    var rec = A.chargeRecord(v);
    seq = rec.seq || 0;
    std = rec.rows.filter(function (r) { return !r.adhoc; });

    dt = $("#chGrid").losDatatable({
      columns: columns(), data: [], rowKey: "id", selectable: true, rowDrag: false, collapsible: false, toolbar: true, searchable: false,
      exports: ["csv", "xls"], exportName: "charges-" + v.appId, pageSize: 25, tableClass: "los-table--compact",
      rowClass: function (r) { return CH.valid(r) ? "" : "is-invalid"; },
      onEdit: onEdit
    }).data("losDatatable");
    $("#chGrid").on("los:dt:edit", function () {
      if (flow) flow.render();
      totals();
      dt.refresh();
    });

    ed = LOS.recordEditor($("#chAdhoc"), {
      id: "chAdhoc", title: "chg.sec.adhoc", fields: adhocFields(), blank: { mode: "upfront" }, exportName: "adhoc-charges",
      check: function (r, list) {
        var cur = list.filter(function (x) { return x.id === r.id; })[0];
        if (cur && CH.locked(cur)) return { code: "chg.err.locked" };
        var e = CH.checkRow(adhocRow(r));
        delete e.vars;
        if (!Object.keys(e).length && !CH.locked(r)) {
          var n = CH.net(adhocRow(r));
          r.status = num(r.paid) > 0 && num(r.paid) >= n ? "paid" : "notPaid";
          if (r.status === "paid") r.paidOn = today();
        }
        return e;
      },
      canDelete: function (r) { return CH.locked(r) ? "chg.err.locked" : ""; },
      row: function (r) { return { code: r.code, amount: r.amount, waived: r.waived, mode: r.mode, status: r.status || "notPaid", remarks: r.remarks }; },
      columns: [
        { key: "code", titleKey: "chg.type", format: typeName },
        { key: "amount", titleKey: "chg.amount", num: true, format: money },
        { key: "waived", titleKey: "chg.waived", num: true, format: money },
        { key: "mode", titleKey: "chg.modeLabel", format: function (c) { return c ? t("chg.mode." + c) : DASH; } },
        { key: "status", titleKey: "chg.statusLabel", render: statusPill },
        { key: "remarks", titleKey: "chg.remarks" }
      ],
      onChange: redraw
    });
    ed.setList(rec.rows.filter(function (r) { return r.adhoc; }).map(function (r) { return Object.assign({}, r, { id: Number(String(r.id).slice(1)) }); }));
    redraw();

    $("#chSendBtn").on("click", sendForPayment);
    $("#chRefreshBtn").on("click", refreshStatus);

    // Previous / Next, Mark Completed, Save as Draft (SF-95)
    flow = LOS.sectionFlow({
      section: "charges", top: $("#chSaveTop"), bottom: $("#chSave"), complete: true,
      save: save, state: function () { return record(); }
    });
    $("#chPageForm").on("submit", function (e) { e.preventDefault(); save(); });

    $(document).on("los:languagechange", function () {
      ed.relabel();
      redraw();
      if (flow) flow.render();
    });
  });

})(window.jQuery, window);
