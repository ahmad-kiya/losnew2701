/* =============================================================================
 * PAGE — Application Overview (views/app-overview.html?app=11281) · BRD §14.2
 * -----------------------------------------------------------------------------
 * Read-only details captured at Lead Creation and later stages, links to
 * Customer 360 / Group Exposure / Link Analysis, and the Progress of
 * Application: current status, estimated completion date, next stage owner,
 * the stage track (segmented bar with a status line per stage, shared with the summary bar) and the App Tracker (start, completion, TAT, owner, status
 * per stage). Clicking a stage name opens that stage's screen (Preliminary →
 * Application Summary; later stages → app-stage.html). Open Application goes
 * to the current stage.
 * Data: js/pages/app-data.js (LOS_APP).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var fmt = A.fmt;
  var DASH = "—";

  var STATUS_VARIANT = { completed: "success", inProgress: "info", "return": "danger", declined: "danger", notStarted: "" };

  function val(v) { return v === null || v === undefined || v === "" ? DASH : v; }
  function pill(status) {
    return '<span class="los-status' + (STATUS_VARIANT[status] ? " los-status--" + STATUS_VARIANT[status] : "") + '">' + esc(t("appStatus." + status)) + "</span>";
  }
  function stageLabel(row) { return t("appStage." + row.stage.id); }

  /* ---------------------------------------------------------- Overview */
  function renderFacts(v) {
    var l = v.lead;
    var leadLink = '<a href="lead-creation.html?id=' + encodeURIComponent(l.id) + '">' + esc(l.id) + "</a>";
    var agreement = v.agreementNo
      ? '<button type="button" class="los-link-btn" data-ov-pending="ov.agreementNo">' + esc(v.agreementNo) + "</button>" : DASH;

    // [labelKey, text] or [labelKey, html, true]
    var facts = [
      ["ov.existingCustomer", v.cif ? t("fm.yes") + " · CIF " + v.cif.cif : t("fm.no")],
      ["ov.customerId", (l.idType ? t("lead.idType." + l.idType) + " " : "") + val(l.idNumber)],
      ["lead.category", t("lead.category." + l.category)],
      ["ov.customerName", v.name.toUpperCase()],
      ["ov.initiationBranch", val(v.branchName)],
      ["ov.activationDate", val(fmt.date(v.activationDate))],
      ["ov.leadNo", leadLink, true],
      ["lead.dealer", val(l.dealer)],
      ["ov.appDate", fmt.date(v.convertedAt)],
      ["ov.appNo", v.appId],
      ["lead.appType", t("lead.appType." + v.appType)],
      ["ov.approvalDate", val(fmt.date(v.approvalDate))],
      ["ov.processingStage", v.closed ? t("appClosed." + v.closed) : t("appStage." + v.stage.id) + " · " + t("appAct." + v.activity)],
      ["lead.product", val(v.productName)],
      ["lead.subProduct", val(v.subProductName)],
      ["lead.scheme", val(v.schemeName)],
      ["ov.agreementNo", agreement, true],
      ["ov.loanAmount", fmt.money(l.amount)],
      ["ov.loanTenure", val(l.tenure)],
      ["ov.deposit", l.deposit ? fmt.money(l.deposit) : DASH],
      ["ov.leadDate", val(fmt.date(l.createdOn))],
      ["ov.createdBy", val(v.officer)]
    ];
    $("#ovFacts").html(facts.map(function (f) {
      return '<div class="app-facts__item"><dt>' + esc(t(f[0])) + "</dt><dd>" + (f[2] ? f[1] : esc(f[1])) + "</dd></div>";
    }).join(""));
  }

  /* ---------------------------------------------------------- Progress */
  function renderStatus(v) {
    var tiles = [
      ["ov.currentStage", v.closed ? esc(t("appClosed." + v.closed)) + "<small>" + esc(t("appStage." + v.stage.id)) + "</small>"
        : esc(t("appStage." + v.stage.id)) + '<small>' + esc(t("appAct." + v.activity)) + "</small>"],
      ["inbox.col.allocatedTo", esc(v.allocatedTo)],
      ["inbox.col.completed",
        '<span class="app-pct app-pct--lg"><span class="los-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + v.pct +
        '" aria-label="' + esc(t("inbox.col.completed")) + '"><span class="los-progress__bar" style="width:' + v.pct + '%"></span></span><span>' + v.pct + "%</span></span>"],
      ["app.eta", esc(fmt.date(v.eta))],
      ["ov.nextStage", v.next ? esc(t("appStage." + v.next.stage.id)) + "<small>" + esc(v.next.user) + "</small>" : esc(DASH)]
    ];
    $("#ovStatus").html(tiles.map(function (x) {
      return '<div class="app-status__item"><dt>' + esc(t(x[0])) + "</dt><dd>" + x[1] + "</dd></div>";
    }).join(""));
  }

  /** Timeline rows → stages for the shared stage pipeline (LOS.application.pipeline).
   *  Plain function: completed (finish date, time taken), in progress (time used vs TAT),
   *  declined (current stage, red), return (later stage that sent it back, red). */
  function trackStages(v) {
    return v.timeline.rows.map(function (r) {
      var s = { key: "appStage." + r.stage.id, icon: r.stage.icon, state: "pending" };
      if (r.status === "completed") { s.state = "complete"; s.done = fmt.date(r.end); s.took = r.elapsed; }
      else if (r.status === "inProgress") {
        s.state = "active"; s.used = r.elapsed; s.tat = r.stage.tat * A.H; s.over = r.beyond;
        s.pct = Math.round(Math.min(1, v.lead.stageProgress || 0) * 100);   // fill of the current segment
      }
      else if (r.status === "declined") { s.state = "active"; s.declined = true; }
      else if (r.status === "return") { s.state = "returned"; s.done = fmt.date(r.end); }
      return s;
    });
  }

  function renderTrack(v) {
    var P = LOS.application.pipeline, $track = $("#ovTrack");
    $track.html(P.html(trackStages(v)));
    P.fill($track);
    P.scrollToCurrent($track);
  }

  function renderTracker(v) {
    $("#ovTracker").html(v.timeline.rows.map(function (r) {
      var started = !!r.start;
      // Stage name is plain text; the stage is opened from the "Open Application" header action
      var name = esc(stageLabel(r));
      var tat = started
        ? '<span class="app-tat' + (r.beyond ? " is-beyond" : "") + '">' + esc(fmt.dur(r.elapsed)) +
          (r.beyond ? '<span class="visually-hidden"> (' + esc(t("wl.beyondTat")) + ")</span>" : "") + "</span>" +
          ' <small class="app-tat__limit">/ ' + esc(t("app.dur.h").replace("{h}", r.stage.tat)) + "</small>"
        : DASH;
      return "<tr" + (r.status === "inProgress" ? ' class="is-current"' : "") + ">" +
        '<th scope="row">' + name + "</th>" +
        "<td>" + esc(r.activity ? t("appAct." + r.activity) : DASH) + "</td>" +
        "<td>" + esc(val(fmt.dateTime(r.start))) + "</td>" +
        "<td>" + esc(val(fmt.dateTime(r.end))) + "</td>" +
        "<td>" + tat + "</td>" +
        "<td>" + esc(val(r.allocatedTo)) + "</td>" +
        "<td>" + pill(r.status) + "</td></tr>";
    }).join(""));
  }

  function renderAlerts(v) {
    var ret = v.timeline.returned;
    if (v.closed) {
      var ok = v.closed === "disbursed";
      $("#ovAlerts").html('<div class="los-alert los-alert--' + (ok ? "success" : "danger") + ' mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span><div class="los-alert__body"><strong class="los-alert__title">' +
        esc(t(ok ? "st.disbursedTitle" : "st.declinedTitle").replace("{date}", fmt.date(v.closedOn))) + "</strong> " +
        esc(ok ? t("st.db.loanAccount") + ": " + v.loanAccount : v.closeReason) + "</div></div>");
      return;
    }
    $("#ovAlerts").html(ret
      ? '<div class="los-alert los-alert--warning mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.returnedTitle").replace("{stage}", stageLabel(ret))) + "</strong> " +
        esc(v.lead.returnReason || "") + "</div></div>"
      : "");
  }

  function render(v) {
    $("#ovTitleNo").text(v.appId);
    renderFacts(v);
    renderStatus(v);
    renderTrack(v);
    renderTracker(v);
    renderAlerts(v);
  }

  function notFound(id) {
    $("#ovContent, #ovOpen").prop("hidden", true);
    $("#ovAlerts").html('<div class="los-alert los-alert--danger" role="alert"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><strong class="los-alert__title">' + esc(t("ov.notFound").replace("{app}", id)) + "</strong> " +
      '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a></div></div>");
  }

  /* ------------------------------------------------------------- Popups */
  // Group Exposure (§21.2), Link Analysis (§21.4) and the Loan Agreement,
  // from LMS / LOS data in app-data.js (replace with the Core / LMS APIs)
  var FAC_VARIANT = { disbursed: "success", closed: "", inProcess: "info", rejected: "danger" };

  function statusPill(variant, text) {
    return '<span class="los-status' + (variant ? " los-status--" + variant : "") + '">' + esc(text) + "</span>";
  }

  /** cols: [[titleKey, fn(row) → html, num?]] */
  function table(cols, rows, emptyKey) {
    if (!rows.length) return '<p class="text-body-secondary small mb-0">' + esc(t(emptyKey)) + "</p>";
    return '<div class="los-table-wrap" data-collapsible="false"><table class="los-table los-table--compact"><thead><tr>' +
      cols.map(function (c) { return "<th scope=\"col\"" + (c[2] ? ' class="is-num"' : "") + ">" + esc(t(c[0])) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.map(function (r) {
        return "<tr>" + cols.map(function (c) { return "<td" + (c[2] ? ' class="is-num"' : "") + ">" + c[1](r) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }


  function relLabel(rel) { return t(rel === "borrower" ? "ov.ge.rel.borrower" : "c360.rel." + rel); }
  function refCell(r) {
    return r.appId ? '<a href="app-overview.html?app=' + encodeURIComponent(r.appId) + '">' + esc(r.ref) + "</a>"
      : r.leadId ? '<a href="lead-creation.html?id=' + encodeURIComponent(r.leadId) + '">' + esc(r.ref) + "</a>"
      : r.cif ? '<a href="customer-360.html?cif=' + encodeURIComponent(r.cif) + '">' + esc(r.ref) + "</a>" : esc(r.ref);
  }

  var POPUPS = {
    groupExposure: function (v) {
      var g = A.groupExposure(v);
      return {
        title: t("ov.groupExposure") + " · " + v.name,
        body: '<p class="small text-body-secondary mb-3">' + esc(t("ov.ge.intro").replace("{n}", g.parties.length)) + "</p>" +
          table([
            ["ov.ge.party", function (r) { return esc(r.party) + "<br><small class=\"text-body-secondary\">" + esc(relLabel(r.relation)) + "</small>"; }],
            ["ov.ge.kind", function (r) { return esc(t("ov.ge.kind." + r.kind)); }],
            ["exp.col.ref", refCell],
            ["lead.subProduct", function (r) { return esc(val(r.product)); }],
            ["exp.col.sanctioned", function (r) { return esc(fmt.money(r.sanctioned)); }, true],
            ["exp.col.outstanding", function (r) { return esc(fmt.money(r.outstanding)); }, true],
            ["exp.col.overdue", function (r) { return '<span class="' + (r.overdue > 0 ? "app-tat is-beyond" : "") + '">' + esc(fmt.money(r.overdue)) + "</span>"; }, true],
            ["exp.col.status", function (r) { return statusPill(FAC_VARIANT[r.status], t("exp.st." + r.status)); }]
          ], g.rows, "ov.ge.none")
      };
    },

    linkAnalysis: function (v) {
      var rows = A.linkAnalysis(v);
      function status(r) {
        if (r.type === "application") return esc(t(/^(disbursed|declined)$/.test(r.status) ? "appClosed." + r.status : "appStage." + r.status));
        if (r.type === "lead") return esc(t(r.status === "rejected" ? "status.rejected" : "search.activeLead"));
        if (r.type === "customer") return statusPill(r.status === "blacklisted" ? "danger" : "success", t("c360.status." + r.status));
        return esc(DASH);
      }
      return {
        title: t("ov.linkAnalysis") + " · " + v.name,
        body: '<p class="small text-body-secondary mb-3">' + esc(t("ov.la.intro")) + "</p>" +
          table([
            ["ov.la.record", refCell],
            ["ov.ge.party", function (r) { return esc(r.name); }],
            ["ov.la.type", function (r) { return esc(t("ov.la.type." + r.type)); }],
            ["ov.la.linkedBy", function (r) {
              return r.links.map(function (k) {
                return '<span class="los-status los-status--' + (k === "tin" || k === "mobile" || k === "email" ? "warning" : "info") + ' me-1">' +
                  esc(t(k === "coApplicant" || k === "guarantor" ? "app.role." + k : "ov.la.link." + k)) + "</span>";
              }).join("");
            }],
            ["ov.col.status", status]
          ], rows, "ov.la.none")
      };
    },

    agreementNo: function (v) {
      var tm = A.terms(v), s = A.summary(v), off = v.stageData.offering || {}, db = v.stageData.disbursement || {};
      // Signed at Offer Acceptance: the captured date, else when Offering ended (or started, if still there)
      var offRow = v.timeline.rows[3], date = offRow.end || offRow.start;
      return {
        title: t("ov.agreementNo") + " " + v.agreementNo,
        body: '<dl class="app-facts mb-3">' + [
            ["ov.ag.date", fmt.date(off.acceptDate || date)],
            ["ov.ag.status", t(v.closed === "disbursed" ? "ov.ag.executed" : "ov.ag.signed")],
            ["ov.ag.borrowers", s.applicants.map(function (a) { return a.name + " (" + t("app.role." + a.role) + ")"; }).join(", "), true],
            ["st.off.amount", fmt.money(tm.amount)],
            ["st.ca.tenure", tm.tenure + " " + t("st.months")],
            ["st.ca.rate", tm.rate + "%"],
            ["st.off.emi", fmt.money(tm.emi) + " · " + t("ln.freq." + (tm.freq || "monthly"))],
            ["st.off.charges", fmt.money(tm.charges.total)],
            ["st.off.net", fmt.money(tm.net)],
            ["ov.ag.firstEmi", db.firstEmi ? fmt.date(db.firstEmi) : t("ov.ag.onDisbursement")],
            ["st.db.loanAccount", val(v.loanAccount)],
            ["st.ca.conditions", val(tm.conditions), true]
          ].map(function (f) {
            return '<div class="app-facts__item' + (f[2] ? " app-facts__item--wide" : "") + '"><dt>' + esc(t(f[0])) + "</dt><dd>" + esc(val(f[1])) + "</dd></div>";
          }).join("") + "</dl>" +
          "<h3 class=\"h6 mb-2\">" + esc(t("ov.ag.security")) + "</h3>" +
          table([
            ["as.collType", function (c) { return esc(c.type); }],
            ["as.collSubType", function (c) { return esc(c.subType); }],
            ["as.collAmount", function (c) { return esc(fmt.money(c.amount)); }, true],
            ["as.lien", function (c) { return esc(c.lien.toFixed(2)) + "%"; }, true]
          ], s.collateral, "ov.ag.noSecurity")
      };
    }
  };

  function openPopup(kind, v) {
    var p = POPUPS[kind](v);
    $("#ovModalTitle").text(p.title);
    $("#ovModalBody").html(p.body);
    window.bootstrap.Modal.getOrCreateInstance("#ovModal").show();
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var id = A.currentId(), v = A.get(id);
    if (!v) { notFound(id); return; }
    A.remember(v.appId);

    // Open Application → the screen of the stage the application is at
    $("#ovOpen").attr("href", v.open ? A.stageHref(v.stage, v.appId) : "app-summary.html?app=" + encodeURIComponent(v.appId));
    $("#ovC360").attr("href", "customer-360.html?app=" + encodeURIComponent(v.appId));
    render(v);

    // Dates, durations and stage names are written in the current language
    $(document).on("los:languagechange", function () { render(A.get(v.appId)); });

    // Group Exposure / Link Analysis / Loan Agreement popups (data-ov-pending = popup kind)
    $(document).on("click", "[data-ov-pending]", function () {
      var kind = String($(this).attr("data-ov-pending")).replace(/^ov\./, "");
      if (POPUPS[kind]) openPopup(kind, A.get(v.appId));
    });
    // Print just the popup (print styles: body.los-print-modal in _application-pages.scss)
    $("#ovModalPrint").on("click", function () {
      document.body.classList.add("los-print-modal");
      window.print();
    });
    window.addEventListener("afterprint", function () { document.body.classList.remove("los-print-modal"); });
  });

})(window.jQuery, window);
