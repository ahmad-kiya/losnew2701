/* =============================================================================
 * LOS — SECTION FLOW: Previous / Next and Mark Completed on application
 * sections (Basic Details, Personal Info, Income, Employment, Identification)
 * SF-34, SF-35
 * -----------------------------------------------------------------------------
 * Adds icon buttons at the top (tooltips Previous / Next / Mark Completed,
 * before the top Save) and text buttons at the bottom (before Save).
 * Previous / Next follow the section menu (LOS_APP_NAV, LOS_PROGRESS.neighbours);
 * with unsaved changes they ask Save / Discard / Cancel.
 *
 *   var flow = LOS.sectionFlow({
 *     section: "customer.income",       // LOS_APP_NAV id
 *     top: $("#incSaveTop"),            // top buttons go before this
 *     bottom: $("#incSave"),            // bottom buttons go before this
 *     complete: true,                   // Mark Completed (needs save)
 *     draft: true,                      // Save as Draft (default: when save is given)
 *     save: function (o) { … return ok; },  // o: { complete, quiet, draft }
 *                                           // draft: keep what was entered, no required checks
 *     state: function () { return {…}; },   // what counts as a change
 *     customer: function () { return idx; },    // default "all"
 *     customers: function () { return n; },     // customers the section applies to
 *     applies: function (i) { return true; },   // customer i can be completed
 *     picker: $("#incCustomer")                 // marks completed customers
 *   });
 *   flow.refresh()   after loading another customer (new baseline)
 *   flow.clean()     after a successful Save (new baseline)
 *
 * Completion state: js/pages/section-progress.js. Labels: flow.*
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n.t(k); };
  var esc = function (s) { return LOS.util.escapeHtml(s); };

  // Sections that keep one record per customer: ?c= is carried between them
  var PER_CUSTOMER = ["customer.income", "customer.employment", "customer.identification", "customer.address", "customer.debt", "customer.living", "customer.additional", "customer.references"];
  var ARROW = {
    prev: LOS.icon("chevron_left", { size: "xs", directional: true }),
    next: LOS.icon("chevron_right", { size: "xs", directional: true })
  };
  // Save as Draft: page with a fold
  var DRAFT = LOS.icon("draft", { size: "xs" });
  var CHECK = LOS.icon("check", { size: "xs" });

  var modalsReady = false, onSave = null, onDiscard = null, onReopen = null;

  function tipAttrs(key) {
    return ' data-bs-toggle="tooltip" data-i18n-attr="data-bs-title:' + key + ";aria-label:" + key + '" data-bs-title="' + esc(t(key)) + '" aria-label="' + esc(t(key)) + '"';
  }
  function i18n(key) { return '<span data-i18n="' + key + '">' + esc(t(key)) + "</span>"; }

  function ensureModals() {
    if (modalsReady) return;
    modalsReady = true;
    $("body").append(
      '<div class="modal fade" id="flowUnsavedModal" tabindex="-1" aria-labelledby="flowUnsavedTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-body text-center p-4">' +
          LOS.icon("error", { size: "feature", tone: "danger", cls: "mb-2" }) +
          '<h2 class="modal-title mb-2" id="flowUnsavedTitle" data-i18n="flow.unsavedTitle">' + esc(t("flow.unsavedTitle")) + "</h2>" +
          '<p class="small text-body-secondary mb-4" data-i18n="flow.unsavedMsg">' + esc(t("flow.unsavedMsg")) + "</p>" +
          '<div class="los-btn-group los-btn-group--center">' +
            '<button type="button" class="los-btn los-btn--tertiary los-btn--sm" data-bs-dismiss="modal" id="flowCancel" data-i18n="wiz.cancel">' + esc(t("wiz.cancel")) + "</button>" +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-bs-dismiss="modal" id="flowDiscard" data-i18n="flow.discard">' + esc(t("flow.discard")) + "</button>" +
            '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-bs-dismiss="modal" id="flowSave" data-i18n="pd.save">' + esc(t("pd.save")) + "</button>" +
          "</div></div></div></div></div>" +
      '<div class="modal fade" id="flowReopenModal" tabindex="-1" aria-labelledby="flowReopenTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-sm modal-dialog-centered"><div class="modal-content"><div class="modal-body text-center p-4">' +
          '<h2 class="modal-title mb-2" id="flowReopenTitle" data-i18n="flow.reopenTitle">' + esc(t("flow.reopenTitle")) + "</h2>" +
          '<p class="small text-body-secondary mb-4" data-i18n="flow.reopenMsg">' + esc(t("flow.reopenMsg")) + "</p>" +
          '<div class="los-btn-group los-btn-group--center">' +
            '<button type="button" class="los-btn los-btn--secondary los-btn--sm" data-bs-dismiss="modal" data-i18n="fm.no">' + esc(t("fm.no")) + "</button>" +
            '<button type="button" class="los-btn los-btn--primary los-btn--sm" data-bs-dismiss="modal" id="flowReopenYes" data-i18n="flow.reopen">' + esc(t("flow.reopen")) + "</button>" +
          "</div></div></div></div></div>"
    );
    // Run the choice once the dialog has closed (navigation / toasts after the backdrop is gone)
    var pick = null;
    $("#flowSave").on("click", function () { pick = onSave; });
    $("#flowDiscard").on("click", function () { pick = onDiscard; });
    $("#flowCancel").on("click", function () { pick = null; });
    $("#flowUnsavedModal").on("hidden.bs.modal", function () { var fn = pick; pick = null; onSave = onDiscard = null; if (fn) fn(); });
    $("#flowReopenYes").on("click", function () { var fn = onReopen; onReopen = null; if (fn) fn(); });
  }

  function Flow(o) {
    var self = this;
    this.o = o = $.extend({
      complete: false, draft: !!o.save, customer: function () { return "all"; }, customers: function () { return 1; },
      applies: function () { return true; }, state: function () { return null; }
    }, o);
    var A = window.LOS_APP, P = window.LOS_PROGRESS;
    this.appId = A && A.currentId();
    this.links = this.neighbours();
    ensureModals();

    /* ---- Top: icon buttons before the top Save (or at the end of the actions) */
    function topBtn(dir) {
      var to = self.links[dir], key = dir === "prev" ? "flow.prev" : "flow.next";
      if (!to) {
        // Disabled buttons do not raise tooltips: the wrapper carries it
        return '<span class="d-inline-flex" tabindex="0"' + tipAttrs("flow.noNext") + ">" +
          '<button type="button" class="los-btn los-btn--secondary los-btn--sm los-btn--icon" data-flow="' + dir + '" disabled aria-hidden="true" tabindex="-1">' + ARROW[dir] + "</button></span>";
      }
      return '<button type="button" class="los-btn los-btn--secondary los-btn--sm los-btn--icon" data-flow="' + dir + '"' + tipAttrs(key) + ">" + ARROW[dir] + "</button>";
    }
    var top = topBtn("prev") + topBtn("next") + (o.complete
      ? '<button type="button" class="los-btn los-btn--secondary los-btn--sm los-btn--icon los-flow__complete" data-flow="complete"' + tipAttrs("flow.markCompleted") + ">" + CHECK + "</button>"
      : "") + (o.draft
      ? '<button type="button" class="los-btn los-btn--secondary los-btn--sm los-btn--icon los-flow__draft" data-flow="draft"' + tipAttrs("flow.saveDraft") + ">" + DRAFT + "</button>"
      : "");
    var $top = $('<span class="los-flow los-flow--top">' + top + "</span>");
    if (o.top && $(o.top).length) $(o.top).before($top); else $(".page-header__actions").first().prepend($top);

    /* ---- Bottom: text buttons before Save; Previous / Next sit at the start
       of the footer (los-flow__nav-end pushes the rest to the end) */
    var bottom = '<button type="button" class="los-btn los-btn--secondary" data-flow="prev"' + (self.links.prev ? "" : " disabled") + ">" + i18n("flow.prev") + "</button>" +
      '<button type="button" class="los-btn los-btn--secondary los-flow__nav-end" data-flow="next"' + (self.links.next ? "" : ' disabled title="' + esc(t("flow.noNext")) + '"') + ">" + i18n("flow.next") + "</button>" +
      (o.complete ? '<button type="button" class="los-btn los-btn--secondary los-flow__complete" data-flow="complete">' + CHECK + i18n("flow.markCompleted") + "</button>" : "") +
      (o.draft ? '<button type="button" class="los-btn los-btn--secondary los-flow__draft" data-flow="draft">' + i18n("flow.saveDraft") + "</button>" : "");
    var $bottom = $(bottom);
    if (o.bottom && $(o.bottom).length) $(o.bottom).before($bottom); else $(".los-card__footer .los-btn-group").first().prepend($bottom);
    this.$els = $top.add($bottom);

    if (window.bootstrap) $top.find('[data-bs-toggle="tooltip"]').each(function () { window.bootstrap.Tooltip.getOrCreateInstance(this); });

    function act() {
      var a = $(this).data("flow");
      if (a === "complete") self.toggleComplete();
      else if (a === "draft") self.saveDraft();
      else self.go(a);
    }
    $top.on("click", "[data-flow]", act);
    $bottom.filter("[data-flow]").on("click", act);

    $(document).on("los:languagechange", function () { window.setTimeout(function () { self.render(); }, 0); });
    this.refresh();
  }

  Flow.prototype = {
    /** Previous / Next, skipping sections the application does not use (SF-100) */
    neighbours: function () {
      var A = window.LOS_APP, appId = this.appId;
      var skip = A && A.sectionApplies ? function (x) { return !A.sectionApplies(A.get(appId), x.id); } : null;
      return window.LOS_PROGRESS.neighbours(window.LOS_APP_NAV, this.o.section, skip);
    },
    href: function (dir) {
      var to = this.links[dir];
      if (!to) return null;
      var q = "?app=" + encodeURIComponent(this.appId || "");
      var c = this.o.customer();
      if (c !== "all" && PER_CUSTOMER.indexOf(this.o.section) > -1 && PER_CUSTOMER.indexOf(to.id) > -1) q += "&c=" + c;
      return to.href + q;
    },
    snapshot: function () { return JSON.stringify(this.o.state()); },
    dirty: function () { return this.snapshot() !== this.base; },
    clean: function () { this.base = this.snapshot(); this.render(); },
    refresh: function () { this.base = this.snapshot(); this.render(); },

    go: function (dir) {
      // The Repayment Type may have changed since the page opened
      this.links = this.neighbours();
      var url = this.href(dir), self = this;
      if (!url) return;
      var leave = function () { window.location.href = url; };
      if (!this.o.save || !this.dirty()) { leave(); return; }
      // Save in the dialog keeps what was entered as a draft (no required-field
      // checks; Mark Completed still checks everything), then moves on
      onSave = function () {
        if (!self.o.save({ draft: true, quiet: true })) return;
        self.clean();
        LOS.flash({ type: "success", title: t("flow.draftTitle"), message: t("flow.draftSaved") });
        leave();
      };
      onDiscard = leave;
      window.bootstrap.Modal.getOrCreateInstance("#flowUnsavedModal").show();
    },

    done: function () {
      return window.LOS_PROGRESS.isDone(this.appId, this.o.section, this.o.customer());
    },

    /** Save as Draft: keep what was entered, without the required-field checks */
    saveDraft: function () {
      if (!this.o.applies(this.o.customer()) || !this.o.save({ draft: true, quiet: true })) return;
      this.clean();
      LOS.toast({ type: "success", title: t("flow.draftTitle"), message: t("flow.draftSavedHere") });
    },

    toggleComplete: function () {
      var self = this, P = window.LOS_PROGRESS, o = this.o, c = o.customer();
      if (!o.applies(c)) return;
      if (this.done()) {
        onReopen = function () {
          P.unmark(self.appId, o.section, c);
          self.render();
          LOS.toast({ type: "info", title: t("flow.markCompleted"), message: t("flow.reopened") });
          if (LOS.appNav) LOS.appNav.refresh();
        };
        window.bootstrap.Modal.getOrCreateInstance("#flowReopenModal").show();
        return;
      }
      if (!o.save({ complete: true, quiet: true })) return;
      P.mark(this.appId, o.section, c, o.customers());
      this.clean();
      LOS.toast({ type: "success", title: t("flow.markCompleted"), message: t(P.sectionDone(this.appId, o.section) ? "flow.sectionDone" : "flow.customerDone") });
      if (LOS.appNav) LOS.appNav.refresh();
    },

    /** Button states, tooltips and the customer picker */
    render: function () {
      var o = this.o, done = this.done(), can = o.applies(o.customer());
      var key = done ? "flow.completedReopen" : "flow.markCompleted";
      this.$els.filter(".los-flow").find(".los-flow__draft").add(this.$els.filter(".los-flow__draft")).prop("disabled", !can);
      this.$els.filter(".los-flow").find(".los-flow__complete").add(this.$els.filter(".los-flow__complete")).each(function () {
        var $b = $(this);
        $b.toggleClass("is-complete", done).attr("aria-pressed", done ? "true" : "false").prop("disabled", !can);
        if ($b.hasClass("los-btn--icon")) {
          $b.attr({ "data-i18n-attr": "data-bs-title:" + key + ";aria-label:" + key, "data-bs-title": t(key), "aria-label": t(key) });
          var tip = window.bootstrap && window.bootstrap.Tooltip.getInstance(this);
          if (tip) tip.setContent({ ".tooltip-inner": t(key) });
        } else {
          $b.find("[data-i18n]").attr("data-i18n", done ? "flow.completed" : "flow.markCompleted").text(t(done ? "flow.completed" : "flow.markCompleted"));
          $b.attr("title", done ? t("flow.completedReopen") : null);
        }
      });
      if (o.picker) {
        var P = window.LOS_PROGRESS, appId = this.appId;
        $(o.picker).find("option").each(function () {
          var i = this.value, base = $(this).data("flowBase") || this.text;
          $(this).data("flowBase", base);
          this.text = o.applies(Number(i)) && P.isDone(appId, o.section, i) ? base + " · " + t("flow.completed") : base;
        });
      }
    }
  };

  LOS.sectionFlow = function (options) { return new Flow(options); };
})(window.jQuery, window);
