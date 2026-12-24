/* =============================================================================
 * LOS — UI HELPERS (jQuery + Bootstrap)
 * -----------------------------------------------------------------------------
 *   LOS.toast({ type, title, message, delay })  success | error | warning | info
 *   LOS.validate($scope)                         required-field check → bool
 *   [data-los-wizard]                            multi-step form (stepper + panes)
 *   .los-dropzone                                file picker / drag & drop
 *   [data-bs-toggle="tooltip"]                   Bootstrap tooltips
 *   input[data-indeterminate]                    sets checkbox indeterminate state
 *   .los-table-wrap / [data-los-table-toggle]    table expand / collapse arrow (LOS.toggleTable)
 *
 * Auto-initialises on DOM ready; call LOS.ui.init($container) for content
 * injected later (AJAX / modals).
 * ========================================================================== */
(function ($, window, document) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  function t(key) { return LOS.I18n ? LOS.I18n.t(key) : key; }
  function esc(s) { return LOS.util ? LOS.util.escapeHtml(s) : String(s); }

  /* --------------------------------------------------------------- Toast */
  var TOAST_ALERT = { success: "success", error: "danger", warning: "warning", info: "info" };

  LOS.toast = function (opts) {
    opts = $.extend({ type: "info", title: "", message: "", delay: 4000 }, opts);
    var $stack = $(".los-toast-stack");
    if (!$stack.length) $stack = $('<div class="los-toast-stack" aria-live="polite" aria-atomic="false"></div>').appendTo("body");

    var $toast = $(
      '<div class="toast los-toast los-alert los-alert--' + TOAST_ALERT[opts.type] + ' show" role="' +
        (opts.type === "error" ? "alert" : "status") + '">' +
        '<span class="los-icon los-alert__icon" aria-hidden="true"></span>' +
        '<div class="los-alert__body">' +
          (opts.title ? '<strong class="los-alert__title">' + esc(opts.title) + "</strong>" : "") +
          esc(opts.message) +
        "</div>" +
        '<button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>' +
      "</div>"
    ).appendTo($stack);

    var toast = window.bootstrap.Toast.getOrCreateInstance($toast[0], { delay: opts.delay, autohide: opts.delay > 0 });
    $toast.on("hidden.bs.toast", function () { $toast.remove(); });
    toast.show();
    return toast;
  };

  /* ---------------------------------------------------------- Validation */
  function fieldIsEmpty($c) {
    if ($c.is(":checkbox, :radio")) return !$c.closest("form, [data-step], body").find('[name="' + $c.attr("name") + '"]:checked').length;
    return !String($c.val() || "").trim();
  }

  LOS.validate = function ($scope) {
    var ok = true;
    $($scope).find(".los-field").each(function () {
      var $field = $(this);
      var $c = $field.find(".los-field__control").first();
      // Only manage fields that have a rule; leave others (e.g. server-side errors) untouched
      if (!$c.is("[required], [type=email]") || $c.is(":disabled")) return;
      var invalid = $c.is("[required]") && fieldIsEmpty($c);
      if (!invalid && $c.is("[type=email]") && $c.val()) invalid = !$c[0].checkValidity();
      $field.toggleClass("los-field--error", invalid);
      $c.attr("aria-invalid", invalid ? "true" : null);
      if (invalid && ok) { $c.trigger("focus"); }
      if (invalid) ok = false;
    });
    return ok;
  };

  // Conditional section (e.g. Corporate-only fields): show it and enable its
  // controls, or hide it and disable them — disabled controls are skipped by
  // LOS.validate and left out of the form data.
  LOS.toggleFields = function ($section, on) {
    $section = $($section);
    $section.prop("hidden", !on);
    $section.find("input, select, textarea, .los-field__search").prop("disabled", !on);
    if (!on) $section.find(".los-field--error").removeClass("los-field--error").find("[aria-invalid]").removeAttr("aria-invalid");
    if (LOS.transfer) $section.find("[data-los-transfer] select[multiple]").each(function () { LOS.transfer.refresh(this); });
  };

  // Rule error on one field (beyond "required"): LOS.fieldError($control, "i18n.key")
  // shows that message; LOS.fieldError($control, "") clears it and restores the
  // field's own message. Returns true when there is an error.
  LOS.fieldError = function ($c, key) {
    $c = $($c);
    var $f = $c.closest(".los-field"), $e = $f.find(".los-field__error").first();
    if (!$e.length) {
      var $meta = $f.find(".los-field__meta");
      if (!$meta.length) $meta = $('<div class="los-field__meta"></div>').appendTo($f);
      $e = $('<span class="los-field__error"></span>').appendTo($meta);
    }
    if ($e.attr("data-i18n-own") === undefined) $e.attr("data-i18n-own", $e.attr("data-i18n") || "wiz.required");
    var shown = key || $e.attr("data-i18n-own");
    $e.attr("data-i18n", shown).text(LOS.I18n ? LOS.I18n.t(shown) : shown);
    $f.toggleClass("los-field--error", !!key);
    $c.attr("aria-invalid", key ? "true" : null);
    return !!key;
  };

  // Clear the error as soon as the user fixes the field
  $(document).on("input change", ".los-field--error .los-field__control", function () {
    if (!fieldIsEmpty($(this))) {
      $(this).removeAttr("aria-invalid").closest(".los-field").removeClass("los-field--error");
    }
  });

  /* -------------------------------------------------------------- Wizard */
  function Wizard(el) {
    this.$el = $(el);
    this.$steps = this.$el.find(".los-stepper__step");
    this.$panes = this.$el.find("[data-step]");
    this.index = 0;
    var self = this;

    this.$el.on("click", "[data-wizard-next]", function () { self.go(self.index + 1); });
    this.$el.on("click", "[data-wizard-prev]", function () { self.go(self.index - 1, true); });
    this.$el.on("click", "[data-wizard-submit]", function () {
      if (!LOS.validate(self.$panes.eq(self.index))) return;
      self.$el.trigger("los:wizard:submit", [self.data()]);
    });
    this.go(0, true);
  }

  Wizard.prototype = {
    go: function (i, skipValidation) {
      if (i < 0 || i >= this.$panes.length) return;
      if (!skipValidation && i > this.index && !LOS.validate(this.$panes.eq(this.index))) return;
      this.index = i;
      this.$panes.attr("hidden", true).eq(i).removeAttr("hidden");
      this.$steps.each(function (n) {
        $(this).toggleClass("is-complete", n < i).toggleClass("is-active", n === i)
          .attr("aria-current", n === i ? "step" : null);
      });
      var last = i === this.$panes.length - 1;
      this.$el.find("[data-wizard-prev]").prop("disabled", i === 0);
      this.$el.find("[data-wizard-next]").toggle(!last);
      this.$el.find("[data-wizard-submit]").toggle(last);
      this.$el.trigger("los:wizard:step", [i, this.data()]);
    },

    reset: function () {
      this.$el.find("form").each(function () { this.reset(); });
      this.$el.find(".los-field--error").removeClass("los-field--error");
      this.$el.find(".los-file-list").empty();
      this.go(0, true);
    },

    /** name → value map of all named controls */
    data: function () {
      var out = {};
      this.$el.find("[name]").each(function () {
        var $c = $(this);
        if ($c.is(":radio, :checkbox") && !$c.is(":checked")) return;
        out[$c.attr("name")] = $c.is("select") ? { value: $c.val(), text: $c.find("option:selected").text() } : $c.val();
      });
      return out;
    }
  };

  /* ------------------------------------------------------------ Dropzone */
  function fileSize(bytes) {
    return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  // File-type badges stay coloured images (PDF / CSV / Excel); anything else gets the document icon
  function fileIcon(name) {
    var ext = (name.split(".").pop() || "").toLowerCase();
    var badge = { pdf: "Pdf.svg", csv: "Csv.svg", xls: "Excel.svg", xlsx: "Excel.svg" }[ext];
    return badge ? '<img src="' + window.LOS_ROOT + "assets/images/svg/" + badge + '" alt="">' : LOS.icon("description");
  }

  function renderFiles($zone, files) {
    var $list = $($zone.data("list"));
    if (!$list.length) return;
    $list.html($.map(files, function (f) {
      return "<li>" + fileIcon(f.name) +
        "<span>" + esc(f.name) + "</span><small>" + fileSize(f.size) + "</small></li>";
    }).join(""));
  }

  function initDropzone(el) {
    var $zone = $(el);
    var input = $zone.find("input[type=file]")[0];
    $zone.on("change", "input[type=file]", function () { renderFiles($zone, this.files); });
    $zone.on("dragenter dragover", function (e) { e.preventDefault(); $zone.addClass("is-dragover"); });
    $zone.on("dragleave dragend drop", function (e) { e.preventDefault(); $zone.removeClass("is-dragover"); });
    $zone.on("drop", function (e) {
      var files = e.originalEvent.dataTransfer.files;
      try { input.files = files; } catch (err) { /* older browsers */ }
      renderFiles($zone, files);
    });
  }

  /* ------------------------------------------------- Table expand/collapse */
  // Every table gets an arrow toggle (button[data-los-table-toggle] whose
  // aria-controls points at the collapsible region):
  //   • .los-dt datatables render their own toggle (js/components/datatable.js)
  //   • static .los-table-wrap blocks are enhanced here: the toggle is appended
  //     to a preceding .los-table-bar (put a title in it if you like), docked in
  //     a directly preceding .page-header's actions, or a bar is created. Opt out: <div class="los-table-wrap" data-collapsible="false">.
  //     Start closed: data-collapsed="true".
  var TABLE_TOGGLE_ICON = LOS.icon("expand_more");
  var tableUid = 0;

  function labelTableToggle(btn) {
    var label = t(btn.getAttribute("aria-expanded") === "true" ? "dt.collapse" : "dt.expand");
    $(btn).attr({ title: label, "aria-label": label });
  }

  function initTableToggle(wrap) {
    var $wrap = $(wrap);
    if ($wrap.closest(".los-dt").length || $wrap.attr("data-collapsible") === "false" || $.data(wrap, "losTableToggle")) return;
    $.data(wrap, "losTableToggle", true);

    if (!wrap.id) wrap.id = "losTable" + (++tableUid);
    var collapsed = $wrap.attr("data-collapsed") === "true";
    if (collapsed) $wrap.prop("hidden", true);

    var $btn = $('<button type="button" class="los-table-toggle" data-los-table-toggle></button>')
      .attr({ "aria-controls": wrap.id, "aria-expanded": String(!collapsed) })
      .html(TABLE_TOGGLE_ICON);
    var $bar = $wrap.prev(".los-table-bar");
    var $actions = $wrap.prev(".page-header").find(".page-header__actions").first();
    if ($bar.length) $btn.appendTo($bar);
    else if ($actions.length) $btn.addClass("los-table-toggle--docked").appendTo($actions);
    else $btn.appendTo($('<div class="los-table-bar"></div>').insertBefore($wrap));
    labelTableToggle($btn[0]);
  }

  /** Expand / collapse the region a table toggle controls (expand omitted = flip) */
  LOS.toggleTable = function (btn, expand) {
    var $btn = $(btn);
    var $target = $("#" + $btn.attr("aria-controls"));
    if (!$target.length) return;
    var open = expand === undefined ? $btn.attr("aria-expanded") !== "true" : !!expand;

    $btn.attr("aria-expanded", String(open));
    labelTableToggle(btn);
    $target.closest(".los-dt").toggleClass("is-collapsed", !open);
    $target.stop(true, true);
    if (open) {
      $target.prop("hidden", false).hide().slideDown(200, function () { this.style.display = ""; });
    } else {
      $target.slideUp(200, function () { this.hidden = true; this.style.display = ""; });
    }
    $target.trigger("los:table:toggle", [open]);
  };

  $(document).on("click", "[data-los-table-toggle]", function () { LOS.toggleTable(this); });

  /* ---------------------------------------------------------------- Init */
  LOS.ui = {
    Wizard: Wizard,
    init: function (root) {
      var $root = $(root || document);

      $root.find("[data-los-wizard]").each(function () {
        if (!$.data(this, "losWizard")) $.data(this, "losWizard", new Wizard(this));
      });

      $root.find(".los-dropzone").each(function () {
        if (!$.data(this, "losDropzone")) { $.data(this, "losDropzone", true); initDropzone(this); }
      });

      $root.find(".los-table-wrap").each(function () { initTableToggle(this); });

      $root.find("input[data-indeterminate]").prop("indeterminate", true);

      // [data-los-tooltip]: for elements whose data-bs-toggle is already used (e.g. modal triggers)
      $root.find('[data-bs-toggle="tooltip"], [data-los-tooltip]').each(function () {
        window.bootstrap.Tooltip.getOrCreateInstance(this);
      });
    }
  };

  /* --------------------------------------------------------------- Flash */
  // A toast shown on the next page (e.g. "Submitted to Verification" after the
  // stage screen redirects to the Overview): LOS.flash({ type, title, message })
  var FLASH_KEY = "los.flash";
  LOS.flash = function (opts) {
    try { window.sessionStorage.setItem(FLASH_KEY, JSON.stringify(opts)); } catch (e) { /* ignore */ }
  };
  function showFlash() {
    var opts = null;
    try {
      opts = JSON.parse(window.sessionStorage.getItem(FLASH_KEY) || "null");
      window.sessionStorage.removeItem(FLASH_KEY);
    } catch (e) { /* ignore */ }
    if (opts) LOS.toast($.extend({ delay: 6000 }, opts));
  }

  $(function () { LOS.ui.init(document); showFlash(); });

  /* ---------------------------------------- Page-header actions (phones) */
  // On phones (< 576px) a page header with many actions (checks, Previous /
  // Next, Collapse All, Save, Help …) folds them behind a chevron button at
  // the end of the breadcrumb row, closed by default. Wider screens show them
  // as before (the button is hidden in CSS). List pages with
  // .page-header__start keep their own layout. Opt out: data-collapsible="false"
  // on .page-header__actions.
  var HEADER_ACTIONS_MIN = 4;   // visible controls (Help not counted) before folding
  var headerUid = 0;

  function labelHeaderToggle(btn) {
    var label = t(btn.getAttribute("aria-expanded") === "true" ? "ph.hideActions" : "ph.showActions");
    $(btn).attr({ title: label, "aria-label": label });
  }

  function initHeaderActions() {
    $(".page-header").each(function () {
      var $head = $(this);
      var $actions = $head.children(".page-header__actions").first();
      if (!$actions.length || $head.children(".page-header__start").length ||
          $actions.attr("data-collapsible") === "false" || $head.hasClass("has-actions-toggle")) return;
      var count = $actions.find("button, a.los-btn").not(".page-header__help, [aria-hidden='true']").length;
      if (count < HEADER_ACTIONS_MIN) return;

      if (!$actions[0].id) $actions[0].id = "losHeaderActions" + (++headerUid);
      var $btn = $('<button type="button" class="los-table-toggle page-header__actions-toggle" data-los-header-actions-toggle aria-expanded="false"></button>')
        .attr("aria-controls", $actions[0].id)
        .html(LOS.icon("expand_more"));
      $head.addClass("has-actions-toggle");
      $btn.insertBefore($actions);
      labelHeaderToggle($btn[0]);
    });
  }
  // After the page scripts' ready handlers, which add Previous / Next (section-flow.js)
  $(function () { setTimeout(initHeaderActions, 0); });

  $(document).on("click", "[data-los-header-actions-toggle]", function () {
    var open = this.getAttribute("aria-expanded") !== "true";
    this.setAttribute("aria-expanded", String(open));
    $(this).closest(".page-header").toggleClass("is-actions-open", open);
    labelHeaderToggle(this);
  });

  // Field hints (.los-field__helper) are one line: when the text is cut,
  // hovering shows the full hint in a popover like the Notes Manager note
  // (.los-dt-popover). Text is read at hover, so it follows the current
  // language and width. Below the hint, so it does not cover the field.
  // Touch screens (no hover): a tap opens it, a second tap or a tap
  // anywhere else closes it.
  var hintPop = null, hintEl = null, lastTouch = 0;
  var TOUCH_MOUSE_MS = 800;   // mouse events a browser fires after a tap
  function hideHintPopover() {
    if (hintPop) { hintPop.dispose(); hintPop = null; hintEl = null; }
  }
  function showHintPopover(el) {
    hideHintPopover();
    var P = window.bootstrap && window.bootstrap.Popover;
    if (!P || el.scrollWidth <= el.clientWidth + 1) return;
    hintPop = new P(el, {
      content: el.textContent.trim(), trigger: "manual", placement: "bottom", fallbackPlacements: ["top"],
      container: $(el).closest(".modal")[0] || "body", customClass: "los-dt-popover"
    });
    hintEl = el;
    hintPop.show();
  }
  function fromTouch() { return Date.now() - lastTouch < TOUCH_MOUSE_MS; }
  $(document).on("mouseenter", ".los-field__helper", function () { if (!fromTouch()) showHintPopover(this); });
  $(document).on("mouseleave", ".los-field__helper", function () { if (!fromTouch()) hideHintPopover(); });
  $(document).on("pointerup", ".los-field__helper", function (e) {
    if (e.originalEvent.pointerType === "mouse") return;
    lastTouch = Date.now();
    if (hintEl === this) hideHintPopover(); else showHintPopover(this);
  });
  $(document).on("pointerdown", function (e) {
    if (hintPop && e.originalEvent.pointerType !== "mouse" && !$(e.target).closest(".los-field__helper, .los-dt-popover").length) hideHintPopover();
  });
  $(document).on("hide.bs.modal los:languagechange", hideHintPopover);
  window.addEventListener("scroll", hideHintPopover, true);

  // Bootstrap tooltips cache their title (and LTR/RTL placement) on creation:
  // rebuild them after a language change. Use data-i18n-attr="data-bs-title:key".
  $(document).on("los:languagechange", function () {
    $("[data-los-table-toggle]").each(function () { labelTableToggle(this); });
    $("[data-los-header-actions-toggle]").each(function () { labelHeaderToggle(this); });
    $('[data-bs-toggle="tooltip"], [data-los-tooltip]').each(function () {
      var tip = window.bootstrap && window.bootstrap.Tooltip.getInstance(this);
      if (tip) { tip.dispose(); window.bootstrap.Tooltip.getOrCreateInstance(this); }
    });
  });
})(window.jQuery, window, document);
