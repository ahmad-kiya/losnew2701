/* =============================================================================
 * LOS — LOOKUP FIELD (search icon inside a .los-field → searchable pick-list)
 * -----------------------------------------------------------------------------
 *   <div class="los-field los-field--search">
 *     <label class="los-field__label" for="biSector">Sector</label>
 *     <input class="los-field__control" id="biSector" list="biSectorList">   (or a <select>)
 *   </div>
 *
 * The search button is added here (inside .los-field__group when the field has
 * a prefix / suffix). Clicking it opens a modal listing the control's options —
 * the <select>'s options or the input's <datalist> — filtered as the user
 * types. Picking one sets the value and fires "input" + "change" (clears any
 * validation error). Styles: scss/components/_fields.scss (.los-field__search,
 * .los-lookup).
 * ========================================================================== */
(function ($, window) {
  "use strict";

  var LOS = window.LOS = window.LOS || {};
  var t = function (k) { return LOS.I18n ? LOS.I18n.t(k) : k; };

  var ICON = LOS.icon("search", { size: "sm" });

  var $modal, $title, $filter, $list, $empty, control, items = [];

  /* ------------------------------------------------------- Search buttons */
  function addButtons(root) {
    $(root || document).find(".los-field--search").each(function () {
      var $field = $(this);
      if ($field.find(".los-field__search").length) return;
      var $control = $field.find(".los-field__control").first();
      if (!$control.length) return;
      var $btn = $('<button type="button" class="los-field__search" data-los-lookup></button>')
        .attr({ "aria-controls": $control.attr("id"), "aria-haspopup": "dialog",
                "data-i18n-attr": "aria-label:lookup.search;title:lookup.search",
                "aria-label": t("lookup.search"), title: t("lookup.search") })
        .prop("disabled", $control.prop("disabled"))
        .html(ICON);
      var $group = $field.children(".los-field__group");
      $btn.appendTo($group.length ? $group : $field);
    });
  }

  /* ---------------------------------------------------------------- Modal */
  function build() {
    $modal = $(
      '<div class="modal fade los-lookup" id="losLookup" tabindex="-1" aria-labelledby="losLookupTitle" aria-hidden="true">' +
        '<div class="modal-dialog modal-dialog-centered"><div class="modal-content">' +
          '<div class="modal-header">' +
            '<h2 class="modal-title" id="losLookupTitle"></h2>' +
            '<button type="button" class="btn-close" data-bs-dismiss="modal" data-i18n-attr="aria-label:lookup.close"></button>' +
          '</div>' +
          '<div class="modal-body">' +
            '<input type="search" class="los-lookup__filter" autocomplete="off" aria-controls="losLookupList" data-i18n-attr="placeholder:lookup.filter;aria-label:lookup.filter">' +
            '<ul class="los-lookup__list" id="losLookupList" role="listbox" aria-labelledby="losLookupTitle"></ul>' +
            '<p class="los-lookup__empty" data-i18n="lookup.empty" hidden></p>' +
          '</div>' +
        '</div></div>' +
      '</div>').appendTo(document.body);

    $title = $modal.find(".modal-title");
    $filter = $modal.find(".los-lookup__filter");
    $list = $modal.find(".los-lookup__list");
    $empty = $modal.find(".los-lookup__empty");
    if (LOS.I18n && LOS.I18n.apply) LOS.I18n.apply($modal);

    $filter.on("input", render).on("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); $list.find(".los-lookup__item").first().trigger("click"); }
      if (e.key === "ArrowDown") { e.preventDefault(); $list.find(".los-lookup__item").first().trigger("focus"); }
    });

    $list.on("click", ".los-lookup__item", function () {
      pick(items[+this.getAttribute("data-index")].value);
    }).on("keydown", ".los-lookup__item", function (e) {
      var $li = $(this).parent();
      if (e.key === "ArrowDown") { e.preventDefault(); $li.next().find("button").trigger("focus"); }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        var $prev = $li.prev();
        ($prev.length ? $prev.find("button") : $filter).trigger("focus");
      }
    });

    // Opened from a field inside another modal (e.g. Notes Manager): sit above
    // it and its backdrop, and keep the page locked when it closes
    var stacked = false;
    $modal.on("show.bs.modal", function () {
      stacked = $(".modal.show").not($modal).length > 0;
      $modal.toggleClass("los-lookup--stacked", stacked);
    }).on("shown.bs.modal", function () {
      if (stacked) $(".modal-backdrop").last().addClass("los-lookup__backdrop");
      $filter.trigger("focus");
    }).on("hidden.bs.modal", function () {
      if (stacked && $(".modal.show").length) $(document.body).addClass("modal-open");
      if (control) control.focus();
    });
  }

  // Options of a <select> (skipping the empty "Select" one) or of the input's <datalist>
  function optionsOf(el) {
    var opts = el.tagName === "SELECT" ? el.options : (el.list ? el.list.options : []);
    return $.map(opts, function (o) {
      return o.value === "" ? null : { value: o.value, text: (o.label || o.text || o.value).trim() };
    });
  }

  function labelOf(el) {
    var label = document.querySelector('label[for="' + el.id + '"]');
    return label ? label.textContent.replace("*", "").trim() : "";
  }

  function render() {
    var q = $filter.val().trim().toLowerCase();
    var current = control.value;
    var html = "";
    items.forEach(function (it, i) {
      if (q && it.text.toLowerCase().indexOf(q) === -1 && it.value.toLowerCase().indexOf(q) === -1) return;
      var sel = it.value === current;
      html += '<li role="presentation"><button type="button" class="los-lookup__item" role="option" data-index="' + i +
        '" aria-selected="' + sel + '">' + $("<span>").text(it.text).html() + "</button></li>";
    });
    $list.html(html).prop("hidden", !html);
    $empty.prop("hidden", !!html);
  }

  function open(el) {
    if (!$modal) build();
    control = el;
    items = optionsOf(el);
    $title.text(t("lookup.search") + " " + labelOf(el));
    $filter.val("");
    render();
    window.bootstrap.Modal.getOrCreateInstance($modal[0]).show();
  }

  function pick(value) {
    control.value = value;
    $(control).trigger("input").trigger("change");
    window.bootstrap.Modal.getInstance($modal[0]).hide();
  }

  $(document).on("click", "[data-los-lookup]", function () {
    var el = document.getElementById(this.getAttribute("aria-controls"));
    if (el && !el.disabled) open(el);
  });

  LOS.lookup = { addButtons: addButtons, open: open };

  $(function () { addButtons(); });

})(window.jQuery, window);
