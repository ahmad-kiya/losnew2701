/* =============================================================================
 * APPLICATIONS — view model over converted leads (BRD §14 Inbox / Overview,
 * §15.3 Application Summary, §21.3 Customer 360)
 * -----------------------------------------------------------------------------
 * An application is a lead with status "converted" in the lead store
 * (js/pages/lead-data.js), so Convert To App on the Lead screens feeds the
 * Inbox directly. This file adds what the lead does not carry:
 *
 *   LOS_APP.STAGES                    the 6 workflow stages (BRD §11), TAT in hours
 *   LOS_APP.all() / get(appId)        application views (see view() below)
 *   LOS_APP.currentId() / remember()  the open application (?app= or session)
 *   LOS_APP.summary(view)             applicants, financials, collateral (§15.3)
 *   LOS_APP.customers() / c360(key)   Customer 360 (§21.3)
 *   LOS_APP.workflow                  stage actions, incl. Maker → Checker (§15.9), Appeal (SF-118)
 *   LOS_APP.verifyForms() / canApprove() / checkers()  Data Verification (§15.9.4.1)
 *   LOS_APP.sectionApplies(v, id)     section used by this application (Loan Details plan screens, SF-100)
 *   LOS_APP.insurance(v) / insuranceContext(v)  policies and quotes (SF-103…108)
 *   LOS_APP.offer(v) / offerPayments(v) / depositOf(v)  Offer Details, Down Payment,
 *                                     Loan Kit record and payment statuses (SF-117…122)
 *   LOS_APP.stepRole() / forRoles()   role of the current step; Inbox across roles (SF-52)
 *
 * The stage timeline is rebuilt from the current stage and the time it
 * started: earlier stages get deterministic durations around their TAT, so
 * the demo looks the same on every load. Replace with the workflow service
 * (stage history, TAT config from Add Task Master) and LMS / Core APIs.
 * Master values (employers, sectors, collateral types …) are English only,
 * like the other masters.
 * ========================================================================== */
