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
  var TOAST_ICONS = { success: "toast-success", error: "toast-error", warning: "toast-warning", info: "toast-info" };
  var TOAST_ALERT = { success: "success", error: "danger", warning: "warning", info: "info" };

  LOS.toast = function (opts) {
    opts = $.extend({ type: "info", title: "", message: "", delay: 4000 }, opts);
    var $stack = $(".los-toast-stack");
    if (!$stack.length) $stack = $('<div class="los-toast-stack" aria-live="polite" aria-atomic="false"></div>').appendTo("body");

    var $toast = $(
      '<div class="toast los-toast los-alert los-alert--' + TOAST_ALERT[opts.type] + ' show" role="' +
        (opts.type === "error" ? "alert" : "status") + '">' +
        '<img class="los-alert__icon" src="' + window.LOS_ROOT + "assets/images/icons/" + TOAST_ICONS[opts.type] + '.png" alt="">' +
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

  function fileIcon(name) {
    var ext = (name.split(".").pop() || "").toLowerCase();
    if (ext === "pdf") return "Pdf.svg";
    if (ext === "csv") return "Csv.svg";
    if (ext === "xls" || ext === "xlsx") return "Excel.svg";
    return "file.svg";
  }

  function renderFiles($zone, files) {
    var $list = $($zone.data("list"));
    if (!$list.length) return;
    $list.html($.map(files, function (f) {
      return '<li><img src="' + window.LOS_ROOT + "assets/images/svg/" + fileIcon(f.name) + '" alt="">' +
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
  var TABLE_TOGGLE_ICON = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 8l4.5 4.5L14.5 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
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

      $root.find('[data-bs-toggle="tooltip"]').each(function () {
        window.bootstrap.Tooltip.getOrCreateInstance(this);
      });
    }
  };

  $(function () { LOS.ui.init(document); });

  // Bootstrap tooltips cache their title (and LTR/RTL placement) on creation:
  // rebuild them after a language change. Use data-i18n-attr="data-bs-title:key".
  $(document).on("los:languagechange", function () {
    $("[data-los-table-toggle]").each(function () { labelTableToggle(this); });
    $('[data-bs-toggle="tooltip"]').each(function () {
      var tip = window.bootstrap && window.bootstrap.Tooltip.getInstance(this);
      if (tip) { tip.dispose(); window.bootstrap.Tooltip.getOrCreateInstance(this); }
    });
  });
})(window.jQuery, window, document);
