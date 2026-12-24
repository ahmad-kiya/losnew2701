/* =============================================================================
 * LOS — SEARCHABLE SELECT (dropdown with a search box)
 * -----------------------------------------------------------------------------
 *   <div class="los-field">
 *     <label class="los-field__label" for="biNationality">Nationality</label>
 *     <select class="los-field__control" id="biNationality" data-los-select-search required>
 *       <option value="">Select</option>
 *       <option value="IN" data-i18n="bi.nat.in">Indian</option> …
 *     </select>
 *   </div>
 *
 * The <select> stays the source of truth (form value, `required`, "change"
 * events, translated option text) but is hidden; a toggle button shows the
 * chosen option and opens a panel with a filter box and a listbox.
 *
 * Keyboard: ↓ / Enter / Space / typing opens · ↑ ↓ Home End move · Enter picks ·
 * Esc closes · Tab closes.
 * After changing the <select> by script (options, value, disabled) call
 * LOS.selectSearch.refresh(select) — a "change" event refreshes it too.
 * Styles: scss/components/_select-search.scss (.los-combo)
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n ? LOS.I18n.t(k) : k; };
  var uid = 0;

  var CHEVRON = LOS.icon("expand_more", { cls: "los-combo__chevron" });

  function esc(s) { return $("<span>").text(s).html(); }

  // Case- and accent-insensitive matching ("e" finds "É")
  function fold(s) {
    return String(s).toLowerCase().normalize ? String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") : String(s).toLowerCase();
  }

  // Bold the matched part (only when folding kept the length, so indexes line up)
  function highlight(text, q) {
    if (!q) return esc(text);
    var f = fold(text);
    var i = f.indexOf(q);
    if (i < 0 || f.length !== text.length) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
  }

  /* ---------------------------------------------------------------- Widget */
  function Combo(select) {
    var self = this;
    this.select = select;
    this.$select = $(select);
    this.$field = this.$select.closest(".los-field").addClass("los-combo");

    if (!select.id) select.id = "losCombo" + (++uid);
    var id = select.id;
    var $label = this.$field.find('label[for="' + id + '"]');
    if ($label.length && !$label.attr("id")) $label.attr("id", id + "Label");

    this.$select.addClass("los-combo__native").attr({ tabindex: "-1", "aria-hidden": "true" });

    this.$toggle = $('<button type="button" class="los-field__control los-combo__toggle" aria-haspopup="listbox" aria-expanded="false"></button>')
      .attr({ id: id + "Toggle", "aria-controls": id + "Panel",
              "aria-labelledby": ($label.attr("id") ? $label.attr("id") + " " : "") + id + "Value" })
      .html('<span class="los-combo__value" id="' + id + 'Value"></span>' + CHEVRON)
      .insertAfter(select);

    this.$panel = $(
      '<div class="los-combo__panel" hidden>' +
        '<input type="search" class="los-combo__filter" role="combobox" autocomplete="off" spellcheck="false"' +
        ' aria-autocomplete="list" aria-expanded="true" data-i18n-attr="placeholder:lookup.filter;aria-label:lookup.filter">' +
        '<ul class="los-combo__list" role="listbox"></ul>' +
        '<p class="los-combo__empty" data-i18n="lookup.empty" hidden></p>' +
      "</div>")
      .attr("id", id + "Panel")
      .insertAfter(this.$toggle);

    this.$filter = this.$panel.find(".los-combo__filter").attr({
      placeholder: t("lookup.filter"), "aria-label": t("lookup.filter"), "aria-controls": id + "List"
    });
    this.$list = this.$panel.find(".los-combo__list").attr({ id: id + "List", "aria-labelledby": $label.attr("id") || null });
    this.$empty = this.$panel.find(".los-combo__empty").text(t("lookup.empty"));
    this.items = [];
    this.active = -1;

    // Validation (LOS.validate) and labels focus the hidden select → send focus to the toggle
    this.$select.on("focus", function () { self.$toggle.trigger("focus"); });
    this.$select.on("change", function () { self.refresh(); });
    this.$select.closest("form").on("reset", function () { setTimeout(function () { self.refresh(); }); });

    this.$toggle.on("click", function () { self.isOpen() ? self.close(true) : self.open(); });
    this.$toggle.on("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        self.open();
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Typing on the closed control starts a search with that letter
        e.preventDefault();
        self.open(e.key);
      }
    });

    this.$filter.on("input", function () { self.render(); });
    this.$filter.on("keydown", function (e) { self.onFilterKey(e); });

    this.$list.on("mousedown", ".los-combo__option", function (e) { e.preventDefault(); }) // keep focus in the filter
      .on("click", ".los-combo__option", function () { self.pick(+this.getAttribute("data-index")); })
      .on("mousemove", ".los-combo__option", function () {
        var i = +this.getAttribute("data-index");
        if (i !== self.activeItem()) self.setActive(self.$list.children().index(this), false);
      });

    this.refresh();
  }

  Combo.prototype = {
    isOpen: function () { return !this.$panel.prop("hidden"); },

    options: function () {
      return $.map(this.select.options, function (o, i) {
        return o.value === "" ? null : { index: i, value: o.value, text: o.text.trim(), disabled: o.disabled };
      });
    },

    // Sync the toggle with the <select> (value, text, disabled)
    refresh: function () {
      var opt = this.select.options[this.select.selectedIndex];
      var empty = !opt || opt.value === "";
      var placeholder = this.select.options[0] && this.select.options[0].value === "" ? this.select.options[0].text : t("pd.select");
      this.$toggle.find(".los-combo__value").text(empty ? placeholder : opt.text).toggleClass("is-placeholder", empty);
      this.$toggle.prop("disabled", this.select.disabled);
      if (this.select.disabled && this.isOpen()) this.close(false);
      if (this.isOpen()) this.render();
    },

    open: function (query) {
      if (this.select.disabled || this.isOpen()) return;
      $.each(Combo.instances, function (_, c) { if (c.isOpen()) c.close(false); });
      this.$panel.prop("hidden", false).removeClass("is-up");
      this.$toggle.attr("aria-expanded", "true");
      this.$filter.val(query || "");
      this.render(true);
      this.place();
      this.$filter.trigger("focus");
    },

    close: function (focusToggle) {
      if (!this.isOpen()) return;
      this.$panel.prop("hidden", true);
      this.$toggle.attr("aria-expanded", "false");
      this.$filter.removeAttr("aria-activedescendant");
      if (focusToggle) this.$toggle.trigger("focus");
    },

    // Open upwards when the panel would run off the bottom of the window
    place: function () {
      var rect = this.$toggle[0].getBoundingClientRect();
      var h = this.$panel.outerHeight();
      var below = window.innerHeight - rect.bottom;
      this.$panel.toggleClass("is-up", below < h + 8 && rect.top > below);
    },

    render: function (scrollToSelected) {
      var self = this;
      var q = fold(this.$filter.val().trim());
      var value = this.select.value;
      var html = "";
      this.items = this.options().filter(function (it) { return !q || fold(it.text).indexOf(q) !== -1; });
      this.items.forEach(function (it, n) {
        html += '<li class="los-combo__option" role="option" id="' + self.select.id + "Opt" + it.index + '" data-index="' + n + '"' +
          ' aria-selected="' + (it.value === value) + '"' + (it.disabled ? ' aria-disabled="true"' : "") + ">" +
          "<span>" + highlight(it.text, q) + "</span></li>";
      });
      this.$list.html(html).prop("hidden", !html);
      this.$empty.prop("hidden", !!html);

      // Start on the chosen option when opening, otherwise on the first match
      var start = 0;
      if (scrollToSelected) {
        this.items.forEach(function (it, n) { if (it.value === value) start = n; });
      }
      this.setActive(this.items.length ? start : -1, true);
    },

    activeItem: function () { return this.active; },

    setActive: function (n, scroll) {
      var $opts = this.$list.children();
      $opts.removeClass("is-active");
      this.active = n;
      if (n < 0 || !$opts[n]) { this.$filter.removeAttr("aria-activedescendant"); return; }
      var el = $opts.eq(n).addClass("is-active")[0];
      this.$filter.attr("aria-activedescendant", el.id);
      if (scroll) {
        var list = this.$list[0];
        if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop;
        else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight;
      }
    },

    onFilterKey: function (e) {
      var last = this.items.length - 1;
      switch (e.key) {
        case "ArrowDown": e.preventDefault(); this.setActive(Math.min(this.active + 1, last), true); break;
        case "ArrowUp":   e.preventDefault(); this.setActive(Math.max(this.active - 1, 0), true); break;
        case "Home":      if (last >= 0) { e.preventDefault(); this.setActive(0, true); } break;
        case "End":       if (last >= 0) { e.preventDefault(); this.setActive(last, true); } break;
        case "Enter":     e.preventDefault(); if (this.active >= 0) this.pick(this.active); break;
        case "Escape":    e.preventDefault(); e.stopPropagation(); this.close(true); break; // don't close a parent modal
        case "Tab":       this.close(false); break;
      }
    },

    pick: function (n) {
      var it = this.items[n];
      if (!it || it.disabled) return;
      var changed = this.select.value !== it.value;
      this.select.selectedIndex = it.index;
      this.close(true);
      this.refresh();
      // Native events so validation, page scripts and "dirty" checks react as for a plain select
      if (changed) this.$select.trigger("input").trigger("change");
    }
  };

  Combo.instances = [];

  /* ------------------------------------------------------------------ API */
  function init(root) {
    $(root || document).find("select[data-los-select-search]").each(function () {
      if ($(this).data("losCombo")) return;
      var c = new Combo(this);
      $(this).data("losCombo", c);
      Combo.instances.push(c);
    });
  }

  function refresh(select) {
    var c = $(select).data("losCombo");
    if (c) c.refresh();
  }

  // Click outside closes
  $(document).on("mousedown", function (e) {
    $.each(Combo.instances, function (_, c) {
      if (c.isOpen() && !$(e.target).closest(c.$field).length) c.close(false);
    });
  });

  // Option text is translated on the <select> by LOS.I18n.apply → copy it over
  $(document).on("los:languagechange", function () {
    $.each(Combo.instances, function (_, c) { c.refresh(); });
  });

  $(window).on("resize", function () {
    $.each(Combo.instances, function (_, c) { if (c.isOpen()) c.place(); });
  });

  LOS.selectSearch = { init: init, refresh: refresh };

  $(function () { init(); });

})(window.jQuery, window);
