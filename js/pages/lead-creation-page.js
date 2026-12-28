/* =============================================================================
 * PAGE — Lead Creation (views/lead-creation.html) · BRD §13.2 · SF-138
 * -----------------------------------------------------------------------------
 *   lead-creation.html            new lead
 *   lead-creation.html?id=299     open a lead from the Lead List (values filled in);
 *                                 rejected / converted leads open read-only
 *   lead-creation.html?reinit=158 re-initiate a rejected lead (Rejected Lead List)
 *
 * Basic Details (customer category, names or company name, contact no, email) and More Details
 * (optional). Customer Category switches the name fields to Company Name; Lead
 * Source shows the Dealer / Referral / Campaign fields. Amount and tenure are
 * checked against the scheme. Field rules: js/pages/lead-form.js.
 *
 * Save     stores the lead and stays here.
 * Proceed to Conversion  stores the lead and opens Lead Conversion (lead-conversion.html), where
 *          the numbers are verified by OTP, the customer is searched for and Submit
 *          creates the application.
 * The Customer / Business Details panel shows only on read-only leads; its values
 * still travel with the lead. Data: js/pages/lead-data.js (LOS_LEAD).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var LD = window.LOS_LEAD;
  var LF = window.LOS_LEAD_FORM;
  var RG = window.LOS_REGION;
  var t = function (k) { return LOS.I18n.t(k); };
  var tf = LF.tf;
  var esc = LOS.util.escapeHtml;

  function fmtDate(iso) { return iso ? RG.fmt.date(iso) : ""; }
  function money(n) { return RG.fmt.money(n || 0); }
  function productName(code) { var p = LD.product(code); return p ? p.name : ""; }

  // Loan maths lives in js/components/loan-calc.js (plain functions, unit tested)
  var LC = LOS.loanCalc;
  var addPeriods = LC.addPeriods;
  var amountError = LF.amountError, tenureError = LF.tenureError;

  /* --------------------------------------------------------------- State */
  var state = {
    mode: "new",          // new | edit | reinit | view
    leadId: null,         // lead being edited
    reinitFrom: null      // rejected lead being re-initiated (SF-04: the first Save / Convert creates a new linked lead)
  };
  var $form, F, lead = null, baseline = "";
  var scheduleDt, lastSim = null, emiSplit = null, emiChartMode;

  function validate($scope) { return F.validate($scope); }
  function resetErrorTexts($scope) { F.resetErrorTexts($scope); }
  function setError(control, message) { F.setError(control, message); }
  function currentScheme() { return F.currentScheme(); }

  /* ------------------------------------------------------------- Syncs */
  function syncCategory() {
    var cat = $("#lcCategory").val(), ind = cat === "individual";
    // Group uses the Corporate form under its own title (gaps SF-06 / OQ-25)
    var titleKey = ind ? "lc.custDetails" : cat === "group" ? "lc.groupDetails" : "lc.bizDetails";
    LOS.toggleFields($form.find("[data-lc-ind]"), ind);
    LOS.toggleFields($form.find("[data-lc-biz]"), !ind);
    $("#lcAge").prop("disabled", true); // always system-derived
    $("#lcCustTitle").attr("data-i18n", titleKey).text(t(titleKey));
    F.refreshCombos();
  }

  function syncSource() {
    var src = $("#lcSource").val();
    $("[data-lc-src]").each(function () { LOS.toggleFields($(this), this.getAttribute("data-lc-src") === src); });
    syncReferral();
  }

  function syncReferral() {
    var by = $("#lcSource").val() === "referral" ? $("#lcReferralBy").val() : "";
    $("[data-lc-ref]").each(function () { LOS.toggleFields($(this), this.getAttribute("data-lc-ref") === by); });
  }

  function calcAge() {
    var dob = $("#lcDob").val();
    $("#lcAge").val(dob && dob <= LD.today() ? LF.ageOn(dob, LD.today()) : "");
  }

  function syncAll() {
    F.syncSubProducts();
    syncCategory();
    syncSource();
    F.syncIdType();
    calcAge();
    F.refreshCombos();
  }

  function fill(d) {
    F.fill(d, function (x, v) {
      if ("category" in x) { $("#lcCategory").val(v("category")); syncCategory(); }
      if ("source" in x) { $("#lcSource").val(v("source")); syncSource(); }
      if ("referralBy" in x) { $("#lcReferralBy").val(v("referralBy")); syncReferral(); }
      return ["category", "source", "referralBy"];
    });
    calcAge();
  }

  /* ------------------------------------------------- Loan simulator (EMI) */
  // Schedule maths: LOS.loanCalc.simulate (Standard / Balloon / Flexi rules there).

  function emiScheme() { return currentScheme(); }

  function openEmi() {
    // Product, sub product, scheme, amount and tenure must be valid first
    var $scope = $("#lcProduct, #lcSubProduct, #lcScheme, #lcAmount, #lcTenure").closest(".los-field").parent();
    if (!validate($scope)) return;
    var sch = emiScheme();
    var ind = $("#lcCategory").val() === "individual";
    var name = ind ? [$("#lcFirstName").val(), $("#lcSurname").val()].join(" ").trim() : $("#lcCompanyName").val();
    var start = LD.today();
    $("#emiName").val(name);
    $("#emiMobile").val($("#lcMobile").val() ? $("#lcMobileCc").val() + " " + $("#lcMobile").val() : "");
    $("#emiProduct").val(productName($("#lcProduct").val()));
    $("#emiSubProduct").val($("#lcSubProduct option:selected").text());
    $("#emiScheme").val($("#lcScheme option:selected").text());
    $("#emiAmount").val($("#lcAmount").val());
    $("#emiTenure").val(Math.round(LD.tenureMonths($("#lcTenure").val(), $("#lcTenureUnit").val())) || "");
    $("#emiAmountHelp").text($("#lcAmountHelp").text());
    $("#emiTenureHelp").text($("#lcTenureHelp").text());
    $("#emiFixedRate").val(sch.rate.toFixed(4));
    $("#emiVarRate").val(sch.varRate.toFixed(4));
    $("#emiStart").val(start);
    $("#emiFirstDate").val(addPeriods(start, $("#emiFreq").val(), 1));
    $("#emiResults").prop("hidden", true);
    $("#emiPrint").prop("disabled", true);
    lastSim = null;
    resetErrorTexts($("#lcEmiForm"));
    $("#lcEmiForm .los-field--error").removeClass("los-field--error");
    syncRepayHelp();
    setupSliders(sch);
    window.bootstrap.Modal.getOrCreateInstance($("#lcEmiModal")[0]).show();
    runSimulation(true);   // live from the moment the popup opens (SF-09)
  }

  /* ---- Simulator sliders (SF-09): Amount / Tenure mirror the boxes; Rate is a what-if (OQ-29) */
  function setupSliders(sch) {
    var band = LC.rateBand(sch.rate);
    $("#emiAmountRange").attr({ min: sch.amount[0], max: sch.amount[1], step: LC.sliderStep(sch.amount[0], sch.amount[1]) });
    $("#emiTenureRange").attr({ min: sch.tenure[0], max: sch.tenure[1], step: 1 });
    $("#emiRateRange").attr({ min: band.min, max: band.max, step: band.step }).val(sch.rate);
    syncSliders();
  }

  function simRate() { return parseFloat($("#emiRateRange").val()); }
  function rateDiffers() { var sch = emiScheme(); return !!sch && Math.abs(simRate() - sch.rate) > 1e-9; }
  function rateText() {
    var txt = simRate().toFixed(2);
    return rateDiffers() ? txt + " " + tf("emi.rateDiffers", { rate: emiScheme().rate.toFixed(2) }) : txt;
  }

  // Filled track + readout + spoken value for one slider
  function paintSlider(el, text) {
    var min = +el.min, max = +el.max, v = +el.value;
    var pct = max > min ? (v - min) / (max - min) * 100 : 0;
    el.style.setProperty("--los-range-fill", pct + "%");
    el.setAttribute("aria-valuetext", text);
    $("#" + el.id.replace("Range", "Out")).text(text);
  }

  /** Boxes -> sliders (the box is the source of truth; the slider clamps to the scheme range) */
  function syncSliders() {
    var sch = emiScheme();
    if (!sch) return;
    var amt = parseFloat($("#emiAmount").val()), ten = parseFloat($("#emiTenure").val());
    if (amt > 0) $("#emiAmountRange").val(amt);
    if (ten > 0) $("#emiTenureRange").val(ten);
    paintSlider($("#emiAmountRange")[0], RG.fmt.money(amt > 0 ? amt : 0, true));
    paintSlider($("#emiTenureRange")[0], (ten > 0 ? ten : 0) + " " + t("bi.months"));
    paintSlider($("#emiRateRange")[0], simRate().toFixed(2) + "%");
    $("#emiRateBase").text(tf("emi.schemeRate", { rate: sch.rate.toFixed(2) }));
    $("#emiRateReset").prop("hidden", !rateDiffers());
  }

  function syncRepayHelp() {
    $("#emiRepayHelp").text(t("emi.repayHelp." + $("#emiRepayType").val()));
  }

  // live = re-run while editing (after the first Calculate EMI). An invalid
  // value keeps the last valid results on screen but disables Print.
  function runSimulation(live) {
    var $f = $("#lcEmiForm");
    resetErrorTexts($f);
    var ok = LOS.validate($f);
    var sch = emiScheme();
    var P = parseFloat($("#emiAmount").val()), months = parseFloat($("#emiTenure").val());
    var aMsg = $("#emiAmount").val() !== "" ? amountError(P, sch) : "";
    var tMsg = $("#emiTenure").val() !== "" ? tenureError(months, sch) : "";
    if (aMsg) { setError("#emiAmount", aMsg); ok = false; }
    if (tMsg) { setError("#emiTenure", tMsg); ok = false; }
    if ($("#emiFirstDate").val() && $("#emiStart").val() && $("#emiFirstDate").val() <= $("#emiStart").val()) {
      setError("#emiFirstDate", t("emi.err.firstDate")); ok = false;
    }
    if (!ok) { if (live) $("#emiPrint").prop("disabled", true); return; }

    var freq = $("#emiFreq").val(), type = $("#emiRepayType").val();
    var sim = LC.simulate(P, months, freq, simRate(), type, $("#emiFirstDate").val());
    var rows = sim.rows;
    var total = rows.reduce(function (s, r) { return s + r.amount; }, 0);
    var charges = LD.CHARGES[$("#lcProduct").val()] || [];
    var chargesTotal = charges.reduce(function (s, c) { return s + c.amount; }, 0);

    // Charges
    $("#emiChargesBody").html(charges.map(function (c) {
      return "<tr><td>" + esc(c.type) + '</td><td class="is-num">' + money(c.amount) + "</td></tr>";
    }).join(""));
    $("#emiChargesTotal").text(money(chargesTotal));

    // Simulated details (read-only fields)
    var details = [
      ["emi.financeAmount", money(P)],
      ["emi.instAmount", money(rows[0].amount)],
      ["emi.lastInstAmount", money(rows[rows.length - 1].amount)],
      ["emi.totalPaid", money(total)],
      ["emi.totalInterest", money(rows[rows.length - 1].cumInterest)],
      ["emi.firstDate", fmtDate(rows[0].due)],
      ["emi.lastDate", fmtDate(rows[rows.length - 1].due)],
      ["emi.noInst", String(sim.n)],
      ["emi.irr", (sim.irr * 100).toFixed(6)],
      ["emi.lifeIns", money(0)],
      ["emi.effRate", ((Math.pow(1 + sim.irr, sim.ppy) - 1) * 100).toFixed(4)],
      ["emi.simRate", rateText()]
    ];
    $("#emiSimFields").html(details.map(function (d, i) {
      return '<div class="col-sm-6 col-xl-3"><div class="los-field">' +
        '<label class="los-field__label" for="emiOut' + i + '" data-i18n="' + d[0] + '">' + esc(t(d[0])) + "</label>" +
        '<input class="los-field__control" id="emiOut' + i + '" readonly value="' + esc(d[1]) + '"></div></div>';
    }).join(""));

    // Schedule
    if (!scheduleDt) {
      scheduleDt = $("#emiScheduleTable").losDatatable({
        columns: [
          { key: "no", titleKey: "emi.col.no", num: true },
          { key: "due", titleKey: "emi.col.due", format: fmtDate },
          { key: "amount", titleKey: "emi.col.amount", num: true, format: money },
          { key: "principal", titleKey: "emi.col.principal", num: true, format: money },
          { key: "interest", titleKey: "emi.col.interest", num: true, format: money },
          { key: "balance", titleKey: "emi.col.balance", num: true, format: money },
          { key: "cumPrincipal", titleKey: "emi.col.cumPrincipal", num: true, format: money },
          { key: "cumInterest", titleKey: "emi.col.cumInterest", num: true, format: money }
        ],
        data: [],
        pageSize: 25,
        exportName: "repayment-schedule",
        collapsible: false,
        tableClass: "los-table--compact"
      }).data("losDatatable");
    }
    scheduleDt.setData(rows);

    lastSim = { rows: rows, details: details, charges: charges, chargesTotal: chargesTotal };
    $("#emiResults").prop("hidden", false);
    $("#emiPrint").prop("disabled", false);
    renderBreakdown(LC.breakdown(rows));
    if (!live) $("#emiResults")[0].scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // Loan breakdown: summary list + Principal vs Interest doughnut (LOS.charts)
  function renderBreakdown(b) {
    emiSplit = b;
    $("#emiBreakdownList").html([
      ["emi.instAmount", b.firstInstalment],
      ["emi.col.principal", b.principal],
      ["emi.totalInterest", b.interest],
      ["emi.totalPaid", b.total]
    ].map(function (d) {
      return '<dt data-i18n="' + d[0] + '">' + esc(t(d[0])) + '</dt><dd class="is-num">' + money(d[1]) + "</dd>";
    }).join(""));
    if (!LOS.charts) return;   // Chart.js CDN unavailable: the summary still shows the figures
    // While dragging a slider: no animation, so the chart keeps up with the thumb
    if (LOS.charts.get("emiSplitChart")) LOS.charts.update("emiSplitChart", emiChartMode);
    else LOS.charts.create("emiSplitChart", splitChartConfig);
  }

  function splitChartConfig(ctx) {
    var b = emiSplit || { principal: 0, interest: 0, total: 0 };
    return {
      type: "doughnut",
      data: {
        labels: [ctx.t("emi.col.principal"), ctx.t("emi.col.interest")],
        datasets: [{
          data: [b.principal, b.interest],
          backgroundColor: [ctx.color("blue"), ctx.color("amber")],
          borderColor: ctx.tokens.surface,
          borderWidth: 2,
          hoverOffset: 4
        }]
      },
      options: {
        cutout: "62%",
        plugins: {
          tooltip: {
            callbacks: {
              label: function (item) {
                var tot = emiSplit ? emiSplit.total : 0;   // live value (update() keeps options)
                var pct = tot > 0 ? (item.raw / tot * 100).toFixed(1) : "0.0";
                return " " + item.label + ": " + money(item.raw) + " (" + pct + "%)";
              }
            }
          }
        }
      }
    };
  }

  // Print the simulation + full schedule (browser print / Save as PDF)
  function printSimulation() {
    if (!lastSim) return;
    // Purpose is needed only for the printed simulation (SF-09)
    if (!$("#emiPurpose").val()) {
      setError("#emiPurpose", t("wiz.required"));
      $("#emiPurpose").trigger("focus");
      return;
    }
    function table(head, body) {
      return "<table><thead><tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        body.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    }
    var inputs = [
      [t("exp.customerName"), $("#emiName").val()], [t("emi.mobile"), $("#emiMobile").val()],
      [t("lead.product"), $("#emiProduct").val()], [t("lead.subProduct"), $("#emiSubProduct").val()], [t("lead.scheme"), $("#emiScheme").val()],
      [t("emi.purpose"), $("#emiPurpose option:selected").text()], [t("lead.amount"), money($("#emiAmount").val())],
      [t("lead.tenureShort"), $("#emiTenure").val() + " " + t("bi.months")], [t("emi.repayType"), $("#emiRepayType option:selected").text()],
      [t("emi.freq"), $("#emiFreq option:selected").text()], [t("emi.startDate"), fmtDate($("#emiStart").val())],
      [t("emi.fixedRate"), $("#emiFixedRate").val()], [t("emi.varRate"), $("#emiVarRate").val()],
      [t("emi.simRate"), rateText()]
    ];
    var w = window.open("", "_blank");
    if (!w) return;
    w.document.write("<!DOCTYPE html><html dir='" + document.documentElement.dir + "'><head><meta charset='utf-8'><title>" + esc(t("emi.title")) +
      "</title><style>body{font:12px Inter,Arial,sans-serif;margin:24px}h3{margin:18px 0 6px}table{border-collapse:collapse;width:100%}" +
      "th,td{border:1px solid #ccc;padding:5px 8px;text-align:start}th{background:#f1f1f1}</style></head><body>" +
      "<h2>" + esc(t("emi.title")) + "</h2>" +
      table([t("emi.parameter"), t("emi.value")], inputs) +
      "<h3>" + esc(t("emi.charges")) + "</h3>" +
      table([t("emi.chargeType"), t("emi.chargeAmount")], lastSim.charges.map(function (c) { return [c.type, money(c.amount)]; }).concat([[t("emi.total"), money(lastSim.chargesTotal)]])) +
      "<h3>" + esc(t("emi.simulated")) + "</h3>" +
      table([t("emi.parameter"), t("emi.value")], lastSim.details.map(function (d) { return [t(d[0]), d[1]]; })) +
      "<h3>" + esc(t("emi.schedule")) + "</h3>" +
      table(["emi.col.no", "emi.col.due", "emi.col.amount", "emi.col.principal", "emi.col.interest", "emi.col.balance", "emi.col.cumPrincipal", "emi.col.cumInterest"].map(t),
        lastSim.rows.map(function (r) {
          return [r.no, fmtDate(r.due), money(r.amount), money(r.principal), money(r.interest), money(r.balance), money(r.cumPrincipal), money(r.cumInterest)];
        })) +
      "</body></html>");
    w.document.close();
    w.focus();
    w.print();
  }

  /* -------------------------------------------------------- Save + Convert */
  function showLeadId(id) {
    $("#lcLeadIdChip").prop("hidden", !id).text(id ? tf("lc.leadIdChip", { id: id }) : "");
  }

  /** Checks and stores the lead → the stored lead, or null */
  function store() {
    // The hidden Customer / Business Details panel is not validated
    if (!validate($form.children().not("#lcCustPanel"))) {
      LOS.toast({ type: "error", title: t("nav.sales.leadCreation"), message: t("pd.fixErrors") });
      return null;
    }
    var data = F.collect();
    // Branch is chosen on Lead Conversion; until then it follows Nearest Branch
    var old = lead || {};
    data.branch = !old.branch || old.branch === old.nearestBranch ? data.nearestBranch || old.branch || "" : old.branch;
    if (state.mode === "reinit") {
      // Values of the rejected lead that are not on this page
      ["nationality", "cif", "populatedFrom"].forEach(function (k) { if (old[k]) data[k] = old[k]; });
      data.customerType = "main";
      var made = LD.store.reinitiate(state.reinitFrom, data);
      if (!made) { LOS.toast({ type: "error", title: t("nav.sales.leadCreation"), message: tf("lc.notFound", { id: state.reinitFrom }) }); return null; }
      lead = made;
      showReinitFrom(lead);
    } else {
      data.id = state.leadId || null;
      // Joint applicants and guarantors are added in the application (gaps SF-05 / OQ-27)
      if (!state.leadId) { data.createdBy = LD.currentUser(); data.customerType = "main"; }
      lead = LD.store.save(data);
    }
    state.leadId = lead.id;
    state.mode = "edit";
    showLeadId(lead.id);
    baseline = $form.serialize();
    // Reload, and Back from Lead Conversion, return to this lead
    window.history.replaceState(null, "", "lead-creation.html?id=" + lead.id);
    return lead;
  }

  function save() {
    if (store()) LOS.toast({ type: "success", title: t("nav.sales.leadCreation"), message: tf("lc.saved", { id: lead.id }) });
  }
  function convert() {
    if (store()) window.location.href = "lead-conversion.html?lead=" + encodeURIComponent(lead.id);
  }

  /* ---------------------------------------------------------------- Modes */
  // Link to another lead on this screen (re-initiated pairs, SF-04)
  function leadLink(id) {
    return '<a href="lead-creation.html?id=' + encodeURIComponent(id) + '">' + esc(String(id)) + "</a>";
  }
  // tf() result with {link} replaced by a lead link (everything else escaped)
  function msgWithLink(key, vars, id) {
    return esc(tf(key, $.extend({}, vars, { link: "\u0000" }))).replace("\u0000", leadLink(id));
  }
  function showReinitFrom(lead) {
    modeAlert("info", "lc.reinitFromTitle", null, msgWithLink("lc.reinitFromMsg", {}, lead.reinitFrom));
  }

  function modeAlert(variant, titleKey, msg, html) {
    // The alert icon follows the tone class (_feedback.scss)
    $("#lcModeAlert").attr("class", "los-alert los-alert--" + variant + " mb-3").prop("hidden", false);
    $("#lcModeTitle").attr("data-i18n", titleKey).text(t(titleKey));
    if (html) $("#lcModeMsg").html(" " + html); else $("#lcModeMsg").text(" " + msg);
  }

  // Rejected / converted leads: everything read-only
  function setViewMode(lead) {
    state.mode = "view";
    $form.find("input, select, textarea, .los-field__search").prop("disabled", true);
    F.refreshCombos();
    $("[data-lc-edit]").prop("hidden", true);
    $("[data-los-panels-toggle]").prop("hidden", false);
    showLeadId(lead.id);
    if (lead.status === "rejected" && lead.reinitTo) {
      // Already re-initiated: point to the new lead, no second Re-Initiate
      modeAlert("warning", "lc.viewRejected", null,
        msgWithLink("lc.viewReinitMsg", { date: fmtDate(lead.rejectedOn), reason: lead.rejectReason }, lead.reinitTo));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else if (lead.status === "rejected") {
      modeAlert("warning", "lc.viewRejected", tf("lc.viewRejectedMsg", { date: fmtDate(lead.rejectedOn), reason: lead.rejectReason }));
      $("#lcReinitiate").prop("hidden", false).attr("href", "lead-creation.html?reinit=" + encodeURIComponent(lead.id));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else {
      modeAlert("info", "lc.viewConverted", tf("lc.viewConvertedMsg", { app: lead.appId, stage: lead.stage }));
      $("#lcOpenApp").prop("hidden", false).attr("href", "app-overview.html?app=" + encodeURIComponent(lead.appId));
    }
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    $form = $("#lcForm");
    F = LF.create($form);
    $("#lcDob, #lcRegDate").attr("max", LD.today());

    /* ---- Field behaviour (cascades and number formats: lead-form.js) */
    $("#lcCategory").on("change", syncCategory);
    $("#lcSource").on("change", syncSource);
    $("#lcReferralBy").on("change", syncReferral);
    $("#lcDob").on("change input", calcAge);

    /* ---- Loan simulator: no entry point on the page (2026-12-10); openEmi() is kept (OQ-68) */
    $("#emiRepayType").on("change", syncRepayHelp);
    $("#emiStart, #emiFreq").on("change", function () {
      if ($("#emiStart").val()) $("#emiFirstDate").val(addPeriods($("#emiStart").val(), $("#emiFreq").val(), 1));
    });
    // Enter in a field just recalculates (results are live; there is no Calculate button)
    $("#lcEmiForm").on("submit", function (e) { e.preventDefault(); runSimulation(true); });
    // Typing / selecting: recalculate after a short pause, with the chart animating
    var liveSim = LOS.util.debounce(function () { emiChartMode = undefined; runSimulation(true); }, 300);
    $("#emiAmount, #emiTenure, #emiRepayType, #emiFreq, #emiStart, #emiFirstDate").on("input change", liveSim);
    $("#emiAmount, #emiTenure").on("input change", syncSliders);
    // Dragging: recalculate almost at once, chart without animation
    var dragSim = LOS.util.debounce(function () { emiChartMode = "none"; runSimulation(true); }, 60);
    $("#emiAmountRange").on("input", function () { $("#emiAmount").val(this.value); syncSliders(); dragSim(); });
    $("#emiTenureRange").on("input", function () { $("#emiTenure").val(this.value); syncSliders(); dragSim(); });
    $("#emiRateRange").on("input", function () { syncSliders(); dragSim(); });
    $("#emiRateReset").on("click", function () {
      $("#emiRateRange").val(emiScheme().rate);
      syncSliders();
      emiChartMode = undefined;
      runSimulation(true);
    });
    $("#emiPurpose").on("change", function () {
      if (this.value) $(this).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
    });
    $(document).on("los:languagechange", function () { if ($("#lcEmiModal").hasClass("show")) syncSliders(); });
    $("#emiPrint").on("click", printSimulation);

    /* ---- Open mode (?id= / ?reinit=) */
    var params = new URLSearchParams(window.location.search);
    var id = params.get("id"), reinit = params.get("reinit");
    var found = LD.store.get(reinit || id);
    syncAll();

    if (found && reinit && found.status === "rejected" && !found.reinitTo) {
      // No Lead ID yet: the first Save / Convert creates a new lead linked to this one (SF-04)
      state.mode = "reinit";
      state.reinitFrom = found.id;
      lead = found;
      fill(found);
      modeAlert("info", "lc.reinitTitle", tf("lc.reinitMsg", { id: found.id }));
      $("[data-lc-back]").attr("href", "rejected-lead-list.html");
    } else if (found) {
      lead = found;
      fill(found);
      if (found.status === "active") {
        state.mode = "edit";
        state.leadId = found.id;
        showLeadId(found.id);
        if (found.reinitFrom) showReinitFrom(found);
      } else {
        setViewMode(found);
      }
    } else if (id || reinit) {
      LOS.toast({ type: "warning", title: t("nav.sales.leadCreation"), message: tf("lc.notFound", { id: id || reinit }) });
    }
    $("#lcCustPanel").prop("hidden", state.mode !== "view");
    baseline = $form.serialize();

    /* ---- Reset (SF-53): a new lead goes blank; an opened or re-initiated lead goes back to
     *      its saved values (OQ-66). Asks first when something was entered. */
    function resetPage() {
      $form[0].reset();
      F.clearErrors();
      syncAll();
      if (lead) fill(lead);
      baseline = $form.serialize();
      window.scrollTo(0, 0);
      $form.find(".los-field__control:enabled").first().trigger("focus");
    }
    $("#lcReset").on("click", function () {
      if ($form.serialize() !== baseline) window.bootstrap.Modal.getOrCreateInstance($("#lcResetModal")[0]).show();
      else resetPage();
    });
    $("#lcResetYes").on("click", resetPage);
    $("#lcSave").on("click", save);
    $form.on("submit", function (e) { e.preventDefault(); if (state.mode !== "view") convert(); });
  });

})(window.jQuery, window);
