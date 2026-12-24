/* =============================================================================
 * LOS — DUAL LIST (Available ⇄ Selected) — .los-transfer
 * -----------------------------------------------------------------------------
 *   <div class="los-field los-transfer" data-los-transfer
 *        data-available="spd.collAvailable" data-selected="spd.collSelected">
 *     <select class="los-field__control" id="spdCollateral" name="collateral" multiple [required]>
 *       <option value="auto">Auto</option> …
 *     </select>
 *     <div class="los-field__meta"><span class="los-field__error" data-i18n="wiz.required">…</span></div>
 *   </div>
 *
 * The <select multiple> stays in the form and carries the value: an option is
 * "Selected" when option.selected is true. It is hidden and replaced by two
 * native listboxes (Available / Selected), each with a filter box, plus
 * Add / Add all / Remove / Remove all buttons. Double-click or Enter on a
 * listbox moves the highlighted items across.
 *
 * Works with LOS.validate (required = at least one selected; focus goes to the
 * Available list) and with disabled (the whole control is disabled).
 * After changing the options or the selection by script, call
 * LOS.transfer.refresh(select) — or fire "change" on the select.
 * data-available / data-selected are locale keys for the two list titles.
 * Styles: scss/components/_transfer.scss
 * Future React: <DualList availableLabel selectedLabel options value onChange required />
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n ? LOS.I18n.t(k) : k; };

  // Arrows point the reading direction (the buttons mirror in RTL, _transfer.scss)
  var ICONS = {
    add:       LOS.icon("chevron_right"),
    addAll:    LOS.icon("keyboard_double_arrow_right"),
    remove:    LOS.icon("chevron_left"),
    removeAll: LOS.icon("keyboard_double_arrow_left")
  };

  /** Lower-case, accent-free text for filtering */
  function fold(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  }

  function Transfer(el) {
    var self = this;
    this.$el = $(el);
    this.$source = this.$el.find("select[multiple]").first().addClass("los-transfer__native").attr("tabindex", "-1");
    var id = this.$source.attr("id") || ("losTransfer" + Math.random().toString(36).slice(2, 8));

    function pane(side, key) {
      return '<div class="los-transfer__pane">' +
          '<label class="los-transfer__title" for="' + id + "-" + side + '">' +
            '<span data-i18n="' + key + '">' + t(key) + '</span>' +
            '<span class="los-transfer__count" data-count="' + side + '"></span>' +
          '</label>' +
          '<input type="search" class="los-transfer__filter" data-filter="' + side + '" autocomplete="off"' +
            ' data-i18n-attr="placeholder:lookup.filter" placeholder="' + t("lookup.filter") + '"' +
            ' aria-controls="' + id + "-" + side + '">' +
          '<select multiple class="los-transfer__list" id="' + id + "-" + side + '" data-list="' + side + '"></select>' +
        '</div>';
    }
    function btn(action, key) {
      return '<button type="button" class="los-transfer__btn" data-action="' + action + '"' +
        ' data-bs-toggle="tooltip" data-i18n-attr="data-bs-title:' + key + ';aria-label:' + key + '"' +
        ' data-bs-title="' + t(key) + '" aria-label="' + t(key) + '">' + ICONS[action] + '</button>';
    }

    this.$grid = $(
      '<div class="los-transfer__grid">' +
        pane("available", this.$el.data("available") || "transfer.available") +
        '<div class="los-transfer__actions">' +
          btn("add", "transfer.add") + btn("addAll", "transfer.addAll") +
          btn("remove", "transfer.remove") + btn("removeAll", "transfer.removeAll") +
        '</div>' +
        pane("selected", this.$el.data("selected") || "transfer.selected") +
      '</div>').insertAfter(this.$source);

    // LOS.ui.init has already run → create the button tooltips here
    if (window.bootstrap) {
      this.$grid.find('[data-bs-toggle="tooltip"]').each(function () { window.bootstrap.Tooltip.getOrCreateInstance(this); });
    }

    this.$lists = { available: this.$grid.find('[data-list="available"]'), selected: this.$grid.find('[data-list="selected"]') };
    this.$filters = { available: this.$grid.find('[data-filter="available"]'), selected: this.$grid.find('[data-filter="selected"]') };

    // LOS.validate / labels focus the hidden select → send focus to the Available list
    this.$source.on("focus", function () { self.$lists.available.trigger("focus"); });
    this.$source.on("change", function (e, internal) { if (!internal) self.render(); });

    this.$grid.on("input", ".los-transfer__filter", function () { self.render(); });
    this.$grid.on("click", ".los-transfer__btn", function () {
      var a = $(this).data("action");
      if (a === "add") self.move("available", false);
      else if (a === "addAll") self.move("available", true);
      else if (a === "remove") self.move("selected", false);
      else self.move("selected", true);
    });
    this.$grid.on("dblclick", ".los-transfer__list", function () { self.move($(this).data("list"), false); });
    this.$grid.on("keydown", ".los-transfer__list", function (e) {
      if (e.key === "Enter") { e.preventDefault(); self.move($(this).data("list"), false); }
    });

    this.render();
  }

  Transfer.prototype = {
    /** Move highlighted (or all visible) options from one side to the other */
    move: function (from, all) {
      var values = this.$lists[from].find(all ? "option" : "option:checked").map(function () { return this.value; }).get();
      if (!values.length) return;
      var toSelected = from === "available";
      this.$source.find("option").each(function () {
        if (values.indexOf(this.value) !== -1) this.selected = toSelected;
      });
      this.render(values);
      this.$source.trigger("change", [true]);
      this.$lists[toSelected ? "selected" : "available"].trigger("focus");
    },

    /** Rebuild both lists from the source select; keep the moved items highlighted */
    render: function (highlight) {
      var self = this, disabled = this.$source.prop("disabled"), counts = { available: 0, selected: 0 };
      var html = { available: "", selected: "" };
      var q = { available: fold(this.$filters.available.val()), selected: fold(this.$filters.selected.val()) };

      this.$source.find("option").each(function () {
        var side = this.selected ? "selected" : "available";
        counts[side]++;
        if (q[side] && fold(this.text).indexOf(q[side]) === -1) return;
        var opt = document.createElement("option");
        opt.value = this.value;
        opt.textContent = this.text;
        if (highlight && highlight.indexOf(this.value) !== -1) opt.selected = true;
        html[side] += opt.outerHTML;
      });

      ["available", "selected"].forEach(function (side) {
        self.$lists[side].html(html[side]).prop("disabled", disabled);
        self.$filters[side].prop("disabled", disabled);
        self.$grid.find('[data-count="' + side + '"]').text(" (" + counts[side] + ")");
      });
      this.$grid.find(".los-transfer__btn").prop("disabled", disabled);
      this.$el.toggleClass("is-disabled", !!disabled);
    }
  };

  function init(root) {
    $(root || document).find("[data-los-transfer]").each(function () {
      if (!$.data(this, "losTransfer")) $.data(this, "losTransfer", new Transfer(this));
    });
  }

  function instanceOf(select) {
    var el = $(select).closest("[data-los-transfer]")[0];
    return el && $.data(el, "losTransfer");
  }

  LOS.transfer = {
    init: init,
    refresh: function (select) { var inst = instanceOf(select); if (inst) inst.render(); }
  };

  // Option text may carry data-i18n → re-read it after a language switch
  $(document).on("los:languagechange", function () {
    $("[data-los-transfer]").each(function () { var inst = $.data(this, "losTransfer"); if (inst) inst.render(); });
  });

  $(function () { init(); });

})(window.jQuery, window);