(function (window, document) {
  "use strict";

  var LD = window.LOS_LEAD;
  var H = 36e5;
  var CTX_KEY = "los.currentApp";
  var DEFAULT_APP = "11281"; // Priya Nair — the application behind Basic Details

  /* -------------------------------------------------------------- Stages */
  //   name      value kept in the lead store (lead.stage)
  //   tat       turnaround time in hours (configurable per stage — Add Task Master)
  //   activities processing stages (sub-activities) within the stage
  //   pool      user the stage is allocated to (null → the Lending Officer)
  //   href      screen opened from the stage link (stageHref() adds ?app=)
  //   checker   maker / checker stage: activity 0 = Maker, 1 = Checker (SF-16)
  //   role      role that works the stage (BRD §7); checkerRole for the Checker step (SF-52)
  var STAGES = [
    { id: "preliminary", name: "Preliminary", icon: "edit_note", tat: 48, activities: ["dataEntry"], pool: null, role: "lendingOfficer", href: "app-summary.html" },
    { id: "verification", name: "Verification", icon: "verified_user", tat: 24, activities: ["verMaker", "verChecker"], pool: null, checker: true, role: "lendingOfficer", checkerRole: "tlManager", href: "app-stage.html?stage=verification" },
    { id: "creditAssessment", name: "Credit Assessment", icon: "policy", tat: 72, activities: ["creditScore", "recommendation", "committee"], pool: "John Mathew", role: "creditManager", href: "app-stage.html?stage=creditAssessment" },
    { id: "offering", name: "Offering", icon: "request_quote", tat: 48, activities: ["offerAcceptance", "postAcceptance"], pool: null, role: "lendingOfficer", href: "app-stage.html?stage=offering" },
    { id: "preDisbursement", name: "Pre-Disbursement", icon: "fact_check", tat: 24, activities: ["beneficiary", "docCompliance", "processCompliance"], pool: "Priya Lal", role: "settlementOfficer", href: "app-stage.html?stage=preDisbursement" },
    { id: "disbursement", name: "Disbursement", icon: "payments", tat: 24, activities: ["drawdown", "disbDetails", "archive"], pool: "Ravinesh Kumar", role: "financeOfficer", href: "app-stage.html?stage=disbursement" }
  ];

  /** Link to a stage's screen for an application */
  function stageHref(stage, appId) {
    return stage.href + (stage.href.indexOf("?") > -1 ? "&" : "?") + "app=" + encodeURIComponent(appId);
  }

  function stageIndex(name) {
    if (name === "Data Entry") return 0; // value used before the BRD stage names
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].name === name || STAGES[i].id === name) return i;
    return 0;
  }

  /* ------------------------------------------------------------- Helpers */
  function num(appId) { return parseInt(appId, 10) || 0; }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  // ID compare key: capitals and digits (India PAN has letters)
  function idKey(s) { return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }

  // 0.45 – 1.45 × TAT, fixed per application + stage
  function factor(appId, i) { return .45 + ((num(appId) * 7 + i * 13) % 11) / 10; }
  function dur(l, i) { return STAGES[i].tat * factor(l.appId, i) * H; }
  function poolUser(l, i) { return STAGES[i].pool || l.officer || l.createdBy || ""; }

  function stageStart(l) {
    var d = l.stageStartedAt ? new Date(l.stageStartedAt) : new Date((l.lastActivity || LD.today()) + "T09:00:00");
    return isNaN(d.getTime()) ? new Date() : d;
  }

  function age(dob) {
    if (!dob) return null;
    var b = new Date(dob), n = new Date();
    var a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return isNaN(a) ? null : a;
  }

  /* ------------------------------------------------------------ Timeline */
  // Stage history (lead.history), written by the workflow actions below:
  //   { stage: index, start, end (ISO), by: user, action: submit | return | decline, reason? }
  // Stages passed before the prototype recorded history (the seeded
  // applications) get deterministic durations around their TAT instead.
  function hist(l, i, action) {
    var h = (l.history || []).filter(function (e) { return e.stage === i && (!action || e.action === action); });
    return h.length ? h[h.length - 1] : null;
  }
  // The last entry recorded during the current pass through the stage
  function thisPass(l, i, action) {
    var h = hist(l, i, action);
    return h && new Date(h.start).getTime() >= stageStart(l).getTime() - 1000 ? h : null;
  }

  // rows[i]: { stage, index, activity, start, end, elapsed, beyond, allocatedTo,
  //            status: completed | inProgress | return | declined | notStarted }
  function timeline(l) {
    var idx = stageIndex(l.stage), now = new Date(), cur = stageStart(l);
    var closedAt = l.closed && l.closedOn ? new Date(l.closedOn) : null;
    var ret = l.returnedFrom ? stageIndex(l.returnedFrom) : -1;
    if (ret <= idx) ret = -1;

    var rows = STAGES.map(function (s, i) {
      return { stage: s, index: i, activity: "", start: null, end: null, elapsed: 0, beyond: false, allocatedTo: "", status: "notStarted" };
    });

    var c = rows[idx], acts = STAGES[idx].activities;
    c.start = cur;
    c.status = l.closed === "disbursed" ? "completed" : l.closed === "declined" ? "declined" : "inProgress";
    c.end = closedAt;
    var closing = l.closed ? hist(l, idx) : null;
    c.allocatedTo = closing ? closing.by : l.allocatedTo || poolUser(l, idx);
    c.activity = l.closed === "disbursed" ? acts[acts.length - 1] : acts[Math.min(l.activity || 0, acts.length - 1)];

    var t = cur.getTime();
    if (ret > -1) {
      // Sent back: the returning stage ended when the current pass started
      var r = rows[ret], hr = hist(l, ret, "return");
      if (hr) {
        r.start = new Date(hr.start);
        r.end = new Date(hr.end);
        r.allocatedTo = hr.by;
      } else {
        r.end = new Date(t);
        r.start = new Date(t - dur(l, ret));
        r.allocatedTo = poolUser(l, ret);
      }
      r.status = "return";
      r.activity = STAGES[ret].activities[0];
      var first = hist(l, idx, "submit");   // first pass through the current stage
      t = first ? new Date(first.start).getTime() : r.start.getTime() - dur(l, idx);
    }
    for (var i = idx - 1; i >= 0; i--) {
      var p = rows[i], h = hist(l, i, "submit");
      if (h && new Date(h.start).getTime() <= t) {
        p.start = new Date(h.start);
        p.end = new Date(h.end);
        p.allocatedTo = h.by;
      } else {
        p.end = new Date(t);
        p.start = new Date(t - dur(l, i));
        p.allocatedTo = poolUser(l, i);
      }
      p.status = "completed";
      p.activity = STAGES[i].activities[STAGES[i].activities.length - 1];
      t = p.start.getTime();
    }

    rows.forEach(function (row) {
      if (!row.start) return;
      row.elapsed = (row.end || now) - row.start;
      row.beyond = row.elapsed > row.stage.tat * H;
    });

    return { rows: rows, idx: idx, current: c, returned: ret > -1 ? rows[ret] : null, convertedAt: new Date(t) };
  }

  /**
   * SLA state of an application's current stage (Dashboard → Application Analytics).
   *   closed    disbursed or declined
   *   breached  past the stage TAT
   *   atRisk    SLA_AT_RISK (75%) of the stage TAT used, not yet past it
   *   ok        otherwise
   * Plain function: takes a view (or { lead, stage, timeline }).
   */
  var SLA_AT_RISK = 0.75;
  function slaState(v) {
    if (v.lead && v.lead.closed) return "closed";
    var c = v.timeline.current;
    if (c.beyond) return "breached";
    return c.elapsed >= v.stage.tat * H * SLA_AT_RISK ? "atRisk" : "ok";
  }

  /* ---------------------------------------------------------------- View */
  function existingCustomer(l) {
    var hit = LD.dedupe({ tin: LD.leadTin(l), mobile: l.mobile, email: l.email }, l.id)
      .filter(function (r) { return r.kind === "customer"; })[0];
    return hit ? hit.customer : null;
  }

  function view(l) {
    var tl = timeline(l), idx = tl.idx, now = Date.now();
    var p = LD.product(l.product), s = LD.subProduct(l.product, l.subProduct), sc = LD.scheme(l.product, l.subProduct, l.scheme);
    var cif = existingCustomer(l);

    // Remaining TAT: the rest of the current stage + every later stage
    var remaining = Math.max(STAGES[idx].tat * H - tl.current.elapsed, 0);
    for (var i = idx + 1; i < STAGES.length; i++) remaining += STAGES[i].tat * H;

    var closed = l.closed || "";                       // "" | disbursed | declined
    var closedAt = closed && l.closedOn ? new Date(l.closedOn) : null;
    var data = l.stageData || {};
    var accepted = idx > 3 || (idx === 3 && (l.activity || 0) >= 1); // past Offer Acceptance
    var next = closed ? null : STAGES[idx + 1];
    var disb = data.disbursement || {};
    var step = STAGES[idx].checker ? ((l.activity || 0) >= 1 ? "checker" : "maker") : "";

    return {
      lead: l,
      appId: String(l.appId),
      appType: l.appType || "new",
      name: LD.leadName(l),
      category: l.category,
      mobileFull: ((l.mobileCc || "") + " " + (l.mobile || "")).trim(),
      branchName: LD.branchName(l.branch),
      productName: p ? p.name : "",
      subProductName: s ? s.name : "",
      schemeName: sc ? sc.name : "",
      stageIndex: idx,
      stage: STAGES[idx],
      activity: tl.current.activity,
      allocatedTo: tl.current.allocatedTo,
      officer: l.officer || l.createdBy || "",
      timeline: tl,
      convertedAt: tl.convertedAt,
      appDate: tl.current.start,           // allocated to the current user
      pct: closed === "disbursed" ? 100 : Math.min(100, Math.round((idx + (l.stageProgress || 0)) / STAGES.length * 100)),
      beyondTat: closed ? false : tl.current.beyond,
      eta: closedAt || new Date(now + remaining),
      approvalDate: idx > 2 ? tl.rows[2].end : null,
      agreementNo: accepted ? "LA-" + tl.convertedAt.getFullYear() + "-" + l.appId : "",
      activationDate: closed === "disbursed" ? closedAt : null,   // loan activated in LMS
      loanAccount: disb.loanAccount || "",
      next: next ? { stage: next, user: poolUser(l, idx + 1) } : null,
      cif: cif,
      open: !closed,
      closed: closed,
      closedOn: closedAt,
      closeReason: l.closeReason || "",
      stageData: data,
      // Maker / checker stage (SF-16): which step, the last hand-over, and a pending rework
      step: step,
      role: stepRole(STAGES[idx], step),   // role working the current step (SF-52)
      handover: STAGES[idx].checker ? thisPass(l, idx, "handover") : null,
      rework: STAGES[idx].checker && (l.activity || 0) === 0 ? thisPass(l, idx, "rework") : null
    };
  }

  /* ------------------------------------------------ Roles per step (SF-52) */
  /** Role that works a stage step: the stage's role, or checkerRole on the Checker step */
  function stepRole(stage, step) {
    return step === "checker" && stage.checkerRole ? stage.checkerRole : stage.role;
  }
  /** Open applications whose current step belongs to one of the given roles */
  function forRoles(views, roles) {
    return views.filter(function (v) { return v.open && roles.indexOf(v.role) > -1; });
  }

  function all() {
    return LD.store.all().filter(function (l) { return l.status === "converted" && l.appId; }).map(view);
  }

  function get(appId) {
    var l = LD.store.all().filter(function (x) { return x.status === "converted" && String(x.appId) === String(appId); })[0];
    return l ? view(l) : null;
  }

  /* -------------------------------------------------- Open application */
  function queryApp() {
    var m = /[?&]app=([^&#]+)/.exec(window.location.search);
    return m ? decodeURIComponent(m[1]) : "";
  }
  function currentId() {
    var id = queryApp();
    if (!id) { try { id = window.sessionStorage.getItem(CTX_KEY) || ""; } catch (e) { /* ignore */ } }
    return id || DEFAULT_APP;
  }
  function remember(appId) {
    try { window.sessionStorage.setItem(CTX_KEY, String(appId)); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------ Workflow */
  // Stage actions on the lead store. Each one records the stage pass in
  // lead.history (who, when, action) so the App Tracker shows real times.
  //   save(appId, stageId, data)     keep what was captured (draft)
  //   submit(appId, data)            complete the current stage → next stage
  //                                  (allocated to its pool user / the Lending
  //                                  Officer); after Disbursement → disbursed
  //   sendBack(appId, toIndex, reason)  return to an earlier stage
  //   decline(appId, reason)         close the application as declined
  // Maker / checker stages (stage.checker, BRD §15.9 — SF-16):
  //   handover(appId, data, checker, remarks)  Maker → the chosen Checker
  //                                  (same stage, activity 1; the stage clock runs on)
  //   rework(appId, remarks)         Checker → back to the Maker who handed over
  //   submit() at the Checker step = Approve (→ next stage); it is refused at
  //   the Maker step. decline() = Reject.
  // Replace with the workflow service (task completion / reallocation APIs).
  function nowIso() { return new Date().toISOString(); }

  function update(appId, fn) {
    var l = LD.store.all().filter(function (x) { return x.status === "converted" && String(x.appId) === String(appId); })[0];
    if (!l || l.closed) return null;
    fn(l);
    LD.store.save(l);
    return get(appId);
  }

  function record(l, idx, action, extra) {
    l.history = (l.history || []).concat([Object.assign({
      stage: idx, start: stageStart(l).toISOString(), end: nowIso(), by: LD.currentUser(), action: action
    }, extra || {})]);
  }

  function keep(l, stageId, data, stamp) {
    l.stageData = l.stageData || {};
    l.stageData[stageId] = Object.assign({}, l.stageData[stageId], data || {}, stamp);
  }

  function moveTo(l, i) {
    l.stage = STAGES[i].name;
    l.activity = 0;
    l.stageProgress = 0;
    l.stageStartedAt = nowIso();
    l.allocatedTo = poolUser(l, i);
  }

  var workflow = {
    save: function (appId, stageId, data) {
      return update(appId, function (l) {
        keep(l, stageId, data, { savedBy: LD.currentUser(), savedAt: nowIso() });
        if (STAGES[stageIndex(l.stage)].id === stageId) l.stageProgress = Math.max(l.stageProgress || 0, .5);
      });
    },

    submit: function (appId, data) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage), s = STAGES[idx];
        if (s.checker && (l.activity || 0) < 1) return;   // the Maker hands over; only the Checker approves
        keep(l, s.id, data, { submittedBy: LD.currentUser(), submittedAt: nowIso() });
        record(l, idx, "submit");
        if (idx === STAGES.length - 1) {
          l.closed = "disbursed";
          l.closedOn = nowIso();
          l.stageProgress = 1;
          return;
        }
        // Coming back to the stage that returned it: the return is resolved
        if (l.returnedFrom && stageIndex(l.returnedFrom) <= idx + 1) { l.returnedFrom = ""; l.returnReason = ""; }
        moveTo(l, idx + 1);
      });
    },

    handover: function (appId, data, checker, remarks) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage), s = STAGES[idx];
        if (!s.checker || (l.activity || 0) !== 0 || !checker) return;
        keep(l, s.id, data, { madeBy: LD.currentUser(), madeAt: nowIso() });
        record(l, idx, "handover", { checker: checker, remarks: remarks || "" });
        l.activity = 1;
        l.stageProgress = .5;
        l.allocatedTo = checker;
      });
    },

    rework: function (appId, remarks) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage), s = STAGES[idx];
        if (!s.checker || (l.activity || 0) !== 1 || !remarks) return;
        var h = hist(l, idx, "handover");
        record(l, idx, "rework", { reason: remarks });
        l.activity = 0;
        l.stageProgress = .3;
        l.allocatedTo = (h && h.by) || poolUser(l, idx);
      });
    },

    sendBack: function (appId, toIndex, reason) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage);
        if (toIndex < 0 || toIndex >= idx) return;
        record(l, idx, "return", { reason: reason, to: toIndex });
        l.returnedFrom = STAGES[idx].name;
        l.returnReason = reason;
        moveTo(l, toIndex);
      });
    },

    // Appeal at Offering (SF-118, OQ-118): back to Credit Assessment like a
    // return, with the appeal reason; the history entry is marked appeal
    appeal: function (appId, reason, data) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage), to = stageIndex("Credit Assessment");
        if (to >= idx) return;
        if (data) keep(l, STAGES[idx].id, data, { submittedBy: LD.currentUser(), submittedAt: nowIso() });
        record(l, idx, "return", { reason: reason, to: to, appeal: true });
        l.returnedFrom = STAGES[idx].name;
        l.returnReason = reason;
        moveTo(l, to);
      });
    },

    decline: function (appId, reason, data) {
      return update(appId, function (l) {
        var idx = stageIndex(l.stage);
        if (data) keep(l, STAGES[idx].id, data, { submittedBy: LD.currentUser(), submittedAt: nowIso() });
        record(l, idx, "decline", { reason: reason });
        l.closed = "declined";
        l.closedOn = nowIso();
        l.closeReason = reason;
      });
    }
  };

  /* --------------------------------------------------- Data Verification */
  // BRD §15.9.4.1 (SF-17): the Verification Checker reviews every form of the
  // Preliminary stage. Forms follow the application section menu
  // (js/components/application.js); href "" = screen not built yet (Soon).
  var VERIFY_FORMS = [
    { id: "basic", key: "app.nav.basic", href: "basic-info.html" },
    { id: "personal", key: "app.nav.personal", href: "personal-info.html" },
    { id: "income", key: "app.nav.income", href: "income-details.html" },
    { id: "employment", key: "app.nav.employment", href: "employment-details.html" },
    { id: "identification", key: "app.nav.identification", href: "identification-details.html" },
    { id: "address", key: "app.nav.address", href: "address-details.html" },
    { id: "debt", key: "app.nav.debt", href: "debt-details.html" },
    { id: "living", key: "app.nav.livingExpenses", href: "living-expenses.html" },
    { id: "repayment", key: "app.nav.repayment", href: "repayment.html" },
    { id: "additional", key: "app.nav.additionalInfo", href: "additional-info.html" },
    { id: "references", key: "app.nav.references", href: "references.html" },
    { id: "asset", key: "app.nav.asset", href: "asset-details.html" },
    { id: "documentation", key: "app.nav.documentation", href: "documentation.html" },
    { id: "loanParams", key: "app.nav.loanParams", href: "loan-details.html" },
    // Only the plan sub-screen that the Repayment Type uses is listed (SF-100)
    { id: "loanStep", section: "loan.stepUpDown", key: "app.nav.stepUpDown", href: "loan-step.html" },
    { id: "loanFree", section: "loan.freeFormat", key: "app.nav.freeFormat", href: "loan-free-format.html" },
    { id: "insurance", key: "app.nav.insuranceInfo", href: "insurance-details.html" },
    { id: "charges", key: "app.nav.charges", href: "charges.html" },
    // Policy Review (SF-109…116)
    { id: "bureau", key: "app.nav.bureauResponse", href: "bureau-response.html" },
    { id: "affordability", key: "app.nav.affordability", href: "affordability.html" },
    { id: "creditScore", key: "app.nav.creditScore", href: "credit-score.html" },
    { id: "policyCheck", key: "app.nav.policyCheck", href: "policy-check.html" },
    { id: "policyException", key: "app.nav.policyException", href: "policy-exception.html" }
  ];

  /** Forms to verify, each with who created it and when (during Preliminary) */
  function verifyForms(v) {
    var p = v.timeline.rows[0], start = (p.start || v.convertedAt).getTime(), end = (p.end || new Date()).getTime();
    var list = VERIFY_FORMS.filter(function (f) { return !f.section || sectionApplies(v, f.section); });
    var n = list.length;
    return list.map(function (f, i) {
      return Object.assign({ createdBy: p.allocatedTo || v.officer, createdAt: new Date(start + (end - start) * (i + 1) / (n + 1)) }, f);
    });
  }

  /**
   * Can the Checker approve? values: { dv_<formId>: "approve" | "reject", … }
   * → { ok, pending: [formId], rejected: [formId] }. Every form must be
   * Approved (OQ-36); a Rejected form means Send Back instead.
   */
  function canApprove(forms, values) {
    var pending = [], rejected = [];
    forms.forEach(function (f) {
      var s = (values || {})["dv_" + f.id];
      if (s === "reject") rejected.push(f.id);
      else if (s !== "approve") pending.push(f.id);
    });
    return { ok: !pending.length && !rejected.length, pending: pending, rejected: rejected };
  }

  /** TL/Managers who may be picked as Verification Checker (OQ-34). The Maker is
   *  left out even when they also hold the TL / Manager role (four eyes, OQ-65). */
  function checkers(maker) {
    return LD.usersByRole("tlManager").map(function (u) { return u.name; })
      .filter(function (n) { return n !== maker; });
  }

  /* ------------------------------------------------------------- Finance */
  /** Monthly instalment (reducing balance) */
  function emi(amount, ratePct, months) {
    amount = Number(amount) || 0; months = Number(months) || 0;
    var r = (Number(ratePct) || 0) / 1200;
    if (!amount || !months) return 0;
    if (!r) return amount / months;
    var f = Math.pow(1 + r, months);
    return amount * r * f / (f - 1);
  }

  /** Amount financed: Credit Assessment's, else saved Loan Details, else the lead's */
  function financeOf(v) {
    var ca = v.stageData.creditAssessment || {}, LN = window.LOS_LOAN, lr = LN ? LN.store.get(v.appId) : null;
    return Number(ca.amount) || (lr ? LN.finance(lr) : 0) || Number(v.lead.amount) || 0;
  }
  function chargeContext(v, finance) {
    var l = v.lead, AS = window.LOS_ASSET;
    return { product: l.product, subProduct: l.subProduct, finance: finance === undefined ? financeOf(v) : finance,
      secured: !!(AS && AS.MIN_COVER[l.subProduct]) };
  }
  /** Charges record (SF-90): saved, else the demo data, else the standard charges;
   *  brought up to date with the loan. Needs charges-data.js. */
  function chargeRecord(v, finance) {
    var CH = window.LOS_CHARGES;
    if (!CH) return null;
    var ctx = chargeContext(v, finance), d = DETAILS[v.appId];
    return CH.merge(CH.store.get(v.appId) || CH.seed(ctx, d && d.charges), ctx);
  }
  /** The application's charges (net of waivers) with their modes and totals.
   *  Without charges-data.js: the product's static list, all deducted. */
  function charges(v, finance) {
    var CH = window.LOS_CHARGES;
    if (!CH) {
      var st = (LD.CHARGES[v.lead.product] || []).slice(), tot = st.reduce(function (s, c) { return s + c.amount; }, 0);
      return { rows: st, total: tot, waived: 0, deduct: tot, amortize: 0, upfront: 0, upfrontUnpaid: 0, unpaid: [] };
    }
    var rec = chargeRecord(v, finance), t = CH.totals(rec.rows);
    return {
      rows: rec.rows.map(function (r) { return { code: r.code, key: CH.nameKey(r.code), type: r.code, amount: CH.net(r), mode: r.mode, status: r.status }; }),
      total: t.net, waived: t.waived, deduct: t.deduct, amortize: t.amortize, upfront: t.upfront, upfrontUnpaid: t.upfrontUnpaid,
      unpaid: CH.offeringIssues(rec.rows).map(function (r) { return r.code; })
    };
  }

  /** Terms approved at Credit Assessment (requested terms until then) */
  function terms(v) {
    var l = v.lead, ca = v.stageData.creditAssessment || {};
    var sc = LD.scheme(l.product, l.subProduct, l.scheme);
    // Saved Loan Details (SF-86) come before the lead; Credit Assessment's terms win (OQ-100)
    var LN = window.LOS_LOAN, lr = LN ? LN.store.get(v.appId) : null;
    var amount = Number(ca.amount) || (lr ? LN.finance(lr) : 0) || Number(l.amount) || 0;
    var tenure = Number(ca.tenure) || (lr ? Number(lr.tenure) : 0) || Number(l.tenure) || 0;
    var rate = Number(ca.rate) || (lr ? LN.effective(lr) : 0) || (sc ? sc.rate : 0);
    var ch = charges(v, amount), ins = insuranceTotals(v);
    var freq = lr && !ca.amount ? lr.freq : "monthly", repayType = lr && !ca.amount ? lr.repayType : "equated";
    var inst = emi(amount, rate, tenure);
    if (lr && !ca.amount && (freq !== "monthly" || repayType !== "equated" || lr.calcOn !== "reducing") && window.LOS && window.LOS.loanCalc) {
      var lc = LN.calc(Object.assign({}, lr, { amount: amount + Number(lr.deposit || 0), tenure: tenure }), {});
      if (lc.inst !== null) inst = lc.inst;
    }
    return {
      freq: freq, repayType: repayType,
      amount: amount, tenure: tenure, rate: rate, emi: inst,
      // Deduct premiums come off the disbursal too (SF-104)
      charges: ch, insurance: ins, net: Math.max(amount - ch.deduct - ins.deduct, 0), conditions: ca.conditions || "", approved: !!ca.decision
    };
  }

  /* ------------------------------------------------- Application Summary */
  // Data captured on the Preliminary screens (mock). Applicants other than the
  // primary are joint applicants (coApplicant) or guarantors.
  var DETAILS = {
    "11281": {
      // Charges (SF-95): document charges part-waived, processing fee paid
      charges: { waive: { "3": [60000, "Relationship pricing – existing customer"] }, paid: ["12"] },
      loan: { purpose: "purchase", depositTo: "mfl", rateType: "fixed", startIn: 7 },
      docs: [{cust: 0, doc: "pan", number: "HWMPE7520M", file: "PAN-Priya-Nair.pdf", verification: "verified"},{cust: 0, doc: "photo", file: "Priya-Nair.jpg", size: 98304},{cust: 0, doc: "payslips", file: "Payslips-Aug-Oct-2026.pdf"},{cust: 0, doc: "bankStatement", file: "SBI-statement-6m.pdf", size: 512000},{cust: 1, doc: "pan", number: "WHVPC4519L", file: "PAN-Arun-Nair.pdf"},{cust: 1, doc: "payslips", file: "Arun-payslips.pdf", daysAgo: 1},{cust: 0, doc: "titleDeed", number: "CT 41822", file: "Title-CT41822.pdf"}],
      primary: { oldTin: "217913995192", dl: "MH01201600448120", dlExpiresIn: 21, score: 768, address: "Plot 12, Banjara Hills Road, Hyderabad", alt: "+91 9873312450", income: 336000,
        debts: [{ institution: "HDFC Bank", account: "4520-8812-0031", facility: "creditCard", status: "upToDate", opened: "2019-08-01", dpd: 0, outstanding: 94000, classification: "standard",
          unpaid: 0, instalment: 6000, limit: 320000, collateral: "unsecured", lastDate: "2026-11-15", lastAmount: 6000, overdue: 0 }],
        employment: { nature: "Salaried", employer: "Air India", joining: "2016-03-01", position: "Flight Operations Engineer" },
        // Additional Info and References (SF-69…71)
        family: [
          { title: "mr", name: "Arun Nair", relationship: "spouse", dob: "1987-11-02", marital: "married", education: "bachelors", occupation: "salaried", position: "Senior Teacher",
            livesWith: "yes", dependent: "no", nationality: "indRes", idType: "PAN", idNumber: "WHVPC4519L" },
          { title: "miss", name: "Anika Nair", relationship: "daughter", dob: "2016-08-21", marital: "single", education: "primary", occupation: "student",
            livesWith: "yes", dependent: "yes", nationality: "indRes" },
          { title: "mrs", name: "Lakshmi Menon", relationship: "mother", dob: "1958-04-10", marital: "widowed", education: "secondary", occupation: "retired",
            livesWith: "no", dependent: "no", nationality: "indRes" }],
        banks: [
          { accType: "savings", bank: "SBI", branch: "MUM", account: "1029384756", disburse: "yes" },
          { accType: "current", bank: "HDFC", branch: "MUM", account: "9800-221-450", disburse: "no" }],
        refs: [
          { type: "personal", relationship: "friend", name: "Sunita Prasad", cc: "+91", contact: "9879921340", status: "verified", email: "sunita.prasad@gmail.com", city: "Mumbai", years: 12 },
          { type: "official", relationship: "colleague", name: "Joseph Fernandes", cc: "+91", contact: "9876720888", status: "pending", city: "Bengaluru", years: 6, remarks: "Air India flight operations" }] },
      // Repayment Mode (SF-68): one per application
      repayment: { payer: 0, mode: "payroll", employer: "Air India" },
      others: [{ role: "coApplicant", name: "Arun Nair", category: "individual", newTin: "WHVPC4519L", oldTin: "", dl: "MH01201600551902", dob: "1987-11-02", gender: "male", score: 742,
        employment: { nature: "Salaried", employer: "Ministry of Education", joining: "2012-01-15", position: "Senior Teacher" },
        address: "Plot 12, Banjara Hills Road, Hyderabad", mobile: "+91 9879876544", alt: "", email: "arun.nair@gmail.com", income: 208000,
        family: [{ title: "mrs", name: "Priya Nair", relationship: "spouse", dob: "1990-05-14", marital: "married", education: "masters", occupation: "salaried", position: "Flight Operations Engineer",
          livesWith: "yes", dependent: "no", nationality: "indRes", idType: "PAN", idNumber: "VHVPC4518L" }],
        banks: [{ accType: "savings", bank: "ICICI", branch: "KOC", account: "20077145", disburse: "no" }],
        refs: [{ type: "official", relationship: "colleague", name: "Meena Gupta", cc: "+91", contact: "9873314477", status: "pending", city: "Mumbai", years: 9, remarks: "Ministry of Education, head of department" }] }],
      fin: { grossExpense: 204000, consideredIncome: 512000, consideredExpense: 224000 },
      // Asset Details (SF-74…78)
      assets: [{type: "realEstate", subType: "residential", owner: 0, charge: "mortgage", cover: "thisOnly", value: 32800000, coverage: 100, titleNo: "CT 21834", deedNo: "DN-5520", landType: "freehold", area: 7200, address: "Plot 12, Banjara Hills Road", town: "HYD", propertyAge: 9, mortgagor: "Priya Nair", mortgagee: "MFL", valuer: "Knight Frank India", valDate: "2026-11-05", valAmount: 32800000}],
      // Follow Up: notes and tasks (SF-77)
      followUp: {notes: [{type: "comment", sub: "internal", stage: "preliminary", user: "Sara Ahmed", text: "Customer will add the co-applicant's income; Arun's payslips received.", daysAgo: 2},{type: "note", sub: "external", stage: "preliminary", user: "Sara Ahmed", text: "Valuation report for Plot 12 requested from Knight Frank India.", daysAgo: 1}], tasks: [{action: "call", dueIn: -1, assignee: "Sara Ahmed", remarks: "Confirm the title search result with the customer"},{action: "documentPending", dueIn: 3, assignee: "Kavya Raj", remarks: "Signed valuation report"},{action: "visit", dueIn: -3, assignee: "Sara Ahmed", status: "done", remarks: "Property inspection, Hyderabad"}]}
    },
    "11264": {
      // Policy Exception (SF-110): group exposure with the guarantor above the limit, awaiting the Credit Committee
      policy: { manual: [{ policyType: "internal", code: "P06", remarks: "Group exposure with Coromandel Holdings (guarantor) is above the single-party limit." }] },
      charges: { waive: { "12": [40000, "Fleet customer – pricing agreed by Credit"] }, adhoc: [{ code: "52", amount: 4800, mode: "upfront", remarks: "Company registry search" }] },
      loan: { purpose: "expansion", depositTo: "dealer", rateType: "flexi", startIn: 10 },
      docs: [{cust: 0, doc: "companyPan", number: "SMYCJ8811X", file: "Company-PAN.pdf", verification: "verified", by: "Anjali Verma"},{cust: 0, doc: "certIncorp", number: "U51909MH2014PTC002210", file: "Certificate-of-Incorporation.pdf", verification: "verified", by: "Anjali Verma"},{cust: 0, doc: "boardResolution", file: "Board-resolution-borrowing.pdf", verification: "verified", by: "Anjali Verma"},{cust: 0, doc: "financials", file: "Audited-accounts-FY2025.pdf", size: 1843200, verification: "verified", by: "Anjali Verma"},{cust: 1, doc: "companyPan", number: "PSXCV1234S", file: "Holdings-PAN.pdf", by: "Anjali Verma"},{cust: 1, doc: "certIncorp", number: "U51909MH2009PTC000817", file: "Holdings-incorporation.pdf", by: "Anjali Verma"},{cust: 1, doc: "financials", deferStage: "preDisbursement", remarks: "Audited FY2026 accounts due from the auditors in January", by: "Anjali Verma"},{cust: 1, doc: "guaranteeDeed", file: "Corporate-guarantee-deed.pdf", by: "John Mathew", daysAgo: 1},{cust: 0, doc: "vehicleQuote", file: "Ashok Leyland-700-quotation.pdf", by: "Anjali Verma"},{cust: 0, doc: "titleDeed", number: "CT 22719", file: "Warehouse-title.pdf", by: "Anjali Verma"},{cust: 0, doc: "valuation", expiresIn: 200, file: "Warehouse-valuation.pdf", by: "Anjali Verma"}],
      primary: { score: 704, address: "Plot 4, Naroda Industrial Estate, Ahmedabad", alt: "+91 9873361200", income: 7400000,
        debts: [{ institution: "Axis Bank", account: "TL-2209-118", facility: "vehicleLoan", status: "upToDate", opened: "2022-09-05", dpd: 0, outstanding: 8560000, classification: "standard",
          unpaid: 0, instalment: 1140000, firstDate: "2022-12-05", firstAmount: 1140000, disbursed: "2022-09-05", tenure: 60, limit: 16800000, collateral: "vehicle", freq: "quarterly",
          lastDate: "2026-09-05", lastAmount: 1140000, overdue: 0, closing: "2027-09-05" },
          { institution: "ICICI Bank", account: "OD-7781204", facility: "overdraft", status: "arrears", opened: "2018-04-16", dpd: 62, outstanding: 50000000, classification: "substandard",
            unpaid: 80, instalment: 1800000, limit: 52000000, collateral: "property", lastDate: "2026-10-08", lastAmount: 800000, overdue: 3600000 }],
        business: { legalEntity: "Private Limited Company", sector: "Transport & Logistics", incorporated: "2014-07-22", size: "Medium" },
        banks: [
          { accType: "current", bank: "ICICI", branch: "MUM", account: "OP-4471-2210", disburse: "yes" },
          { accType: "current", bank: "HDFC", branch: "MUM", account: "9800-774-118", disburse: "no" }],
        refs: [{ type: "business", relationship: "businessAssociate", name: "Deccan Equipment Ltd", cc: "+91", contact: "9873381500", status: "verified", email: "sales@pacificequipment.co.in", city: "Mumbai", years: 8, remarks: "Equipment supplier" }] },
      repayment: { payer: 0, mode: "directDebit", bank: "ICICI", branch: "MUM", accType: "current", account: "OP-4471-2210", mandate: "MND0001234",
        from: "2027-01-05", to: "2031-12-05", mandateStatus: "active" },
      others: [{ role: "guarantor", name: "Coromandel Holdings Ltd", category: "corporate", newTin: "PSXCV1234S", oldTin: "", dl: "", score: 731,
        business: { legalEntity: "Public Limited Company", sector: "Investment Holding", incorporated: "2009-02-10", size: "Large" },
        address: "Level 3, Dominion House, Mumbai", mobile: "+91 9873302200", alt: "", email: "cs@coralcoastholdings.co.in", income: 0,
        banks: [{ accType: "current", bank: "SBI", branch: "MUM", account: "1100-552-901", disburse: "no" }],
        refs: [{ type: "business", relationship: "businessAssociate", name: "Dominion Property Services", cc: "+91", contact: "9873302255", status: "pending", city: "Mumbai", years: 10 }] }],
      fin: { grossExpense: 5280000, consideredIncome: 7040000, consideredExpense: 5540000 },
      // Asset Details (SF-74…78)
      assets: [{type: "vehicle", subType: "heavyEquipment", owner: 0, charge: "others", cover: "thisOnly", value: 33600000, coverage: 100, make: "Ashok Leyland", model: "Captain 4019 Tractor (x3)", year: 2025, chassis: "FS1ELKA-12001", engine: "E13C-TR5120", regNo: "MH 12 AB 5120", colour: "White", fuel: "diesel", usage: "commercial", condition: "new", price: 33600000, dealer: "Deccan Equipment Ltd", ppsr: "CERSAI-2026-011204"},
        {type: "realEstate", subType: "commercial", owner: 0, charge: "pariPassu", cover: "otherAccounts", value: 18000000, coverage: 60, used: 40, titleNo: "CT 18877", landType: "freehold", area: 15000, address: "Plot 4, Naroda Industrial Estate", town: "AMD", propertyAge: 15, mortgagor: "Coromandel Logistics Pvt Ltd", mortgagee: "MFL", valuer: "Deccan Valuers Ltd", valDate: "2026-10-20", valAmount: 18000000, remarks: "Shared with LN-2019-002210 (40 %)"}]
    },
    "11201": {
      // Insurance (SF-108): house cover with the Upfront premium not received yet
      insurance: { policies: [{ insType: "general", genType: "comprehensive", company: "icicilombard", policyNo: "ICL-HM-208831", asset: 0, startIn: 0, year: "1",
        premiumFreq: "annually", premium: 322400, discount: 10000, payMode: "upfront", payStatus: "pending" }] },
      // At Offering with the processing fee not yet paid: Offering cannot be submitted (SF-93)
      charges: { paid: ["31"], adhoc: [{ code: "51", amount: 1400, mode: "upfront", remarks: "Courier of the offer letter", status: "paid" }] },
      primary: { oldTin: "217110913564", dl: "MH01201600210554", score: 781, address: "22 Hill Road, Bandra, Mumbai", alt: "", income: 448000,
        debts: [{ institution: "State Bank of India", account: "VL-77120934", facility: "vehicleLoan", status: "upToDate", opened: "2023-02-10", dpd: 0, outstanding: 736000, classification: "standard",
          unpaid: 0, instalment: 28800, firstDate: "2023-03-10", firstAmount: 28800, disbursed: "2023-02-10", tenure: 60, limit: 1440000, collateral: "vehicle",
          lastDate: "2026-11-10", lastAmount: 28800, overdue: 0, closing: "2028-02-10" }],
        employment: { nature: "Salaried", employer: "Reserve Bank of India", joining: "2008-06-02", position: "Senior Economist" },
        family: [
          { title: "mrs", name: "Fatima Ali", relationship: "spouse", dob: "1983-02-17", marital: "married", education: "diploma", occupation: "homemaker",
            livesWith: "yes", dependent: "yes", nationality: "indRes", idType: "PAN", idNumber: "VHHPZ4955R" },
          { title: "mr", name: "Zaid Ali", relationship: "son", dob: "2009-06-03", marital: "single", education: "secondary", occupation: "student",
            livesWith: "yes", dependent: "yes", nationality: "indRes" }],
        banks: [{ accType: "savings", bank: "SBI", branch: "MUM", account: "1055001234", disburse: "yes" }],
        refs: [
          { type: "official", relationship: "colleague", name: "Ishita Trivedi", cc: "+91", contact: "9873313611", status: "verified", city: "Mumbai", years: 14, remarks: "Reserve Bank of India" },
          { type: "personal", relationship: "friend", name: "Rahul Singh", cc: "+91", contact: "9879945120", status: "verified", email: "rahul.singh@outlook.com", city: "Mumbai", years: 20 }] },
      repayment: { payer: 0, mode: "directDebit", bank: "SBI", branch: "MUM", accType: "savings", account: "1055001234", mandate: "MND0004418",
        from: "2026-11-01", to: "2051-10-01", mandateStatus: "submitted" },
      others: [{ role: "guarantor", name: "Hassan Ali", category: "individual", newTin: "FCHPE4911C", oldTin: "", dl: "MH01201600301877", dob: "1956-09-30", gender: "male", score: 724,
        employment: { nature: "Retired", employer: "", joining: "", position: "" },
        address: "22 Hill Road, Bandra, Mumbai", mobile: "+91 9866900331", alt: "", email: "hassan.ali@gmail.com", income: 140000,
        family: [{ title: "mr", name: "Amjad Ali", relationship: "son", dob: "1980-03-02", marital: "married", education: "masters", occupation: "salaried", position: "Senior Economist",
          livesWith: "no", dependent: "no", nationality: "indRes", idType: "PAN", idNumber: "HGHPU4942M" }],
        banks: [{ accType: "savings", bank: "ICICI", branch: "MUM", account: "20033419", disburse: "no" }],
        refs: [
          { type: "personal", relationship: "relative", name: "Yusuf Khan", cc: "+91", contact: "9879230418", status: "pending", city: "Pune", years: 30 },
          { type: "personal", relationship: "friend", name: "Prakash Reddy", cc: "+91", contact: "9879811025", status: "verified", city: "Mumbai", years: 25 }] }],
      fin: { grossExpense: 192000, consideredIncome: 556000, consideredExpense: 208000 },
      // Asset Details (SF-74…78)
      assets: [{type: "realEstate", subType: "residential", owner: 0, charge: "mortgage", cover: "thisOnly", value: 24800000, coverage: 100, titleNo: "CT 9921", deedNo: "DN-3307", landType: "freehold", area: 8100, address: "22 Hill Road, Bandra", town: "MUM", propertyAge: 21, mortgagor: "Amjad Ali", mortgagee: "MFL", valuer: "Knight Frank India", valDate: "2026-09-30", valAmount: 24800000}]
    },
    "11257": {
      loan: { purpose: "purchase", depositTo: "dealer", rateType: "fixed", startIn: 3 },
      docs: [{cust: 0, doc: "pan", number: "DEKPP1078G", file: "PAN.pdf", verification: "verified", by: "Kavya Raj"},{cust: 0, doc: "dl", number: "MH01201600410772", expiresIn: 420, file: "Driving-licence.jpg", size: 143360, verification: "verified", by: "Kavya Raj"},{cust: 0, doc: "payslips", file: "Payslips.pdf", by: "Kavya Raj"},{cust: 0, doc: "bankStatement", file: "ICICI-statement.pdf", by: "Kavya Raj"},{cust: 0, doc: "depositCert", number: "TD-0821-2290", file: "TD-certificate.pdf", verification: "verified", by: "Kavya Raj"}],
      primary: { oldTin: "212883046573", dl: "MH01201600118230", score: 752, address: "15 Linking Road, Mumbai", alt: "", income: 304000,
        employment: { nature: "Self-Employed", employer: "Abdulrahman Trading", joining: "2010-01-04", position: "Proprietor" },
        family: [{ title: "mrs", name: "Nasreen Abdulrahman", relationship: "spouse", dob: "1982-10-28", marital: "married", education: "secondary", occupation: "business", position: "Partner",
          livesWith: "yes", dependent: "no", nationality: "indRes" }],
        banks: [{ accType: "current", bank: "AXIS", branch: "AMD", account: "HF-30021877", disburse: "yes" }],
        refs: [
          { type: "business", relationship: "businessAssociate", name: "Wadia Wholesalers", cc: "+91", contact: "9873305521", status: "verified", city: "Mumbai", years: 11 },
          { type: "personal", relationship: "brother", name: "Imran Abdulrahman", cc: "+91", contact: "9879907714", status: "pending", city: "Chennai", years: 46 }] },
      repayment: { payer: 0, mode: "cash" },
      // Asset Details (SF-74…78)
      assets: [{type: "lien", subType: "termDeposit", owner: 0, charge: "lienCash", cover: "thisOnly", value: 1200000, coverage: 100, institution: "MFL", account: "TD-0821-2290", instrument: "termDeposit", balance: 1200000, maturity: "2027-12-31", lienAmount: 1200000, lienStatus: "marked"}],
      // Follow Up: notes and tasks (SF-77)
      followUp: {notes: [{type: "comment", sub: "internal", stage: "verification", user: "Meera Iyer", text: "Top-up: confirm the term deposit lien with Treasury before approval.", daysAgo: 0}], tasks: [{action: "call", dueIn: 1, assignee: "Meera Iyer", remarks: "Treasury: lien on TD-0821-2290"}]},
      fin: { grossExpense: 156000, consideredIncome: 284000, consideredExpense: 168000 }
    },
    "11249": {
      // Bureau-only line (SF-115): a written-off hire purchase → knock-out P11 when the check is run
      bureau: [[{ lender: "Bajaj Finance Ltd", product: "hirePurchase", financed: 96000, instalment: 0, collateral: "unsecured", balance: 74000, overdue: 74000, dpd: 210, status: "writtenOff" }]],
      loan: { purpose: "other", depositTo: "", rateType: "fixed", startIn: 5 },
      docs: [{cust: 0, doc: "pan", number: "BFAPA0175A", file: "PAN-Lalitha.pdf"},{cust: 0, doc: "bankStatement", file: "ICICI-statement-3m.pdf"}],
      primary: { oldTin: "", dl: "", address: "Flat 3, Anna Salai, Chennai", alt: "", income: 116000,
        debts: [{ institution: "ICICI Bank", account: "4093-1120-7781", facility: "creditCard", status: "arrears", opened: "2024-05-20", dpd: 35, outstanding: 74000, classification: "substandard",
          unpaid: 80, instalment: 3800, limit: 80000, collateral: "unsecured", lastDate: "2026-09-28", lastAmount: 2400, overdue: 7600 }],
        employment: { nature: "Salaried", employer: "Vodafone Idea", joining: "2025-02-10", position: "Customer Service Officer" },
        family: [{ title: "mrs", name: "Sarita Naidu", relationship: "mother", dob: "1966-12-01", marital: "married", education: "secondary", occupation: "homemaker",
          livesWith: "yes", dependent: "yes", nationality: "indRes", ethnicity: "itaukei" }],
        banks: [{ accType: "savings", bank: "HDFC", branch: "MUM", account: "9800-310-662", disburse: "yes" }],
        // One reference only: References cannot be marked completed yet (OQ-82)
        refs: [{ type: "personal", relationship: "friend", name: "Anita Iyer", cc: "+91", contact: "9878830412", status: "pending", city: "Chennai", years: 5 }] },
      // Unsecured Personal Loan: payroll is required (MFL), but Vodafone Idea has no payroll MoU (OQ-84)
      repayment: { payer: 0, mode: "payroll", employer: "Vodafone Idea" },
      // Follow Up: notes and tasks (SF-77)
      followUp: {notes: [{type: "note", sub: "internal", stage: "preliminary", user: "Suresh Pillai", text: "Returned from Verification: payslips for the last 3 months are missing.", daysAgo: 1}], tasks: [{action: "documentPending", dueIn: -2, assignee: "Suresh Pillai", remarks: "Collect the last 3 payslips"},{action: "call", dueIn: 2, assignee: "Suresh Pillai", remarks: "Payroll deduction: Vodafone Idea has no MoU"}]},
      fin: { grossExpense: 58000, consideredIncome: 108000, consideredExpense: 64000 }
    },
    "11238": {
      // Insurance (SF-108): life cover on the loan (land needs no General cover); quotes compared
      insurance: { policies: [{ insType: "life", genType: "", coverage: "", company: "hdfcergo", policyNo: "LIC-77120", startIn: -10, year: "5",
          premiumFreq: "monthly", premium: 3000, sumInsured: 6000000, insAmount: 6000000, payMode: "upfront", payStatus: "received", interestNoted: "yes" }],
        quotes: [{ daysAgo: 12, selected: "hdfcergo", input: { insType: "life", year: "5", premiumFreq: "monthly", sumInsured: 6000000 } }] },
      // Step-Up (SF-101): level for 3 years, then +15% twice as the land is developed
      loan: { purpose: "purchase", rateType: "fixed", startIn: 5, repayType: "stepped",
        steps: [{ count: 36, pct: 0 }, { count: 36, pct: 15 }, { count: 48, pct: 15 }] },
      primary: { oldTin: "214785911002", dl: "MH01201600090144", score: 726, address: "Plot 88, Outer Ring Road, Bengaluru", alt: "+91 9876702211", income: 392000,
        debts: [{ institution: "ICICI Bank", account: "OD-0045521", facility: "overdraft", status: "open", opened: "2020-06-01", dpd: 0, outstanding: 248000, classification: "standard",
          unpaid: 0, instalment: 48000, limit: 400000, collateral: "fixedDeposit", freq: "quarterly", lastDate: "2026-10-01", lastAmount: 48000, overdue: 0 }],
        employment: { nature: "Self-Employed", employer: "Chand Farms", joining: "2001-05-01", position: "Owner" },
        family: [
          { title: "mrs", name: "Kamla Chand", relationship: "spouse", dob: "1980-09-14", marital: "married", education: "secondary", occupation: "business", position: "Farm Manager",
            livesWith: "yes", dependent: "no", nationality: "indRes" },
          { title: "mr", name: "Ravi Chand", relationship: "son", dob: "2004-01-22", marital: "single", education: "bachelors", occupation: "student",
            livesWith: "yes", dependent: "yes", nationality: "indRes", idType: "PAN", idNumber: "BTYPA1333N" }],
        banks: [{ accType: "savings", bank: "ICICI", branch: "HYD", account: "20091127", disburse: "yes" }],
        refs: [
          { type: "business", relationship: "businessAssociate", name: "Bengaluru Produce Market", cc: "+91", contact: "9876702300", status: "verified", city: "Bengaluru", years: 15 },
          { type: "personal", relationship: "friend", name: "Sanjay Bose", cc: "+91", contact: "9879254410", status: "verified", city: "Bengaluru", years: 18 }] },
      repayment: { payer: 0, mode: "directDebit", bank: "ICICI", branch: "HYD", accType: "savings", account: "20091127", mandate: "MND0003390",
        from: "2027-01-01", to: "2036-12-01", mandateStatus: "pending" },
      // Asset Details (SF-74…78)
      assets: [{type: "realEstate", subType: "land", owner: 0, charge: "mortgage", cover: "thisOnly", value: 8400000, coverage: 100, titleNo: "NL 4410", landType: "native", area: 43560, address: "Plot 88, Outer Ring Road", town: "BLR", mortgagor: "Vijay Chand", mortgagee: "MFL", valuer: "Knight Frank India", valDate: "2026-08-12", valAmount: 8400000}],
      fin: { grossExpense: 184000, consideredIncome: 360000, consideredExpense: 200000 }
    },
    "11226": {
      // Insurance (SF-108): vehicle cover expiring in 20 days, alert on
      insurance: { policies: [{ insType: "general", genType: "comprehensive", company: "bajaj", policyNo: "BAJ-MV-55102", asset: 0, startIn: -345, year: "1",
        premiumFreq: "annually", premium: 35960, discount: 0, payMode: "upfront", payStatus: "received" }] },
      charges: { paid: ["12", "31"] },
      loan: { purpose: "purchase", depositTo: "dealer", rateType: "fixed", startIn: -2 },
      docs: [{cust: 0, doc: "pan", number: "NHYPF8820Z", file: "PAN.pdf", verification: "verified", by: "Kavya Raj", daysAgo: 19},{cust: 0, doc: "dl", number: "MH01201600207114", expiresIn: -12, file: "Driving-licence.jpg", size: 120832, verification: "verified", by: "Kavya Raj", daysAgo: 19},{cust: 0, doc: "photo", file: "Photo.jpg", size: 81920, by: "Kavya Raj", daysAgo: 19},{cust: 0, doc: "payslips", file: "Payslips.pdf", verification: "verified", by: "Kavya Raj", daysAgo: 19},{cust: 0, doc: "bankStatement", file: "HDFC-statement.pdf", verification: "verified", by: "Kavya Raj", daysAgo: 19},{cust: 0, doc: "vehicleQuote", file: "Hilux-valuation-and-quote.pdf", verification: "verified", by: "Kavya Raj", daysAgo: 18},{cust: 0, doc: "offerLetter", file: "Signed-offer.pdf", verification: "verified", by: "Kavya Raj", daysAgo: 8},{cust: 0, doc: "loanAgreement", number: "LA-2026-11226", file: "Loan-agreement.pdf", verification: "verified", by: "Priya Lal", daysAgo: 4},{cust: 0, doc: "insurance", number: "POL-778120", expiresIn: 340, alertIn: -1, file: "Motor-insurance.pdf", verification: "verified", by: "Priya Lal", daysAgo: 4},{cust: 0, doc: "vehicleReg", number: "RTO-MH12-4471", file: "RTO-registration.pdf", verification: "verified", by: "Priya Lal", daysAgo: 3}],
      primary: { oldTin: "212726780946", dl: "MH01201600412778", score: 799, address: "7 Juhu Tara Road, Juhu, Mumbai", alt: "", income: 252000,
        employment: { nature: "Salaried", employer: "Central Board of Indirect Taxes & Customs", joining: "2011-09-19", position: "Customs Officer" },
        family: [
          { title: "mrs", name: "Ayesha Rafiq", relationship: "spouse", dob: "1988-03-30", marital: "married", education: "bachelors", occupation: "salaried", position: "Nurse",
            livesWith: "yes", dependent: "no", nationality: "indRes" }],
        banks: [{ accType: "savings", bank: "AXIS", branch: "AMD", account: "HF-10458823", disburse: "yes" }],
        refs: [
          { type: "official", relationship: "colleague", name: "Vikram Nayak", cc: "+91", contact: "9873243000", status: "verified", city: "Mumbai", years: 10 },
          { type: "personal", relationship: "friend", name: "Kavita Lele", cc: "+91", contact: "9879712845", status: "verified", city: "Mumbai", years: 7 }] },
      // PDC: 24 of 60 cheques collected so far (OQ-85)
      repayment: { payer: 0, mode: "pdc", bank: "AXIS", branch: "AMD", accType: "savings", account: "HF-10458823", micr: "088801104", count: 24,
        start: "2027-01-05", received: "2026-12-02", leafFrom: "100001" },
      // Asset Details (SF-74…78)
      assets: [{type: "vehicle", subType: "passenger", owner: 0, charge: "others", cover: "thisOnly", value: 2320000, coverage: 100, make: "Toyota", model: "Hilux Double Cab", year: 2023, chassis: "GUN126-3381047", engine: "1GD-2210457", regNo: "MH 04 CD 0880", colour: "Grey", fuel: "diesel", usage: "private", condition: "used", mileage: 28500, price: 2440000, dealer: "Toyota Kirloskar Dealer", ppsr: "CERSAI-2026-014471", valuer: "India Auto Valuers", valDate: "2026-11-18", valAmount: 2320000, remarks: "Coverage ratio below the Motor Vehicle minimum"}],
      fin: { grossExpense: 108000, consideredIncome: 240000, consideredExpense: 116000 }
    },
    "11219": {
      // Free-Format (SF-101): quarterly, larger repayments after the festive season
      loan: { purpose: "workingCapital", rateType: "fixed", startIn: 4, repayType: "freeFormat",
        freeLines: [[0, 400000], [3, 400000], [6, 800000], [9, 800000], [12, 400000], [15, 400000], [18, 800000], [21, 800000]] },
      primary: { score: 735, address: "Park Street, Kolkata", alt: "+91 9878812005", income: 3840000,
        business: { legalEntity: "Private Limited Company", sector: "Retail – Hardware", incorporated: "2008-03-11", size: "Small" },
        banks: [{ accType: "current", bank: "HDFC", branch: "CHE", account: "9800-118-030", disburse: "yes" }],
        refs: [{ type: "business", relationship: "businessAssociate", name: "Indus Hardware Distributors", cc: "+91", contact: "9873384120", status: "verified", city: "Mumbai", years: 12 }] },
      repayment: { payer: 0, mode: "directDebit", bank: "HDFC", branch: "CHE", accType: "current", account: "9800-118-030", mandate: "MND0002871",
        from: "2026-12-15", to: "2028-11-15", mandateStatus: "active" },
      // Asset Details (SF-74…78)
      assets: [{type: "guarantee", subType: "financial", owner: 0, charge: "others", cover: "thisOnly", value: 2400000, coverage: 100, bank: "HDFC", billRef: "BG-HDFC-2026-0412", created: "2026-10-01", expiry: "2027-09-30", amount: 2400000}],
      fin: { grossExpense: 2840000, consideredIncome: 3680000, consideredExpense: 2960000 }
    }
  };

  var LEGAL_ENTITY = { privateLtd: "Private Limited Company", publicLtd: "Public Limited Company", partnership: "Partnership", soleProprietor: "Sole Proprietor" };

  // Collateral implied by the sub product when none was captured
  var SECURED = {
    HL: { type: "Property", subType: "Residential House", cover: 1.3 },
    MVF: { type: "Vehicle", subType: "Passenger Vehicle", cover: 1.15 },
    LL: { type: "Land", subType: "Freehold Land", cover: 1.4 },
    EF: { type: "Equipment", subType: "Heavy Machinery", cover: 1.2 },
    LSD: { type: "Land", subType: "Sub-division Lots", cover: 1.5 }
  };

  function grade(score) {
    if (score === null || score === undefined) return "";
    return score >= 750 ? "A" : score >= 700 ? "B" : score >= 650 ? "C" : "D";
  }

  /**
   * Employment + income record of customer i (index in summary().applicants):
   * what was saved on the Employment / Income screens, else the demo data.
   * null = nothing captured yet (applications converted during the demo).
   * Needs js/pages/income-data.js (LOS_INCOME).
   */
  function capture(v, i) {
    var IC = window.LOS_INCOME;
    if (!IC) return null;
    var saved = IC.store.get(v.appId, i);
    if (saved) return saved;
    var d = DETAILS[v.appId], a = d && (i === 0 ? d.primary : (d.others || [])[i - 1]);
    return a && a.employment ? IC.seed(a) : null;
  }

  /**
   * Collateral record of the application (SF-74): saved, else the demo data;
   * null when nothing was captured or seeded (or asset-data.js is not loaded).
   */
  function assetRec(v) {
    var AS = window.LOS_ASSET;
    if (!AS) return null;
    var saved = AS.store.get(v.appId), d = DETAILS[v.appId];
    return saved || (d && d.assets ? AS.seed(d.assets) : null);
  }
  /** Collateral list of the application (Asset Details) */
  function assets(v) { var r = assetRec(v); return r ? r.assets : []; }

  /** Documents of the application (SF-79): saved, else the demo uploads. Needs doc-data.js. */
  function docs(v) {
    var DC = window.LOS_DOCS;
    if (!DC) return null;
    var d = DETAILS[v.appId];
    return DC.store.get(v.appId) || DC.seed(d && d.docs);
  }
  /** Checklist context: product, stage, customers, collateral types */
  function docContext(v) {
    var s = summary(v);
    var types = [];
    assets(v).forEach(function (a) { if (types.indexOf(a.type) < 0) types.push(a.type); });
    return { product: v.lead.product, subProduct: v.lead.subProduct, stage: v.stage.id, assetTypes: types,
      customers: s.applicants.map(function (a, i) { return { idx: i, role: a.role, category: a.category === "individual" ? "individual" : "corporate", name: a.name }; }) };
  }

  /** Insurance context (SF-103): sub product and collateral (coverage rules) */
  function insuranceContext(v) {
    return { subProduct: v.lead.subProduct, assets: assets(v), applicants: [{ name: v.name, role: "primary" }] };
  }
  /** Insurance record (SF-103): saved, else the demo policies / quotes. Needs insurance-data.js. */
  function insurance(v) {
    var I = window.LOS_INSURANCE;
    if (!I) return { policies: [], quotes: [] };
    var d = DETAILS[v.appId];
    return I.store.get(v.appId) || I.seed(d && d.insurance, insuranceContext(v));
  }
  /** Premium totals by mode for the terms (zeros without insurance-data.js) */
  function insuranceTotals(v) {
    var I = window.LOS_INSURANCE;
    return I ? I.totals(insurance(v).policies) : { count: 0, premium: 0, upfront: 0, deduct: 0, amortize: 0, upfrontPending: 0, recovery: 0, annual: 0 };
  }

  /* ------------------------------------------------ Offering (SF-117…122) */
  /** Deposit amount and Paid To from Loan Details (the lead's deposit before it is saved) */
  function depositOf(v) {
    var lr = loanDetails(v);
    return { amount: lr ? Number(lr.deposit) || 0 : Number(v.lead.deposit) || 0, paidTo: lr ? lr.depositTo || "" : "" };
  }
  /** Offer record: saved, else the demo values from the stage. Needs offer-data.js. */
  function offer(v) {
    var O = window.LOS_OFFER;
    if (!O) return null;
    var saved = O.store.get(v.appId);
    if (saved) return saved;
    var dep = depositOf(v), row = v.timeline.rows[3], d = row.start || new Date();
    var pad2 = function (n) { return String(n).padStart(2, "0"); };
    return O.seed({
      appId: v.appId, year: v.convertedAt.getFullYear(), past: v.stageIndex > 3, accepted: v.stageIndex === 3 && (v.lead.activity || 0) >= 1,
      date: d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()),
      deposit: dep.amount, depositTo: dep.paidTo, cif: v.cif ? v.cif.cif : "", account: v.loanAccount, email: v.lead.email || ""
    });
  }
  /** Deposit, charges and insurance payment statuses (Offer Details, the stage gate) */
  function offerPayments(v, rec) {
    var O = window.LOS_OFFER;
    if (!O) return { deposit: "na", charges: "na", insurance: "na" };
    var r = rec || offer(v), dep = depositOf(v), ch = charges(v, financeOf(v));
    return O.payments({ deposit: { amount: dep.amount, status: r.deposit.status }, charges: ch, insurance: insuranceTotals(v) });
  }

  /** Loan Details context (SF-84): lead amounts, scheme, primary's age, collateral */
  /* ---------------------------------------------- Policy Review (SF-109…116) */
  var PPY = { weekly: 52, fortnightly: 26, monthly: 12, quarterly: 4, halfYearly: 2, yearly: 1 };
  function dayIso(d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  /** End of Preliminary (when the seeded checks were run) */
  function prelimDay(v) { var r = v.timeline.rows[0]; return dayIso(r.end || new Date()); }
  function pastPreliminary(v) { return v.stageIndex > 0 || v.closed === "disbursed"; }

  /** The new instalment per month (the plan's frequency turned into months) */
  function monthlyInstalment(v) {
    var tm = terms(v);
    return Math.round((tm.emi || 0) * (PPY[tm.freq] || 12) / 12 * 100) / 100;
  }

  /** Mock bureau source (LOS_BUREAU.fetch): the customer's facilities + bureau-only lines */
  function bureauSource(v, i) {
    var s = summary(v), a = s.applicants[i] || s.applicants[0], d = DETAILS[v.appId] || {};
    return {
      score: typeof a.score === "number" ? a.score : 600 + (num(v.appId) * 37 + i * 11) % 180,
      ref: String(v.appId) + i, facilities: a.debt ? a.debt.facilities : [],
      extra: (d.bureau && d.bureau[i]) || [], enquiries: (num(v.appId) + i) % 4
    };
  }
  /** Credit Bureau Response (SF-115): saved, else fetched at the end of Preliminary */
  function bureau(v, i) {
    var B = window.LOS_BUREAU;
    if (!B) return null;
    i = i || 0;
    var saved = B.store.get(v.appId, i);
    if (saved) return saved;
    return pastPreliminary(v) ? B.fetch(bureauSource(v, i), prelimDay(v)) : B.empty();
  }

  /** Affordability source (SF-114): considered income, living expenses, open facilities */
  function affordSource(v, i) {
    var s = summary(v), a = s.applicants[i] || {}, IC = window.LOS_INCOME, DB = window.LOS_DEBT;
    var c = a.category === "individual" ? capture(v, i) : null;
    var emp = IC ? IC.INCOME_TYPES.filter(function (x) { return x.emp; }).map(function (x) { return x.code; }) : [];
    var salary = 0, other = 0, living = [];
    if (c && IC) {
      c.incomes.forEach(function (l) { var k = IC.considered(l.amount, l.pct); if (emp.indexOf(l.type) > -1) salary += k; else other += k; });
      IC.living(c.deductions).forEach(function (l) { living.push({ type: l.type, amount: IC.considered(l.amount, l.pct) }); });
    } else {
      salary = Number(a.consideredIncome !== undefined && a.consideredIncome !== null ? a.consideredIncome : a.income) || 0;
      if (i === 0 && s.livingExpense) living.push({ type: "household", amount: s.livingExpense });
    }
    var debts = (a.debt ? a.debt.facilities : []).map(function (f) {
      return { facility: f.facility, instalment: DB ? DB.monthly(f.instalment, f.freq) : Number(f.instalment) || 0, limit: Number(f.limit) || 0,
        own: DB ? DB.isLender(f.institution) : false, open: DB ? DB.isOpen(f.status) : true };
    });
    // The main applicant's form counts an individual co-applicant's income as the spouse's (BRD: husband / wife salary)
    var spouse = 0;
    if (i === 0) s.applicants.forEach(function (o, k) {
      if (k > 0 && o.role === "coApplicant" && o.category === "individual") spouse += Number(o.consideredIncome !== undefined && o.consideredIncome !== null ? o.consideredIncome : o.income) || 0;
    });
    return { salary: salary, spouseSalary: Math.round(spouse * 100) / 100, otherIncome: other, living: living, debts: debts };
  }
  /** Affordability record: saved, else pre-filled (checked at the end of Preliminary when past it) */
  function afford(v, i) {
    var F = window.LOS_AFFORD;
    if (!F) return null;
    i = i || 0;
    var saved = F.store.get(v.appId, i);
    if (saved) return saved;
    var rec = F.blank(F.prefill(affordSource(v, i)));
    if (pastPreliminary(v)) rec.checkedAt = prelimDay(v);
    return rec;
  }
  function affordResult(v, i) {
    var F = window.LOS_AFFORD, rec = afford(v, i);
    return F && rec ? F.calc(rec.lines, monthlyInstalment(v)) : null;
  }

  /** Facts for the policy rules and the scorecards (plain values; LOS_POLICY / LOS_SCORE) */
  function creditFacts(v) {
    var s = summary(v), l = v.lead, tm = terms(v), p = s.applicants[0], ind = l.category === "individual";
    var B = window.LOS_BUREAU, F = window.LOS_AFFORD, AS = window.LOS_ASSET, ID = window.LOS_ID, IC = window.LOS_INCOME;
    var aff = F && ind ? affordResult(v, 0) : null;
    var br = B ? bureau(v, 0) : null, bt = br ? B.totals(br) : null;
    var coll = s.collateral.reduce(function (n, c) { return n + (c.amount || 0); }, 0);
    var min = AS && AS.MIN_COVER[l.subProduct] ? AS.MIN_COVER[l.subProduct] / 100 : 0;
    var inc = s.consideredIncome !== null ? s.consideredIncome : s.totalIncome;
    var idr = aff ? aff.idr : inc ? (s.debtInstalments + monthlyInstalment(v)) / inc : null;
    var own = v.cif ? (LD.EXPOSURE[v.cif.cif] || []).reduce(function (n, f) { return n + (f.status === "disbursed" ? f.outstanding : 0); }, 0) : 0;
    var bt0 = String(l.businessType || "");
    return {
      category: l.category, subProduct: l.subProduct, nationality: l.nationality || "", source: l.source || "",
      entity: ind ? "individual" : /sole/i.test(bt0) ? "soleTrader" : /partner/i.test(bt0) ? "partnership" : /trust/i.test(bt0) ? "trust" : "company",
      age: ind && typeof p.age === "number" ? p.age : null,
      ageAtMaturity: ind && typeof p.age === "number" ? Math.floor(p.age + (tm.tenure || 0) / 12) : null,
      idr: idr, nws: aff ? aff.nws : null, serviceable: aff ? aff.serviceable : null,
      maxIdr: F ? F.region().maxIdr : null, minNws: F ? F.region().minNws : null,
      secured: coll > 0 && min > 0, coverage: tm.amount ? coll / tm.amount : null, minCover: min, ltv: coll ? tm.amount / coll : null,
      exposure: Math.round((own + tm.amount) * 100) / 100,
      yearsEmployed: ind && IC && p.employment && p.employment.joining ? IC.experience(p.employment.joining) : null,
      idExpired: !!ID && s.applicants.some(function (a) { return (a.ids || []).some(function (r) { return ID.status(r) === "expired"; }); }),
      blacklisted: !!(v.cif && v.cif.status === "Blacklisted"),
      bureauFetched: !!(br && br.fetchedAt), bureauScore: br && br.fetchedAt ? br.score : null,
      writtenOff: bt ? bt.writtenOff : 0, worstDpd: br && br.fetchedAt ? bt.worstDpd : null,
      existingCustomer: !!v.cif
    };
  }

  /** Scores (SF-111…113): saved, else generated at the end of Preliminary */
  var CORP_SAMPLE = { arrears: "current", over90: "no", limitReduction: "met", overdue15: "no", losses: "l1", creditors: "none", taxes: "no", relationship: "y3to6", experience: "y6to10", trend: "stable" };
  function score(v) {
    var S = window.LOS_SCORE;
    if (!S) return null;
    var saved = S.store.get(v.appId);
    if (saved) return saved;
    var rec = { card: null, risk: null, corp: null };
    if (!pastPreliminary(v)) return rec;
    var f = creditFacts(v), at = prelimDay(v), by = v.timeline.rows[0].allocatedTo || v.officer;
    if (v.lead.category === "individual") rec.card = Object.assign(S.card(f), { generatedAt: at, by: by });
    else {
      var s = summary(v), coll = s.collateral.reduce(function (n, c) { return n + (c.amount || 0); }, 0);
      var d = DETAILS[v.appId] || {};
      rec.corp = { answers: Object.assign({}, CORP_SAMPLE, d.corp || {}), securities: coll, exposure: f.exposure, savedAt: at, by: by };
    }
    rec.risk = Object.assign(S.risk(f), { generatedAt: at, by: by });
    return rec;
  }

  /** Policy Check and exceptions (SF-109, SF-110): saved, else run at the end of
   *  Preliminary with the failed rules deviated; decided at Credit Assessment
   *  (pending while the application is not past it) */
  function policy(v) {
    var P = window.LOS_POLICY;
    if (!P) return null;
    var saved = P.store.get(v.appId);
    if (saved) return saved;
    if (!pastPreliminary(v)) return P.blank();
    var d = (DETAILS[v.appId] || {}).policy || {}, at = prelimDay(v), by = v.timeline.rows[0].allocatedTo || v.officer;
    var decided = v.stageIndex > stageIndex("Credit Assessment") || v.closed === "disbursed";
    var rec = P.seed({ facts: creditFacts(v), at: at, by: by, custName: v.name, reasons: d.reasons, statuses: d.statuses,
      status: decided ? "approved" : "pending", approver: "John Mathew" });
    var sc = score(v);
    if (sc && sc.card) {
      P.raiseScore(rec, sc.card.rating, by, at, { custType: "primary", custName: v.name });
      if (decided) rec.exceptions.forEach(function (e) { if (e.source === "score" && P.isOpen(e)) P.decide(rec, e.id, "approved", "", "John Mathew", at); });
    }
    (d.manual || []).forEach(function (x) {
      P.addException(rec, Object.assign({ custType: "primary", custName: v.name }, x), by, at);
      var e = rec.exceptions[rec.exceptions.length - 1];
      if (x.status && x.status !== "pending") P.decide(rec, e.id, x.status, x.decisionRemarks || "", "John Mathew", at);
    });
    return rec;
  }

  function loanContext(v) {
    var l = v.lead, sub = LD.subProduct(l.product, l.subProduct);
    var AS = window.LOS_ASSET;
    return { amount: Number(l.amount) || 0, tenure: Number(l.tenure) || 0, deposit: Number(l.deposit) || 0,
      scheme: LD.scheme(l.product, l.subProduct, l.scheme), schemes: sub ? sub.schemes : [],
      category: l.category, dob: l.category === "individual" ? l.dob : "", assets: assets(v),
      secured: !!(AS && AS.MIN_COVER[l.subProduct]) };
  }
  /**
   * Does a section apply to the application? The Loan Details plan screens
   * apply only with their Repayment Type (SF-100): Step-Up & Step-Down with
   * "stepped", Free-Format with "freeFormat". Without loan-data.js they are
   * taken as not applying. Every other section applies.
   */
  var PLAN_SECTIONS = { "loan.stepUpDown": "stepped", "loan.freeFormat": "freeFormat" };
  function sectionApplies(v, id) {
    if (!PLAN_SECTIONS[id]) return true;
    var rec = v ? loanDetails(v) : null;
    return !!rec && rec.repayType === PLAN_SECTIONS[id];
  }

  /** Loan Details record: saved, else the demo data, else the defaults. Needs loan-data.js + loan-calc.js. */
  function loanDetails(v) {
    var LN = window.LOS_LOAN;
    if (!LN) return null;
    var d = DETAILS[v.appId];
    return LN.store.get(v.appId) || LN.seed(loanContext(v), d && d.loan);
  }

  /** Follow Up record (SF-77): saved, else the demo notes and tasks. Needs followup-data.js. */
  function followUp(v) {
    var F = window.LOS_FOLLOWUP;
    if (!F) return null;
    var d = DETAILS[v.appId], src = d && d.followUp;
    if (!src || !(src.notes || []).length) src = Object.assign({}, src, { notes: defaultNotes(v) });
    return F.store.get(v.appId) || F.seed(src);
  }

  // Demo notes for applications without their own (Notes Manager, Follow Up):
  // four notes over Preliminary → Verification → Credit Assessment → the current
  // stage (at Preliminary: sent back), one long enough to be cut after 3 lines
  function defaultNotes(v) {
    var who = v.officer || v.allocatedTo || "", now = (v.stage && v.stage.id) || STAGES[0].id;
    return [
      { type: "note", sub: "internal", stage: STAGES[0].id, user: who, daysAgo: 6,
        text: "Application received at the branch; KYC documents checked against the originals." },
      { type: "note", sub: "internal", stage: STAGES[2].id, user: who, daysAgo: 2,
        text: "Bureau report pulled; score within policy and income matched with the bank statements." },
      { type: "comment", sub: "external", stage: STAGES[1].id, user: who, daysAgo: 4,
        text: "Customer called to confirm the loan amount and tenure. They asked whether the processing fee can be " +
          "deducted from the disbursement instead of being paid upfront, and whether part-prepayment is allowed after " +
          "the first year without a penalty. Explained the current scheme terms and promised a written answer from " +
          "Credit. The customer will also send the last six months' bank statements and the latest salary slip by Friday." },
      { type: "comment", sub: "internal", stage: now, user: v.allocatedTo || who, daysAgo: 0,
        text: "Take passport details." }
    ];
  }

  /** LMS facilities of applicant i: the primary's CIF, else a CIF with the same TIN */
  function lmsFacilities(v, i, a) {
    var cif = i === 0 && v.cif ? v.cif : (a && a.newTin ? LD.CIFS.filter(function (c) { return c.idNumber === a.newTin; })[0] : null);
    return cif ? LD.EXPOSURE[cif.cif] || [] : [];
  }

  function summary(v) {
    var l = v.lead, d = DETAILS[v.appId] || {}, pd = d.primary || {};
    // Scores are generated from Credit Rating Scoresheet (end of Preliminary)
    var genScore = v.stageIndex > 0 || v.closed ? 650 + (num(v.appId) * 37) % 150 : null;
    // Applications converted during the demo have no income captured yet (Lead
    // Creation does not ask for it): sample figures sized to the requested loan,
    // so Credit Assessment can show a Debt Burden Ratio. Replace with the
    // Income / Debt screens of the Preliminary stage.
    if (!DETAILS[v.appId]) {
      var sc0 = LD.scheme(l.product, l.subProduct, l.scheme);
      var inst = emi(l.amount, sc0 ? sc0.rate : 15, l.tenure);
      var genIncome = Math.max(60000, Math.round(inst * (4 + (num(v.appId) % 7) / 10) / 4000) * 4000);
      pd = { income: genIncome };
      d = { primary: pd, fin: { grossExpense: Math.round(genIncome * .2 / 10) * 10, consideredIncome: genIncome, consideredExpense: Math.round(genIncome * .22 / 10) * 10 } };
    }

    var primary = {
      role: "primary",
      name: v.name,
      category: l.category,
      newTin: l.tin || (l.idType === "PAN" ? l.idNumber : ""),
      oldTin: pd.oldTin || "",
      dl: pd.dl || (l.idType === "DL" ? l.idNumber : ""),
      dob: l.category === "individual" ? l.dob : "",
      gender: l.category === "individual" ? l.gender : "",
      score: pd.score !== undefined ? pd.score : genScore,
      employment: pd.employment || null,
      business: pd.business || (l.category !== "individual" ? { legalEntity: LEGAL_ENTITY[l.businessType] || "", sector: "", incorporated: l.regDate || "", size: "" } : null),
      address: pd.address || "",
      mobile: v.mobileFull,
      alt: pd.alt || (l.altMobile ? (l.altCc || "") + " " + l.altMobile : ""),
      email: l.email || "",
      income: pd.income !== undefined ? pd.income : null
    };
    var applicants = [primary].concat((d.others || []).map(function (o) { return Object.assign({}, o); }));
    applicants.forEach(function (a) { a.age = age(a.dob); });

    // Identification captured on the Preliminary screens (SF-29…33): saved
    // records, else the lead's ID and the demo data. The KYC numbers follow
    // what was captured.
    var ID = window.LOS_ID;
    if (ID) applicants.forEach(function (a, i) {
      var src = i === 0 ? pd : (d.others || [])[i - 1] || {};
      var rec = ID.store.get(v.appId, i) || ID.seed(a, { lead: i === 0 ? { type: l.idType, number: l.idNumber } : null, dlExpiresIn: src.dlExpiresIn });
      var num = function (type) { var r = rec.ids.filter(function (x) { return x.type === type; })[0]; return r ? r.number : ""; };
      a.ids = rec.ids;
      a.newTin = num("PAN");
      a.oldTin = num("AADHAAR");
      a.dl = num("DL");
      a.idAlerts = ID.alerts(rec.ids);
    });

    // Address & contact captured on Address Details (SF-36…40): the mailing
    // address and the contact block replace the lead / demo values
    var AD = window.LOS_ADDRESS;
    if (AD) applicants.forEach(function (a, i) {
      var rec = AD.store.get(v.appId, i) || AD.seed(a), c = rec.contact;
      var phone = function (cc, n) { return n ? ((cc || "") + " " + n).trim() : ""; };
      a.addresses = rec.addresses;
      a.contact = c;
      a.address = AD.format(AD.mailing(rec.addresses));
      a.mobile = phone(c.mobileCc, c.mobile);
      a.alt = phone(c.altCc, c.alt);
      a.email = c.email || "";
    });

    // Debt (Existing Loan Details, SF-43…45): saved record, else the
    // customer's LMS facilities and the demo facilities at other lenders.
    // Open facilities give the monthly debt instalments used by the DBR.
    var DB = window.LOS_DEBT, debtInst = 0, debtOut = 0;
    if (DB) applicants.forEach(function (a, i) {
      var src = i === 0 ? pd : (d.others || [])[i - 1] || {};
      var rec = DB.store.get(v.appId, i) || DB.seed({ lms: lmsFacilities(v, i, a), others: src.debts || [] });
      var tt = DB.totals(rec.facilities);
      a.debt = { remarks: rec.remarks || "", facilities: rec.facilities, totals: tt };
      debtInst += tt.instalments;
      debtOut += tt.outstanding;
    });
    debtInst = Math.round(debtInst * 100) / 100;
    debtOut = Math.round(debtOut * 100) / 100;

    // Additional Info (Family + Bank Details, SF-69, SF-70) and References
    // (SF-71): saved records, else the demo data
    var EX = window.LOS_EXTRA;
    if (EX) applicants.forEach(function (a, i) {
      var src = i === 0 ? pd : (d.others || [])[i - 1] || {};
      a.info = EX.store.get(v.appId, "info." + i) || EX.seedInfo(src);
      a.refs = (EX.store.get(v.appId, "refs." + i) || EX.seedRefs(src)).refs;
    });
    // Repayment Mode (SF-68): one per application
    var repayment = EX ? EX.store.get(v.appId, "repayment") || EX.seedRepayment(d.repayment) : null;

    // Employment / Income / Living Expenses captured on the Preliminary
    // screens (SF-24…28, SF-41…42) replace the demo figures: income = gross
    // of the income lines; expenses = living expenses + payroll deductions +
    // debt instalments (the DBR counts the debt only, OQ-60).
    var IC = window.LOS_INCOME, caps = applicants.map(function (a, i) { return a.category === "individual" ? capture(v, i) : null; });
    var dedGross = 0, dedCons = 0;
    caps.forEach(function (c, i) {
      if (!c) return;
      var a = applicants[i], e = c.employment, tot = IC.totals(c.incomes), dt = IC.totals(c.deductions);
      a.income = tot.gross;
      a.consideredIncome = tot.considered;
      a.employment = e.nature ? { nature: IC.NATURE_LABEL[e.nature] || "", natureCode: e.nature, employer: e.employer, joining: e.doj, position: e.position } : null;
      dedGross += dt.gross;
      dedCons += dt.considered;
    });
    var captured = caps.some(Boolean);
    var living = captured ? { gross: dedGross, considered: dedCons } :
      { gross: d.fin && d.fin.grossExpense !== undefined ? d.fin.grossExpense : null, considered: d.fin && d.fin.consideredExpense !== undefined ? d.fin.consideredExpense : null };

    var scores = applicants.map(function (a) { return a.score; }).filter(function (s) { return typeof s === "number"; });
    var incomes = applicants.map(function (a) { return a.income; }).filter(function (n) { return typeof n === "number"; });
    var fin = Object.assign({}, d.fin);
    if (captured) {
      fin.consideredIncome = applicants.reduce(function (s, a) {
        return s + (typeof a.consideredIncome === "number" ? a.consideredIncome : Number(a.income) || 0);
      }, 0);
    }
    if (living.gross !== null) fin.grossExpense = Math.round((living.gross + debtInst) * 100) / 100;
    if (living.considered !== null) fin.consideredExpense = Math.round((living.considered + debtInst) * 100) / 100;
    var totalIncome = incomes.length ? incomes.reduce(function (a, b) { return a + b; }, 0) : null;

    // Asset Details (SF-75): captured / seeded collateral, else the estimate below
    var ar = assetRec(v);
    var collateral = ar ? window.LOS_ASSET.toSummary(ar.assets) : d.collateral;
    if (!collateral) {
      var sec = SECURED[l.subProduct];
      collateral = sec ? [{ type: sec.type, subType: sec.subType, amount: Math.round(l.amount * sec.cover), lien: Math.round(10000 / sec.cover) / 100 }] : [];
    }

    return {
      applicants: applicants,
      // "Total Score" = average of the applicants' scores (assumption — BRD has no formula)
      totalScore: scores.length ? Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length) : null,
      grade: grade(primary.score),
      totalIncome: totalIncome,
      grossExpense: fin.grossExpense !== undefined ? fin.grossExpense : null,
      netIncome: primary.income !== null && fin.grossExpense !== undefined ? primary.income - fin.grossExpense : null,
      consideredIncome: fin.consideredIncome !== undefined ? fin.consideredIncome : null,
      consideredExpense: fin.consideredExpense !== undefined ? fin.consideredExpense : null,
      livingExpense: living.considered,          // living expenses + payroll deductions (considered)
      debtInstalments: debtInst,                 // monthly instalments of open facilities
      debtOutstanding: debtOut,                  // Total Debt Deductions (outstanding)
      repayment: repayment,                      // Repayment Mode record (LOS_EXTRA), null without extra-data.js
      collateral: collateral
    };
  }

  /* ---------------------------------------------------------- Customer 360 */
  var CIF_META = {
    "31824": { since: "2012-04-18", segment: "Retail", nationality: "Indian" },
    "61037": { since: "2023-02-01", segment: "Retail", nationality: "Indian" },
    "78333": { since: "2017-09-12", segment: "Retail", nationality: "Australian" },
    "40219": { since: "2021-06-30", segment: "Retail", nationality: "Indian" },
    "52207": { since: "2024-03-12", segment: "Retail", nationality: "Indian" },
    "44890": { since: "2009-08-03", segment: "Retail", nationality: "Indian" },
    "00125": { since: "2016-09-20", segment: "Retail", nationality: "Indian" }
  };

  var DEPOSITS = {
    "31824": [
      { acc: "SA-0031824-01", type: "savings", opened: "2012-04-18", balance: 738008, rate: 1.5, maturity: "", status: "active" },
      { acc: "TD-0031824-07", type: "term", opened: "2026-01-10", balance: 2000000, rate: 4.25, maturity: "2027-01-10", status: "active" }
    ],
    "61037": [{ acc: "SA-0061037-01", type: "savings", opened: "2023-02-01", balance: 92422, rate: 1.5, maturity: "", status: "active" }],
    "78333": [{ acc: "SA-0078333-01", type: "savings", opened: "2017-09-12", balance: 496, rate: 1.5, maturity: "", status: "frozen" }],
    "40219": [{ acc: "SA-0040219-01", type: "savings", opened: "2021-06-30", balance: 244800, rate: 1.5, maturity: "", status: "active" }],
    "52207": [{ acc: "SA-0052207-01", type: "savings", opened: "2024-03-12", balance: 136432, rate: 1.5, maturity: "", status: "active" }],
    "44890": [{ acc: "TD-0044890-03", type: "term", opened: "2025-08-01", balance: 1600000, rate: 4, maturity: "2027-08-01", status: "active" }]
  };

  //   relation: guarantor | coApplicant | director | spouse
  var CIF_PARTIES = {
    "31824": [{ name: "Noor Abdulrahman", tin: "EEKPP1079G", relation: "spouse", mobile: "+91 9836607943", nationality: "Indian" }],
    "78333": [{ name: "Taylor Holdings Ltd", tin: "RGCPS1877V", relation: "director", mobile: "+91 9873320011", nationality: "Indian" }]
  };

  var SECURED_BY_NAME = {
    "Home Loan": SECURED.HL, "Motor Vehicle Finance": SECURED.MVF, "Land Loan": SECURED.LL,
    "Equipment Finance": SECURED.EF, "Land Sub-division": SECURED.LSD
  };

  /** Customers for the Customer 360 picker: LMS customers + new-to-MFL applicants */
  function customers() {
    var out = LD.CIFS.map(function (c) { return { key: "C:" + c.cif, label: c.name + " · " + c.cif }; });
    all().forEach(function (v) {
      if (!v.cif) out.push({ key: "A:" + v.appId, label: v.name.toUpperCase() + " · APP " + v.appId });
    });
    return out;
  }

  /** Key for an application's customer: its CIF when it is an existing customer */
  function customerKey(v) { return v.cif ? "C:" + v.cif.cif : "A:" + v.appId; }

  function sameCustomer(l, tin, mobile) {
    return (tin && idKey(LD.leadTin(l)) === tin) || (mobile && digits(l.mobile) === mobile);
  }

  function dpd(f) { return f.overdue > 0 ? Math.min(180, Math.round(f.overdue / 4000)) : 0; }

  // Last 12 months, oldest first: paid | late | missed (from DPD / write-off)
  function repayments(f) {
    var cells = [], n = 12, d = dpd(f), bad = f.stage === "Written Off" ? 8 : d ? Math.ceil(d / 30) : 0;
    for (var i = 0; i < n; i++) {
      var fromEnd = n - 1 - i;
      cells.push(fromEnd < bad ? (f.stage === "Written Off" || (d > 30 && fromEnd === 0) ? "missed" : "late") : "paid");
    }
    return cells;
  }

  function c360(key) {
    var m = /^([CA]):(.+)$/.exec(String(key || ""));
    if (!m) return null;
    var cif = null, v = null;
    if (m[1] === "C") cif = LD.CIFS.filter(function (c) { return c.cif === m[2]; })[0];
    else { v = get(m[2]); if (v && v.cif) cif = v.cif; }
    if (!cif && !v) return null;

    var meta = cif ? CIF_META[cif.cif] || {} : {};
    var profile = cif ? {
      code: cif.cif, name: cif.name, category: "individual", tin: cif.fill.tin, idType: cif.idType, idNumber: cif.idNumber,
      mobile: ((cif.mobileCc || "") + " " + (cif.mobile || "")).trim(), email: cif.email, branch: LD.branchName(cif.branch),
      status: cif.status === "Blacklisted" ? "blacklisted" : "active", risk: cif.fill.risk, since: meta.since || "",
      segment: meta.segment || "Retail", nationality: meta.nationality || "", gender: cif.fill.gender, dob: cif.fill.dob, existing: true
    } : {
      code: "", name: v.name.toUpperCase(), category: v.category, tin: LD.leadTin(v.lead), idType: v.lead.idType, idNumber: v.lead.idNumber,
      mobile: v.mobileFull, email: v.lead.email, branch: v.branchName, status: "prospect", risk: v.lead.risk, since: "",
      segment: v.category === "individual" ? "Retail" : "Corporate", nationality: v.lead.nationality === "indRes" ? "Indian" : "",
      gender: v.lead.gender, dob: v.lead.dob, existing: false
    };

    // LMS facilities + LOS applications for the same customer (TIN / mobile)
    var facilities = (cif ? LD.EXPOSURE[cif.cif] || [] : []).map(function (f) {
      return Object.assign({}, f, { origin: "LMS", dpd: dpd(f) });
    });
    var tin = idKey(profile.tin), mob = digits(cif ? cif.mobile : v.lead.mobile);
    var apps = all().filter(function (a) { return (v && a.appId === v.appId) || sameCustomer(a.lead, tin, mob); });
    apps.forEach(function (a) {
      // Disbursed in the demo → an active facility; declined → rejected
      var tm = terms(a), paid = a.closed === "disbursed";
      facilities.push({ ref: paid && a.loanAccount ? a.loanAccount : "APP-" + a.appId, appId: a.appId, product: a.productName, subProduct: a.subProductName,
        sanctioned: tm.amount, disbursed: paid ? tm.amount : 0, outstanding: paid ? tm.amount : 0, overdue: 0, dpd: 0,
        status: paid ? "disbursed" : a.closed === "declined" ? "rejected" : "inProcess",
        stage: paid ? "Active" : a.closed === "declined" ? "Declined" : a.stage.name, stageId: a.closed ? "" : a.stage.id, origin: "LOS" });
    });

    // Repayment history only for LMS loans (a loan disbursed in the demo has no instalments yet)
    var history = facilities.filter(function (f) { return f.status === "disbursed" && f.origin === "LMS"; })
      .map(function (f) { return { ref: f.ref, subProduct: f.subProduct, cells: repayments(f) }; });

    var collateral = [];
    facilities.forEach(function (f) {
      if (f.status !== "disbursed" && f.status !== "inProcess") return;
      if (f.appId) {
        summary(get(f.appId)).collateral.forEach(function (c) {
          collateral.push({ ref: f.ref, type: c.type, subType: c.subType, typeCode: c.typeCode, subTypeCode: c.subTypeCode, value: c.amount, lien: c.lien, status: f.status === "disbursed" ? "charged" : "proposed" });
        });
        return;
      }
      var sec = SECURED_BY_NAME[f.subProduct];
      if (sec) collateral.push({ ref: f.ref, type: sec.type, subType: sec.subType, value: Math.round(f.sanctioned * sec.cover), lien: Math.round(10000 / sec.cover) / 100, status: "charged" });
    });

    var parties = (cif ? CIF_PARTIES[cif.cif] || [] : []).slice();
    apps.forEach(function (a) {
      summary(a).applicants.slice(1).forEach(function (p) {
        parties.push({ name: p.name, tin: p.newTin, relation: p.role, mobile: p.mobile, nationality: p.category === "individual" ? "Indian" : "", appId: a.appId });
      });
    });

    function sum(k) { return facilities.reduce(function (s, f) { return s + (f.status === "disbursed" ? f[k] || 0 : 0); }, 0); }

    return {
      profile: profile,
      facilities: facilities,
      deposits: cif ? (DEPOSITS[cif.cif] || []).slice() : [],
      history: history,
      collateral: collateral,
      parties: parties,
      totals: {
        active: facilities.filter(function (f) { return f.status === "disbursed"; }).length,
        inProcess: facilities.filter(function (f) { return f.status === "inProcess"; }).length,
        sanctioned: sum("sanctioned"),
        outstanding: sum("outstanding"),
        overdue: sum("overdue"),
        deposits: (cif ? DEPOSITS[cif.cif] || [] : []).reduce(function (s, d) { return s + d.balance; }, 0)
      }
    };
  }

  /* ------------------------------------------------------ Group Exposure */
  // BRD §21.2: total exposure of the borrower group: the applicant, the other
  // parties on this application (joint applicants, guarantors) and related
  // parties held in LMS (spouse, director …).
  //   kind: direct (LMS / LOS facility) | joint (joint borrower on this
  //         application) | guarantee (contingent: guarantor on this application)
  //   rows: { party, relation, kind, ref, appId, product, sanctioned, outstanding, overdue, status }
  function cifByTin(tin) {
    tin = idKey(tin);
    return tin ? LD.CIFS.filter(function (c) { return idKey(c.fill.tin) === tin || (c.idType === "PAN" && idKey(c.idNumber) === tin); })[0] || null : null;
  }

  function groupExposure(v) {
    var rows = [], parties = [], tm = terms(v), self = c360(customerKey(v));
    var appStatus = v.closed === "disbursed" ? "disbursed" : v.closed === "declined" ? "rejected" : "inProcess";

    parties.push({ name: v.name, relation: "borrower" });
    self.facilities.forEach(function (f) {
      rows.push({ party: v.name, relation: "borrower", kind: "direct", ref: f.ref, appId: f.appId || "", product: f.subProduct,
        sanctioned: f.sanctioned, outstanding: f.outstanding, overdue: f.overdue, status: f.status });
    });

    summary(v).applicants.slice(1).forEach(function (p) {
      parties.push({ name: p.name, relation: p.role });
      rows.push({ party: p.name, relation: p.role, kind: p.role === "guarantor" ? "guarantee" : "joint", ref: "APP-" + v.appId, appId: v.appId,
        product: v.subProductName, sanctioned: tm.amount, outstanding: v.closed === "disbursed" ? tm.amount : 0, overdue: 0, status: appStatus });
      var cif = cifByTin(p.newTin);
      (cif ? LD.EXPOSURE[cif.cif] || [] : []).forEach(function (f) {
        rows.push({ party: p.name, relation: p.role, kind: "direct", ref: f.ref, appId: "", product: f.subProduct,
          sanctioned: f.sanctioned, outstanding: f.outstanding, overdue: f.overdue, status: f.status });
      });
    });

    (v.cif ? CIF_PARTIES[v.cif.cif] || [] : []).forEach(function (p) {
      parties.push({ name: p.name, relation: p.relation });
      var cif = cifByTin(p.tin);
      (cif ? LD.EXPOSURE[cif.cif] || [] : []).forEach(function (f) {
        rows.push({ party: p.name, relation: p.relation, kind: "direct", ref: f.ref, appId: "", product: f.subProduct,
          sanctioned: f.sanctioned, outstanding: f.outstanding, overdue: f.overdue, status: f.status });
      });
    });

    function total(fn) { return rows.reduce(function (s, r) { return s + (fn(r) || 0); }, 0); }
    return {
      parties: parties,
      rows: rows,
      totals: {
        // Funded exposure: outstanding on active direct facilities (a joint loan counted once, on the borrower)
        outstanding: total(function (r) { return r.kind === "direct" && r.status === "disbursed" ? r.outstanding : 0; }),
        overdue: total(function (r) { return r.kind === "direct" ? r.overdue : 0; }),
        pipeline: total(function (r) { return r.kind === "direct" && r.status === "inProcess" ? r.sanctioned : 0; }),
        contingent: total(function (r) { return r.kind === "guarantee" && r.status !== "rejected" ? r.sanctioned : 0; })
      }
    };
  }

  /* ------------------------------------------------------- Link Analysis */
  // BRD §21.4: other customers and records connected to this applicant by a
  // shared identifier (TIN, mobile, email), address or employer, or as a party
  // (joint applicant / guarantor) on an application.
  //   rows: { type: lead | application | customer | party, ref, appId, leadId, name, links: [key], status }
  function linkAnalysis(v) {
    var l = v.lead, s = summary(v), p = s.applicants[0];
    var me = {
      tin: idKey(LD.leadTin(l)), mobile: digits(l.mobile), email: String(l.email || "").toLowerCase(),
      address: String(p.address || "").toLowerCase(), employer: String((p.employment || {}).employer || "").toLowerCase()
    };
    var nameLc = v.name.toLowerCase();
    var rows = [];

    function compare(o) {
      var k = [];
      if (me.tin && o.tin && idKey(o.tin) === me.tin) k.push("tin");
      if (me.mobile && o.mobile && digits(o.mobile) === me.mobile) k.push("mobile");
      if (me.email && o.email && String(o.email).toLowerCase() === me.email) k.push("email");
      if (me.address && o.address && String(o.address).toLowerCase() === me.address) k.push("address");
      if (me.employer && o.employer && String(o.employer).toLowerCase() === me.employer) k.push("employer");
      return k;
    }

    // Parties on this application
    s.applicants.slice(1).forEach(function (a) {
      rows.push({ type: "party", ref: "APP-" + v.appId, appId: v.appId, name: a.name, links: [a.role].concat(compare({ address: a.address, employer: (a.employment || {}).employer })), status: "" });
    });

    // Other leads and applications
    LD.store.all().forEach(function (o) {
      if (o.id === l.id) return;
      var ov = o.status === "converted" ? get(o.appId) : null;
      var op = ov ? summary(ov) : null;
      var k = compare({ tin: LD.leadTin(o), mobile: o.mobile, email: o.email,
        address: op ? op.applicants[0].address : "", employer: op && op.applicants[0].employment ? op.applicants[0].employment.employer : "" });
      // This applicant named as a party on another application
      if (op && op.applicants.slice(1).some(function (a) { return a.name.toLowerCase() === nameLc; })) k.push("partyElsewhere");
      if (!k.length) return;
      rows.push({
        type: ov ? "application" : "lead", ref: ov ? "APP-" + o.appId : "LEAD-" + o.id, appId: ov ? ov.appId : "", leadId: ov ? "" : o.id,
        name: LD.leadName(o), links: k,
        status: ov ? (ov.closed || ov.stage.id) : o.status
      });
    });

    // LMS customers
    LD.CIFS.forEach(function (c) {
      var k = compare({ tin: c.fill.tin || (c.idType === "PAN" ? c.idNumber : ""), mobile: c.mobile, email: c.email });
      if (!k.length) return;
      rows.push({ type: "customer", ref: "CIF " + c.cif, cif: c.cif, name: c.name, links: k, status: c.status === "Blacklisted" ? "blacklisted" : "active" });
    });
    return rows;
  }

  /* ------------------------------------------------------ Customer photo */
  // Demo: individuals show a sample photo by gender (assets/images/users/);
  // companies and applicants without a gender show initials / the person icon.
  var DEMO_PHOTOS = { male: "ahmad.jpg", female: "user1.jpg" };
  /** Applicant ({ category, gender }) → sample photo path from views/ ("" = none) */
  function photo(a) {
    var file = a && a.category === "individual" && DEMO_PHOTOS[a.gender];
    return file ? "../assets/images/users/" + file : "";
  }

  /* ------------------------------------------------ Application header */
  /** Config for the shared application summary bar (js/components/application.js).
   *  Per stage, for the chevron pipeline (times in ms, formatted by the component):
   *    complete  done (finish date, region format), took (time spent)
   *    active    used (time so far), tat (stage TAT), over (past the TAT), declined
   *    returned  done (date the later stage sent it back)
   *  owner: user the current stage is allocated to ("" once the application is closed)
   *  photo: primary applicant photo ("" = person icon)
   *  stages[i].detail: the stage detail card under the pipeline (stageDetail) */
  function shellConfig(v) {
    return {
      appNo: v.appId,
      customer: v.name,
      photo: photo(summary(v).applicants[0]),
      product: v.subProductName,
      pct: v.pct,
      amount: fmt.number(Number(v.lead.amount || 0)),
      eta: fmt.date(v.eta),
      owner: v.open ? v.allocatedTo : "",
      stages: STAGES.map(function (s, i) {
        var done = i < v.stageIndex || (i === v.stageIndex && v.closed === "disbursed");
        var row = v.timeline.rows[i];
        var state = done ? "complete" : i === v.stageIndex ? "active" : row.status === "return" ? "returned" : "pending";
        var out = { key: "appStage." + s.id, icon: s.icon, state: state };
        if (state === "complete" && row.end) { out.done = fmt.date(row.end); out.took = row.elapsed; }
        if (state === "returned") out.done = fmt.date(row.end);   // later stage that sent it back
        if (state === "active") {
          out.used = row.elapsed; out.tat = s.tat * H; out.over = row.beyond;
          if (v.closed === "declined") out.declined = true;
        }
        out.detail = stageDetail(v, i, state);
        return out;
      })
    };
  }

  /**
   * Stage detail card (summary bar, data-los-stage-detail). Plain function.
   *   start     start date ("" before the stage starts)
   *   day, days day of the stage so far / stage TAT, in whole days (current stage);
   *             days only on the others
   *   owner     user the stage is (or was, or will be) allocated to; role: locale key
   *   next      locale key of the next stage ("" on the last)
   *   acts      [{ key, state: done | active | pending }] the stage's processing steps
   *   pct       share of the stage done (current stage: stageProgress)
   *   date      dateKind done (finished) | due (start + TAT) | expected (estimate for a
   *             later stage) | returned (sent back on) | declined (closed on) | "" (none)
   */
  function stageDetail(v, i, state) {
    var s = STAGES[i], row = v.timeline.rows[i], l = v.lead, DAY = 24 * H, now = Date.now();
    var acts = s.activities.map(function (a, k) {
      var st = state === "complete" ? "done"
        : state === "active" ? (k < (l.activity || 0) ? "done" : k === Math.min(l.activity || 0, s.activities.length - 1) ? "active" : "pending")
        : "pending";
      return { key: "appAct." + a, state: st };
    });
    var d = {
      start: row.start ? fmt.date(row.start) : "",
      days: Math.max(1, Math.ceil(s.tat * H / DAY)),
      owner: row.allocatedTo || poolUser(l, i),
      role: "role." + s.role,
      next: STAGES[i + 1] ? "appStage." + STAGES[i + 1].id : "",
      acts: acts,
      pct: state === "complete" ? 100 : state === "active" ? Math.round(Math.min(1, l.stageProgress || 0) * 100) : 0,
      date: "", dateKind: ""
    };
    if (state === "complete") { d.date = fmt.date(row.end); d.dateKind = "done"; }
    else if (state === "returned") { d.date = fmt.date(row.end); d.dateKind = "returned"; }
    else if (state === "active") {
      d.day = Math.max(1, Math.ceil(row.elapsed / DAY));
      if (v.closed === "declined") { d.date = fmt.date(row.end); d.dateKind = "declined"; }
      else { d.date = fmt.date(new Date(row.start.getTime() + s.tat * H)); d.dateKind = "due"; }
    } else if (!v.closed) {
      // Later stage: after the current one is due (or now, once past it) plus each TAT up to it
      var cur = v.timeline.rows[v.stageIndex], t = Math.max(now, cur.start.getTime() + STAGES[v.stageIndex].tat * H);
      for (var k = v.stageIndex + 1; k <= i; k++) t += STAGES[k].tat * H;
      d.date = fmt.date(new Date(t)); d.dateKind = "expected";
    }
    return d;
  }

  /* --------------------------------------- Workflow history (View Workflow) */
  /**
   * Processing-stage rows for the View Workflow modal (application.js), oldest
   * first. Plain function: view → rows
   *   { no, stage: stage id | "lead", activity, status, role, staff, start, end, elapsed }
   *   status   completed | inProgress | return | declined
   *   end      null while the step is open; elapsed runs to `now`
   * The first row is the lead conversion (lead created → application). A stage's
   * time is shared evenly between its processing stages; the current stage lists
   * its finished steps and the open one (steps not started are not listed). A
   * stage that sent the application back shows one Return row.
   * Replace with the workflow service (stage / task history).
   */
  function workflowRows(v, now) {
    now = now || new Date();
    var l = v.lead, conv = v.timeline.convertedAt;
    var created = l.createdOn ? new Date(String(l.createdOn).slice(0, 10) + "T09:00:00") : null;
    if (!created || isNaN(created.getTime()) || created > conv) created = conv;
    var out = [{ stage: "lead", activity: "leadConversion", status: "completed", role: "lendingOfficer",
      staff: l.createdBy || l.officer || "", start: created, end: conv }];

    v.timeline.rows.forEach(function (r) {
      if (!r.start) return;
      var acts = r.stage.activities, last = acts.length - 1;
      if (r.status === "inProgress" || r.status === "declined") last = Math.min(l.activity || 0, last);
      if (r.status === "return") last = 0;
      var t0 = r.start.getTime(), span = ((r.end || now) - t0) / (last + 1);
      for (var a = 0; a <= last; a++) {
        var final = a === last;
        var status = !final || r.status === "completed" ? "completed" : r.status;
        out.push({
          stage: r.stage.id, activity: acts[a], status: status,
          role: stepRole(r.stage, r.stage.checker && a === 1 ? "checker" : ""),
          staff: r.allocatedTo || "",
          start: new Date(t0 + span * a),
          end: final ? r.end : new Date(t0 + span * (a + 1))
        });
      }
    });

    return out.sort(function (x, y) { return x.start - y.start; }).map(function (row, i) {
      row.no = i + 1;
      row.elapsed = Math.max(0, (row.end || now) - row.start);
      return row;
    });
  }

  /* ---------------------------------------------------------- Formatting */
  function pad(n) { return String(n).padStart(2, "0"); }
  // Region-pack formats (LOS_REGION, SF-128): India DD-MM-YYYY, 12-hour AM/PM,
  // lakh / crore grouping. Without the pack (unit tests) en-IN is used.
  function RF() { return window.LOS_REGION && window.LOS_REGION.fmt; }
  var fmt = {
    /** Date | "yyyy-mm-dd" → DD-MM-YYYY ("" when empty) */
    date: function (d) {
      if (!d) return "";
      if (RF()) return RF().date(d);
      if (typeof d === "string") { var p = d.split("-"); return p.length === 3 ? p[2].slice(0, 2) + "-" + p[1] + "-" + p[0] : d; }
      return pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + d.getFullYear();
    },
    dateTime: function (d) { return !d ? "" : RF() ? RF().dateTime(d) : fmt.date(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); },
    number: function (n) { return RF() ? RF().number(n) : Number(n).toLocaleString("en-IN"); },
    money: function (n) {
      if (n === null || n === undefined || n === "") return "";
      return RF() ? RF().money(n) : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    /** Milliseconds → "2d 4h" / "5h 12m" (units from the locale) */
    dur: function (ms) {
      var t = window.LOS && window.LOS.I18n ? function (k) { return window.LOS.I18n.t(k); } : function (k) { return k; };
      var mins = Math.max(0, Math.round(ms / 6e4)), h = Math.floor(mins / 60), d = Math.floor(h / 24);
      return (d ? t("app.dur.dh").replace("{d}", d).replace("{h}", h % 24) : t("app.dur.hm").replace("{h}", h).replace("{m}", mins % 60));
    }
  };

  window.LOS_APP = {
    STAGES: STAGES, H: H, fmt: fmt, SLA_AT_RISK: SLA_AT_RISK, slaState: slaState,
    all: all, get: get, view: view, workflowRows: workflowRows,
    currentId: currentId, remember: remember,
    summary: summary, capture: capture, customers: customers, customerKey: customerKey, c360: c360,
    shellConfig: shellConfig, stageDetail: stageDetail, photo: photo, stageIndex: stageIndex, stageHref: stageHref,
    workflow: workflow, emi: emi, charges: charges, chargeContext: chargeContext, chargeRecord: chargeRecord, terms: terms,
    assets: assets, followUp: followUp, docs: docs, docContext: docContext, loanContext: loanContext, loanDetails: loanDetails, sectionApplies: sectionApplies,
    insurance: insurance, insuranceContext: insuranceContext, depositOf: depositOf, offer: offer, offerPayments: offerPayments,
    monthlyInstalment: monthlyInstalment, bureauSource: bureauSource, bureau: bureau, affordSource: affordSource, afford: afford,
    affordResult: affordResult, creditFacts: creditFacts, score: score, policy: policy,
    VERIFY_FORMS: VERIFY_FORMS, verifyForms: verifyForms, canApprove: canApprove, checkers: checkers, stepRole: stepRole, forRoles: forRoles,
    groupExposure: groupExposure, linkAnalysis: linkAnalysis
  };

  // Pages marked <body data-app-context> show the open application in the
  // shared summary bar: set the config before application.js renders it.
  if (document.body && document.body.hasAttribute("data-app-context")) {
    var open = get(currentId());
    if (open) { remember(open.appId); window.LOS_APPLICATION = shellConfig(open); }
  }
})(window, document);
