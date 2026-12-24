/* =============================================================================
 * PAGE — Workflow stage (views/app-stage.html?app=<appNo>&stage=<stageId>) · BRD §11
 * -----------------------------------------------------------------------------
 * One screen for the five stages after Preliminary. Each stage in STAGE_UI
 * builds its panels from the application (js/pages/app-data.js):
 *
 *   verification       checks (identity, address, employment, income,
 *                      references, credit bureau) + field visit
 *   creditAssessment   score / grade / DBR / LTV, financial analysis,
 *                      recommendation (approve · approve with conditions · decline)
 *   offering           offer from the approved terms (EMI, charges, net
 *                      disbursal) + the customer's decision from Offer Details
 *                      (SF-117): Accepted → next stage, Declined → Rejected,
 *                      Appeal → back to Credit Assessment (SF-118)
 *   preDisbursement    beneficiary, document and process compliance
 *   disbursement       drawdown, loan account (LMS) and archive
 *
 * Actions (current stage only): Save (draft) · Return (to an earlier stage,
 * reason required) · Submit (next stage, or Decline when the decision says so).
 * Maker / checker stage (Verification, BRD §15.9 — SF-16 / SF-17):
 *   Maker step    Save · Return · Submit to Checker (pick a TL/Manager)
 *   Checker step  Maker panels read-only + Data Verification (every form
 *                 Approved, remarks required on Reject) · Send Back (to the
 *                 Maker, remarks) · Reject (decline, reason) · Approve (next stage)
 * Other stages open read-only: completed stages show what was captured
 * (sample values for the seeded applications), later stages are not started.
 * Workflow: LOS_APP.workflow (history, allocation, closing).
 * Master values (banks, documents) are English only, like the other masters.
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS;
  var A = window.LOS_APP;
  var LD = window.LOS_LEAD;
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = LOS.util.escapeHtml;
  var fmt = A.fmt;
  var DASH = "—";

  /* ------------------------------------------------------------- Helpers */
  function val(v) { return v === null || v === undefined || v === "" ? DASH : String(v); }
  function money(n) { return typeof n === "number" && !isNaN(n) ? fmt.money(n) : DASH; }
  function pct(n) { return typeof n === "number" && isFinite(n) ? (Math.round(n * 1000) / 10).toFixed(1) + "%" : DASH; }
  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function addMonths(d, n) { var x = new Date(d); x.setMonth(x.getMonth() + n); return x; }
  function query(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }

  /* -------------------------------------------------------------- Markup */
  var CHEVRON = LOS.icon("expand_more", { cls: "los-panel__chevron" });

  function i18n(key) { return '<span data-i18n="' + esc(key) + '">' + esc(t(key)) + "</span>"; }

  function errorMeta() {
    return '<div class="los-field__meta"><span class="los-field__error" data-i18n="wiz.required">' + esc(t("wiz.required")) + "</span></div>";
  }

  /**
   * One form field.
   *   name, key (label), type: text | number | date | select | textarea | static
   *   required, options: [{ v, key } | { v, text }], col, value, attrs, help (key), labelHidden,
   *   meta (error line for a field that becomes required later)
   */
  function field(f) {
    var id = "st_" + f.name, ctl;
    var attrs = (f.required ? " required" : "") + (f.attrs || "");
    if (f.type === "select") {
      ctl = '<select class="los-field__control" id="' + id + '" name="' + f.name + '"' + attrs + ">" +
        '<option value="" data-i18n="pd.select">' + esc(t("pd.select")) + "</option>" +
        f.options.map(function (o) {
          return '<option value="' + esc(o.v) + '"' + (o.key ? ' data-i18n="' + esc(o.key) + '"' : "") + ">" + esc(o.key ? t(o.key) : o.text) + "</option>";
        }).join("") + "</select>";
    } else if (f.type === "textarea") {
      ctl = '<textarea class="los-field__control" id="' + id + '" name="' + f.name + '" rows="2" maxlength="300"' + attrs + ">" + esc(f.value || "") + "</textarea>";
    } else if (f.type === "static") {
      // Calculated / carried-over value: shown, never edited
      ctl = '<input class="los-field__control" id="' + id + '" value="' + esc(val(f.value)) + '" disabled data-st-static>';
    } else {
      ctl = '<input class="los-field__control" id="' + id + '" name="' + f.name + '" type="' + (f.type || "text") + '" autocomplete="off"' +
        (f.value !== undefined ? ' value="' + esc(f.value) + '"' : "") + attrs + ">";
    }
    var label = '<label class="los-field__label' + (f.labelHidden ? " visually-hidden" : "") + '" for="' + id + '">' + i18n(f.key) +
      (f.required ? '<span class="los-field__req">*</span>' : "") + "</label>";
    var meta = f.help ? '<div class="los-field__meta"><span class="los-field__helper" data-i18n="' + esc(f.help) + '">' + esc(t(f.help)) + "</span></div>"
      : f.required || f.meta ? errorMeta() : "";   // meta: required later (conditional)
    var inner = '<div class="los-field' + (f.fieldClass ? " " + f.fieldClass : "") + '"' + (f.wrapId ? ' id="' + f.wrapId + '"' : "") + ">" + label + ctl + meta + "</div>";
    return f.col === false ? inner : '<div class="' + (f.col || "col-sm-6 col-xl-4") + '">' + inner + "</div>";
  }

  function fields(list) { return '<div class="row gx-4">' + list.map(field).join("") + "</div>"; }

  function panel(id, key, body, opts) {
    opts = opts || {};
    return '<section class="los-panel los-panel--tinted mb-2" aria-labelledby="' + id + 'Title">' +
      '<header class="los-panel__head"><h2 class="los-panel__title" id="' + id + 'Title" data-i18n="' + key + '">' + esc(t(key)) + "</h2>" +
      '<button type="button" class="los-panel__toggle" data-bs-toggle="collapse" data-bs-target="#' + id + 'Body" aria-expanded="true" aria-controls="' + id + 'Body">' +
      i18n("pd.hide") + CHEVRON + "</button></header>" +
      '<div class="collapse show" id="' + id + 'Body"><div class="los-panel__body' + (opts.flush ? " los-panel__body--flush" : "") + '">' + body + "</div></div></section>";
  }

  /** Read-only facts: [[labelKey, text], …] */
  function facts(items) {
    return '<dl class="app-facts">' + items.map(function (f) {
      return '<div class="app-facts__item' + (f[2] ? " app-facts__item--wide" : "") + '"><dt>' + esc(t(f[0])) + "</dt><dd" + (f[3] ? ' id="' + f[3] + '"' : "") + ">" + esc(val(f[1])) + "</dd></div>";
    }).join("") + "</dl>";
  }

  function checkbox(name, key) {
    return '<label class="los-check"><input type="checkbox" class="los-check__input" name="' + name + '" value="yes" data-st-required-check>' + i18n(key) + "</label>";
  }

  /* Insurance gates (SF-107): offer acceptance, then Pre-Disbursement / Disbursement */
  function insIssues(v, disb) {
    var I = window.LOS_INSURANCE;
    if (!I || !A.insurance) return [];
    var pol = A.insurance(v).policies;
    return disb ? I.disbursementIssues(pol, A.insuranceContext(v)) : I.offeringIssues(pol);
  }
  function insAlert(v, issues, attr) {
    if (!issues.length) return "";
    return '<div class="los-alert los-alert--warning mb-2" role="status" ' + attr + '><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + issues.map(function (k) { return esc(t(k)); }).join(" ") + '</span> <a href="insurance-details.html?app=' + encodeURIComponent(v.appId) + '">' +
      esc(t("ins.openInsurance")) + "</a></div></div>";
  }

  /* Offering (SF-117…122): the Offer Details record and its read-only summary */
  function offerRec(v) { return A.offer ? A.offer(v) : null; }
  function offerDecision(v) {
    var O = window.LOS_OFFER, o = offerRec(v);
    if (!O || !o) return "";
    var p = A.offerPayments(v, o), r = o.offer;
    var link = function (href, key) { return '<a href="' + href + "?app=" + encodeURIComponent(v.appId) + '">' + esc(t(key)) + "</a>"; };
    return facts([
      ["off.decision", r.decision ? t(O.LABEL.STATUS + r.decision) : t("off.noDecision"), false, "stOffDecision"],
      ["off.date", r.date ? fmt.date(r.date) : DASH],
      ["off.payDeposit", t(O.LABEL.PAY + p.deposit)],
      ["off.payCharges", t(O.LABEL.PAY + p.charges)],
      ["off.payInsurance", t(O.LABEL.PAY + p.insurance)],
      ["st.db.loanAccount", r.account || DASH],
      ["off.comments", r.comments, true]
    ]) + '<p class="small mb-0">' + link("offer-details.html", "off.open") + " · " + link("down-payment.html", "off.openDeposit") + " · " + link("loan-kit.html", "kit.open") + "</p>";
  }

  /* Policy Review (SF-116): result, score, affordability; the gate on approval */
  function policyRec(v) { return window.LOS_POLICY && A.policy ? A.policy(v) : null; }
  function policyFacts(v) {
    var P = window.LOS_POLICY, S = window.LOS_SCORE, F = window.LOS_AFFORD;
    if (!P || !A.policy) return "";
    var pr = A.policy(v), ov = P.overall(pr), sc = A.score(v), br = A.bureau(v, 0), af = v.lead.category === "individual" ? A.affordResult(v, 0) : null;
    var rating = sc.card ? t("cs.rating." + sc.card.rating) + " · " + sc.card.total.toFixed(2) :
      sc.corp ? (function () { var c = S.corporate(sc.corp.answers, sc.corp.securities, sc.corp.exposure); return c.rating ? c.rating + " · " + c.indicator : DASH; })() : DASH;
    var open = pr.exceptions.filter(P.isOpen).length;
    return facts([
      ["st.ca.policy", ov ? t("pol.overall." + ov) + (P.rows(pr).some(function (r) { return r.status === "failDeviated"; }) ? " · " + t("pol.st.failDeviated") : "") : t("st.ca.notRun")],
      ["st.ca.scoreRating", rating],
      [F ? F.region().labelKey : "aff.title", af ? t(af.serviceable ? "aff.serviceable" : "aff.notServiceable") + " · " + t("aff.idrShort") + " " + pct(af.idr) : DASH],
      ["st.ca.bureauScore", br && br.fetchedAt ? br.score + " · " + br.grade : DASH],
      ["pex.total", pr.exceptions.length + (open ? " · " + t("pex.open") + ": " + open : "")]
    ]);
  }
  function policyAlert(v) {
    var P = window.LOS_POLICY, pr = policyRec(v), k = pr ? P.blocking(pr) : "";
    if (!k) return "";
    return '<div class="los-alert los-alert--warning mb-2" role="status" data-st-policy-block><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body"><span>' + esc(t(k)) + '</span> <a href="policy-exception.html?app=' + encodeURIComponent(v.appId) + '">' + esc(t("st.ca.openPolicy")) + "</a></div></div>";
  }


  /* --------------------------------------------------------- Stage data */
  var BANKS = ["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Bank of Baroda", "Punjab National Bank"];
  var RESULT_OPTS = [{ v: "positive", key: "st.result.positive" }, { v: "negative", key: "st.result.negative" }, { v: "waived", key: "st.result.waived" }];

  function exposureOutstanding(v) {
    return v.cif ? (LD.EXPOSURE[v.cif.cif] || []).reduce(function (s, f) { return s + (f.status === "disbursed" ? f.outstanding : 0); }, 0) : 0;
  }

  // Each stage: render(v) → html · initial(v) → values for a fresh form ·
  // defaults(v) → values shown for a completed stage with nothing captured ·
  // init($form, v) → live behaviour · check($form, v) → extra validation (message key or "") ·
  // outcome(data) → "submit" | "decline" · reason(data) → decline reason
  var STAGE_UI = {

    /* ============================================== Verification */
    verification: {
      checks: function (v) {
        var s = A.summary(v), p = s.applicants[0], l = v.lead;
        var emp = p.employment ? [p.employment.employer, p.employment.position].filter(Boolean).join(" · ")
          : p.business ? [p.business.legalEntity, p.business.sector].filter(Boolean).join(" · ") : "";
        return [
          { id: "identity", key: "st.ver.identity", detail: (l.idType ? t("lead.idType." + l.idType) + " " : "") + (l.idNumber || "") },
          { id: "address", key: "st.ver.address", detail: p.address },
          { id: "employment", key: "st.ver.employment", detail: emp },
          { id: "income", key: "st.ver.income", detail: typeof p.income === "number" ? fmt.money(p.income) + " / " + t("st.month") : "" },
          { id: "reference", key: "st.ver.reference", detail: v.officer ? t("st.ver.referenceDetail") : "" },
          { id: "bureau", key: "st.ver.bureau", detail: v.cif ? "CIF " + v.cif.cif : t("st.ver.newToBank") }
        ];
      },
      render: function (v) {
        var rows = this.checks(v).map(function (c) {
          return "<tr><th scope=\"row\">" + i18n(c.key) + "</th><td>" + esc(val(c.detail)) + "</td>" +
            "<td>" + field({ name: "chk_" + c.id, key: c.key, type: "select", required: true, options: RESULT_OPTS, col: false, labelHidden: true, fieldClass: "mb-0" }) + "</td>" +
            "<td>" + field({ name: "rmk_" + c.id, key: "st.remarks", col: false, labelHidden: true, fieldClass: "mb-0", attrs: ' maxlength="120"' }) + "</td></tr>";
        }).join("");
        var table = '<div class="d-flex justify-content-end px-3 pt-2"><button type="button" class="los-link-btn" data-st-allpositive data-st-edit-only data-i18n="st.ver.allPositive">' +
          esc(t("st.ver.allPositive")) + "</button></div>" +
          '<div class="los-table-wrap" data-collapsible="false"><table class="los-table los-table--compact"><caption class="visually-hidden" data-i18n="st.ver.checks">' + esc(t("st.ver.checks")) + "</caption>" +
          "<thead><tr><th scope=\"col\" data-i18n=\"st.ver.check\">" + esc(t("st.ver.check")) + "</th><th scope=\"col\" data-i18n=\"st.ver.details\">" + esc(t("st.ver.details")) +
          "</th><th scope=\"col\" data-i18n=\"st.ver.result\">" + esc(t("st.ver.result")) + "</th><th scope=\"col\" data-i18n=\"st.remarks\">" + esc(t("st.remarks")) + "</th></tr></thead>" +
          "<tbody>" + rows + "</tbody></table></div>";
        return '<div data-st-maker>' + panel("stVerChecks", "st.ver.checks", table, { flush: true }) +
          panel("stVerVisit", "st.ver.visit", fields([
            { name: "visitDate", key: "st.ver.visitDate", type: "date", required: true, attrs: ' max="' + today() + '"' },
            { name: "visitedBy", key: "st.ver.visitedBy", required: true, attrs: ' maxlength="60"' },
            { name: "visitRemarks", key: "st.ver.visitRemarks", type: "textarea", col: "col-12" }
          ])) + "</div>" +
          // Checker step and later: Data Verification (BRD §15.9.4.1 — SF-17)
          (v.step === "checker" || v.stageIndex > 1 ? this.dataVerification(v) : "");
      },
      /** One row per Preliminary form: status (Approve / Reject) + remarks (required on Reject) + Edit */
      dataVerification: function (v) {
        var opts = [{ v: "approve", key: "st.dv.approve" }, { v: "reject", key: "st.dv.reject" }];
        var rows = A.verifyForms(v).map(function (f) {
          var edit = f.href
            ? '<a class="los-link-btn" href="' + esc(f.href) + "?app=" + encodeURIComponent(v.appId) + '" data-i18n="st.dv.edit">' + esc(t("st.dv.edit")) + "</a>"
            : '<a class="los-link-btn is-soon" href="#" data-los-soon>' + i18n("st.dv.edit") + "</a>";
          return "<tr><th scope=\"row\">" + i18n(f.key) + "</th><td>" + esc(val(f.createdBy)) + "</td><td>" + esc(fmt.date(f.createdAt)) + "</td>" +
            "<td>" + field({ name: "dv_" + f.id, key: f.key, type: "select", required: true, options: opts, col: false, labelHidden: true, fieldClass: "mb-0" }) + "</td>" +
            "<td>" + field({ name: "dvr_" + f.id, key: "st.remarks", col: false, labelHidden: true, fieldClass: "mb-0", meta: true, attrs: ' maxlength="200"' }) + "</td>" +
            "<td>" + edit + "</td></tr>";
        }).join("");
        var head = ["st.dv.form", "st.dv.createdBy", "st.dv.createdOn", "st.dv.status", "st.remarks", "st.dv.edit"].map(function (k) {
          return '<th scope="col" data-i18n="' + k + '">' + esc(t(k)) + "</th>";
        }).join("");
        var table = '<div class="d-flex justify-content-end px-3 pt-2"><button type="button" class="los-link-btn" data-st-dv-all data-st-edit-only data-i18n="st.dv.approveAll">' +
          esc(t("st.dv.approveAll")) + "</button></div>" +
          '<div class="los-table-wrap" data-collapsible="false"><table class="los-table los-table--compact"><caption class="visually-hidden" data-i18n="st.dv.title">' + esc(t("st.dv.title")) + "</caption>" +
          "<thead><tr>" + head + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
        return panel("stVerDv", "st.dv.title", table, { flush: true });
      },
      // What the Maker captured: at the Checker step (and for completed stages) when nothing was saved
      makerDefaults: function (v) {
        var d = { visitDate: iso(v.timeline.rows[1].start || new Date()), visitedBy: (v.handover && v.handover.by) || v.officer, visitRemarks: t("st.ver.sampleRemarks") };
        this.checks(v).forEach(function (c) { d["chk_" + c.id] = "positive"; });
        return d;
      },
      initial: function (v) { return v.step === "checker" ? this.makerDefaults(v) : { visitedBy: LD.currentUser() }; },
      defaults: function (v) {
        var d = this.makerDefaults(v);
        A.VERIFY_FORMS.forEach(function (f) { d["dv_" + f.id] = "approve"; });
        return d;
      },
      init: function ($form) {
        $form.on("click", "[data-st-allpositive]", function () {
          $form.find("select[name^=chk_]").val("positive").trigger("change");
        });
        $form.on("click", "[data-st-dv-all]", function () {
          $form.find("select[name^=dv_]").val("approve").trigger("change");
        });
        // Remarks are required when a form is rejected
        $form.on("change", "select[name^=dv_]", function () {
          var $r = $form.find('[name="dvr_' + this.name.slice(3) + '"]');
          $r.prop("required", this.value === "reject");
          if (this.value !== "reject") $r.closest(".los-field").removeClass("los-field--error");
        });
      },
      refresh: function () { $("#stForm select[name^=dv_]").trigger("change"); },
      check: function ($form, v) {
        if (v.step !== "checker") return "";
        var r = A.canApprove(A.verifyForms(v), collect($form));
        return r.rejected.length ? "st.dv.rejected" : r.pending.length ? "st.dv.pending" : "";
      },
      outcome: function () { return "submit"; }
    },

    /* ========================================= Credit Assessment */
    creditAssessment: {
      render: function (v) {
        var s = A.summary(v), l = v.lead, sc = LD.scheme(l.product, l.subProduct, l.scheme);
        var income = s.consideredIncome !== null ? s.consideredIncome : s.totalIncome;
        var expense = s.consideredExpense !== null ? s.consideredExpense : s.grossExpense;
        var coll = s.collateral.reduce(function (n, c) { return n + (c.amount || 0); }, 0);
        var limits = sc ? t("st.ca.limits").replace("{amin}", fmt.money(sc.amount[0])).replace("{amax}", fmt.money(sc.amount[1]))
          .replace("{tmin}", sc.tenure[0]).replace("{tmax}", sc.tenure[1]) : "";
        return panel("stCaFin", "st.ca.financials", facts([
            ["st.ca.requested", fmt.money(l.amount) + " · " + l.tenure + " " + t("st.months")],
            ["lead.scheme", v.schemeName + (sc ? " · " + sc.rate + "%" : "")],
            ["st.ca.income", money(income)],
            ["st.ca.expense", money(expense)],
            ["st.ca.debtInst", money(s.debtInstalments)],
            ["st.ca.net", money(typeof income === "number" && typeof expense === "number" ? income - expense : null)],
            ["st.ca.emi", DASH, false, "stCaEmi"],
            ["st.ca.collateral", money(coll)],
            ["st.ca.exposure", money(exposureOutstanding(v))]
          ])) +
          (window.LOS_POLICY ? panel("stCaPolicy", "st.ca.policyReview", policyAlert(v) + policyFacts(v)) : "") +
          panel("stCaRec", "st.ca.recommendation", fields([
            { name: "amount", key: "st.ca.amount", type: "number", required: true, attrs: ' min="1" step="1"' + (sc ? ' max="' + sc.amount[1] + '"' : "") },
            { name: "tenure", key: "st.ca.tenure", type: "number", required: true, attrs: ' min="1" step="1"' },
            { name: "rate", key: "st.ca.rate", type: "number", required: true, attrs: ' min="0" step="0.01"' },
            { name: "decision", key: "st.ca.decision", type: "select", required: true,
              options: [{ v: "approve", key: "st.ca.approve" }, { v: "approveConditions", key: "st.ca.approveConditions" }, { v: "decline", key: "st.ca.decline" }] },
            { name: "conditions", key: "st.ca.conditions", type: "textarea", required: true, col: "col-12", wrapId: "stCaCondField" },
            { name: "remarks", key: "st.ca.remarks", type: "textarea", required: true, col: "col-12" }
          ]) + (limits ? '<p class="small text-body-secondary mb-3">' + esc(limits) + "</p>" : ""));
      },
      initial: function (v) {
        var sc = LD.scheme(v.lead.product, v.lead.subProduct, v.lead.scheme);
        return { amount: v.lead.amount, tenure: v.lead.tenure, rate: sc ? sc.rate : "" };
      },
      defaults: function (v) {
        return $.extend(this.initial(v), { decision: "approve", remarks: t("st.ca.sampleRemarks") });
      },
      init: function ($form, v) {
        function calc() {
          var amount = Number($("#st_amount").val()) || 0;
          var e = A.emi(amount, $("#st_rate").val(), $("#st_tenure").val());
          $("#stCaEmi").text(e ? fmt.money(e) : DASH);
        }
        function decision() {
          var d = $("#st_decision").val();
          LOS.toggleFields($("#stCaCondField").parent(), d === "approveConditions");
          $("#stSubmitBtn").text(t(d === "decline" ? "st.ca.declineBtn" : "st.submit"))
            .toggleClass("los-btn--danger", d === "decline").toggleClass("los-btn--primary", d !== "decline");
        }
        $form.on("input change", "#st_amount, #st_tenure, #st_rate", calc);
        $form.on("change", "#st_decision", decision);
        this.refresh = function () { calc(); decision(); };
      },
      check: function ($form, v) {
        var sc = LD.scheme(v.lead.product, v.lead.subProduct, v.lead.scheme);
        if ($("#st_decision").val() === "decline") return "";
        var pr = policyRec(v), blockKey = pr ? window.LOS_POLICY.blocking(pr) : "";
        if (blockKey) return blockKey;
        if (!sc) return "";
        var amount = Number($("#st_amount").val()), tenure = Number($("#st_tenure").val());
        if (amount < sc.amount[0] || amount > sc.amount[1] || tenure < sc.tenure[0] || tenure > sc.tenure[1]) return "st.ca.outOfLimits";
        return "";
      },
      outcome: function (d) { return d.decision === "decline" ? "decline" : "submit"; },
      reason: function (d) { return d.remarks; }
    },

    /* ================================================== Offering */
    offering: {
      render: function (v) {
        var tm = A.terms(v), start = v.timeline.rows[3].start || new Date();
        // Each charge with its mode of payment (SF-94); Amortize = added to the loan (OQ-105)
        var charges = tm.charges.rows.map(function (c) {
          return (c.key ? c.code + " - " + t(c.key) : c.type) + (c.mode ? " (" + t("chg.mode." + c.mode) + ")" : "") + ": " + fmt.money(c.amount);
        }).join(" · ");
        var unpaid = (tm.charges.unpaid || []).length ?
          '<div class="los-alert los-alert--warning mb-2" role="status" data-st-charges-unpaid><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
          '<div class="los-alert__body"><span>' + esc(t("st.off.chargesUnpaid")) + '</span> <a href="charges.html?app=' + encodeURIComponent(v.appId) + '">' + esc(t("st.off.openCharges")) + "</a></div></div>" : "";
        // Insurance premiums with their modes; monthly premiums recovered apart from the instalment (SF-104)
        var I = window.LOS_INSURANCE, pols = I && A.insurance ? A.insurance(v).policies : [];
        var premiums = pols.map(function (p) {
          return t("ins.type." + p.insType) + " (" + t("ins.mode." + p.payMode) + ", " + t("ins.pay." + p.payStatus) + "): " + fmt.money(I.finalPremium(p)) + " · " + t("ins.freq." + p.premiumFreq);
        }).join(" · ");
        return unpaid + insAlert(v, insIssues(v, false), "data-st-ins-issues") + panel("stOffDetails", "st.off.details",
          '<div class="d-flex justify-content-end mb-2"><button type="button" class="los-btn los-btn--secondary los-btn--sm" data-st-print data-i18n="st.off.print">' +
            esc(t("st.off.print")) + "</button></div>" +
          facts([
            ["st.off.amount", money(tm.amount)],
            ["st.ca.tenure", tm.tenure + " " + t("st.months")],
            ["st.ca.rate", tm.rate + "%"],
            ["st.off.emi", money(tm.emi) + " · " + t("ln.freq." + (tm.freq || "monthly"))],
            ["st.off.charges", money(tm.charges.total)],
            ["st.off.amortized", money(tm.charges.amortize || 0)],
            ["st.off.net", money(tm.net)],
            ["st.off.recovery", money(tm.insurance ? tm.insurance.recovery : 0)],
            ["st.off.offerDate", fmt.date(start)],
            ["st.off.validUntil", fmt.date(addDays(start, 30))],
            ["st.off.chargeDetail", charges, true],
            ["st.off.insurance", premiums || "—", true],
            ["st.ca.conditions", tm.conditions, true]
          ])) +
          // The decision is captured on Offer Details (SF-117); shown here read-only
          panel("stOffAccept", "st.off.acceptance", offerDecision(v));
      },
      initial: function () { return {}; },
      defaults: function () { return {}; },
      init: function ($form, v) {
        $form.on("click", "[data-st-print]", function () { window.print(); });
        var o = offerRec(v), d = o ? o.offer.decision : "";
        if (v.open && v.stageIndex === 3 && (d === "declined" || d === "appeal")) {
          $("#stSubmitBtn").text(t(d === "declined" ? "st.off.declineBtn" : "st.off.appealBtn")).toggleClass("los-btn--danger", d === "declined")
            .toggleClass("los-btn--primary", d !== "declined");
        }
      },
      // Decision saved; for Accepted: deposit, Pay Upfront charges (SF-93),
      // insurance (SF-107) and the account created (SF-120)
      check: function ($form, v) {
        var O = window.LOS_OFFER, o = offerRec(v);
        if (!O || !o) return "";
        if (o.offer.decision === "accepted") {
          if ((A.terms(v).charges.unpaid || []).length) return "st.off.chargesUnpaid";
          var ins = insIssues(v, false);
          if (ins.length) return ins[0];
        }
        return O.submitIssue(o.offer, A.offerPayments(v, o));
      },
      // Copy of the decision kept with the stage (Overview: acceptance date)
      extra: function (v) {
        var o = offerRec(v);
        return o ? { customerDecision: o.offer.decision, acceptDate: o.offer.date, offerRemarks: o.offer.comments, loanAccount: o.offer.account || "" } : {};
      },
      outcome: function (d) { return d.customerDecision === "declined" ? "decline" : d.customerDecision === "appeal" ? "appeal" : "submit"; },
      reason: function (d) {
        return t(d.customerDecision === "appeal" ? "st.off.appealReason" : "st.off.customerDeclinedReason") + (d.offerRemarks ? ": " + d.offerRemarks : "");
      }
    },

    /* ========================================== Pre-Disbursement */
    preDisbursement: {
      docs: ["agreement", "security", "insurance", "kyc", "mandate"],
      render: function (v) {
        var tm = A.terms(v);
        return panel("stPdBen", "st.pd.beneficiary", fields([
            { name: "benType", key: "st.pd.benType", type: "select", required: true,
              options: [{ v: "customer", key: "st.pd.benType.customer" }, { v: "dealer", key: "st.pd.benType.dealer" }, { v: "vendor", key: "st.pd.benType.vendor" }] },
            { name: "benName", key: "st.pd.benName", required: true, attrs: ' maxlength="80"' },
            { name: "bank", key: "st.pd.bank", type: "select", required: true, options: BANKS.map(function (b) { return { v: b, text: b }; }) },
            { name: "account", key: "st.pd.account", required: true, attrs: ' maxlength="16" inputmode="numeric"', help: "st.pd.accountHelp" },
            { name: "netAmount", key: "st.off.net", type: "static", value: fmt.money(tm.net) }
          ])) +
          panel("stPdDocs", "st.pd.docs", insAlert(v, insIssues(v, true), "data-st-ins-issues") + '<div class="los-check-group los-check-group--stacked mb-3">' +
            this.docs.map(function (d) {
              // Insurance comes from Insurance Info (SF-107): shown, not ticked by hand
              if (d === "insurance") {
                var ok = !insIssues(v, true).length;
                return '<p class="mb-1" data-st-ins-doc><span class="los-status los-status--' + (ok ? "success" : "warning") + '">' + esc(t("st.pd.doc.insurance")) + "</span> " +
                  esc(ok ? t("ins.inOrder") : t(insIssues(v, true)[0])) + "</p>";
              }
              return checkbox("doc_" + d, "st.pd.doc." + d);
            }).join("") + "</div>") +
          panel("stPdProcess", "st.pd.process", fields([
            { name: "deviations", key: "st.pd.deviations", type: "select", required: true,
              options: [{ v: "none", key: "st.pd.deviations.none" }, { v: "approved", key: "st.pd.deviations.approved" }, { v: "pending", key: "st.pd.deviations.pending" }] },
            { name: "pdRemarks", key: "st.remarks", type: "textarea", col: "col-12" }
          ]));
      },
      initial: function (v) {
        var l = v.lead;
        var pr = policyRec(v);
        // Deviations follow Policy Exception (SF-116)
        return { benType: l.dealer ? "dealer" : "customer", benName: l.dealer || v.name, deviations: pr ? window.LOS_POLICY.deviationsField(pr) : "" };
      },
      defaults: function (v) {
        var d = $.extend(this.initial(v), { bank: BANKS[(parseInt(v.appId, 10) || 0) % BANKS.length], account: "0" + String(v.appId) + "4471" });
        this.docs.forEach(function (x) { d["doc_" + x] = true; });
        return d;
      },
      init: function ($form) {
        $form.on("input", "#st_account", function () { this.value = this.value.replace(/\D/g, ""); });
      },
      check: function ($form, v) {
        if (!/^\d{6,16}$/.test($("#st_account").val())) return "st.pd.accountError";
        if ($form.find("[data-st-required-check]:not(:checked)").length) return "st.pd.docsError";
        if ($("#st_deviations").val() === "pending") return "pol.err.pending";
        var ins = insIssues(v, true);
        return ins.length ? ins[0] : "";
      },
      outcome: function () { return "submit"; }
    },

    /* ============================================== Disbursement */
    disbursement: {
      // The account created on Offer Details (SF-120, OQ-119), else a new number
      loanAccount: function (v) {
        var o = offerRec(v);
        return v.loanAccount || (o && o.offer.account) || "LN-" + new Date().getFullYear() + "-" + String(v.appId).padStart(6, "0");
      },
      render: function (v) {
        var tm = A.terms(v), pd = v.stageData.preDisbursement || STAGE_UI.preDisbursement.defaults(v);
        return insAlert(v, insIssues(v, true), "data-st-ins-issues") + panel("stDbDraw", "st.db.drawdown", fields([
            { name: "netAmount", key: "st.db.amount", type: "static", value: fmt.money(tm.net) },
            { name: "beneficiary", key: "st.pd.beneficiary", type: "static", value: [pd.benName, pd.bank, pd.account].filter(Boolean).join(" · ") },
            { name: "disbDate", key: "st.db.date", type: "date", required: true, attrs: ' max="' + today() + '"' },
            { name: "mode", key: "st.db.mode", type: "select", required: true,
              options: [{ v: "eft", key: "st.db.mode.eft" }, { v: "rtgs", key: "st.db.mode.rtgs" }, { v: "cheque", key: "st.db.mode.cheque" }] },
            { name: "reference", key: "st.db.reference", required: true, attrs: ' maxlength="30"' },
            { name: "firstEmi", key: "st.db.firstEmi", type: "date", required: true }
          ])) +
          panel("stDbLms", "st.db.lms", fields([
            { name: "loanAccountShown", key: "st.db.loanAccount", type: "static", value: v.loanAccount || (offerRec(v) && offerRec(v).offer.account) || t("st.db.onSubmit") },
            { name: "emiShown", key: "st.off.emi", type: "static", value: fmt.money(tm.emi) + " · " + t("ln.freq." + (tm.freq || "monthly")) }
          ]) + '<div class="los-check-group mb-3">' + checkbox("archived", "st.db.archived") + "</div>");
      },
      initial: function () {
        return { disbDate: today(), firstEmi: iso(addMonths(new Date(), 1)), mode: "eft" };
      },
      defaults: function (v) { return $.extend(this.initial(), { reference: "EFT" + v.appId, archived: true }); },
      init: function () {},
      check: function ($form, v) {
        if ($form.find("[data-st-required-check]:not(:checked)").length) return "st.db.archiveError";
        if (insIssues(v, true).length) return insIssues(v, true)[0];
        if ($("#st_firstEmi").val() && $("#st_disbDate").val() && $("#st_firstEmi").val() <= $("#st_disbDate").val()) return "st.db.firstEmiError";
        return "";
      },
      outcome: function () { return "submit"; },
      extra: function (v) { return { loanAccount: this.loanAccount(v) }; }
    }
  };

  /* ------------------------------------------------------- Form values */
  function collect($form) {
    var d = {};
    $form.find("[name]").each(function () {
      if (this.disabled) return;
      d[this.name] = this.type === "checkbox" ? this.checked : $(this).val();
    });
    return d;
  }

  function fill($form, data) {
    $.each(data || {}, function (name, value) {
      var $c = $form.find('[name="' + name + '"]');
      if (!$c.length) return;
      if ($c.is(":checkbox")) $c.prop("checked", value === true || value === "yes");
      else $c.val(value === null || value === undefined ? "" : String(value));
    });
  }

  /* ---------------------------------------------------------- Page state */
  var me = LD.currentUser();

  function alertBox(variant, icon, title, body) {
    return '<div class="los-alert los-alert--' + variant + ' mb-3" role="status"><span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
      '<div class="los-alert__body">' + (title ? '<strong class="los-alert__title">' + esc(title) + "</strong> " : "") + body + "</div></div>";
  }

  function renderStatus(v, row) {
    var tiles = [
      ["ov.col.stage", esc(t("appStage." + row.stage.id)) + (row.activity ? "<small>" + esc(t("appAct." + row.activity)) + "</small>" : "")],
      ["inbox.col.allocatedTo", esc(val(row.allocatedTo || (row.status === "notStarted" ? (A.STAGES[row.index].pool || v.officer) : "")))],
      ["st.timeInStage", row.start
        ? '<span class="app-tat' + (row.beyond ? " is-beyond" : "") + '">' + esc(fmt.dur(row.elapsed)) + "</span> <small>/ " + esc(t("app.dur.h").replace("{h}", row.stage.tat)) + "</small>"
        : esc(DASH)],
      ["ov.col.status", '<span class="los-status los-status--' + ({ completed: "success", inProgress: "info", "return": "danger", declined: "danger" }[row.status] || "plain") + '">' +
        esc(t("appStatus." + row.status)) + "</span>"]
    ];
    $("#stStatus").html(tiles.map(function (x) {
      return '<div class="app-status__item"><dt>' + esc(t(x[0])) + "</dt><dd>" + x[1] + "</dd></div>";
    }).join(""));
  }

  function renderAlerts(v, row, editable) {
    var html = "", stageName = t("appStage." + row.stage.id), last = (v.lead.history || []).filter(function (h) { return h.stage === row.index; }).pop();
    if (v.closed === "declined" && row.index === v.stageIndex) {
      html += alertBox("danger", "toast-error", t("st.declinedTitle").replace("{date}", fmt.date(v.closedOn)), esc(v.closeReason));
    } else if (v.closed === "disbursed" && row.index === v.stageIndex) {
      html += alertBox("success", "toast-success", t("st.disbursedTitle").replace("{date}", fmt.date(v.closedOn)), esc(t("st.db.loanAccount") + ": " + v.loanAccount));
    } else if (row.status === "completed") {
      html += alertBox("success", "toast-success", t("st.completedTitle"),
        esc(t("st.completedBy").replace("{user}", row.allocatedTo || DASH).replace("{date}", fmt.dateTime(row.end))) +
        (last ? "" : " " + esc(t("st.sampleData"))));
    } else if (row.status === "return") {
      html += alertBox("warning", "toast-warning", t("st.returnedTitle").replace("{stage}", t("appStage." + v.stage.id)), esc(v.lead.returnReason || ""));
    } else if (row.status === "notStarted") {
      html += alertBox("info", "toast-info", t("st.notStartedTitle"),
        esc(t("st.notStartedBody").replace("{stage}", t("appStage." + v.stage.id))) + ' <a href="' + esc(A.stageHref(v.stage, v.appId)) + '">' + esc(t("st.openCurrent")) + "</a>");
    }
    // Maker / checker stage (SF-16): rework remarks for the Maker; who captured it for the Checker
    if (v.open && row.index === v.stageIndex) {
      if (v.rework) html += alertBox("warning", "toast-warning", t("st.reworkTitle").replace("{user}", v.rework.by).replace("{date}", fmt.dateTime(new Date(v.rework.end))), esc(v.rework.reason || ""));
      if (v.step === "checker") {
        var by = v.handover ? v.handover.by : v.officer, on = v.handover ? fmt.dateTime(new Date(v.handover.end)) : DASH;
        html += alertBox("info", "toast-info", "", esc(t("st.makerBy").replace("{user}", by).replace("{date}", on)) +
          (v.handover && v.handover.remarks ? " <em>" + esc(v.handover.remarks) + "</em>" : ""));
      }
    }
    if (editable) {
      if (v.timeline.returned) html +=alertBox("warning", "toast-warning", t("ov.returnedTitle").replace("{stage}", t("appStage." + v.timeline.returned.stage.id)), esc(v.lead.returnReason || ""));
      if (v.allocatedTo && v.allocatedTo !== me) html += alertBox("info", "toast-info", "", esc(t("st.allocatedOther").replace("{user}", v.allocatedTo).replace("{stage}", stageName)));
    }
    $("#stAlerts").html(html);
  }

  function notFound(id) {
    $("#stStatus, #stForm, #stFooter, [data-st-save], .los-app-summary, .los-app-nav, .los-fab").prop("hidden", true);
    $("#stAlerts").html(alertBox("danger", "toast-error", t("ov.notFound").replace("{app}", id), '<a href="inbox.html">' + esc(t("ov.backToInbox")) + "</a>"));
  }

  /* ------------------------------------------------------------- Actions */
  var confirmAction = null;

  function confirm(titleKey, msg, danger, fn) {
    $("#stConfirmTitle").text(t(titleKey));
    $("#stConfirmMsg").text(msg);
    $("#stConfirmYes").toggleClass("los-btn--danger", !!danger).toggleClass("los-btn--primary", !danger);
    confirmAction = fn;
    window.bootstrap.Modal.getOrCreateInstance("#stConfirmModal").show();
  }

  function done(v, msg, type) {
    LOS.flash({ type: type || "success", title: t("ov.appNo") + " " + v.appId, message: msg });
    window.location.href = "app-overview.html?app=" + encodeURIComponent(v.appId);
  }

  /* ----------------------------------------------------------------- Boot */
  $(function () {
    var id = A.currentId(), v = A.get(id);
    if (!v) { notFound(id); return; }
    A.remember(v.appId);

    // No / unknown stage → the application's current stage; Preliminary → Application Summary
    var stageId = query("stage"), idx = A.STAGES.map(function (s) { return s.id; }).indexOf(stageId);
    if (idx < 1) {
      window.location.replace(A.stageHref(idx === 0 ? A.STAGES[0] : v.stage, v.appId));
      return;
    }

    var ui = STAGE_UI[stageId], row = v.timeline.rows[idx], $form = $("#stForm");
    var editable = v.open && idx === v.stageIndex;
    var stageName = t("appStage." + stageId);

    $("[data-st-overview]").attr("href", "app-overview.html?app=" + encodeURIComponent(v.appId));
    $("#stCrumb").attr("data-i18n", "appStage." + stageId).text(stageName);
    $("#stTitle").text(stageName + " · " + v.appId);
    document.title = stageName + " · " + v.appId + " · " + document.title.split(" · ").pop();

    $("#stPanels").html(ui.render(v));
    ui.init($form, v);
    if (editable) fill($form, $.extend({}, ui.initial(v), v.stageData[stageId] || {}));
    else if (row.status === "completed" || row.status === "declined" || row.status === "return") fill($form, v.stageData[stageId] || ui.defaults(v));
    if (ui.refresh) ui.refresh();

    renderStatus(v, row);
    renderAlerts(v, row, editable);

    // Maker / checker stage (BRD §15.9 — SF-16): the Checker sees the Maker's capture read-only
    var step = idx === v.stageIndex ? v.step : "";
    if (step === "checker") {
      $form.find("[data-st-maker]").find("input, select, textarea, [data-st-edit-only]").prop("disabled", true);
      $form.find("[data-st-maker] [data-st-edit-only]").prop("hidden", true);
    }

    if (!editable) {
      $form.find("input, select, textarea, [data-st-edit-only]").prop("disabled", true);
      $form.find("[data-st-edit-only]").prop("hidden", true);
      $("[data-st-save], #stReturnBtn, #stSubmitBtn").prop("hidden", true);
      return;
    }

    // Save (draft)
    $("[data-st-save]").on("click", function () {
      A.workflow.save(v.appId, stageId, collect($form));
      LOS.toast({ type: "success", title: stageName, message: t("st.saved") });
    });

    // Buttons per step: Maker → "Submit to Checker"; Checker → Send Back · Reject · Approve (no Return)
    function label($b, key) { $b.attr("data-i18n", key).text(t(key)); }
    if (step === "maker") label($("#stSubmitBtn"), "st.toChecker");
    if (step === "checker") {
      label($("#stSubmitBtn"), "st.approve");
      $("#stReturnBtn").prop("hidden", true);
      $("#stSendBackBtn, #stRejectBtn").prop("hidden", false);
    }

    // Submit → next stage (or Decline, when the decision says so); Maker → Checker
    $("#stSubmitBtn").on("click", function () {
      if (!LOS.validate($form)) {
        LOS.toast({ type: "error", title: stageName, message: t("pd.fixErrors") });
        return;
      }
      var problem = ui.check($form, v);
      if (problem) { LOS.toast({ type: "error", title: stageName, message: t(problem) }); return; }

      var data = $.extend(collect($form), ui.extra ? ui.extra(v) : {});
      if (step === "maker") {
        window.bootstrap.Modal.getOrCreateInstance("#stCheckerModal").show();
        return;
      }
      if (ui.outcome(data) === "appeal") {
        confirm("st.off.appealTitle", t("st.off.appealMsg"), false, function () {
          A.workflow.appeal(v.appId, ui.reason(data), data);
          done(v, t("st.off.appealedFlash"), "warning");
        });
        return;
      }
      if (ui.outcome(data) === "decline") {
        confirm("st.declineTitle", t("st.declineMsg"), true, function () {
          A.workflow.decline(v.appId, ui.reason(data), data);
          done(v, t("st.declinedFlash"), "warning");
        });
        return;
      }
      var next = A.STAGES[idx + 1];
      var msg = next ? t("st.submitMsg").replace("{stage}", t("appStage." + next.id)).replace("{user}", next.pool || v.officer)
        : t("st.disburseMsg").replace("{amount}", fmt.money(A.terms(v).net));
      confirm(step === "checker" ? "st.approveTitle" : next ? "st.submitTitle" : "st.disburseTitle", msg, false, function () {
        var after = A.workflow.submit(v.appId, data);
        done(v, next ? t("st.submittedFlash").replace("{stage}", t("appStage." + next.id)).replace("{user}", after.allocatedTo)
          : t("st.disbursedFlash").replace("{account}", after.loanAccount));
      });
    });

    $("#stConfirmYes").on("click", function () {
      window.bootstrap.Modal.getOrCreateInstance("#stConfirmModal").hide();
      if (confirmAction) confirmAction();
    });

    // Return → an earlier stage (reason required)
    var $ret = $("#stReturnForm");
    $("#stReturnTo").html(A.STAGES.slice(0, idx).map(function (s, i) {
      return '<option value="' + i + '"' + (i === idx - 1 ? " selected" : "") + ' data-i18n="appStage.' + s.id + '">' + esc(t("appStage." + s.id)) + "</option>";
    }).join(""));
    $("#stReturnBtn").on("click", function () { window.bootstrap.Modal.getOrCreateInstance("#stReturnModal").show(); });
    $("#stReturnModal").on("hidden.bs.modal", function () {
      $("#stReturnReason").val("");
      $ret.find(".los-field--error").removeClass("los-field--error");
    });
    $ret.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($ret)) return;
      var to = parseInt($("#stReturnTo").val(), 10), reason = $("#stReturnReason").val().trim();
      A.workflow.save(v.appId, stageId, collect($form));
      var after = A.workflow.sendBack(v.appId, to, reason);
      window.bootstrap.Modal.getOrCreateInstance("#stReturnModal").hide();
      done(v, t("st.returnedFlash").replace("{stage}", t("appStage." + A.STAGES[to].id)).replace("{user}", after.allocatedTo), "warning");
    });

    // Maker → Checker: pick a TL/Manager (first preselected — OQ-34)
    var $chk = $("#stCheckerForm");
    $("#stCheckerUser").html(A.checkers(LD.currentUser()).map(function (n, i) {
      return '<option value="' + esc(n) + '"' + (i === 0 ? " selected" : "") + ">" + esc(n) + "</option>";
    }).join(""));
    $chk.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($chk)) return;
      var checker = $("#stCheckerUser").val(), data = $.extend(collect($form), ui.extra ? ui.extra(v) : {});
      var after = A.workflow.handover(v.appId, data, checker, $("#stCheckerRemarks").val().trim());
      window.bootstrap.Modal.getOrCreateInstance("#stCheckerModal").hide();
      done(v, t("st.handedOverFlash").replace("{user}", after.allocatedTo));
    });

    // Checker: Send Back for rework (remarks) or Reject (reason) — OQ-35
    var reasonMode = "", $rsn = $("#stReasonForm");
    function openReason(mode) {
      reasonMode = mode;
      var back = mode === "rework", maker = v.handover ? v.handover.by : v.officer;
      [["#stReasonTitle", back ? "st.sendBackTitle" : "st.rejectTitle"], ["#stReasonLabel", back ? "st.remarks" : "st.returnReason"],
       ["#stReasonOk", back ? "st.sendBack" : "st.reject"]].forEach(function (x) { label($(x[0]), x[1]); });
      $("#stReasonHint").removeAttr("data-i18n").text(back ? t("st.sendBackHint").replace("{user}", maker) : t("st.rejectHint"));
      $("#stReasonOk").toggleClass("los-btn--danger", !back).toggleClass("los-btn--primary", back);
      window.bootstrap.Modal.getOrCreateInstance("#stReasonModal").show();
    }
    $("#stSendBackBtn").on("click", function () { openReason("rework"); });
    $("#stRejectBtn").on("click", function () { openReason("reject"); });
    $("#stReasonModal").on("hidden.bs.modal", function () {
      $("#stReasonText").val("");
      $rsn.find(".los-field--error").removeClass("los-field--error");
    });
    $rsn.on("submit", function (e) {
      e.preventDefault();
      if (!LOS.validate($rsn)) return;
      var text = $("#stReasonText").val().trim(), data = collect($form), after;
      window.bootstrap.Modal.getOrCreateInstance("#stReasonModal").hide();
      if (reasonMode === "rework") {
        A.workflow.save(v.appId, stageId, data);
        after = A.workflow.rework(v.appId, text);
        done(v, t("st.reworkFlash").replace("{user}", after.allocatedTo), "warning");
      } else {
        A.workflow.decline(v.appId, text, data);
        done(v, t("st.declinedFlash"), "warning");
      }
    });
  });

})(window.jQuery, window);
