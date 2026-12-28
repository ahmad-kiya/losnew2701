# LOS 2026 – UI Progress

Changes to the HTML/SCSS prototype. Every SCSS change is also hand-applied to the compiled `css/styles.css` (no Sass compiler in this folder); recompiling `scss/main.scss` should produce the same result.

Last updated: 2026-12-01

---

## 1. Spacing reductions (global)

| Area | Before → After | File |
|---|---|---|
| Header utility icons | button 36×36 → 30×32 px; gap `.15rem` → `0`; badge moved to `top: 2px; end: 1px` | `scss/components/_header.scss` |
| Sidebar rail (collapsed) icons | row min-height 44px → 38px | `scss/components/_sidebar.scss` |
| Page-header action buttons (Quick Info / Eligibility / AML Check) | gap `.5rem` → `.3rem` | `scss/components/_page-header.scss` |
| Application tab bar → content card | margin-bottom `1rem` → `.5rem` | `scss/components/_application.scss` |
| Section nav links | link padding `.35rem` → `.25rem` vertical | `scss/components/_section-nav.scss` |
| Gap between collapsible panels | `mb-3` → `mb-2` on `los-panel los-panel--tinted` (31 panels across `views/*.html`) | views |

## 2. Form field spacing (global)

- `.los-field` margin-bottom `1.6rem` → `1.15rem` (≈34px → 27px between field rows).
- Still leaves room for the helper / error line under a field (~17.5px).
- File: `scss/components/_fields.scss`

## 3. Section nav spacing (follow-up)

- Gap between section nav links `.15rem` → `.4rem`, after feedback that it was too tight.
- File: `scss/components/_section-nav.scss`

## 4. Panel header colour (global)

The solid blue panel header was too strong, so it is now a soft tint.

| Token | Light | Dark |
|---|---|---|
| `--los-panel-head-bg` | `#E8F1FB` (was `#0063BA`) | `#1F3550` (unchanged) |
| `--los-panel-head-fg` (new) | `#0B4F94` | `#FFFFFF` |
| `--los-panel-head-border` (new) | `#D3E3F5` | `#1F3550` |

- `.los-panel--tinted` header, title and toggle now use these tokens instead of hard-coded white.
- Files: `scss/base/_theme.scss`, `scss/components/_cards.scss`
- Other options if the tint isn't right: neutral grey (`#F3F5F8` / `#1F2937`) or muted blue (`#4A82C4` / white).

## 5. Basic Details page actions (`views/basic-info.html` only)

- **Top action bar:** Quick Info · Eligibility · AML Check · Expand All · **Back** · **Save** · **Help**. The help icon is now at the far right.
- Top Back (left arrow) and Save (check) are icon-only. Their names show as a tooltip and are read out by screen readers.
- New button size `.los-btn--icon.los-btn--sm` (34×27 px, pill-shaped) matches the other small buttons (`scss/components/_buttons.scss`).
- The top Save uses `form="biForm"`, so it submits the same form as the bottom Save.
- **Bottom of the page:** **Back** added next to **Save**. Both are text only, no icons.
- Back links to `dashboard.html` (same target as the Home breadcrumb).

## 6. Login page (`views/login.html`)

- Two-pane layout modelled on the LOSPROD login: brand/about panel + sign-in card. Below 992px the brand panel hides.
- Built from existing components: `.los-field`, `.los-btn--primary`, `.los-check`, `.los-switch`, `.los-alert--danger`. Light/dark, EN/AR/ES and RTL all work.
- Demo auth in `js/pages/login-page.js` (sample users: `admin / Admin@123`, `maker / Maker@123`, `checker / Checker@123`). On success it stores `los.session` in sessionStorage and goes to `dashboard.html`.
- Header: user name comes from the session, and **Logout** clears it and returns to `login.html` (`js/shell.js`).
- Styles: `scss/pages/_login.scss` (compiled block appended to `css/styles.css`). Text keys: `login.*` in `js/locales.js`.

## 7. Customer photo — cover style (`views/basic-info.html`)

- New variant `.los-photo--cover`: the photo fills the whole box (no circle, no button).
- Layout: the photo column is narrower (`col-md-3 col-xl-2`, fields `col-md-9 col-xl-10`). The box takes the height of the first three field rows, so it is close to square (about 176×166 at 1366px). That means little cropping and no blank space under the fields. On small screens it is 200×220, centred.
- Personal Details panel body uses `pt-2` to remove the extra space under the panel header.
- Sample photo is now `assets/images/users/girl.jpg` (407×612, sharp). The old `icons/user3.png` was only 80×80 and looked blurry. Photos are cropped from `center 20%` so faces in portrait photos stay in frame.
- Icon buttons in the bottom-right corner (bottom-left in RTL): **camera** (Take a Photo) and **gallery** (Upload from Gallery). Each wraps a hidden file input. Tooltips and screen-reader labels use `bi.takePhoto` / `bi.gallery`.
- The "Upload / Capture Photo" modal was removed from this page. Picking a file updates the photo directly (same type and 5 MB checks, same toasts).
- `views/personal-info-detail.html` still uses the original round avatar with the modal.
- File: `scss/components/_application.scss`

## 8. Dashboard Configuration page (`views/dashboard-configuration.html`)

- Rebuilt from the LOSPROD `dashboard-configuration.html` using the LOS-2026 shell and components (the old `ux-*` / `widget-box` markup is not used).
- **Sidebar:** Miscellaneous → **Dashboard Configuration** (`misc.dashboardConfig` in `js/menu.js`).
- **Info boxes:** Active Users · Current Logins · Total Branches · Total Active Products · Active Schemes (`.dash-summary` + `.los-info-box`).
- **Toolbar:** Collapse (charts only), Customize Dashboard (switches for the 5 widgets, saved as `los.dcHidden`), Team Viewer (All / User 1 / User 2 / Credit Officer 1, saved as `los.dcScope`). Picking a user scales the chart figures and filters the request list to that user's records (demo data).
- **Charts:** Schemes Expiry Status (pie) · Record Creation Summary YTD (bar) · Report Bucket Status T-1 (doughnut with total in the centre) · EOD Process Time (line) · Notification Summary T-1 (stacked bar, users vs clients).
- **Configuration requests table:** Request ID, Master Type, Sub-Master Type, Transaction Type, Creation Date, Created By, Status, Cycle Time. Has search, sorting, paging, export, and status chips (All / Pending / Approved / Rejected) that filter the rows.
- New element `.los-chart-card__center` shows a total inside a doughnut (`scss/components/_chart-card.scss`).
- Script: `js/pages/dashboard-configuration-page.js`. Text keys: `dc.*` and `nav.misc.dashboardConfig` in `js/locales.js` (EN / AR / ES).

## 9. Collapsible panel bottom space (global)

- Collapsible panels (`.los-panel--tinted`): body bottom padding `1.25rem` → `.1rem`. The last row of fields already has a `1.15rem` bottom margin (room for the error line), so the space was counted twice.
- Table panels (`.los-panel__body--flush`) are unchanged.
- File: `scss/components/_cards.scss` (+ `css/styles.css`)

## 10. Sub Product Definition header (`views/sub-product-definition.html`)

- Now matches Scheme Definition: a Sections button before the breadcrumb (one for each tab, and only the current tab's button shows), and the section list starts hidden.
- Collapse All moved from the tab bar to the page header.
- Icon-only Back / Save / Submit added to the header. The Save handler also responds to `[data-spd-save]`.

---

## 11. Back to top button (all shell pages)

- Round primary button, bottom-right (bottom-left in RTL). Appears after scrolling 300px, smooth-scrolls to the top (instant with reduced motion).
- Injected once by `js/shell.js`, so every page with the app header gets it; login does not.
- On pages with the floating action menu (`.los-fab`), it sits centred above the FAB; the FAB menu covers it when open.
- Tooltip / aria-label: `common.backToTop` (EN/AR/ES) in `js/locales.js`.
- Styles: `scss/components/_back-to-top.scss` (compiled block appended to `css/styles.css`).

## 12. User Preferences (in progress)

A Preferences flyout (opens from the right) where users choose a template, theme, font size and spacing. It is built in steps.

**Decisions (defaults agreed):**
- Templates are preset combinations of theme, font size and spacing. The user can still change each setting after picking a template.
- Font size: Small 13px · Default 14px · Large 16px.
- The Dark mode switch in the user menu stays as a shortcut and stays in sync with the flyout.
- The flyout opens automatically after login until the user saves preferences.
- Preferences are saved per user (`los.prefs.<username>`).

**Step 1 – Design tokens (done)**
- New partial `scss/base/_preferences.scss` (compiled block added after the theme tokens in `css/styles.css`).
- `html[data-font="sm|lg"]` scales the root font size (92.857% / 114.286%). Every font size uses rem, so the whole UI scales.
- `data-density="compact|comfortable|spacious"` sets the `--los-space-*` tokens: field gap, control padding, panel header and body padding, gap between panels, table cell padding, column gutter.
- Comfortable equals the values used today. Nothing changes on screen until components use the tokens (Step 2).

**Step 2 – Components use the tokens (done)**
- Two new tokens: `--los-space-control-h` (input height: 2.5rem, which is 40px at the default size; Compact 2.15rem, Spacious 2.85rem) and the table cell padding is now based on the default table (`.7rem`; Compact `.45rem`, Spacious `.9rem`).
- Now using the tokens:

| Component | Property | File |
|---|---|---|
| `.los-field` | bottom margin, control height and padding, lookup icon position | `_fields.scss` |
| `.los-panel__head` / `__body`, tinted header | padding | `_cards.scss` |
| `.los-card` | padding | `_page-header.scss` |
| `.los-table` / `.los-table--compact` | cell padding | `_datatable.scss` |
| `.row.gx-4` (form columns) | `--bs-gutter-x` | `_preferences.scss` |
| `.los-panel.mb-2` (stacked panels) | bottom margin | `_preferences.scss` |

- Fixed a mismatch: the tinted panel header was `.4rem 1rem` in `styles.css` but `.6rem` in `_cards.scss`. The SCSS now matches what the page actually showed (`.4rem` at the default spacing).
- Login is unchanged (its password toggle still assumes a 40px input). Login has no user preferences.
- Test: add `data-density="compact"` / `"spacious"` or `data-font="sm"` / `"lg"` to `<html>` in DevTools.

**Step 3 – Apply settings before the page paints (done)**
- New `js/prefs-boot.js`. It replaces the inline startup script that was copied into 13 views, so every app page now loads `<script src="../js/prefs-boot.js"></script>` (after the Bootstrap link, before `styles.css`).
- `views/login.html` keeps its own inline script (no user, so no preferences).
- It does what the old script did (theme, language/RTL, sidebar) and also sets `data-font` and `data-density`.
- Reads `los.prefs.<loginId>` for the signed-in user. If nothing is saved, the theme falls back to `los.theme` and then to the OS setting, exactly as before.
- Unknown or corrupt values fall back to the defaults. With Theme = System, the page follows the OS when it switches light/dark.
- `window.LOS_PREFS` (read / save / current / apply / resolveTheme / sanitize) is there for Step 5 to reuse.
- Tested in Node with a fake browser: no prefs, OS dark, legacy `los.theme`, saved prefs, invalid values, corrupt JSON, Arabic + sidebar, save, another user's prefs. All pass.

**Step 4 – Preferences flyout (done)**
- `js/shell.js` renders a Bootstrap `offcanvas-end` panel (`#prefsPanel`) on every app page (not login). It opens from the right, and from the left in Arabic/RTL.
- **User menu → Preferences** is now a button that opens the panel (`#prefsLink`, `data-bs-toggle="offcanvas"`).
- Contents: title and intro · **Templates** (4 cards with a mini preview of colours, spacing and text size, plus a "Custom" badge when the settings match no template) · **Theme** Light / Dark / System · **Font size** Small / Default / Large · **Spacing** Compact / Comfortable / Spacious · footer **Reset to default** + **Done**.
- The controls are radio groups (`input.btn-check` + label), so arrow keys and screen readers work. When the panel is built, the current values are pre-selected from `LOS_PREFS.current()`.
- Templates are defined in `js/prefs-boot.js` (`LOS_PREFS.TEMPLATES`, `matchTemplate()`): Standard (light/md/comfortable), Data-dense (light/sm/compact), Easy reading (light/lg/spacious), Night (dark/md/comfortable).
- With nothing saved, the theme is the actual light/dark value (old Dark mode setting or OS), so a new user sees Standard (or Night) selected rather than "Custom".
- New reusable `.los-segmented` control. Styles: `scss/components/_prefs-panel.scss` (compiled with Sass, appended to `css/styles.css`).
- English text: `prefs.*` in `js/locales.js` (Arabic/Spanish in Step 7; English shows until then).
- Checked in headless Edge: light (new user), dark + large + compact (Custom badge), Arabic (panel on the left).

**Step 5 – Preferences behaviour (done)**
- New `Preferences` module in `js/app.js` (`LOS.Preferences`). Every change applies at once and is saved for the signed-in user through `LOS_PREFS.save()`.
- Picking a template sets theme, font and spacing. Changing any single option afterwards selects no template and shows the "Custom" badge. **Reset to default** returns to Standard. **Done** closes the panel.
- The header **Dark mode** switch now calls `Preferences.update({ theme })`, so it saves per user too, and the panel and switch always match. `los.theme` is still written so the login page keeps the last theme.
- Events: `los:prefschange [prefs, previous]` on every change; `los:themechange [light|dark]` only when the visible theme changes.
- Charts (`js/components/charts.js`): label size is 11px × (root font / 16), so 10.2 / 11 / 12.6px. Charts redraw when font or spacing changes.
- Compact field gap raised from `.8rem` to `1rem`. At `.8rem` the helper line ("Calculated from date of birth") ran into the next row's label.
- Tested in headless Edge with a scripted click-through: template → single option → header switch → template → Reset → System. HTML attributes, saved value, selected template, Custom badge, switch, chart font size and events were all correct. Screenshots of Basic Details in Data-dense and Easy reading look right.

**Step 6 – Open the panel after login (done)**
- `js/pages/login-page.js` sets a one-time flag `los.prefsPrompt` in sessionStorage when login succeeds.
- `LOS.Preferences.promptAfterLogin()` (`js/app.js`): the first app page after login (the dashboard) clears the flag and, **if this user has never saved preferences**, opens the panel about 350ms after load.
- Closing the auto-opened panel (Done / ✕ / Esc / clicking outside) saves the current settings as the user's. It therefore shows **once per user**, not on every login, and not again on later page loads.
- Tested in headless Edge: real login as `maker` → dashboard with the panel open · flag set, no prefs → opens, closing saves Standard · flag set, prefs exist → does not open · no flag → does not open.
- **Reverted (2026-11-27):** the panel no longer opens after login. It opens only from User menu → Preferences. Login no longer sets `los.prefsPrompt` and `promptAfterLogin()` is removed. `Preferences.init()` clears any leftover flag from an older session.

**Step 7 – Translations (done)**
- 27 `prefs.*` keys added in Arabic and Spanish in `js/locales.js`. A script confirmed that EN, AR and ES have exactly the same keys.
- Checked in headless Edge with Large font (the widest case): Arabic reads right to left with the panel on the left; Spanish "Predeterminado" fits its button.
- Please have a native speaker check the wording, especially the Arabic names: قياسي / كثيف البيانات / قراءة مريحة / ليلي.

**Step 8 – Full test pass (done)**
- Automated run in headless Edge: 13 app pages × 6 combinations = 78 checks. Each check covered: settings actually applied, JavaScript errors, sideways scrolling, helper/error text overlapping the next row's label, clipped text on buttons and in the panel.
  - Light · Default · Comfortable · EN
  - Dark · Small · Compact · EN
  - Light · Large · Spacious · EN
  - Dark · Large · Compact · **AR (RTL)**
  - Light · Small · Spacious · **ES**
  - Light · Large · Spacious · **phone width 390px**
- Result: all 78 applied their settings; no JS errors, overlaps or clipped text. **4 pages scrolled sideways** (Dashboard in 3 combinations, Dashboard Configuration on phone width).
- Cause (a bug that existed before this work): the hidden screen-reader table behind each chart had `.visually-hidden` on the `<table>` itself, and a table can't shrink below its content. Dashboard Configuration overflowed on phones even with default settings; larger text and longer Spanish labels exposed it on the dashboard too.
- Fix (`js/components/charts.js`): the hidden class now sits on a wrapper `<div>` around the table. All 4 cases plus the default controls re-tested clean.

## 13. Theme options mock (`mocks/theme-options.html`)

- Design mock only: a standalone page with no app CSS or JS. Three theme directions, each in light and dark, shown on a typical LOS screen. Switch with the top bar or use `?theme=a|b|c&mode=light|dark`.
  - **A · Classic Blue:** today's look, tidied up. Inter, blue `#0063BA`, 8px corners, outlined fields with the label on the border.
  - **B · Ledger Green:** editorial, banking feel. IBM Plex Serif headings + Plex Sans, teal `#0F766E`, warm background, dark-green header, 4px corners, label-above fields.
  - **C · Indigo Modern:** soft, modern feel. Plus Jakarta Sans, indigo `#4F46E5` + coral, 14px corners, shadows, filled fields, pill-shaped buttons.
- Decision: build **all three** as a setting in the Preferences panel (section 14).

## 14. Colour themes in Preferences (Classic Blue · Ledger Green · Indigo Modern)

- **Preferences panel:** a new **Theme** section at the top with three preview cards. Each name is shown in its own font. The former "Theme" group (Light / Dark / System) is now **Appearance**. Every theme works in light and dark.
- **Saved setting:** `skin: "classic" | "ledger" | "indigo"` in `los.prefs.<loginId>`, set as `<html data-skin>` by `js/prefs-boot.js` before first paint. Templates do not change the theme. Reset returns to Classic Blue.
- **Fonts:** loaded only when needed (`LOS_PREFS.loadFonts`). Ledger: IBM Plex Sans + Serif. Indigo: Plus Jakarta Sans. All are loaded when the panel opens so the cards preview correctly. Arabic still uses Noto Sans Arabic.
- **Styles:** new `scss/base/_skins.scss` (last in `main.scss`; compiled block at the end of `css/styles.css`). **Classic Blue = no rules at all**, so it looks exactly as before.
  - Theme colours use `html[data-skin]` so they beat the base `:root` / `[data-bs-theme]` values.
  - Component overrides use `:where(html[data-skin])` so they keep the base selector strength. Error, disabled and search-field states still win.
  - **Ledger Green:** teal `#0F766E`, warm paper background, **light header with a dark-green sidebar**, serif headings, 4px corners, small uppercase labels above fields, teal rule under panel heads, ruled table headers, coloured edge on info boxes.
  - **Indigo Modern:** indigo `#4F46E5` + coral, deep-indigo sidebar, Plus Jakarta Sans, 14px corners, soft shadows instead of borders (light mode), filled rounded fields with a focus glow, soft secondary buttons.
  - Both: white dashboard info boxes with coloured value pills, primary-button hover in the theme colour, recoloured header/sidebar icons and dropdown arrows, themed application summary bar.
- **Change from the mock:** Ledger's header is light rather than dark green. A dark header would make the header dropdowns' text unreadable without more work, so the green identity comes from the sidebar.
- **Charts** (`js/components/charts.js`): brand series (blue / navy / cyan / sky / amber) follow the theme; green / red / gray keep their status meaning. Chart text uses the page font, and charts redraw when the theme changes.
- **Text:** `prefs.skin.*` in EN / AR / ES; `prefs.theme` relabelled Appearance / المظهر / Apariencia.
- **Fixes found while testing:** labels above fields clipped their descenders (line height 1 → 1.3); the theme dropdown arrows lost to a more specific base rule (specificity matched, search and error states excluded).
- **Tested in headless Edge:** 65 checks (13 pages × Ledger light EN · Indigo dark Large Compact **AR** · Ledger dark Small Compact **ES** · Indigo Large Spacious **phone width** · Classic regression). All applied their settings with no errors, sideways scrolling, overlaps or clipped text. Scripted panel click-through: theme → template → theme → Reset all correct.

## 15. Section menu turns blue when pinned

- The application section menu (`.los-app-nav`: Basic Details · Customer · Asset Details …) now gets a blue background while it is pinned under the header on scroll. Links turn white (inactive 80% white), and the active underline turns white. It returns to the white card style when you scroll back up.
- `js/components/application.js`: new `syncStuck()` adds `.is-stuck` while the menu is sticky and at its pinned position. It runs on scroll (any scroll container, once per frame), on resize and after the menu renders. When the menu is not sticky (below lg on pages with a form section nav), it never turns blue.
- Styles: `scss/components/_application.scss` (also applied to `css/styles.css`). Uses `--los-primary`, so Ledger Green and Indigo Modern show their own theme colour.

## 16. New icons: Sections toggle and Save

- **Sections toggle** (`.los-section-nav-toggle`, beside the breadcrumb): the arrow is now a hamburger (three lines). It no longer rotates when opened or in RTL; `aria-expanded` still carries the state. Pages: Basic Details, Scheme Definition, Sub-Product Definition (both tab toggles). The rotate rules were removed from `scss/components/_section-nav.scss` and `css/styles.css`.
- **Save** (icon-only button in the page header): the tick is replaced by a floppy-disk icon, new file `assets/images/svg/save.svg` (white, 24px canvas). The disk fills most of the canvas (3–21) with a 2px stroke, so it reads larger than the other 14px button icons without changing the shared `.los-btn__icon` size. Pages: Basic Details, Personal Info Detail, Scheme Definition, Sub-Product Definition. `check.svg` is kept for other uses.

## 17. Section list opens / closes with animation

- Clicking the hamburger Sections button now animates the list (0.3s) instead of switching instantly.
  - **≥ lg:** the left column slides between 11.5rem and 0 while the list fades; the form widens / narrows with it. The list keeps its width while sliding, so its items don't re-wrap.
  - **< lg:** the horizontal strip above the form folds up / down and fades.
- The hidden list uses `visibility: hidden` instead of `display: none`, so it is still skipped by Tab and screen readers.
- `js/components/form-sections.js`: the toggle adds `.is-nav-animating` for the duration (clips the list while it moves, so it doesn't spill over the form). Scroll-spy refresh now runs after the animation ends.
- Styles: `scss/components/_section-nav.scss` (also in `css/styles.css`). No animation with "reduce motion" turned on.

## 18. Scheme Definition: search (lookup) fields

- Matched to the reference page (`LOSPROD/1-Html/views/scheme-definition.html`, `.input-searching` fields): **49 fields** on our Scheme Definition now use the existing lookup component (`.los-field--search` + `js/components/lookup.js`, as on Basic Details). The search icon opens a filterable pick-list.
  - **Scheme Definition tab:** Financier, Product, Product Sub-Type, Loan / Indexation Currency, Repayment Type, Int. Amortization Method, Compute Installment On, Inst. Due Date Method, Principal / Interest Repayment Freq., Loan Eligibility Calc., Inst. Commence From, Interest Rate Basis, Round Off, Appropriation Codes, Initiate Disc. Factor, Interest Charging Starts From, MI / BPI Recovery, Installment Recovery Type, Rate Type, Eligibility Type, Bulk Payment Lock-in Starts From, Bulk Payment Applied From, Min / Max Bulk Payment Parameter, Foreclosure Lock-in Starts From, Min / Max Rebate Parameter, Resch. Lock-in Starts From, Interest Computed, Computation of Profit.
  - **Scheme Charges:** Master Charge, Calculation Type, Calculated On, Rec / Pay, Rec From / Pay To, Level, Currency, Event, Date Unit, Rule, Stage, Module.
  - **Basic Eligibility:** Eligibility Type, Income To Be Used, Rule. **Valuation Details:** Asset Type.
- Selects (Product, Product Sub-Type, Round Off, Initiate Disc. Factor, Computation of Profit) list their own options. Text inputs got sample `<datalist>` options (34 lists before `</form>`, shared where fields mean the same thing, e.g. currency, frequency, lock-in start, rule). Sample values are English only, like Basic Details; replace them with service data.
- Not copied: the reference's table search box (our tables already have their own search).

## 19. Searchable select (dropdown with a search box)

- **New reusable component:** add `data-los-select-search` to any `.los-field` `<select>`. Script `js/components/select-search.js`, styles `scss/components/_select-search.scss` (`.los-combo`, `@use`d after fields; compiled block before `.los-tabs` in `css/styles.css`).
  - The `<select>` stays in the form (value, `required`, `change` events, translated option text) but is hidden. A toggle button (also `.los-field__control`, so hover / focus / disabled / error / theme styles apply) shows the chosen option. Its panel has a filter box and a listbox.
  - Filter matches anywhere in the option text, ignoring case and accents, and bolds the match. The chosen option has a tick, and the list opens scrolled to it. The panel opens upwards when there is no room below.
  - Keyboard: ↓ / Enter / Space or typing a letter opens it (the letter starts the search); ↑ ↓ Home End move; Enter picks; Esc closes (without closing a parent modal); Tab closes.
  - Validation: `LOS.validate` still checks the `<select>`. Focus is passed to the toggle, and the error clears on pick. The language switch re-reads the option text. After changing the select by script, call `LOS.selectSearch.refresh(select)` or fire `change`.
  - Text keys reused: `lookup.filter`, `lookup.empty`, `pd.select`.
- **Basic Details → Nationality** now uses it, with **20 nationalities**: Indian, American, Canadian, Sri Lankan, Australian + Emirati, Saudi, British, German, French, Spanish, Italian, Japanese, Chinese, Singaporean, Pakistani, Bangladeshi, Nepalese, Egyptian, Mexican. New keys `bi.nat.*` in EN / AR / ES.
- **Components page:** new "Searchable Select" section (`#kit-select-search`, nav link, `kit.selectSearch` in EN / AR / ES): default with 20 countries, required, disabled, error.
- **Tested in headless Edge:** open, filter, keyboard pick, type-to-open, Esc, required error → focus → cleared on pick, Arabic (RTL) option text and layout, panel placement, components page states. No JS errors.

## 20. Product / Sub Product / Scheme updated to the field spec (2026-11-20)

The field list (Product, Sub-Product, Schemes, Product Master (Corp), Sub-Product Master (Corp)) was applied to the Definition forms (opened by **Add** on each Master page). The Master list pages' sample rows now use the spec's products and sub-types. Option values are master data, so they are English only, like the existing datalists.

- **New component: dual list (`.los-transfer`).** For the spec's "Available / Selected" pairs. Add `data-los-transfer` to a `.los-field` that wraps a `<select multiple>`. The select stays in the form and holds the value, but is hidden. It is replaced by two native listboxes (Available / Selected), each with a filter box and a count, plus Add / Add all / Remove / Remove all buttons. Double-click or Enter moves the highlighted items. `required` means at least one item must be selected. RTL flips the arrows. Below md the lists stack and the arrows point down / up. Script `js/components/transfer.js` (`LOS.transfer.refresh(select)`), styles `scss/components/_transfer.scss` (`@use`d after select-search; compiled block before `.los-tabs` in `css/styles.css`). Keys `transfer.*`.
- **New helper `LOS.toggleFields($section, on)`** (`js/components/ui.js`): shows a section and enables its controls, or hides it and disables them. Disabled controls are skipped by `LOS.validate`.
- **Product Definition:** Segment → **Retail / Corporate** (Retail, Corporate; SME removed). **DM Code** is now mandatory. New **Corporate Details** panel, shown only for Corporate: Risk Type, Risk Category, Product Group (lookups), Clean Up Frequency, No. of Days of Clean Up, Accept Limit Transfer From / To (lookups), and 10 tick boxes (Revolving … Covenants Applicable). The page now also loads `lookup.js` and `form-sections.js`.
- **Sub Product Definition (Sub Product tab):**
  - Product: the 16 products from the spec, as a searchable select. Retail / Corporate is now an editable dropdown that defaults from the product.
  - Facility Type, Purpose of Loan, Disbursement Locking, Reset Logic and Float Rate Effective Frequency are dropdowns with the spec values. New fields: Financing Concept, Collateralized, Float Rate Effective Date (1st–14th of the month).
  - Allocation Sequence Logic → **Allocation Sequence No.** (numeric).
  - Collateral checkboxes → dual list (29 types). New panel **Business Centres & Locations** with two dual lists (3 centres; 112 locations, kept as `LOCATIONS` in the page script).
  - New **Corporate Details** panel (Corporate only): Risk Type Description and Risk Category (mandatory lookups), Finance % Req. / Max Available % / Max Tenure Req. tick boxes, Available / Selected Pricing Codes (at least one required).
- **Scheme Definition:**
  - Mandatory changes. No longer mandatory: Scheme Description, Product Type, Offer Validity, Appropriation Code, Eligibility Type, Bulk Payment Time Interval. Now mandatory: Inst. Rounding Logic, Include Income Deduct. Debt. **Save** (draft) now needs Financier + Product Sub-Type instead of the description.
  - New fields: Valid From / Valid To (dates; Valid To can't be earlier), Due Period Required, Days in Year.
  - Changed fields:
    - Product → **Product Type** (11 types). Sub-types follow the type; with no type chosen, all 16 are shown.
    - Int. Amortization Method → Flat / Reducing (it now also captures "Flat/Reducing").
    - Inst. Commence From → **Interest Commence From** (date).
    - Computation of Profit → **Recomputation of Profit** (Yes / No).
    - No. of Step-Up → **Max Step Up** (text).
    - Bulk Payment Applied From → **Immediate / Due Date**.
  - Field types:
    - Dropdowns instead of lookups: Principal / Interest Repayment Freq. (Months / Years / Days), Loan Eligibility Calc. (Minimum / Maximum / Average).
    - Dates: Interest Charging Starts From, Foreclosure / Resch. Lock-in Starts From.
    - Numeric: Bulk Lock-in Starts From.
    - Day Count Convention for BPI is now a lookup.
  - Lookup values replaced with the spec lists: Financier, currencies, Repayment Type, Compute Installment On, Due Date Method, MI / BPI Recovery, Installment Recovery Type, Rate Type, Eligibility Type, Bulk / Rebate parameters (now separate lists), Interest Computed. 7 unused datalists removed.
- **Kept although not in the spec** (to confirm): Product Financing Concept; the (Arabic) / (Spanish) descriptions, used for "Description 2 / 3"; Scheme DM Code, Status and Interest Rate Basis; the "Allowed?" switches for Foreclosure / Reschedulement / Advance Appropriation; Sub Product Parent Facility and Multi Facility; the whole Sub Product Parameter tab.
- **Spec values cleaned up:** duplicates removed (Property, Asset & Vehicle Finance, repeated locations); test entries dropped (`test`, `TEST`, `Google`, `Consumer Durable1`, "Educational Loan **Test**"); spelling fixed (Temporary, Privileged, Excavator, Refrigerator, Debentures, Ilorin, Makurdi).
- **Text:** 52 new keys + `spd.allocSeq` renamed, in EN / AR / ES (key sets checked identical). Please have the Arabic and Spanish wording reviewed.
- **Tested in headless Edge** (37 checks): the 3 Master and 3 Definition pages load with no JS errors. Checked: Corporate panels show / hide and enable / disable; dual list filter, add, remove all and count; required pricing-code error appears and clears; Product Type → sub-types; Scheme required set matches the spec; Valid To minimum; Arabic labels and RTL; no sideways scroll at 390px.

## 21. Lead module (BRD §13 Lead: 13.1 Lead List + 13.2 Lead Creation) (2026-11-20)

Built only from the existing components and styles (`.los-card`, `.page-header`, `.los-panel--tinted`, `.los-field`, `.los-field__group`, lookup, searchable select, datatable, `.los-alert`, `.los-status`, `.los-kv`, Bootstrap modals). **No new SCSS or CSS.** The only layout helpers are Bootstrap utilities (`flex-grow-0 flex-shrink-0 w-25` on the country-code selects).

- **Sidebar:** new **Sales → Lead** group (`lead-manager.svg`): Lead List · Lead Creation · Rejected Lead List (`js/menu.js`). It is the first item in the menu, matching the BRD path "Hamburger Menu → Sales → Lead".
- **Shared data:** `js/pages/lead-data.js` (`window.LOS_LEAD`) holds the master data (active branches, Product → Sub Product → Scheme with amount/tenure limits and fixed/variable rates, Charges Master, dealers, employees), seed leads, LMS customers (CIF) and exposure. It also provides the lead store, `dedupe()` and `exposure()`.
  - Leads are kept in **sessionStorage** (`los.leads`), so the flow works across pages and every new browser session starts from the seed.
  - Master values are English only, like the other masters.

**Lead List** (`views/lead-list.html`, `js/pages/lead-list-page.js`, §13.1)
- Columns: checkbox · Lead ID · Name · ID Number · Mobile No · Product · Sub Product · Scheme · Source · Lead Type · Created By · Creation Date. Search, sort, paging and export come from the datatable. Chips filter All / Hot / Warm / Cold.
- Online channel and social media leads show an **Online Channel** flag, and their Created By is "Online Relationship".
- Clicking a row or its Lead ID opens the lead on Lead Creation with the values filled in.
- **Bulk decisioning** (enabled once rows are selected):
  - **Convert To App:** confirm, then each lead gets a new Loan Application Number and is allocated to a Lending Officer (shown in a toast).
  - **Reject Lead:** the reason dropdown is mandatory; **Other** shows a mandatory free-text reason. Rejected leads move to the Rejected Lead List.
- **Cold leads** inactive for more than 30 days (`LOS_LEAD.COLD_DAYS`) are auto-closed on load and appear in the Rejected Lead List as "Auto-closed (Cold)". The seed includes one such lead (98).

**Lead Creation** (`views/lead-creation.html`, `js/pages/lead-creation-page.js`, §13.2.1 – 13.2.5)
- **Panels:** Lead Creation · Dedupe Search Results (shown after a search) · Customer Details / Business Details. The panel title follows Customer Category.
  - Individual: Customer Details plus Nationality.
  - Corporate / Group: Company Type, Business Type, Company Name, Date of Registration, Country of Registration, Registration No.
- **Conditionally mandatory fields:**
  - Dealer Name (lookup) when Lead Source = Dealer.
  - Referral By when Lead Source = Referral; then Employee Name (lookup) or Others (free text).
  - Campaign Name when Lead Source = Campaign.
  - Hidden fields are disabled, so they are not validated or saved.
- **Product → Sub Product → Scheme:** each list filters the next. Required Amount and Tenure show the scheme limits underneath and are validated against them (and must be > 0).
- **Validations:**
  - TIN as ID Type: numbers only (special characters are removed while typing), max 14 digits. The value is copied into **TIN No**, which becomes read-only.
  - Mobile and Alternate No: country code (+679 by default), 7 – 10 digits.
  - Email format.
  - Names: letters only.
  - Age is calculated from Date of Birth; it must be between 18 and 70.
  - Registration date cannot be in the future.
- **Dedupe Search** (§13.2.3):
  - Matches TIN, mobile or email against LOS leads and applications and LMS customers (CIF).
  - When there are matches: "Record already present" Yes/No prompt, then the results table (Lead ID, App ID, CIF No, Customer Name, ID Type/Number, Mobile, Email, Application Stage, Customer Status, Branch, Originated From, **Exposure Link**, **Populate**) with alerts above it.
  - The header chip shows **Dedupe: Pending / Completed**. Changing ID Type/Number, mobile, email or TIN after a search resets it to Pending.
- **Hard alerts on Save / Convert To App** (BRD wording):
  - Dedupe Search not performed.
  - Existing active lead (any product).
  - Same product already at application stage.
  - Also: blacklisted customer (see open items).
- **Alert only (does not block):** previously rejected lead.
- **Populate** (row link, or the footer button with the selected radio row; the first row is pre-selected):
  - CIF record: customer details, plus a toast with the number of documents fetched.
  - Rejected lead: everything captured on the original lead.
  - Active lead or application: customer details only.
- **View Exposure** (§13.2.4): modal with Customer Name, an Exposure Status filter (All / Closed / Disbursed / In Process / Rejected), totals (facilities, outstanding, overdue) and a facilities table.
- **Calculate EMI** (§13.2.5): Loan Simulator modal.
  - Inputs: Customer Name, Mobile, Product, Sub Product and Scheme are filled in automatically; Purpose; Amount; Tenure; Repayment Type (Standard / Balloon 30% / Flexi equal-principal); frequency (Daily / Weekly / Fortnightly / Monthly); Loan Start Date; fixed / variable rate from the scheme; First Instalment Date; First Visit Date.
  - Results: Charges Details with total; Simulated Details (finance amount, instalment, last instalment, total paid, total interest, first/last dates, no. of instalments, IRR %, life insurance, effective rate); paged repayment schedule; **Print** (all rows).
  - The BRD example (100,000 / 12 months / 18%) gives EMI 9,168, first row 7,668 principal + 1,500 interest, IRR 1.5%. The last instalment differs from the BRD by a few cents because of rounding.
- **Actions:** top Back / Save are icon-only, the bottom buttons are text (Back · Reset · Populate · Save · Convert To App).
  - **Save** creates the lead and shows its new Lead ID (header chip + toast); the page stays on the lead, so Convert To App can follow.
  - **Convert To App** saves, converts, allocates a Lending Officer, then returns to the Lead List.
- **Open modes:**
  - `?id=` an active lead → edit. The dedupe search must be run again before Save / Convert.
  - A rejected or converted lead → read-only with a banner.
  - Rejected leads offer **Re-Initiate Lead** (`?reinit=`): the form is filled in and editable; after the dedupe search, Save returns the lead (same ID) to the Lead List.

**Rejected Lead List** (`views/rejected-lead-list.html`, `js/pages/rejected-lead-list-page.js`, §13.2.6)
- Columns: Lead ID, Name, Customer ID, Mobile, Product, Sub Product, Source, Created By, Creation Date, Rejection Date, Rejection Reason.
- Chips: All / Rejected / Auto-closed (Cold).
- Clicking a row opens the lead read-only, where Re-Initiate Lead is available.

**Demo data for the dedupe scenarios**

| Enter | Result |
|---|---|
| Mobile `7458128` | Active lead 246 → hard alert |
| TIN `750649216` | Rejected lead 134 → warning; Populate fills the whole lead |
| TIN `830344942` + Product Personal Finance | Application 11201 for the same product → hard alert |
| TIN `821111078` | LMS customer CIF 31824 → Exposure (3 facilities), Populate (4 documents) |
| Mobile `2424376078` | Blacklisted CIF 78333 → hard alert |
| Any other values | No match → you can continue |

**Text:** 262 new keys (`nav.sales*`, `lead.*`, `ll.*`, `lc.*`, `dd.*`, `exp.*`, `emi.*`, `rl.*`) in EN / AR / ES; the key sets were checked to be identical. Please have the Arabic and Spanish wording reviewed.

**Tested in headless Edge** (no JS errors):
- Lead List: selection, reject validation (reason, Other), bulk reject and bulk convert.
- Lead Creation:
  - Required errors and every custom validation message.
  - TIN stripping and copy into TIN No.
  - Conditional fields and the Corporate switch.
  - Save with the new Lead ID.
  - EMI against the BRD example.
  - All 5 dedupe scenarios, Populate (rejected lead / CIF), Exposure filter, search reset on edit.
  - Hard alert on Convert without a search.
  - Read-only view and Re-Initiate → back in the Lead List.
- Arabic (RTL) Lead List and phone width.

## 22. Lead → application handoff: Inbox, Overview, Application Summary, Customer 360 (2026-11-23)

- **Data:** new `js/pages/app-data.js` (`window.LOS_APP`). An application is a lead with status `converted` in the lead store, so Convert To App feeds the Inbox directly.
  - 6 BRD stages (§11): Preliminary · Verification · Credit Assessment · Offering · Pre-Disbursement · Disbursement. Each has a TAT in hours (48 / 24 / 72 / 48 / 24 / 24), processing stages (e.g. Verification Maker / Checker) and an owner.
  - The stage timeline is rebuilt from the current stage and its start time. Earlier stages get fixed durations around their TAT, so the demo looks the same on every load.
  - Also computes: Completed %, estimated completion date (remaining TAT), approval date, loan agreement no. (after Offer Acceptance), existing customer (CIF match via dedupe).
  - Shared formatters: `LOS_APP.fmt` (date, date-time, money, duration).
- **Lead store (`lead-data.js`):**
  - 7 more seeded applications (8 in total) covering every stage. They include a returned application, a corporate application, a Top-Up, a Tranche, a Credit Review and one beyond TAT.
  - Priya Nair is application **11281** (the Basic Details demo).
  - Seed times are relative to "now" (`stageHoursAgo`, `createdDaysAgo`).
  - **Convert To App now allocates the application to the user who converted it** (BRD §14.1), at stage Preliminary. Before, it picked one of 3 Lending Officers in turn.
  - Existing browser sessions keep their old `los.leads`; open a new session to see the new seeds.
- **Inbox** (`views/inbox.html`, BRD §14.1). Sidebar: **Sales → General → Inbox**.
  - All 16 BRD columns, incl. Completed % (bar) and a red application number when beyond TAT.
  - Chips: All · Allocated to Me · Within TAT · Beyond TAT. Opens on *Allocated to Me* when the user has applications.
  - Click a row → Overview.
- **Application Overview** (`views/app-overview.html?app=…`, BRD §14.2):
  - Overview panel: 22 read-only fields.
  - Links: Customer 360 (works). Group Exposure, Link Analysis and the Loan Agreement No. show an "integration pending" toast.
  - Progress of Application: current stage, owner, Completed %, estimated completion, next stage and its owner.
  - Stage stepper (a returned stage shows in red) and App Tracker table: stage, processing stage, start, completed, TAT (red when beyond) and owner.
  - Status column: Completed / In Progress / Return / Not Started.
  - Stage names link to their screens; only Preliminary (→ Application Summary) is built, the others show a toast. A returned application shows the return reason.
- **Application Summary** (`views/app-summary.html?app=…`, BRD §15.3):
  - Uses the shared summary bar (`<body data-app-context>`: app-data.js sets `LOS_APPLICATION` for the open application) and the section menu.
  - **Application Summary** is the new first item of the section menu (`LOS_APP_NAV`); without `?app=` it opens the last application opened.
  - Headline figures: Total Score, Grade, Total Income SUM, Net Income.
  - Panels, one row per applicant (primary, joint applicant, guarantor): KYC · Credit Risk & Rating · Employment (Individual) or Business Details (Corporate) · Address & Contact · Financials · Collateral.
- **Customer 360** (`views/customer-360.html?app=…` / `?cif=…`, BRD §21.3). Sidebar: **Miscellaneous → Customer 360**.
  - Customer picker (searchable select) over LMS customers + new-to-MFL applicants.
  - Profile with badges (existing / new, status, risk).
  - Headline figures: active facilities, sanctioned, outstanding, overdue, deposits.
  - Tabs: Loans & Facilities (LMS + LOS applications, linked to their Overview) · Deposit Accounts · Repayment History (12-month dot grid) · Collateral · Guarantors / Related Parties.
- **Lead Creation:** Convert To App now opens the new application's Overview. A converted lead (read-only) shows **View Application**.
- **Styles:** new `scss/pages/_application-pages.scss` (`@use`d after login). The compiled block was inserted before the colour-theme block in `css/styles.css` and checked against a fresh compile.
- **Text:** 191 new keys in EN / AR / ES (key sets checked identical, 1290 each). Please have the Arabic and Spanish wording reviewed.
- **Tested in headless Edge (58 checks):**
  - Inbox columns, chips and default filter; row click.
  - All 8 applications on Overview, Summary and Customer 360: fields, 6 stages, links, no raw keys / `undefined` / `NaN`.
  - Returned and not-found states.
  - Convert → new application 11282 in the user's bucket at Preliminary.
  - Arabic (RTL) and Spanish; no sideways scroll at 390px; dark + Indigo; no JS errors.

## 23. Basic Details follows the open application (2026-11-23)

- `views/basic-info.html` now has `<body data-app-context>` and loads `lead-data.js` + `app-data.js` before `application.js`. The summary bar shows the open application (`?app=`, or the one last opened from the Inbox / Overview / Summary).
- `loadApplication()` in `js/pages/basic-info-page.js` fills the form from that application, before the derived fields (age, years of employment, initials) are calculated.
  - **Personal:** title, first / family name, date of birth, gender, resident status, nationality (new **Fijian** option, `bi.nat.fj`).
  - **Employment:** nature, designation, employer, date of joining.
  - **Identification:** the lead's ID type and number. The ID Type list now holds the lead's type instead of PAN Card.
  - **Contact:** address 1, country, mobile, alternate number, email.
  - **Product:** product, sub product, scheme, fixed rate from the Scheme Master, amount, tenure, monthly income.
  - **Referral:** lead source and Lending Officer.
  - Fields with no data are cleared, so nothing from Priya's demo values is left behind.
- **Photo:** the sample photo only shows for Priya Nair (11281). Everyone else gets initials; a company gets the company's initials.
- **Corporate applications** (11264, 11219): Applicant Type shows Corporate and only ID, contact, product and referral details are filled. A note explains that the Business Details screen is not built yet (`bi.corporateNote`).
- **Text:** 2 new keys in EN / AR / ES (1292 each).
- **Tested in headless Edge** (7 checks + the 58 from section 22 re-run):
  - Priya, an existing customer, a corporate applicant, and section menu → Basic Details for the last opened application.
  - Arabic labels; Save still flags the empty required fields; no JS errors.

## 24. Demo readiness, phase 1: one consistent data set (2026-11-26)

Goal: every screen a stakeholder can click shows the same leads and applications (the lead store, `lead-data.js` + `app-data.js`).

- **Data on every page:** all app views (not login) now load `lead-data.js` + `app-data.js` after `app.js`.
- **Global search** (`Search.records()` in `js/app.js`): searches applications and leads by number, name, mobile, ID / TIN or email (mobile and IDs also match on digits only). Results show sub product, stage or lead status, and the amount in FJD. Application → Overview; lead → Lead Creation (read-only when rejected). The mock list `LOS_MOCK_LOANS` (`LN-2026-…`) was removed from `js/menu.js`.
- **Dashboard** (`js/pages/dashboard-page.js`): every figure is now calculated from the store, so it agrees with the Inbox and the lead lists and follows conversions and rejections during the demo.
  - Info boxes: originated value and average = applications; denied value and % = rejected leads.
  - Charts: Task Completion (stages within / beyond TAT) · Application Status (Approved / Pending / Return / Rejected) · Product-Wise (share of applications per sub product) · Region-Wise (applications + active leads per Fiji division, by product) · Stage-Wise (the 6 BRD stages).
  - Worklist: real applications. New = Preliminary, WIP = later stages, Return = sent back, KIV = empty (no such status yet). A row opens the Overview. `LOS.worklist.mount({ queues })` and `dt.setQueues()` are new; the UI kit page keeps the mock queues.
  - Team Viewer: My Applications = allocated to / converted by me (leads: created by me); My Team and Entire Branch show everything (the demo has one team and branch).
  - New Application → Lead Creation, View Application → Inbox.
- **Personal Info** (`personal-info.html`, `<body data-app-context>`): rows are the open application's applicants (primary, joint applicant, guarantor). Individuals open the detail page (`?app=…&c=<index>`); companies have no link (Business Details not built).
- **Personal Info Detail:** filled from the application: borrower type, ID type / number, title, names, date of birth, gender; residency, nationality (new **Fijian** option) and blacklist for the primary applicant. Breadcrumb shows the person. The sample photo only for Priya Nair; otherwise initials (a company's initials for a company). Corporate applicants show the Business Details note.
- **Reset demo data** (user menu, with confirmation): leads and applications go back to the seed; the user stays signed in and preferences are kept. Sessions holding an older seed are reseeded automatically (`SEED_VERSION` in `lead-data.js`), so you no longer need a new browser window.
- **Header branch** names are now Fiji branches: Suva Central Branch (HO), Lautoka, Labasa (were Dubai / Abu Dhabi / Sharjah).
- **Text:** 8 new keys + 1 changed (search placeholder) + 3 branch names in EN / AR / ES (1300 keys each, sets identical).
- **Tested in headless Edge:**
  - 20 app pages: no JS errors or sideways scrolling.
  - Dashboard figures checked against the store, including the My Applications scope and a Return-tab row opening the Overview.
  - Convert a lead → dashboard, worklist and search update; Reset brings back the seed.
  - Search for name, mobile, application number and TIN.
  - Personal Info / Detail for 4 applications (individual, guarantor, corporate).
  - Arabic dashboard; no sideways scroll at 390px.

## 25. Demo readiness, phase 2: Lead → Disbursed workflow (2026-11-26)

One application can now go through every BRD stage (§11) live: Lead → Convert → Preliminary → Verification → Credit Assessment → Offering → Pre-Disbursement → Disbursement → Disbursed.

- **New screen `views/app-stage.html?app=…&stage=…`** (`js/pages/app-stage-page.js`): one page for the 5 stages after Preliminary, built only from existing components. It shows the summary bar, the current task (stage, processing stage, allocated to, time in stage against TAT, status), the stage panels, and Back · Save · Return · Submit (top Back / Save icon-only).
  - **Verification:** 6 checks (identity, residence, employment / business, income documents, references, credit bureau) with Result (Positive / Negative / Waived) and remarks, a "Set all to Positive" shortcut, and Field Visit (date, visited by, remarks).
  - **Credit Assessment:** Score, Grade, Debt Burden Ratio and Loan to Value (DBR / LTV update as you type). Financial Analysis covers income, expenses, net income, proposed EMI, collateral and LMS outstanding. Recommendation: amount, tenure and rate (checked against the scheme limits); decision Approve / Approve with Conditions (conditions required) / Decline; credit remarks.
  - **Offering:** the offer from the approved terms (amount, tenure, rate, EMI, Charges Master charges, net disbursal, conditions, offer date, valid 30 days), Print Offer Letter, and Customer Acceptance (Accepted / Declined by customer, date, mode). Accepting creates the Loan Agreement No. on the Overview.
  - **Pre-Disbursement:** beneficiary (customer / dealer / vendor; prefilled with the dealer when there is one), bank, account no. (6–16 digits), net amount; 5 compliance documents (all required); policy deviations.
  - **Disbursement:** amount, beneficiary, date, payment mode, transaction reference, first instalment date (after disbursement), and documents archived. Submit generates the LMS loan account (`LN-<year>-<app no.>`) and closes the application as **Disbursed**.
- **Preliminary:** Application Summary has **Submit** (also the floating "Submit" action) while the application is at Preliminary.
- **Workflow** (`LOS_APP.workflow` in `app-data.js`):
  - `submit` moves the application to the next stage and allocates it to that stage's pool user (Offering and Preliminary go to the Lending Officer).
  - `sendBack` returns it to any earlier stage; the reason is required and shown on the Overview and the stage screen.
  - `decline` closes it as **Declined** (Credit decision, or the customer declining the offer).
  - `save` keeps a draft.
  - Every action is recorded in `lead.history`, so the App Tracker shows real start / end times and who did each stage. Seeded applications keep generated times for earlier stages.
- **Screen states:**
  - Only the current stage can be edited.
  - Completed stages open read-only with what was captured. Seeded applications show sample values, with a note saying so.
  - Later stages show "not started" with a link to the current stage.
  - `app-stage.html` without a stage opens the current stage.
- **Wiring:**
  - Overview: every started stage links to its screen, and Open Application goes to the current stage. It shows Disbursed / Declined banners, and the stepper marks a declined stage in red.
  - Inbox: lists only open applications.
  - Dashboard: Rejected / Denied now include declined applications; Approved includes disbursed; the worklist and stage chart show open applications only.
  - Search: shows Disbursed / Declined.
  - Customer 360: a disbursed loan appears as an active LOS facility with its loan account; a declined one as rejected.
  - `LOS.flash()` (`ui.js`) shows the result toast on the next page.
- **Sample income:** applications converted during the demo have no income captured (Lead Creation does not ask for it). They get sample income and expenses sized to the loan, and generated scores are now 650–799 (grades C–A), so Credit Assessment shows a realistic DBR and grade.
- **Text:** 138 new keys in EN / AR / ES (1438 each, sets identical). Please have the Arabic and Spanish wording reviewed.
- **Tested in headless Edge:**
  - Full journey on a new application (11282): every validation (required fields, scheme limits, conditions, account digits, documents, archive), the toasts, and the Overview / tracker / Inbox / search / Customer 360 / dashboard afterwards.
  - Return 11257 to Preliminary; Decline 11264 at Credit Assessment.
  - Read-only completed (sample) and not-started screens.
  - Arabic; 390px on all 5 stages.
  - 74-page sweep (all applications × all stage screens + main pages): no JS errors, raw keys, `undefined` or `NaN`.

## 26. Demo readiness, phase 3: no dead ends, popups, demo script (2026-11-26)

- **"Soon" instead of dead links:** menu entries and sections without a screen stay visible (they show the full scope) but are muted. Clicking one shows "This screen is not part of the prototype yet."
  - Sidebar: 11 leaves under Security Master, Employee Management, Workflow, Reports and Miscellaneous (Holidays, Parameters, Prioritization). Leaves get a SOON badge; groups with no screens at all are muted. The toast names the full path, e.g. "Security Master › Security 1 › Maker". These entries no longer become the active item.
  - Application section menu: 25 sections (Income, Employment, Asset Details …). Dropdown items get a SOON badge.
  - Header: messages, email, documents, notifications, View all and My Profile.
  - Login: Reset Password shows the same message.
  - One handler for all of them: `[data-los-soon]` in `js/shell.js`. Styles: `.los-soon` and `.is-soon` in `scss/components/_feedback.scss` (+ `css/styles.css`); the badge takes the text colour, so it works on the blue sidebar and in white menus.
- **Global search:** choosing a **menu** result now opens the screen (before, it only highlighted the sidebar item). "Soon" entries are left out of the results.
- **Overview popups** (one modal; Print prints only the popup):
  - **Group Exposure** (§21.2): the applicant, the other parties on the application and related LMS parties. Totals: funded outstanding, overdue, in process (LOS), contingent (guarantees). One row per facility: party, exposure type (direct / joint borrower / guarantee), loan or application no., sanctioned, outstanding, overdue, status.
  - **Link Analysis** (§21.4): leads, applications and LMS customers that share a TIN, mobile, email, address or employer, plus parties on this application or on another one. Each record links to its screen.
  - **Loan Agreement No.:** agreement date and status, borrowers, approved terms, instalment, charges, net amount, first instalment, loan account, conditions and security.
  - Data: `LOS_APP.groupExposure()` / `linkAnalysis()` in `app-data.js`. Two LMS customers were added for parties on seeded applications: **Arun Nair** (CIF 52207, co-applicant on 11281: vehicle loan, savings) and **Hassan Ali** (CIF 44890, guarantor on 11201: closed home loan, personal loan 410.00 overdue, term deposit).
- **Floating action menu:** Submit / Approve / Decline / Return open the current stage's screen (where those decisions are made); Workflow opens the Overview; Comments and KIV show "Soon".
- **Lead List:** converting a single lead opens the new application's Overview, as Lead Creation does. Converting several stays on the list.
- **Fix (existed before):** at phone width the Overview scrolled sideways for applications with a stage beyond TAT. The screen-reader "(Beyond TAT)" note escaped the table's scroll box. `.los-table-wrap` now has `position: relative`.
- **Demo script:** `DEMO-SCRIPT.md`, a 25-minute walkthrough with set-up, logins, dedupe test values, the 11282 journey, return / decline, the customer views and answers to likely questions. A scripted dry run through the UI matched every step.
- **Text:** 40 new keys in EN / AR / ES (1478 each, sets identical).
- **Tested in headless Edge:**
  - 12 demo pages × 5 combinations: light EN, dark EN, Ledger Green ES, Indigo dark **AR**, phone 390px. All 60 clean: settings applied, no JS errors, sideways scrolling or untranslated keys.
  - Popups for 4 applications; "Soon" clicks; search; floating actions.
  - 74-page regression sweep and the full demo dry run.

## 27. Lead List and Inbox headers (2026-11-27)

Same change on both pages (`views/lead-list.html`, `views/inbox.html`):


- Breadcrumb now starts with a **Home** link (→ `dashboard.html`), as on Basic Details / Personal Info. Before, no crumb was clickable. Sales and Lead stay plain text (Sales has no screen; Lead is this page).
- The visible "Lead List" title was removed; the `<h1>` is kept as `visually-hidden` for screen readers.

## 28. Development process and gaps register (2026-11-27)

- New `CLAUDE.md`: project conventions and the 8-step development process (Baseline → Receive → Compare → Choose → Record → Plan → Build → Sync).
- New `docs/gaps.md`: the single register of features (SF-xx) and open questions (OQ-xx). The open items below were moved there.
- Step 0 baseline, Lead module (BRD §13): almost everything was already built. Chosen: SF-04…08 (build order 1–3). New questions: OQ-25…28.

## 29. Lead: Re-Initiate as a new lead, Customer Type, Group title (2026-11-27)

Build 1 from the Lead baseline (gaps SF-04, SF-05, SF-06). These are our proposals while there is no BA; the client can confirm them through OQ-25…27.

- **Re-Initiate creates a new lead (SF-04, §13.2.6):**
  - **Re-Initiate Lead** on a rejected lead (e.g. 134) fills the form but gives no Lead ID yet. **Save** creates a new lead (e.g. 250) that shows "Re-initiated from lead 134" with a link.
  - Lead 134 leaves the Rejected Lead List. Opening it shows "Re-initiated as lead 250" with a link, and Re-Initiate is no longer offered, even by typing the `?reinit=` URL.
  - Lead 134 stays **rejected** in the store, so the dashboard's Rejected and Denied figures still count it.
  - The dedupe search leaves out the lead being re-initiated.
  - Store: `LOS_LEAD.store.reinitiate(oldId, data)` and `store.rejectedOpen()` (`js/pages/lead-data.js`). The links are the fields `reinitFrom` / `reinitTo`.
- **Customer Type fixed to Main Applicant (SF-05):** Joint Applicant and Guarantor are still listed but greyed out. A note under the field reads "Joint applicants and guarantors are added in the application."
- **Group (SF-06):** Customer Category Group keeps the Corporate fields; the panel is titled **Group Details**.
- **Text:** 5 new keys + `lc.reinitMsg` reworded, in EN / AR / ES. Please have the Arabic and Spanish wording reviewed.
- **Tests (new `tests/` folder):**
  - Unit: `tests/lead-store.test.js`, 4 tests of the re-initiate rules. `tests/helpers/browser.js` loads the browser scripts into Node with an in-memory sessionStorage, so the scripts need no changes.
  - Screens: `tests/screens.mjs` drives headless Edge, with no install. Scenario `tests/scenarios/lead-reinit-custtype-group.mjs` covers the whole re-initiate journey, Customer Type and the Group title: 8 pages × 9 combinations (Compact / Spacious × Light / Dark × EN / AR, plus 390px). Result: 0 failures.
  - `tests/scenarios/sweep.mjs`: all 21 app pages load without errors. Result: 0 failures.

## 30. Lead Creation: Contact No label, Calculate EMI button (2026-11-30)

Fast-path visual tweak on `views/lead-creation.html`.

- **Contact No:** the "Mobile No / Phone No" label is now **Contact No**, and the placeholder reads "Enter Contact No". Only the wording of `lead.mobile` / `lead.mobileNo` changed (EN / AR / ES); the field, its validation and the stored `mobile` field are unchanged. Please have the Arabic and Spanish wording reviewed.
- **Button row:** **Calculate EMI** now comes first and is a secondary button; **Search** follows as the primary action.
- **Tests:** unit tests pass. Screen checks were not run: this machine has only Node 18, and `tests/screens.mjs` needs Node 24 (built-in WebSocket).

## 31. Loan Simulator: Principal vs Interest chart, live updates (2026-11-30)

Fast-path addition to the Loan Simulator popup on `views/lead-creation.html` (BRD §13.2.5, Retail and Corporate).

- **Loan Breakdown panel** (first in the results): a summary (Instalment Amount, Principal, Total Interest Amount, Total Amount To Be Paid) beside a **Principal vs Interest** doughnut. The two sit side by side on desktop (mirrored in Arabic) and stack on phones.
  - Built with `.los-kv` and `.los-chart-card` / `LOS.charts`, so the chart follows light / dark, the colour theme, language and RTL, and has an HTML legend, tooltips (amount and %) and a screen-reader table.
  - New modifier `.los-kv--split` (figures aligned to the end) in `scss/components/_cards.scss` and `css/styles.css`.
- **Live updates:** after the first **Calculate EMI**, changing Amount, Tenure, Repayment Type, Frequency, Loan Start Date or First Instalment Date updates the chart, summary, charges, Simulated Details and schedule within about 0.3 s. An invalid value shows its error, keeps the last valid results on screen and disables **Print** until it is fixed.
- **Code:**
  - The loan maths moved from the page script into `js/components/loan-calc.js` (`LOS.loanCalc.simulate / breakdown / addPeriods`). These are plain functions with no DOM, and the results are unchanged.
  - New `LOS.charts.update(id)` animates an existing chart to new data instead of rebuilding it.
  - The Lead Creation page now loads Chart.js.
- **Text:** 2 new keys, `emi.breakdown` and `emi.split`, in EN / AR / ES. Please have the Arabic and Spanish wording reviewed.
- **Tests:**
  - Unit: `tests/loan-calc.test.js`, 5 tests: the BRD 9,168 example, principal + interest = total for all repayment types, the split changing with tenure, a zero rate, and date steps. All 9 unit tests pass.
  - Screens: new scenario `tests/scenarios/emi-breakdown-chart.mjs` covers the first calculation, a live tenure change, an invalid amount and recovery. Together with the lead scenario: 81 pages, 117 checks, 9 combinations, 0 failures. `sweep.mjs`: 189 pages, 0 failures.
  - A DOM spot check confirmed the side-by-side and stacked layouts and the Indigo theme colours.
  - Note: this machine has Node 18, so the screen runs used a temporary WebSocket shim kept outside the project. Node 24 is still the documented requirement.
- **Colours:** blue and amber, from the shared chart palette. They are easy to tell apart in every theme, including for colour-blind readers. The dataviz validator flags some shades in the shared palette (very light amber in dark mode, a low-saturation Ledger teal). Those shades are used by every dashboard chart, so they were left unchanged.

## 32. Loan Simulator sliders and what-if rate (2026-11-30)

SF-09, our answer to OQ-29 (BRD §13.2.5, Retail and Corporate). Builds on P§31.

- **Sliders** in the Loan Breakdown panel, each with a value readout and a filled track:
  - **Required Amount:** the scheme's min–max, in round steps (e.g. Land Loan 10,000–500,000 in steps of 2,500).
  - **Tenure:** the scheme's min–max months, in steps of 1.
  - **Simulated Rate:** a what-if rate, the scheme rate ±5 points (never below 0) in 0.25 steps. A note shows the scheme rate. **Reset to scheme rate** appears when the two differ.
- **Sync:** dragging a slider fills the Amount / Tenure box above, and typing in a box moves the slider. The scheme's Fixed Rate field doesn't change; the simulated rate is not saved to the lead.
- **Live from the moment the popup opens.** The popup's **Calculate EMI** button is gone. Dragging updates within about 0.06 s, with no chart animation so it keeps up with the thumb. Typing updates after about 0.3 s, with the animation.
- **Purpose** is required only for **Print**. Simulated Details and the printout gain a **Simulated Rate (%)** row, marked "(scheme rate 18.00)" when it differs.
- **Code:**
  - `LOS.loanCalc.sliderStep` and `rateBand` in `js/components/loan-calc.js` (plain functions).
  - `LOS.charts.update(id, mode)` takes an optional mode ("none" = no animation).
  - New component `.los-range` (`scss/components/_range.scss`, mirrored in `css/styles.css`). Its fill flips in RTL.
- **Text:** 4 new keys (`emi.simRate`, `emi.schemeRate`, `emi.resetRate`, `emi.rateDiffers`) in EN / AR / ES. Please have the Arabic and Spanish wording reviewed.
- **Tests:**
  - Unit: 3 new tests (slider steps, rate band, rate effect). All 12 unit tests pass.
  - Screens: `tests/scenarios/emi-breakdown-chart.mjs` was rewritten. It covers opening live, slider ranges, each slider updating the box, summary and chart, the rate and Reset, box → slider sync, an invalid amount, and Print needing Purpose. With the lead scenario: 81 pages, 153 checks, 9 combinations, 0 failures. `sweep.mjs`: 189 pages, 0 failures.
  - Screenshots (Indigo theme; EN light, AR dark, 390px) confirmed the layout and the right-to-left fill. Runs used the Node 18 WebSocket shim (see P§31).

## 33. Project Guide (2026-12-01)

A team-only guide outside the prototype: `Los-2026-Dec/0-Guide/index.html` (open in Edge or Chrome, no server). It is not a client feature, so it has no SF row.

- **Sections:** Overview (counts, latest day, BRD coverage, project files) · Daily history · Features · Users & roles · Customer journey · Open items · Screens · Keeping it current. Search across the whole page, filter chips, light / dark, prints with everything expanded.
  - **Daily history:** every PROGRESS section grouped by date, newest first, with a short summary that expands to the full text, module and SF / OQ badges, and the gaps §8 history lines for that day. Sections 1–19 have no date and are listed under "Earlier".
  - **Features:** a catalogue of 39 features by module (Built / Partial / Planned / Soon) with screens, BRD § and P§ links, plus the SF register.
  - **Users & roles:** demo logins, what each role does, stage owners and TATs, applicant roles, customer categories, Team Viewer scopes.
  - **Customer journey:** Lead → Dedupe → Loan Simulator → Convert → the 6 stages → Disbursed, with end states, exception paths and Retail vs Corporate.
- **Kept in sync by a generator:** `node tools/build-guide.js` (plain Node, works on Node 18) writes `0-Guide/data.js` from PROGRESS.md, `docs/gaps.md`, `views/`, the sidebar and application section menus, `LOS_APP.STAGES`, the demo logins, `locales.js` and `tests/`. It warns when a view has no description.
  - Hand-written part: `0-Guide/content.js` (roles, journey details, feature catalogue, screen descriptions).
  - Parsing is in plain functions in `tools/guide-parse.js`.
- **`docs/screen-inventory.md`** is now generated by the same script: 22 views and 41 "Soon" entries.
- **CLAUDE.md:** Documents table and step 7 (Sync) now include the guide: update `content.js` when needed, then run the generator last.
- **Layout:** the content uses the full width of the window (no maximum width), as requested after the first review.
- **Prototype unchanged:** no change to `views/`, `js/`, `scss/` or `css/`.
- **Tests:**
  - Unit: new `tests/guide-parse.test.js`, 6 tests (ID ranges, PROGRESS and gaps parsing, Markdown escaping and links, literal extraction, and a check that the real PROGRESS.md and gaps.md parse completely). All 18 unit tests pass.
  - Guide page in headless Edge: no JS errors; no sideways scroll at 390px, even with every history entry expanded; search, filters, jump links (`#p-25` opens the entry and clears a filter that hid it) and the theme switch work; every in-page anchor and all 28 file links resolve. Screenshots: light desktop, dark desktop.
  - `tests/screens.mjs` was not used: this machine has Node 18 and it needs Node 22+ (built-in WebSocket).

## 34. Back chevron ahead of the breadcrumb (2026-12-01, fast path)

Visual tweak requested in chat. No data-model or workflow change, so no SF row.

- **Top Back moved:** the Back icon button is gone from the right-hand page-header actions on every page. Back is now a chevron link on the left, directly before the breadcrumb (tooltip + `aria-label` "Back", mirrors in RTL).
  - Pages: Overview, Stage, Application Summary, Basic Details, Customer 360 (still shown only when opened from an application), Lead Creation, Personal Details (detail), Scheme Definition, Sub Product Definition.
  - Product Definition had only a bottom Back; it now has the chevron too, for consistency.
  - Menu landing pages (Inbox, lists, masters, Dashboard, Personal list) have no Back and are unchanged.
  - Bottom text Back buttons are unchanged. Existing ids / data hooks (`#asBack`, `#c3Back`, `data-lc-back`, `data-st-overview`) moved with the link, so the page scripts still set the right target.
- **Styles:** new `.page-header__crumbs` (chevron + breadcrumb row) and `.page-header__back` in `scss/components/_page-header.scss`, applied by hand to `css/styles.css`.
- **CLAUDE.md:** the "Page actions" convention now says top Back is the chevron before the breadcrumb.
- **Tests:**
  - New `tests/scenarios/back-chevron.mjs`: on all 10 pages, no Back in the actions, chevron directly before the breadcrumb, on the same row, ahead of it in both LTR and RTL, mirrored in RTL, correct target. 99 pages, 9 combinations, 0 failures.
  - `sweep.mjs`: 189 pages, 9 combinations, 0 failures. Unit tests: 18 pass.
  - Note: run on Node 18 with a temporary WebSocket shim kept outside the project (as in P§32).

## 35. Stage stepper: clearer done and in-progress steps (2026-12-01, fast path)

Visual tweak requested in chat. No data-model or workflow change, so no SF row.

- **Done steps:** solid green marker (`#16A34A`) with a small white-on-green check badge on the end-side corner, green connector line, label in text colour (semibold). On the Overview stage track the completion date is in text colour, not grey.
- **In-progress step:** amber marker (`#D97706`) with a double ring (surface gap + amber) and a soft pulse (off when the user prefers reduced motion). The line into it fades green → amber (mirrored in RTL). Label in amber, bold; on the Overview the "In Progress" text is an amber pill.
- **Pending steps:** unchanged (grey outline). Returned / declined stays red.
- **Where:** the shared `.los-stepper`, so it applies everywhere it is used: Overview stage track, the application header "Progress" stepper, form wizards and the UI kit. Colours are the same in all three skins so done / current never blend with the theme colour; they are set as `--los-step-done` / `--los-step-current` on `.los-stepper`.
- **Files:** `scss/components/_stepper.scss`, `scss/pages/_application-pages.scss` (pill), `scss/components/_application.scss` (removed a phone-only override that re-applied the old blue ring); same changes applied by hand to `css/styles.css`.
- **Tests:**
  - New `tests/scenarios/stepper-states.mjs` (application 11201, at Offering): 3 done + 1 current; checks fill colours, badge, connector, ring, pill, and no badge on pending steps. 9 combinations, 0 failures.
  - With `back-chevron.mjs` and `sweep.mjs`: 297 pages, 108 checks, 9 combinations, 0 failures. Unit tests: 18 pass.
  - Screenshots checked: Overview (light, EN) at Preliminary and at Offering. Dark mode and AR were checked from computed styles only, not by eye.
  - Note: run on Node 18 with a temporary WebSocket shim kept outside the project.

## 36. Reports: catalogue, viewer, MIS reports, more export formats (2026-12-01)

SF-10, SF-11, SF-12, SF-15 (BRD §21.11, Retail and Corporate). Build 5 of the Reports module; chosen in gaps §6. SF-12 is our answer to OQ-30.

- **Reports Catalogue** (`views/reports.html`, SF-10):
  - Cards grouped by area (Lead · Application & Workflow · Disbursement · Audit & Control · Scheduling & Custom Reports), each with a description, its output formats and **Run Report**. A search box filters the cards.
  - Scheduled Reports, Custom Report Builder and Regulatory Reports are visible as **Soon** cards (left behind: gaps §5, OQ-31, OQ-32).
- **Report Viewer** (`views/report-view.html?r=<id>`, SF-11): one screen for every report.
  - **Report Criteria:** Period = Ad hoc (From / To) · Daily · Monthly · Quarterly · Yearly, with a Report Date (the day / month / quarter / year that holds it). Filters per report: Branch, Product, Segment (Retail / Corporate). Generate and Reset.
  - **Defaults:** Daily Pipeline opens on today; the other reports open Monthly on the previous (complete) month, so they are not empty early in a month.
  - **Result:** "Period … · Generated … by …" line, summary tiles (`.los-kpi`), a chart (`LOS.charts`, follows theme, dark mode and skins) and the datatable.
  - The report's own menu item is highlighted; an unknown `?r=` shows a message with a link back to the catalogue.
- **Starter MIS reports** (SF-12), each a config entry in `LOS_REPORT.REPORTS`:
  - **Daily Pipeline:** open leads and applications as at the end of the period, by stage (stacked Retail / Corporate), with days in the current stage. Defaults to Daily.
  - **Disbursement Summary:** loans disbursed in the period; count, total, average, largest; chart per day or month, stacked by product.
  - **Lead Conversion / Rejection:** leads created in the period, one row per branch (converted, rejected as lead, declined in credit, open, conversion %, rejection %); doughnut of rejection reasons.
  - **TAT by Stage:** stage visits completed in the period against the stage TAT; average hours vs the TAT line; breaches in red and a **Beyond TAT** chip.
- **Export formats** (SF-15): the datatable gains **Text** (fixed-width, with a title line) and **XML** next to PDF / Excel / CSV (`exports: [..., "txt", "xml"]`, opt-in, so other tables are unchanged). The chart downloads as **Image (PNG)** (`LOS.charts.toPng`, drawn on the theme surface). New icons `Txt.svg`, `Xml.svg`, `Png.svg`.
- **Demo data** (`js/pages/report-data.js`, `LOS_REPORT.dataset()`): about 320 generated leads / applications over the last 12 months (seeded, `SEED_VERSION`, same figures for the same day) with stage history, rejections, credit declines and disbursements, plus the lead store merged in, so leads created or converted in the demo appear in the reports. Nothing is stored.
- **Logic** (`js/pages/report-logic.js`): plain functions, no DOM — periods and buckets, stage-at-a-date, filters, each report's figures, exception rules.
- **Menu:** Reports → All Reports (new), MIS Reports → Daily Pipeline, Disbursement Summary, Lead Conversion, TAT by Stage, Audit Trail; Regulatory Reports stays Soon.
- **Text:** 172 new keys in EN / AR / ES (key sets identical). Please have the Arabic and Spanish wording reviewed.
- **Styles:** new `scss/pages/_reports.scss` (grids, catalogue card, rule rows, exception row flag), applied by hand to `css/styles.css`. Everything else reuses existing components.
- **Tests:** see P§38 (one run for builds 5–7).

## 37. Reports: Audit Trail (2026-12-01)

SF-13 (BRD §21.11, Both). Build 6.

- **Audit Trail** report on the same viewer (`report-view.html?r=audit`, menu Reports → MIS Reports → Audit Trail): Date & Time, User, Role, Action, Record Type, Record ID, Field, Old Value, New Value, IP Address; newest first.
- **Filters:** period, Branch, User, Action and Record ID (part of the ID is enough); product / segment do not apply.
- **Tiles:** events, users, data changes, decisions (approve / reject / decline). Chart: events by action.
- **Events** come from the generated lifecycle: create, amount changes, convert, reject, stage submit / verify / approve / decline / offer accepted / disburse, returns and daily sign-ins; leads in the lead store add their create / convert / reject events. Roles and actions are translated; master values (stage names, statuses) stay English.

## 38. Reports: exception reporting (2026-12-01)

SF-14 (BRD §21.11, Both). Build 7.

- **Exception Rules** panel on the viewer: rows of Field · Condition · Value (AND). Conditions follow the column type: numbers and dates (greater than, at least, less than, at most, equals, not equal to, between), text (contains, equals, not equal to), lists such as Stage / Action / Segment (equals, not equal to; values from the data). Empty values are marked and the rules are not applied.
- **Result:** matching rows get a red tint and start-edge bar (screen readers hear "Exception"), an **Exceptions** chip filters the table to them, and an Exceptions tile shows the count.
- **Rule sets:** each report ships a sample set, loaded and applied on open (e.g. Pipeline: more than 5 days in stage; Disbursement: above 200,000; Conversion: branches under 65 %; TAT: more than 24 hours over; Audit: rejections). Users can save their own named sets per report (this browser, localStorage `los.report.rules`), reload and delete them.
- **Tests (builds 5–7):**
  - Unit: new `tests/reports.test.js` (14 tests: period ranges incl. quarter / year edges, buckets, dataset repeatable and consistent, stage-at-a-date, each report's totals, filters, every rule operator, sample rules) and `tests/export-formats.test.js` (4 tests: Text alignment, XML escaping, CSV). All 36 unit tests pass.
  - Screens: new `tests/scenarios/reports.mjs` — catalogue and search, every report, period switching, ad hoc validation, audit filters, clearing / incomplete / between rules, saving and reloading a rule set, an unknown report, and a Ledger Green spot check. 72 pages, 144 checks, 9 combinations (Compact / Spacious × Light / Dark × EN / AR + 390px), 0 failures.
  - Regression (shared datatable, charts and menu changed): `sweep.mjs` (now includes both new pages) with the 4 earlier scenarios: 396 pages, 261 checks, 9 combinations, 0 failures.
  - Not checked: the actual file downloads (TXT / XML / PNG / Excel) were not opened in Excel or an image viewer; their content is covered by the unit tests. Layout was checked from the DOM only, not by eye.
  - Note: run on Node 18 with a temporary WebSocket shim kept outside the project.

## 39. Verification Maker → Checker, Data Verification, BRD role names (2026-12-02)

SF-16, SF-17, SF-18 (BRD §7, §15.9.2–15.9.4, §22.8; Both). Build 8. Assumptions: OQ-34, OQ-35, OQ-36. Raised OQ-33 (maker / checker on master data). OQ-14 is answered for Verification only.

- **Workflow (`js/pages/app-data.js`):**
  - Verification is a maker / checker stage (`checker: true`). Activity 0 is the Maker (the application's Lending Officer, no longer a fixed pool user); activity 1 is the Checker.
  - New `workflow.handover(appId, data, checker, remarks)`: the Maker hands the case to a TL/Manager, and the stage clock runs on. New `workflow.rework(appId, remarks)`: the Checker sends it back to the Maker who handed it over.
  - `submit` is refused at the Maker step; at the Checker step it is **Approve**. `decline` is **Reject**.
  - Hand-over and rework are history actions (`handover`, `rework`), so the App Tracker and TAT still treat Verification as one stage. The view adds `step`, `handover` and `rework` (current pass only).
  - Data Verification: `VERIFY_FORMS` (13 Preliminary forms from the application menu), `verifyForms(v)` (created by / date during Preliminary), `canApprove(forms, values)` (every form Approved — OQ-36), `checkers()` (TL/Managers — OQ-34).
- **Stage screen (`views/app-stage.html`):**
  - Maker step: Back · Save · Return · **Submit to Checker**, which opens a modal to pick the Checker (first TL/Manager preselected) with optional remarks. After a Send Back, a warning shows the Checker's remarks.
  - Checker step: the Maker's panels are read-only, with a "Captured by the Maker, {user}, on {date}" note. The new **Data Verification** panel lists each form with Created By, Created Date, Verification Status (Approve / Reject, plus Approve all), Remarks (required on Reject) and Edit. Edit opens Basic Details / Personal Information; the other forms are Soon.
  - Checker buttons: Back · Save · **Send Back** (remarks) · **Reject** (reason, declines) · **Approve** (to Credit Assessment). Return is hidden. A rejected or unverified form blocks Approve with a message.
  - Completed Verification shows the Data Verification read-only. No new SCSS: existing panel, table, field and modal components.
- **Roles (SF-18):**
  - User Master `LOS_LEAD.USERS` with BRD roles: Lending Officer, TL / Manager (Mere Tuilagi, new Losana Tora), Credit Manager (John Mathew), Settlement Officer (Priya Lal), Finance Officer (Ravinesh Kumar). The reports read the same list.
  - Locale keys `role.*` (EN / AR / ES) replace `rep.role.*`.
  - Demo logins: `maker` Sara Ahmed (Lending Officer), `checker` **Mere Tuilagi** (TL / Manager), new `credit / Credit@123` John Mathew (Credit Manager), `admin`. The login list (`views/login.html`) shows the translated role.
  - Roles are still not enforced (OQ-15).
- **Seed:** `SEED_VERSION` 2026-12-02. 11257 starts at the Checker step (Maker Kavya Raj handed over to Mere Tuilagi 4 hours ago; new `seedHistory` with relative times). Lending Officers of 11264 / 11238 / 11219 changed to Lending Officers (they were Ravinesh / Mere). Report data `SEED_VERSION` 2026-12-02 (the user list changed).
- **Tests:**
  - Unit: new `tests/maker-checker.test.js` (15 tests: stage setup, seed, hand-over, rework, approve, reject, refusal at the Maker step, a later pass, form list, approve rule, roles, locale keys in all three languages). Full suite passes.
  - Screens: new `tests/scenarios/maker-checker.mjs` — Checker step, remarks required on Reject, Approve blocked, Send Back, Maker step, hand-over to the second TL/Manager, Approve, completed stage read-only. 36 pages, 99 checks, 9 combinations, 0 failures. Spot checks: Ledger Green · Dark · Spacious signed in as Mere; Audit Trail role names.
  - Regression: `reports.mjs` 72 pages, 144 checks, 0 failures, after one fix: the TAT step now sorts by "Over by" first, because whether a breach lands on page 1 depended on the generated data. `stepper-states` + `back-chevron` 108 pages, 0 failures. `sweep.mjs` 207 pages, 9 combinations, 0 failures.
  - Not checked: the login page in the screen runner (it has no density preference, so the generic check does not fit; the login roles are unit tested). Layout was checked from the DOM only, not by eye.

## 40. Dashboard start of day: AI briefing, Today's insights, Company broadcast (2026-12-07)

SF-19, SF-20, SF-21 (from the client's dashboard mock-up; no BRD section, the BRD defers dashboards to UAT; Both). Build 9. Assumptions: OQ-37, OQ-38, OQ-39.

- **Layout:** a new row at the top of `views/dashboard.html`, above the info boxes. The AI briefing takes the left column (about 60 %); Today's insights and Company broadcast stack on the right. Below 992px the row is one column. Each card is a widget in **Customize Dashboard** (three new switches); when one side is hidden the other takes the full width, and the row disappears when all three are hidden.
- **AI daily briefing (SF-19):** "A smarter start to your day" with an *AI daily briefing* badge. Headline "Focus on N critical cases before noon" (after 12:00: "before the end of the day"; none: "You're on track"). The body gives how many cases are nearing or past their TAT and in how many branches, how many are already beyond TAT, and what to start with (returned cases → cases beyond TAT → nearest TAT → all clear). Up to 3 cases are listed (application number, customer, stage, Returned / "6h over" / "4h left" status) and open the Application Overview. A note says the advice is suggested from the worklist and should be checked; Open Inbox link.
  - Highlight: its own tint, a gradient from the theme primary to a new AI accent token `--los-ai` (violet; lighter in dark mode), a primary-to-violet start-edge bar and a tinted border. It follows all three colour themes and light / dark.
  - Rule based (OQ-37): critical = beyond the stage TAT or 75 % of it used.
- **Today's insights (SF-20):** New cases (first pass at Preliminary), Returned and Escalated (beyond TAT, OQ-38) as two-digit figures, plus the latest return: time · "11249 returned by Verification" · reason. **New** and **Returned** switch the worklist below to that queue and scroll to it; **Escalated** and **Recent activity** open the Inbox. The figures follow the Team Viewer scope.
- **Company broadcast (SF-21):** megaphone icon, "Company broadcast · date", title and text. × dismisses it and shows the next message; after the last one, an "all caught up" empty state. Customize → **Show all** brings dismissed messages back. Two demo messages (client overlay content, text in the locales); **Read more** is Soon (OQ-39).
- **Code:** new `js/pages/dashboard-brief.js` (`LOS_DASH_BRIEF.briefing / insights / broadcasts`, plain functions, no DOM); `js/pages/dashboard-page.js` renders the cards and redraws them on scope and language change. 39 new locale keys `dash.ai.*`, `dash.ins.*`, `dash.bc.*` in EN / AR / ES. Styles in `scss/pages/_dashboard.scss` (`.dash-today`, `.dash-ai`, `.dash-insights`, `.dash-stat`, `.dash-broadcast`) and the `--los-ai` token in `scss/base/_theme.scss`, both copied by hand to `css/styles.css`. Reuses `.los-card`, `.los-status`, `.dash-link` and `btn-close`. No seed change.
- **Tests:**
  - Unit: new `tests/dashboard-brief.test.js` (6 tests: critical / nearing / branches, returned-first focus, all-clear and empty input, insights counts and latest return, broadcasts order and dismissal, locale keys in all three languages). Full suite passes.
  - Screens: new `tests/scenarios/dashboard-today.mjs` — live figures, AI card tinted and other cards plain, focus links, no overflow, two columns on desktop / one at 390px, Returned → Return queue, dismiss → next → empty state, Customize hide / Show all, reload, Ledger Green spot check. 27 pages, 81 checks, 9 combinations, 0 failures.
  - Regression: `sweep.mjs` (every page; shared theme token and styles changed): 207 pages, 9 combinations, 0 failures.
  - Not checked: layout was checked from the DOM only, not by eye. Arabic and Spanish wording not reviewed by a native speaker.

## 41. Dashboard layout: cards and insights on top, AI briefing below the charts (2026-12-07)

Fast path, follows P§40 (SF-19…21). No logic or data change.

- **Top row:** the 4 summary cards and **Today's insights** share one row in two columns. The cards are smaller (`los-info-box--sm`) in a 2 × 2 grid; the insights card is more compact. With Today's insights hidden, the cards go back to one strip of four.
- **Below the charts:** the **AI daily briefing** and **Company broadcast** side by side, then the worklist. Charts stay right under the top row.
- **Responsive:** below 992px each row is one column (insights under the cards, broadcast under the briefing); below 576px the cards are one column.
- Styles: `.dash-top` added and `.dash-today` simplified in `scss/pages/_dashboard.scss`, copied by hand to `css/styles.css`.
- **Tests:** `tests/scenarios/dashboard-today.mjs` now checks the order (top row → charts → AI / broadcast → worklist), the 2 × 2 cards and side-by-side rows on desktop, stacking at 390px, and the single strip with insights hidden. 27 pages, 81 checks, 9 combinations, 0 failures. Unit tests unchanged and passing. Not checked by eye.

## 42. Lead Creation: details after the dedupe search, Populate for existing customers, no Save (2026-12-07)

SF-22 (BRD §13.2; Both). Build 10. Assumptions: OQ-40, OQ-41.

- **New lead:** only the Lead Creation panel shows (with the identity fields and Search). The **Customer / Business Details** panel (`#lcCustPanel`) appears once the dedupe search is done: straight away when nothing matches, or after **Yes** on "Record already present". It then stays, even if an identity field changes (the search becomes Pending again); **Reset** hides it again. Opened leads (edit, re-initiate, read-only) show it at once.
- **Populate (footer):** shown only for an existing customer, i.e. when the search found at least one record (OQ-41); click fills the details from the selected row, as before. Hidden for a new customer, before the search, after an identity field changes, and on read-only leads. The Populate link on each dedupe row is unchanged.
- **Save removed** from the page header and the footer; **Back removed** from the footer (the top chevron stays). Footer now: Reset · Populate (existing customer) · Convert To App. Convert To App saves the lead and converts it in one step.
- **Reset and Convert To App** follow the details panel: on a new lead they appear only after the dedupe search, and Reset hides them again. The footer bar is hidden while it has no buttons. Opened leads show them at once; read-only leads keep only Re-Initiate / View Application.
- **Re-Initiate (SF-04):** Convert To App now creates the new linked lead and converts it at once (OQ-40). Lead 134 still links to the new lead.
- No locale or style changes (`lc.saved` is now unused but kept so the three key sets stay equal).
- **Tests:**
  - Screens: new `tests/scenarios/lead-dedupe-reveal.mjs` (hidden before the search, with Reset / Convert To App and the footer bar; no Save / bottom Back; new customer → details, no Populate; existing customer TIN 821111078 → Populate fills; identity change hides Populate; Reset hides details and buttons; opened lead; read-only lead). `lead-reinit-custtype-group.mjs` updated for Convert instead of Save. With `emi-breakdown-chart` and `back-chevron`: 216 pages, 306 checks, 9 combinations, 0 failures. Unit tests pass (no logic change).
  - Not checked: layout by eye.

## 43. Dashboard top row: small cards · Today's insights · AI briefing (2026-12-07)

Fast path, follows P§41 (SF-19…21). No logic or data change.

- **One top row, three columns:** the 4 summary cards as a narrow column of small strips (label .78rem, value pill .85rem, about 40px high) · **Today's insights** in the centre, narrower than before · **AI daily briefing** on the right. Charts follow; the **Company broadcast** now sits alone below the charts, then the worklist.
- **AI card in the row:** tighter padding and a smaller headline; the cases to start with are compact chips (application number + status), with customer and stage in the tooltip and for screen readers.
- **Responsive:** below 1200px the briefing takes a full row under the cards and insights; below 576px everything is one column. Widgets hidden in Customize Dashboard leave no gap; with both hidden the cards go back to one strip of four.
- Styles: `.dash-top` rewritten and `.dash-today` simplified in `scss/pages/_dashboard.scss`, chip styles in `.dash-ai__case`, copied by hand to `css/styles.css`. `js/pages/dashboard-page.js` renders the chips.
- **Tests:** `tests/scenarios/dashboard-today.mjs` now checks one row in the order cards · insights · AI (mirrored in Arabic), cards in one column and under 60px high, widths cards < insights < AI, broadcast below the charts, and the hidden-widget cases. 27 pages, 81 checks, 9 combinations, 0 failures. Not checked by eye; widths between 576 and 1199px are not in the test matrix.

## 44. Dashboard: Key alerts next to a smaller Company broadcast (2026-12-07)

SF-23 (from the client's dashboard mock-up; Both). Build 11. Assumption: OQ-42.

- **Row below the charts:** Company broadcast (left, about 40 %, made smaller: tighter padding, 2rem icon, smaller title and text) · **Key alerts** (right). One column below 768px, or when one of them is hidden in Customize Dashboard (new **Key alerts** switch).
- **Key alerts:** title with an "N critical" chip (cases beyond TAT), then up to three alert rows, most urgent first, shown only when they have cases:
  - danger: "N cases beyond TAT — Escalated to your team lead. Review them first." → Inbox;
  - warning: "N cases will breach TAT within 4 hours" → Inbox;
  - warning: "N returned cases wait for rework" → the dashboard's Return queue.
  - No alerts: "No alerts. Every case is on track."
  - System notices under a divider, with their time (demo: "Document verification service restored", 45 minutes ago).
- Figures follow the Team Viewer scope and redraw on scope and language change.
- **Code:** `LOS_DASH_BRIEF.alerts(apps, { soonHours, now })` and `NOTICES` in `js/pages/dashboard-brief.js` (plain function); rendering in `js/pages/dashboard-page.js` (the "open a worklist queue" click now works for any `[data-queue-link]` on the page). 17 locale keys `dash.al.*` in EN / AR / ES. Styles `.dash-alerts`, `.dash-alert` and the small broadcast in `scss/pages/_dashboard.scss`, copied by hand to `css/styles.css`.
- **Tests:** unit — 2 new tests in `tests/dashboard-brief.test.js` (alert counts, order, configurable window, notice time; empty case) and the locale check extended; all pass. Screens — `dashboard-today.mjs` adds Key alerts beside a smaller broadcast, the critical chip, notice time, the Returned alert opening the Return queue, and hiding Key alerts. 27 pages, 99 checks, 9 combinations, 0 failures. Not checked by eye.

## 45. Stepper label spacing · App Tracker stage names not clickable (2026-12-08)

Fast path (visual tweak; Both).

- **Stepper (global, `.los-stepper`):** gap between the circle and its title raised from .25rem to .75rem, so the title no longer touches the circle or the in-progress ring. On Application Overview the date / "In Progress" pill stays tight under its title (`.app-track__meta` margin-top −.5rem). Applies everywhere the stepper is used (Application Overview, application stage headers, modals, components page).
- **App Tracker table:** the Stage column is plain text, no longer a link. The user goes into the application with **Open Application** in the page header.
- **Code:** `scss/components/_stepper.scss`, `scss/pages/_application-pages.scss` (copied by hand to `css/styles.css`); `js/pages/app-overview-page.js`.
- **Tests:** `stepper-states.mjs` now also checks the title sits at least 11px below the current circle and the tracker has no stage links: 9 pages, 9 checks, 9 combinations, 0 failures. Sweep (quick): 23 pages, 0 failures. Not checked by eye.

## 46. Lead Creation dedupe: blacklisted customer cannot be selected (2026-12-08)

Fast path (visual tweak; Both).

- **Dedupe results table:** a customer row with status Blacklisted has no Select radio, no Populate link (Exposure stays) and a light red background with a red leading edge (the existing `.is-exception` row style, RTL-aware). Other rows keep their radio and Populate. The default selection is now the first selectable row (none if every match is blacklisted; the footer Populate then asks the user to select a record).
- **Code:** `js/pages/lead-creation-page.js` (`isBlacklisted()`, radio and Actions render, `rowClass`, default selection). No new styles.
- **Tests:** new scenario `dedupe-blacklisted.mjs` (TIN of AMJAD + mobile of MARC TAYLOR: blacklisted row has no radio or Populate and is tinted, other rows keep theirs, a default is checked): 9 pages, 9 checks, 9 combinations, 0 failures. `lead-dedupe-reveal.mjs` (quick): 0 failures. Not checked by eye.

## 47. Dashboard back to its earlier layout (2026-12-08, on request)

Undoes sections 40, 41, 43 and 44.

- **Removed:** AI daily briefing ("A smarter start to your day"), Today's insights, Company broadcast and Key alerts, with their Customize Dashboard switches. The four summary cards are back to full size in one row above the charts.
- **Code:** `views/dashboard.html`, `js/pages/dashboard-page.js` and `scss/pages/_dashboard.scss` restored to the version before §40; matching rules removed from `css/styles.css`. Deleted `js/pages/dashboard-brief.js`, `tests/dashboard-brief.test.js` and `tests/scenarios/dashboard-today.mjs`. The `dash.ai.*`, `dash.ins.*`, `dash.bc.*` and `dash.al.*` keys removed from EN, AR and ES. The generic `.los-info-box--sm` modifier stays (it is also in the component gallery).
- **Register:** SF-19…21 and SF-23 marked Removed; OQ-37…39 and OQ-42 withdrawn.
- **Tests:** unit suite passes. Sweep (quick): 23 pages, 0 failures. Dashboard check across the full matrix (no leftover widgets, four summary cards): 9 combinations, 0 failures. Not checked by eye.

## 48. Lead menu order: Lead Creation first (2026-12-08, fast path)

- **Sales → Lead** menu now lists Lead Creation, then Lead List, then Rejected Leads. Code: `js/menu.js` (order of the children only).
- **Tests:** sweep (quick): 23 pages, 0 failures. Not checked by eye.

## 49. Opened and re-initiated leads: Customer Details only after the dedupe search (2026-12-08, fast path)

Extends SF-22 (Retail and Corporate).

- **Lead Creation opened from the Lead List** (`lead-creation.html?id=…`, an active lead): the Customer / Business Details panel, Reset and Convert To App stay hidden until the dedupe search is done, as for a new lead. The lead's values are already filled in, so the search can run at once. Reset hides the details again. The same applies to a re-initiated lead (`lead-creation.html?reinit=…`, from the Rejected Lead List). Read-only (rejected / converted) leads still show the details at once, since their fields cannot be edited.
- **Code:** `js/pages/lead-creation-page.js` (`syncDedupeUi()`, Reset handler, comments). No new styles or keys.
- **Tests:** `lead-dedupe-reveal.mjs`: the opened-lead step now expects the details hidden, plus a new step that runs the search and expects the details, Convert and the lead's values. Run with `lead-reinit-custtype-group`, `emi-breakdown-chart` and `dedupe-blacklisted`: 126 pages, 225 checks, 9 combinations, 0 failures. Not checked by eye. After adding re-initiated leads: `lead-reinit-custtype-group.mjs` now expects the details and Convert hidden before the search (its search + Convert step then passes); run with `lead-dedupe-reveal.mjs`: 108 pages, 144 checks, 9 combinations, 0 failures.

## 50. No Populate on opened or re-initiated leads (2026-12-08, fast path)

Extends SF-22 (Retail and Corporate).

- **Lead Creation:** the footer Populate shows only for a new lead whose dedupe search found the customer. An opened lead (`?id=`) or a re-initiated lead (`?reinit=`) already has its details filled in, so Populate stays hidden after the search; Reset and Convert To App show as before. The dedupe results (with Exposure) still show.
- **Code:** `js/pages/lead-creation-page.js` (`syncDedupeUi()`, comments).
- **Tests:** `lead-dedupe-reveal.mjs` (opened lead: no Populate after the search) and `lead-reinit-custtype-group.mjs` (re-initiated lead: no Populate after the search), run with `dedupe-blacklisted.mjs`: 117 pages, 153 checks, 9 combinations, 0 failures. Not checked by eye.

## 51. Employment Details and Income Details (2026-12-09)

SF-24…28 (Retail; SF-28 Both). BRD §15.4.3 (p.110–120) and §15.5.1 (p.157–160). The Customer → Income and Customer → Employment menu entries are no longer "Soon".

- **Employment Details** (`views/employment-details.html`):
  - **Customer Type** picks the applicant (primary, co-applicant, guarantor; `?c=` keeps the choice). Companies get a note pointing to Business Details ("Soon").
  - **Nature of Employment** decides the fields (`LOS_INCOME.rules`):
    - Salaried / Contractual: employer block.
    - Self-Employed / Professional: sector and occupation only; experience is typed in.
    - Unemployed / Retired / Student / Homemaker: a note pointing to Income (OQ-43).
  - **Employer Name** from the Employer Master (Fiji seed). Shows a Payroll MoU / surcharge badge and fills sector, industry and contact when they are empty.
  - **Date rules:** join date not in the future, retirement after joining. Experience is calculated from the join date.
  - **Income and Deductions** tables: Add / Update / Reset, Edit / View / Delete, % Consideration 100 by default. Totals: Gross, Considered, Deduction, Net Considered Income.
  - At least one income line is required for working natures. Deductions are optional (OQ-46). Amounts are monthly (OQ-44).
- **Fiji region pack:** FNPF Number, Permit No. and License Carrier (Personal Finance + Self-Employed) sit in a "Country Details · Fiji" panel, shown only when the active pack lists them (`LOS_INCOME.region()`).
- **Income Details** (`views/income-details.html`):
  - Every income line of the customer. Employment lines are tagged **From Employment** and can be edited here too: one list for both screens (OQ-45).
  - Rental, investment, pension, remittance and other income are added here.
  - Shows Total Gross Income Considered.
- **Feeds the application:** `LOS_APP.summary()` uses the captured record (`LOS_APP.capture()`) instead of the demo figures:
  - Headline income, the Employment panel and Considered Income.
  - Payroll deductions add to the expenses, so the Credit Assessment Debt Burden Ratio follows.
  - Applications converted in the demo keep the generated figures until something is saved.
  - The Data Verification **Edit** links open both screens.
- **Code:**
  - New: `js/pages/income-data.js` (masters, region pack, calculations, store; plain functions).
  - New: `js/components/fin-grid.js` (shared income / deduction grid).
  - The add-row sub-form (`form-sections.js`) gains `fill()` and an Update button, and Reset now restores each field's default.
  - `LOS.fieldError()` (`ui.js`) shows a rule message on one field.
  - `income-data.js` is loaded before `app-data.js` on every page that uses applications.
  - The demo reset also clears the income store. `SEED_VERSION` is now 2026-12-09.
  - Basic Details reads the nature code.
- **Styles:** `scss/components/_fin-grid.scss` (editor buttons, row actions), applied by hand to `css/styles.css`.
- **Text:** 138 new keys each in EN / AR / ES (key sets identical).
- **Tests:**
  - Unit: `tests/income-calc.test.js` (11 tests: calculations, rules, dates, experience, store, Summary / DBR). Full unit suite passes.
  - Screens: `tests/scenarios/income-employment.mjs` (21 checks per combination): 63 pages, 189 checks, 9 combinations, 0 failures. With `maker-checker.mjs`, `back-chevron.mjs` and `sweep.mjs` (every page): 423 pages, 378 checks, 9 combinations, 0 failures.
- **Not checked:** by eye in a real browser. The AR and ES wording is not reviewed.

## 52. Identification Details (2026-12-09)

SF-29…33 (Both). BRD §15.4.4 (p.120–124). The Customer → Identification menu entry is no longer "Soon".

- **Identification Details** (`views/identification-details.html`):
  - **Customer Type** picks the customer (primary, co-applicant, guarantor; companies too; `?c=` keeps the choice).
  - **ID records:** ID Type · ID Number · Issue Date · Expiry Date · Validity (days, calculated) · Renewal Under Process · Alert for Renew, with Add / Update / Reset and Edit / View / Delete. The list shows Status (Valid / Expiring soon / Expired / No expiry) and Source.
  - The ID captured on the lead is listed first as **From Lead**: type and number are locked and it cannot be deleted; its dates can be changed.
  - **Entry checks:** TIN keeps digits only (anything else is removed as you type), at most 14 digits; Issue Date not in the future; Expiry after Issue; one record per ID type (OQ-48). TIN, Old TIN, BRN and Certificate of Registration have no expiry (OQ-50); Old TIN is its own type (OQ-49).
  - **Required IDs** checklist: TIN for every customer (Fiji pack); Driving License for Motor Vehicle Finance, primary applicant (MFL overlay, OQ-51). Save keeps the record and warns while one is missing.
  - **Renewal alert** banner for IDs with Alert for Renew that expire within 30 days or have expired (OQ-47).
- **ID types per category** come from the region pack (individual: TIN, Old TIN, Passport, Driving License, Voter ID; company: TIN, BRN, Certificate of Registration).
- **Feeds the application:** `LOS_APP.summary()` gives each applicant its IDs (`ids`, `idAlerts`). The Summary KYC panel reads New TIN, Old TIN and Driving License from them and gains an **ID Renewal** column. Basic Details shows the lead ID's issue and expiry dates. The Data Verification **Edit** link opens the screen.
- **Demo data:** IDs are seeded from the lead and the demo data; Priya Nair's (11281) Driving License expires in 21 days so the alert shows. `SEED_VERSION` is now 2026-12-09-2; the demo reset also clears the ID store.
- **Code:**
  - New: `js/pages/id-data.js` (`LOS_ID`: types, number format, required IDs, validity, status, alerts, checks, seed, store; plain functions), loaded before `app-data.js` on every page that uses applications.
  - New: `js/pages/identification-details-page.js`.
  - `fin-grid.js` shares its View / Delete modals and row buttons as `LOS.recordModals`.
- **Styles:** none new (reuses the fin-grid, panel, field, status and alert styles).
- **Text:** 37 new keys each in EN / AR / ES (key sets identical).
- **Tests:**
  - Unit: `tests/id-rules.test.js` (8 tests: types, TIN format, validity / status, alerts, required IDs, checks, seed, Summary link). Full unit suite passes.
  - Screens: `tests/scenarios/identification.mjs` (21 checks per combination). With `income-employment.mjs`, `back-chevron.mjs` and `sweep.mjs` (every page): 450 pages, 477 checks, 9 combinations, 0 failures.
- **Not checked:** by eye in a real browser. The AR and ES wording is not reviewed.

## 53. Previous / Next and Mark Completed on application sections (2026-12-09)

SF-34, SF-35 (Both). Basic Details, Personal Info, Income, Employment and Identification.

- **Previous / Next:**
  - Top: icon buttons before Save, with tooltips Previous / Next (arrows mirror in Arabic). Bottom: Previous · Next before Save; the bottom Back button is gone (the top Back chevron stays).
  - Order follows the section menu: Application Summary ← Basic Details → Personal Info → Income → Employment → Identification. Links keep `?app=`, and `?c=` between the per-customer screens. Identification's Next is disabled ("Next screen not built yet") until Address is built.
  - Unsaved changes ask first: **Save** (runs the page's Save, moves only if it succeeds), **Discard**, **Cancel**. Each page says what counts as a change (fields and record lines; typing in an add-row editor without Add does not). The section menu and the Back chevron still move without asking.
- **Mark Completed** (not on Personal Info, which has no Save):
  - Top check icon and bottom button. It runs the page's checks and saves; Identification also refuses while a required ID is missing.
  - Per customer on Income, Employment (individuals only) and Identification (companies too); the customer picker shows "· Completed". Basic Details is one record.
  - The section menu shows a tick once every customer is completed; Customer gets one when Income, Employment and Identification are all done.
  - Once completed the button reads **Completed**; clicking it asks to **Reopen**. Changing and saving keeps it completed (OQ-52). Submit is not blocked (OQ-53).
- **Code:**
  - New: `js/pages/section-progress.js` (`LOS_PROGRESS`: menu order, completion store; plain functions), loaded before `app-data.js` on every application page.
  - New: `js/components/section-flow.js` (`LOS.sectionFlow`: buttons, unsaved-changes and Reopen dialogs).
  - `application.js` draws the ticks (`LOS.appNav.refresh()`). Page saves now return true / false and take `{ complete, quiet }`. The demo reset also clears the completion store.
- **Styles:** `scss/components/_section-flow.scss` (top group, completed button, menu tick), applied by hand to `css/styles.css`.
- **Text:** 16 new keys each in EN / AR / ES (key sets identical).
- **Tests:**
  - Unit: `tests/section-progress.test.js` (3 tests). Full unit suite passes.
  - Screens: `tests/scenarios/section-flow.mjs` (chain, Cancel / Discard / Save, Mark Completed per customer, tick, Reopen, Next disabled, required-ID refusal, RTL arrows). With `identification.mjs`, `income-employment.mjs`, `back-chevron.mjs` and `sweep.mjs`: 477 pages, 585 checks, 9 combinations, 0 failures. The other seven scenarios (quick): 0 failures.
- **Not checked:** by eye in a real browser. The AR and ES wording is not reviewed.

## 54. Save as draft from the unsaved-changes dialog (2026-12-09, fast path)

SF-34 follow-up. Clicking **Save** in the unsaved-changes dialog (Previous / Next) refused to move while required fields were empty, and Basic Details never kept its data (mock save).

- **Save in the dialog now saves a draft:** what was entered is kept as it is, without the required-field and date checks, and the next screen opens with a "Draft saved" message. The dialog text says so.
- The page's own **Save** button and **Mark Completed** still run every check.
- **Basic Details keeps its values:** every save (draft or full) stores the form per application (`LOS_PROGRESS.draft`, sessionStorage `los.drafts`); they are put back, over the lead data, the next time the page opens. The demo reset clears them.
- Income, Employment and Identification already had stores; their saves accept `{ draft: true }` (Income: no "at least one income line"; Employment: no required / date / income-line checks).
- **Text:** 2 new keys each in EN / AR / ES; the dialog message reworded in all three.
- **Tests:** `tests/scenarios/section-flow.mjs` gains the case from the report (required field empty → Next → Save → moves on, draft kept and shown again; Mark Completed still refuses). With `identification.mjs`, `income-employment.mjs`, `back-chevron.mjs` and `sweep.mjs`: 486 pages, 621 checks, 9 combinations, 0 failures. Unit suite passes.
- **Not checked:** by eye in a real browser.

## 55. Save as Draft button (2026-12-09, fast path)

SF-34 follow-up, on Basic Details, Income, Employment and Identification (not Personal Info, which has no Save).

- **Bottom:** Previous · Next · Mark Completed · **Save as Draft** · Save. **Top:** the same as icons before Save; Save as Draft is a page-with-pencil icon with the tooltip "Save as Draft".
- Save as Draft keeps what was entered without the required-field and date checks (the same draft save as the unsaved-changes dialog) and stays on the page; "Draft saved" confirms it. Next / Previous then move without asking.
- Save and Mark Completed still run every check. Disabled for a customer the screen does not apply to (a company on Income / Employment).
- **Code:** `js/components/section-flow.js` (`draft` option, on by default when the page passes `save`). No new styles.
- **Text:** 2 new keys each in EN / AR / ES.
- **Tests:** `tests/scenarios/section-flow.mjs` checks the button order, tooltip and label, and that a draft with a required field empty is stored without the required check. With the related scenarios and the sweep: 486 pages, 630 checks, 9 combinations, 0 failures. Unit suite passes.
- **Not checked:** by eye in a real browser.

## 56. Previous / Next on the left of the footer (2026-12-09, fast path)

SF-34 follow-up. In the bottom footer of Basic Details, Personal Info, Income, Employment and Identification, **Previous · Next** now sit at the start (left; right in Arabic) and Mark Completed · Save as Draft · Save (Personal Info: Delete · Add) stay at the end. On phones the end group wraps to its own line under Previous / Next. The top icons are unchanged.

- **Code / styles:** `section-flow.js` marks Next with `los-flow__nav-end`; `_section-flow.scss` gives it `margin-inline-end: auto` (applied by hand to `css/styles.css`).
- **Tests:** `tests/scenarios/section-flow.mjs` checks the positions (LTR, RTL, phone). With the related scenarios and the sweep: 486 pages, 630 checks, 9 combinations, 0 failures.
- **Not checked:** by eye in a real browser.

## 57. Address Details (2026-12-09)

SF-36…40 (Both). BRD §15.4.2 (p.106–110). The Customer → Address menu entry is no longer "Soon".

- **Address Details** (`views/address-details.html`):
  - **Customer Type** picks the customer (companies too; `?c=` keeps the choice).
  - **Addresses:** Address Type (Residential, Permanent, Business, Postal, Factory, Warehouse) · Current Mailing Address · Status of Residence (Residential / Permanent only, OQ-56) · Address Lines 1–3 · Street Name · Town/City (Town Master) → Province · Country (Fiji by default, can be changed) · Postal Code · Latitude / Longitude with "Use my location". Add / Update / Reset, Edit / View / Delete.
  - **Exactly one mailing address** (OQ-55): the first address is the mailing address; marking another moves it; deleting it or switching it off hands it to the next address. One address per type (OQ-54).
  - **Contact Details** (one per customer): Personal Email (companies: Email), Work Email, Mobile, Alternate No and Work Phone with country codes (+679 by default), Remarks. Phone numbers keep digits only, at most 10 (OQ-57); emails are format-checked.
  - Seeded from the lead / demo address (split into lines and town) and the lead contacts.
  - Previous / Next (Identification ↔ Address; Next disabled until Debt is built), Mark Completed per customer (at least one address, one mailing address, valid contacts), Save as Draft and the unsaved-changes dialog.
- **Fiji region pack:** Town Master (17 towns → 12 provinces), country list, default country and country codes (`LOS_ADDRESS.region()`).
- **Feeds the application:** `LOS_APP.summary()` takes each applicant's address from the mailing address and mobile / alternate / email from the contact block, so the Summary's Address & Contact panel follows. Data Verification "Edit" opens the screen.
- **Basic Details:** the Contact Details panel is gone (with its side-nav link, the sample Indian city / state / PIN lists and 24 unused keys). Quick Info reads mobile and email from Address Details. Latitude / Longitude moved to the address editor.
- **Code:** new `js/pages/address-data.js` (plain functions) loaded before `app-data.js` on every application page; new `js/pages/address-details-page.js`. Address added to the Mark Completed sections. `SEED_VERSION` is now 2026-12-09-3; the demo reset clears the address store. No new styles.
- **Text:** 66 new keys each in EN / AR / ES (towns are proper nouns and not translated).
- **Tests:**
  - Unit: `tests/address-rules.test.js` (8 tests). Full unit suite passes.
  - Screens: `tests/scenarios/address.mjs` (17 checks per combination); `section-flow.mjs` updated (Address's Next disabled, Identification's Next enabled). With `section-flow.mjs`, `identification.mjs`, `income-employment.mjs`, `back-chevron.mjs` and `sweep.mjs`: 540 pages, 792 checks, 9 combinations, 0 failures. The other seven scenarios (quick): 0 failures.
- **Not checked:** by eye in a real browser. The AR and ES wording is not reviewed.

## 58. Debt and Living Expenses (2026-12-09)

SF-41…46. BRD §15.5.5 Existing Loan Details (p.183–189) and §15.5.2 Expenses (p.161–165). The Customer → Debt and Living Expenses menu entries are no longer "Soon".

- **Debt** (`views/debt-details.html`, Both):
  - **Customer Type** picks the customer (companies too; `?c=` keeps the choice). Remarks per customer.
  - **Facility form** with every §15.5.5 field: Institution, Account No, Facility Type, Account Status, Opening Date, Days Past Due, Outstanding, Asset Classification, Payments Outstanding, Instalment, Repayment Frequency, First Payment Date / Amount, Disbursement Date, Tenure, Credit Limit, Collateral, Last Payment Date / Amount, Overdue, Closing Date, Annual Performance Review. Add / Update / Reset, Edit / View / Delete.
  - **Rules:** no future Opening / Disbursement / Last Payment dates; Closing after Opening; First Payment on or after Disbursement; amounts and DPD ≥ 0; whole numbers for DPD / payments / tenure; Tenure > 0; one record per account at an institution.
  - **The lender's loans from LMS** (SF-44): the customer's facilities in `LOS_LEAD.EXPOSURE` load with source "From LMS" (the co-applicant's by TIN). Their fields are locked except Annual Performance Review, and they cannot be deleted. Annual Performance Review is required only when the institution is the lender (client overlay `LOS_DEBT.OVERLAY.lender` = MFL).
  - **Totals** of open facilities (Open, Up to date, Arrears, Litigation; OQ-58): Open Facilities, Total Debt Deductions (outstanding), Total Monthly Instalments (quarterly / half-yearly / yearly instalments turned into monthly).
  - Demo loans at other lenders on 11281, 11264, 11201, 11249 and 11238. 11264 (Coral Coast Logistics) has a BSP overdraft 62 days in arrears, so its decline story still holds (DBR about 40 % instead of 88 %).
- **Living Expenses** (`views/living-expenses.html`, Retail):
  - Per individual customer; companies get a note (Income Statement, coming soon).
  - Living-cost types (Rent, Household, Utilities, Education, Transport, Insurance, Other); loan repayments go on Debt (OQ-59). No line is required (OQ-61).
  - **Payroll deductions** from Employment show in the same grid as "From Employment" and can be edited here (one list; the Type list switches to the deduction types while editing one). Employment shows only the payroll deductions.
  - Totals: Living Expenses, Payroll Deductions, Total Considered Deduction, Disposable Income (considered income − deductions − the customer's debt instalments).
  - Seeded living costs: 23 % of each customer's income (household, utilities, transport).
- **Feeds the application** (SF-45):
  - `LOS_APP.summary()` now gives `debtInstalments`, `debtOutstanding` and `livingExpense`. Expenses = living expenses + payroll deductions + debt instalments. Applications with no captured income keep the demo expense figures, plus their debt.
  - **Credit Assessment:** DBR = (existing debt instalments + proposed EMI) ÷ considered income (OQ-60); living expenses no longer count in the DBR. New fact "Existing Debt Instalments (monthly)". DBR figures on the demo applications change (11282 at 90,000 / 24 months: 38.9 % → 12.1 %).
- **Demo script:** new section 6a (Debt and Living Expenses on 11282); the 11282 and 11264 DBR figures updated.
  - **Application Summary** Financials: Debt Instalments and Total Debt Deductions.
- **Section flow** (SF-46): Address → Debt → Living Expenses (Next disabled: Repayment is "Soon"). Mark Completed per customer on both (Debt: every customer; Living Expenses: individuals). Data Verification "Edit" opens both screens.
- **Code:**
  - New `js/pages/debt-data.js` (`LOS_DEBT`: masters, overlay, `monthly`, `isOpen`, `totals`, `checkFacility`, `fromLms`, `affordability`, store), loaded after `income-data.js` on every page that loads it.
  - New `js/pages/debt-details-page.js` and `js/pages/living-expenses-page.js`.
  - `income-data.js`: `LIVING_TYPES`, `payroll()` / `living()`; living lines are deductions with `src: "exp"`; `net()` counts payroll deductions only.
  - `fin-grid.js`: third kind `"expense"` (mixed living / payroll lines, per-line labels, Source column, Type list per line).
  - `lead-data.js`: LMS facilities carry opening date, tenure, instalment and closing date. `SEED_VERSION` is now 2026-12-09-4; the demo reset clears the debt store.
  - No new styles.
- **Text:** 98 new keys each in EN / AR / ES.
- **Tests:**
  - Unit: `tests/debt-calc.test.js` (10 tests). `section-progress.test.js` updated (Debt is now tracked). Full unit suite passes.
  - Screens: `tests/scenarios/debt-living.mjs` (24 checks per combination, including Credit Assessment DBR and a Ledger Green spot check). `section-flow.mjs` (Address's Next now enabled; Living Expenses' Next disabled) and `income-employment.mjs` (the record now also holds the seeded living lines) updated. Results are in the build report.
- **Not checked:** by eye in a real browser. The AR and ES wording is not reviewed.

## 59. Demo script brought up to date for the client demo (2026-12-09)

Documentation only, no code change.

- **DEMO-SCRIPT.md:** time is now about 45 minutes (about 35 without sections 9 and 10). The script now tells you to work out the Driving License expiry date before the demo, and that Lead Creation is first in the Lead menu (P§48). The blacklisted dedupe row is tinted red and has no Select or Populate (P§46). The **Customer** tick now comes at the end of section 6a, after Debt and Living Expenses are marked completed (P§58 added both to the tracked sections). Living Expenses' Next is greyed out. New Q&A on the debt burden ratio and debt totals (OQ-58…61). The assumptions pointer now goes to `docs/gaps.md` §7 instead of PROGRESS "Open items".
- **Pre-demo check:** `sweep.mjs` 288 pages, 9 combinations, 0 failures. `debt-living.mjs --quick` 24 checks, 0 failures. Unit suite passes.
- **Not checked:** the 13.2% / 34,300 figures in section 6a are not asserted by any test (the arithmetic matches). Walk through the script once in a browser before the demo.

## 60. Lead Creation: no Customer Details panel, Search locked after a result (2026-12-09)

Extends SF-22 (Retail and Corporate). Fast path, on request.

- **Customer / Business Details** (`#lcCustPanel`) is no longer shown on a new, opened (`?id=`) or re-initiated lead, before or after the dedupe search. Only read-only (rejected / converted) leads show it. Its fields stay in the form, so opened values and **Populate** still travel with the lead; they are not validated while hidden.
- **Reset / Convert To App** now follow the search (not the panel).
- **Search** is disabled once the search has a result (no match, or **Yes** on "Record already present"). It is enabled again when an ID, mobile or email changes, or on **Reset**.
- **Code:** `js/pages/lead-creation-page.js` (`setSearched`, `syncDedupeUi`, `saveAndConvert`, Reset). No new styles or text keys.
- **Docs:** DEMO-SCRIPT section 2; Project Guide (lead screen and dedupe step).
- **Tests:** `lead-dedupe-reveal.mjs` rewritten for the new behaviour (72 checks, 9 combinations, 0 failures); `lead-reinit-custtype-group.mjs` and `dedupe-blacklisted.mjs` 0 failures; a one-off check that a new lead converts with the panel hidden passed. Unit suite passes.
- **Not checked:** by eye in a real browser. New leads are now saved without a name (Title, Surname, First Name, DOB, Risk), so the Lead List name column is blank for them until a name is captured later.

## 61. Lead Creation: New Lead / Populate in the dedupe result (2026-12-09)

Extends SF-22 (Retail and Corporate). On request. Assumption: OQ-62.

- **Removed:** the bottom **Reset**, **Populate** and **Convert To App** buttons. The bottom bar now shows only on read-only leads (Re-Initiate Lead / View Application).
- **No match:** the result message ends with **+ New Lead** (plus icon), and the results table is hidden. (Fixed the same day: the plus icon path pointed at `icons/` instead of `svg/`; the screen test now checks that the icon loads.) New Lead runs the old Convert To App flow: field checks and hard alerts, then saves the lead, converts it and opens the application.
- **Match found:** the first result message ends with **Populate**. It fills the lead from the selected record (radio; the first one that can be picked is preselected), then runs the same save-and-convert flow (OQ-62). The row Populate link selects that row and does the same. No Populate when every match is blacklisted.
- Opened (`?id=`) and re-initiated leads get the same buttons after their search.
- **Text:** `dd.noMatch` now ends "Select New Lead to continue." in EN / AR / ES. No new keys or styles (Bootstrap utilities place the button).
- **Code:** `js/pages/lead-creation-page.js` (`dedupeActionHtml`, `populateAndConvert`; Reset handler removed), `views/lead-creation.html` footer.
- **Tests:** `lead-dedupe-reveal.mjs` rewritten (81 checks, 9 combinations, 0 failures), including an end-to-end New Lead conversion. `lead-reinit-custtype-group.mjs` (72 checks) and `dedupe-blacklisted.mjs` (9 checks), 0 failures. Unit suite passes.
- **Not checked:** by eye in a real browser, including how the button sits in the message at 390px. The AR / ES wording is not reviewed. `lead.reset` and `lc.populateNeedSearch` are no longer used but are still in the locale file.

## 62. Basic Details: no sample photo flash (2026-12-09)

Fast path, on request (bug fix).

- The Priya Nair sample photo was in `views/basic-info.html`, so every applicant briefly showed it before the script replaced it with initials (it looked like the photo loaded and then vanished). The avatar now starts with initials. `basic-info-page.js` adds the sample photo only for app 11281.
- **Tests:** new `tests/scenarios/basic-info-photo.mjs` (18 checks, 9 combinations, 0 failures).
- **Not checked:** a photo taken or uploaded on this screen is still not saved; it is gone after a reload, as before.

## 64. Team / BA meeting: header order, Inbox across roles, Lead Reset, collapsed long pages (2026-12-10)

SF-51…54 (Both). Build order 18. From the team / BA meeting of 2026-12-10. Assumptions: OQ-64…67.

- **SF-51 Header context:** Entity is renamed **Tenant** and moves first: Tenant · Module · Branch. Branch has no empty "Branch" choice any more and opens on the home branch, Suva Central (HO), as on the user chip. A changed tenant or branch is kept for the session (`los.ctx.tenant` / `los.ctx.branch`); it filters nothing yet (OQ-64). Key `context.entity` → `context.tenant` (EN / AR / ES).
- **SF-52 Inbox across roles:**
  - Users can hold several roles (`extra` in the User Master; `LOS_LEAD.userRoles()`; `usersByRole()` finds every holder). Demo: Sara Ahmed = Lending Officer + TL / Manager; John Mathew = Credit Manager + Settlement Officer.
  - Each stage has a `role` (Verification also a `checkerRole`); every application view carries `role`, the role working its current step. Plain functions `LOS_APP.stepRole()` and `forRoles()`.
  - Inbox: new **Role** column and **My Roles** tile (open applications at a step of any of the user's roles). The Inbox opens on My Roles, else on Allocated to Me.
  - Four eyes (OQ-65): `checkers(maker)` leaves out the user handing over, so Sara is never offered as her own Checker.
- **SF-53 Lead Creation Reset:** Reset · Calculate EMI · Search. Reset clears the page back to the start: fields, dedupe result, Pending chip, Search unlocked (the Loan Simulator is rebuilt from the form when opened). It asks "Clear this page?" only when something was entered or searched. An opened or re-initiated lead goes back to its saved values (OQ-66). New keys `lc.resetTitle`, `lc.resetMsg`; `lead.reset` is used again.
- **SF-54 Long pages open collapsed:** `body[data-los-collapse="auto"]` in `form-sections.js`: in each panel group (tab pane, or the page) with 4 or more visible panels, only the first opens; `data-los-keep-open` panels (the Employment customer picker) always stay open and do not count. On Basic Details, Employment, Application Summary, Sub Product and Scheme Definition (OQ-67). Two shared behaviours changed with it:
  - The page-level button now says **Expand All** while any visible panel is closed (was: Collapse All while any was open).
  - `LOS.formSections.reveal()` opens every panel that holds an error, not only the first.
- No new styles.
- **Tests:**
  - Unit: new `tests/inbox-roles.test.js` (roles per user, role per step, `forRoles`); `maker-checker.test.js` updated for Sara's second role and the Maker exclusion. Suite passes.
  - Screens: new `tests/scenarios/meeting-1210.mjs` (header order, default branch, session choices; Inbox as Sara; Reset with and without the confirm, opened lead; collapsed panels, error reveal, Expand All, Employment picker, Address not collapsed). `maker-checker.mjs` and `lead-dedupe-reveal.mjs` updated. With `maker-checker`, `lead-dedupe-reveal`, `lead-reinit-custtype-group`, `dedupe-blacklisted`, `section-flow`, `income-employment`, `basic-info-photo`, `lead-to-app`, `back-chevron`: 558 pages, 999 checks, 9 combinations, 0 failures. `sweep` with `address`, `identification`, `debt-living`, `reports`, `stepper-states`, `emi-breakdown-chart`: 558 pages, 783 checks, 9 combinations, 0 failures.
- **Not checked:** by eye in a real browser; the AR / ES wording of the new texts ("المستأجر" for Tenant, "Inquilino") is not reviewed; the header at 390px is only covered by the generic sideways-scroll check (the context selectors are hidden at that width, as before).

## 65. Dashboard greeting (2026-12-10)

Fast-path visual tweak, no SF.

- `views/dashboard.html`: a greeting above the summary cards, e.g. **Good morning, Sara** · *Thursday, 10 December 2026, 09:41* · Here’s your operational overview for today.
- First name from the session (`LOS_LEAD.currentUser()`). Morning before 12:00, afternoon before 17:00, evening after. Date and time use `Intl.DateTimeFormat` in the current language, refresh every minute and again on a language change (`renderGreeting()` in `dashboard-page.js`).
- New keys `dash.greetMorning`, `dash.greetAfternoon`, `dash.greetEvening`, `dash.greetSub` (EN / AR / ES).
- New styles `.dash-greeting` in `scss/pages/_dashboard.scss`, copied by hand into `css/styles.css`. Follow-up: greeting text 1.2rem (was 1.5rem), date line 0.8rem with no gap above it.
- **Tests:** new `tests/scenarios/dash-greeting.mjs` (first name only, date and time present, placed above the cards): 9 pages, 9 checks, 9 combinations, 0 failures. Quick `sweep`: 33 pages, 0 failures. Unit suite passes.
- **Not checked:** by eye in a real browser; the AR / ES wording of the greetings is not reviewed. Times use the browser clock, not a region-pack time zone.
- **AI Daily Briefing** (ported from `views/dashboard-option3.html`): a round sparkle button at the end of the greeting row; hover or keyboard focus opens a Bootstrap popover.
  - The text is a demo stand-in for an AI summary: a rule over the open applications in scope (same list as the worklist): “Focus on {tat} case(s) beyond TAT and {ret} sent back before noon”, with variants for only one of them or none. `briefing()` / `renderBriefing()` in `dashboard-page.js`; rebuilt on Team Viewer scope and language change (popovers cache text and RTL placement).
  - New keys `dash.aiBrief`, `dash.aiBriefBoth`, `dash.aiBriefTat`, `dash.aiBriefReturn`, `dash.aiBriefClear` (EN / AR / ES). New styles `.dash-ai-btn`, `.dash-ai-pop`; `.dash-greeting` is now a flex row with `__text`.
  - Tests: `dash-greeting.mjs` extended (button at the row end in LTR and RTL, popover title and text on focus): 9 pages, 27 checks, 9 combinations, 0 failures. Quick `sweep` 0 failures; unit suite passes.
  - Not checked: by eye; AR / ES wording; on touch devices the popover opens only on tap-focus. No real AI service is behind it.
- **Quick launch** in the greeting row, between the greeting and the AI button: pill links with icon + text for Inbox, Customer 360, Reports, and Letters / Documents (not built: `data-los-soon` + Soon badge, toast on click). Below 992px the links move to their own row under the greeting.
  - Reuses keys `nav.sales.inbox`, `nav.misc.customer360`, `nav.reports`, `header.documents`; new `dash.quick` (nav label) and `dash.quickLetters` (EN / AR / ES). New styles `.dash-quick`; `.dash-greeting` now wraps. Icons use the header icon filter so they lighten in dark mode.
  - Tests: `dash-greeting.mjs` extended (5 links, targets, Soon on Letters / Documents, placed between greeting and AI button at 1366px in LTR and RTL, own row at 390px, Soon toast): 9 pages, 36 checks, 9 combinations, 0 failures. Quick `sweep` 0 failures; unit suite passes.
  - Not checked: by eye; AR / ES wording of “Letters”.
  - Follow-up (theme match): the mixed image icons (one was a photo) are replaced by inline line icons (`currentColor`) in a 26px `--los-primary-soft` chip, so they follow the colour theme and dark mode; buttons use the 8px card radius and semibold text; hover fills the chip with `--los-primary`; Soon links are muted. `dash-greeting.mjs`: 9 pages, 36 checks, 0 failures; one headless screenshot checked (Classic Blue, light).

## 66. Lead Creation: no Calculate EMI, optional product fields (2026-12-10)

SF-55, OQ-68. Requested in chat.

- `views/lead-creation.html`: the **Calculate EMI** button is gone; the action row is Reset · Search. The Loan Simulator modal and its code in `lead-creation-page.js` (`openEmi()` …) are kept but nothing opens them (OQ-68).
- **Product, Sub Product, Scheme, Nearest Branch** are optional: no `*`, no `required`. Amount and tenure are still checked against the scheme limits when a scheme is chosen. App data already copes with no product / scheme (blank names, 0% rate in the sample figures).
- No new keys or styles; `lead.calcEmi` stays in the locales (unused).
- **Tests:** new `tests/scenarios/lead-no-emi-optional.mjs` (no button; the four fields not required and without `*`; Search on an empty form does not flag them): 9 pages, 18 checks, 9 combinations, 0 failures. `meeting-1210.mjs` now expects Reset · Search. With `meeting-1210`, `lead-to-app`, `lead-dedupe-reveal`, `lead-reinit-custtype-group`, `dedupe-blacklisted`: 288 pages, 423 checks, 0 failures. Quick `sweep` 0 failures; unit suite passes.
- `tests/scenarios/emi-breakdown-chart.mjs` is marked **retired** (it opened the simulator from the removed button).
- **Not checked:** by eye; Convert To App end to end with all four fields left empty (covered only by the code read: no lookups fail on a missing product).

## 67. Basic Details: sample photo for app 11282 (2026-12-10)

Fast path, requested in chat.

- `basic-info-page.js`: the single `DEMO_PHOTO_APP` is now a map `DEMO_PHOTOS` (app → file in `assets/images/users/`): 11281 → `girl.jpg`, **11282 → `user3.png`**. Other applications keep the initials.
- 11282 is not in the seed: it is the first number **Convert To App** gives in a session (the seed tops out at 11281), so the photo goes with whichever lead is converted first.
- **Tests:** `basic-info-photo.mjs` now uses 11273 for the initials case and converts a lead to get 11282, then checks the `user3.png` image has loaded and the initials are hidden: 36 pages, 36 checks, 9 combinations, 0 failures.
- **Not checked:** by eye.

## 68. Lead Basic Info: editable First Name and Last Name (2026-12-10)

Fast path, requested in chat (Middle Name left out on request).

- `lead-basic-info-page.js`: in **Customer Details** (individual leads), **First Name** and **Surname / Last Name** are now editable `.los-field` inputs above the read-only facts (Title, Other Name, Alias, Gender, DOB, Nationality). Other panels stay read-only. Business Details (corporate) is unchanged.
- Why it matters: for a new customer Lead Creation hides Customer Details, so the lead reached Basic Info with no name at all.
- Both are required, letters only (same rule as Lead Creation), max 100. Checked on **Submit**: errors show under the field and the confirm does not open. On **Yes** the trimmed names are saved to the lead (`LOS_LEAD.store.save`) before it is converted, so the application, Inbox and lists show them. Cancel or Back saves nothing.
- Typed values survive a language change. On a converted or rejected lead the inputs are disabled.
- Reuses keys `lead.firstName`, `lead.surname`, `wiz.required`, `lead.err.alpha`; no new keys, no new styles, no seed change.
- **Tests:** new `tests/scenarios/lead-basic-info-names.mjs` (inputs filled from the lead and in Customer Details; blank / non-letter names block Submit with 2 errors; edits kept across ES → EN; Yes saves then converts; disabled once converted): 18 pages, 45 checks, 9 combinations, 0 failures. `lead-to-app.mjs` now allows only these two inputs, enters names before Submit and checks they are saved: 45 pages, 72 checks, 9 combinations, 0 failures. Quick `sweep` 33 pages, 0 failures. Unit suite passes.
- **Not checked:** by eye in a real browser; the read-only Basic Details of the converted application was not re-checked for the new names (it reads the same lead record).

## 69. Lead Basic Info: names read-only for existing customers (2026-12-10)

Fast path, follow-up to §68 (feedback in chat).

- The First Name / Surname inputs now show only for a **new customer**: an open lead saved without a name, which is what **+ Create Lead** gives (Lead Creation hides Customer Details for it). The lead has no "existing customer" flag, so the saved name is the test (`namesEditable()` in `lead-basic-info-page.js`).
- **Existing customers** (Populate from a CIF or lead match, re-initiated leads, seed leads) and converted leads show both names as read-only facts again, in the original order (Title, Surname, First Name, Other Name …). The disabled-input state from §68 is gone.
- **Tests:** `lead-basic-info-names.mjs` rewritten: existing customer (lead 299) has no inputs and shows the names read-only; a lead saved with no name gets blank editable inputs; checks on Submit, language change, save on Yes; read-only after conversion. Results in the full matrix for it and `lead-to-app`, `lead-dedupe-reveal`, `dedupe-blacklisted`, `lead-reinit-custtype-group`, `meeting-1210`: see the chat report. Unit suite run.
- **Not checked:** by eye in a real browser.

## 70. Basic Details: user3 photo for every application (2026-12-10)

Fast path, requested in chat. Replaces §67.

- `basic-info-page.js`: the per-application map `DEMO_PHOTOS` (11281 → `girl.jpg`, 11282 → `user3.png`) is now one `DEMO_PHOTO = "user3.png"` used for **every** application.
- The page still starts with initials. The photo is added hidden and replaces the initials only once it has loaded, so there is no blank avatar and no initials-plus-image moment; if the file fails to load, the initials stay. Uploading or taking a photo still replaces it.
- **Tests:** `basic-info-photo.mjs` rewritten (11273, 11281 and a just-converted application all show one loaded `user3.png` with the initials hidden): 36 pages, 27 checks, 9 combinations, 0 failures.
- **Not checked:** by eye. `girl.jpg` is no longer used by this page (file kept).

## 71. Datatables on AG Grid Community; default theme; ⋮ column menu (2026-12-10)

SF-56 (plan approved in chat), then two follow-ups on request: AG Grid's default theme, and SF-57 (column menu). OQ-69, OQ-70.

- **AG Grid behind the same API.** `js/components/datatable.js` renders rows with AG Grid Community 33.3.2 (jsDelivr CDN, added to the 21 views that load `datatable.js`). `losDatatable` options, methods (`setData`, `getSelected`, `setStatFilter`, `refresh`, `exportMatrix`, `sortBy`) and events (`los:dt:select`, `los:dt:statfilter`) are unchanged, so no page script changed. Row click navigation is kept (Inbox, Lead List, Rejected Leads, dashboard worklist, Personal Info); **Enter** on a focused cell now opens the row too; a selection checkbox click does not navigate. Search and stats chips run as AG Grid's external filter, so a selection survives a search. Toolbar, pager, collapse toggle and the five exports stay LOS controls. The grid is rebuilt on a language change (RTL, headers) keeping sort, column order / pins / hidden columns, filters, page and selection.
- **Default theme.** AG Grid's Quartz theme as shipped: no app colour, padding or row-height overrides, so density and the Classic / Ledger / Indigo colour themes no longer change the grid. Dark mode follows the app through AG Grid's `colorSchemeVariable` (`data-ag-theme-mode` on `<body>`). The page font is kept: Quartz's IBM Plex Sans has no Arabic letters and Arabic words broke apart. `scss/components/_ag-grid.scss` keeps only the page-set states (clickable row, alert cell, exception / highlighted row, empty line) and the column menu.
- **⋮ column menu (SF-57).** AG Grid's column menu is Enterprise-only, so every header gets an LOS ⋮ button (always visible) with Sort ascending / descending / clear, Pin left / right / Unpin, Autosize this / all columns, Hide column, Filter… and Reset columns. Filter… opens AG Grid's Community filter (text on the shown text, number on `num` columns; none on Sr No / Actions). Alt + ↓ on a header opens the menu; ↑ / ↓, Home / End, Esc. 12 `dt.menu.*` and 24 `ag.*` keys in EN / AR / ES (filter words through `getLocaleText`).
- **Static hand-written tables** (App Overview, App Summary, Customer 360, App Stage checklist) stay plain `.los-table`.
- **Tests:** new `tests/scenarios/ag-grid.mjs` (row click / Enter navigation on five tables, checkbox without navigating, header sort, search and empty line, page size, language rebuild keeping sort and selection, default theme and dark mode, ⋮ on every header, menu sort / pin / hide / reset, translated filter narrowing rows, Alt + ↓ and Esc): 54 pages, 153 checks, 9 combinations, 0 failures. Scenarios moved from `tbody tr` to AG Grid rows: address, identification, debt-living, income-employment, dedupe-blacklisted, emi-breakdown-chart, lead-reinit-custtype-group, reports, meeting-1210 (Role column now found by `col-id`; header and cell DOM order differ in RTL). First full run (before the theme change): 831 pages, 1237 checks, 5 failures: 4 × meeting-1210 Role column in AR (test fixed, then 108 pages, 171 checks, 0 failures) and 1 × income-employment "View shows the record" in compact / light / AR only (did not repeat). Second full run on the default theme (unit suite, ag-grid, dedupe-blacklisted, reports, meeting-1210, address, identification, debt-living, income-employment, lead-reinit-custtype-group, sweep): 837 pages, 1251 checks, 9 combinations, 0 failures; the ⋮ menu came after it and was run in ag-grid.mjs only.
- **Not checked:** `emi-breakdown-chart.mjs` cannot run: it clicks Calculate EMI, removed in SF-55 (stale before this change). AG Grid's screen-reader text inside the grid stays English (OQ-69). By eye in a real browser: only headless screenshots (light EN, dark AR, Ledger, 390px).

## 73. Dashboard: rearrange the charts by drag-and-drop (2026-12-10)

SF-61 (scope a: chart cards only; plan approved in chat). OQ-75, OQ-76.

- **Rearrange mode.** New **Rearrange** link in the dashboard toolbar (before Customize Dashboard; `aria-pressed`). While it is on, each chart card shows a grip at its start corner and a dashed outline, chart tooltips are paused, a hint line explains the keys, and **Reset layout** appears. The link reads **Done**; Done or Escape ends the mode. Collapsed charts are opened when the mode starts.
- **Moving a card.** Drag a card (native HTML5 drag-and-drop, no new library); the dragged card itself shows where it will land, and dropping outside the grid or pressing Escape during the drag puts it back. Keyboard: ← → ↑ ↓ on a grip move it one place (← → follow the reading direction in Arabic), Home / End to the start / end; focus stays on the grip and a screen reader hears "Application Status moved to position 2 of 5". Hidden charts are skipped.
- **Customize Dashboard** lists the charts in card order, each with **Move up / Move down** buttons: the way to reorder on touch screens, where drag-and-drop is unreliable.
- **Saved per user.** Order and hidden charts are kept in localStorage under the sign-in ID (`los.dashOrder.<loginId>`, `los.dashHidden.<loginId>`; the old shared `los.dashHidden` is no longer read, so earlier hidden choices come back once). A saved order is checked against the charts that exist, so a chart added later is appended, not lost. **Reset layout** restores the default order and shows every chart.
- **Code.** Order logic as plain functions in new `js/components/dash-layout.js` (`LOS.dashLayout`: `parse`, `normalize`, `place`, `same`, `userKey`); wiring in `js/pages/dashboard-page.js`. Styles in `scss/pages/_dashboard.scss` (copied to `css/styles.css`). 8 new `dash.*` keys in EN / AR / ES; `dash.customizeHint` now mentions the order.
- **Tests:** new `tests/dash-layout.test.js` (6 tests). New `tests/scenarios/dash-rearrange.mjs` (default order, mode on / off, grips and labels, End and ↑ keys, a simulated drag, Escape, order kept after reload, Customize Move up with focus kept, Reset layout): 27 pages, 81 checks, 9 combinations, 0 failures. Full unit suite passed; `dash-greeting` and `sweep` (`--quick`): 34 pages, 0 failures.
- **Not checked:** a real mouse drag. Headless Edge only gets synthetic drag events, so the drop position under a real pointer, the browser's drag image and how it feels need a check in Edge / Chrome. No screenshot was taken; the grip position was checked from the DOM.

## 72. Datatables: drag, multi-select, cell editing saved to the demo data (2026-12-10)

SF-58, SF-59, SF-60 (plan approved in chat: edit toggle, saved to demo data, row drag when unsorted, every datatable). OQ-71…74.

- **Drag (SF-58).** Headers drag to reorder columns; the order survives the language rebuild. Rows drag by a handle in the first column. AG Grid's managed row drag is off whenever pagination is on, so the drop is handled in `datatable.js` (`moveRow`): the row moves in the table's rows, on screen and in export; `setData` resets it. The handle is hidden while the table is sorted or filtered (search, chip or column filter).
- **Multi-select (SF-59).** `selectable` now defaults to on: checkbox column and select-all (current page) on every datatable. The Lead Creation dedupe table keeps its radio (`selectable: false`). Rows without a page-given `rowKey` get a stable id per row object.
- **Editing core (SF-60).** Column option `edit: { type: text | number | date | select, required, min, max, maxLength, options, validate, when }`, table options `onEdit(row, key, value, old)` (save; return a locale key to refuse) and `store` + `rowKey` (static lists). Checks are plain functions (`LOS.dtEdit`, unit tested). A refused edit reverts with a toast giving the reason; a saved one shows "Change saved." Tables whose rows open a record get an **Edit** toggle in the toolbar: off, a click opens the row (unchanged); on, a click edits a cell. Other tables edit by double-click. New `js/components/table-store.js` (`LOS.tableStore`) keeps edits of static lists in sessionStorage per table and row; **Reset demo data** clears it. 12 `dt.edit.*` keys in EN / AR / ES.
- **Per table.**
  - Lead List: Name (to first name + surname, or company name), ID No. (TIN digits rule), Mobile, Lead Type, saved to the lead.
  - Inbox: Name, Mobile, ID No., saved to the application's lead.
  - Personal Details: Name (primary to the lead; co-applicants to the table store).
  - Dashboard worklist: Customer name, Amount (scheme limits; first stage only).
  - Rejected Leads: read-only (OQ-72).
  - Address: Status of Residence only (OQ-71).
  - Identification: ID Number, Issue, Expiry (not the lead's ID; expiry only where the type expires).
  - Debt: Institution, Account, Facility, Outstanding (LMS loans locked).
  - Income / deduction / living lines: Type, Amount, % Consideration.
  - Line tables save the same way as the page's Update button, so totals, alerts and unsaved-changes state follow at once; Save stores them.
  - Product / Sub Product / Scheme masters: description and activation date.
  - Scheme Definition tabs: charges, eligibility and valuation text and type fields.
  - Signature tables (OQ-73) and Dashboard Configuration requests (transaction type): saved to the table store.
  - Always read-only: keys, links, workflow status / stage / allocation, calculated values, Actions, cascade fields, and the calculated tables (EMI schedule, reports, exposure, dedupe).
- **Tests:** unit `tests/table-store.test.js` and `tests/grid-edit.test.js`. New scenarios `grid-edit-records.mjs` (135 pages, 378 checks, 9 combinations, 0 failures), `grid-edit-lines.mjs` (108 pages, 189 checks, 0 failures), `grid-edit-lists.mjs` (297 pages, 594 checks, 0 failures); `ag-grid.mjs` extended with drag and multi-select. `lead-to-app.mjs` moved to AG Grid rows. Full run of every scenario except `emi-breakdown-chart` (stale, see §71) and the unit suite: 1764 pages, 3168 checks, 9 combinations, 6 failures, all a raw `dash.rearrange` key on the Dashboard while it was being edited outside this change; `meeting-1210` re-run: 108 pages, 171 checks, 0 failures.
- **Not checked:** editing by mouse double-click and real drag-and-drop in a browser (the tests go through the AG Grid API); by eye beyond headless screenshots.

## 74. Dashboard: rearrange the sections; toolbar under the greeting (2026-12-10)

SF-62 (plan approved in chat; toolbar placement chosen: under the greeting).

- **Sections.** Summary cards, Charts and Worklist are now three sections (`#dashBlocks > .dash-block[data-block]`) that can be put in any order, e.g. the worklist on top and the summary cards at the bottom. The greeting stays first.
- **Toolbar moved.** The toolbar (Collapse, New Application, View Application, Rearrange, Customize, Team Viewer) now sits directly under the greeting, above all sections, because its actions apply to the whole page. This is the one change visible by default: before, it sat between the summary cards and the charts.
- **Rearrange mode.** Each section gets a dashed outline and a bar with a grip and its name. The bar is what drags, not the section, so the worklist grid keeps AG Grid's own column / row drag and text selection. Arrow keys / Home / End on a section grip; focus starts on the first section grip. Chart cards still drag inside the Charts section (SF-61); the two drags do not interfere.
- **Customize Dashboard** has two lists, **Sections** and **Charts**, each row with Move up / Move down.
- **Saved per user** in `los.dashBlocks.<loginId>`. **Reset layout** now restores sections, chart order and hidden charts together. Collapsed charts no longer leave an empty gap in the section list.
- **Code.** `js/pages/dashboard-page.js`: SF-61's chart-only code became one reusable `Sorter` (items, dialog list, keys, drag, save) used twice, for sections (drag by bar) and chart cards (drag by card). The order logic is still `LOS.dashLayout`, so no new unit tests. Shared `.dash-grip` replaces `.los-chart-card__grip`. 5 new keys (`dash.block.summary / charts / worklist`, `dash.sections`, `dash.charts`) and a new `dash.rearrangeHint` text in EN / AR / ES.
- **Tests:** new `tests/scenarios/dash-sections.mjs` (default order and toolbar position, section bars, only the bar draggable, worklist grid not inside a draggable element, Home key to put the worklist on top, a simulated bar drag, a card drag not moving the sections, Done, order kept after reload, Customize → Sections Move down, Reset layout, worklist row click still opens the application with the worklist on top). Together with the updated `dash-rearrange.mjs`: 54 pages, 180 checks, 9 combinations, 0 failures. Full unit suite passed; `dash-greeting` and `sweep` (`--quick`): 34 pages, 0 failures.
- **Not checked:** a real mouse drag (headless Edge only gets synthetic drag events), how the dragged section looks while dragging, and Firefox / Safari. No screenshot was taken; positions were checked from the DOM.

## 75. Dashboard: at least 5 rows in every worklist tab (2026-12-11)

Fast path (visual demo tweak, no data-model change).

- **Why.** The seed has only 8 open applications, so New and Return showed 1 row each and KIV was empty.
- **What.** `js/pages/dashboard-page.js` `topUp()` fills each queue (New / WIP / KIV / Return) up to 5 rows after the real applications. Demo rows are built from the seeded master data (products / sub products, scheme amount limits, branches, stage names in the current language). Each row's values come from its number, so the grid looks the same on every load. App numbers start at 90100 / 90200 / 90300 / 90400. They have no link (not clickable, so no dead link). The seed data, the summary cards and the charts are unchanged, so no `SEED_VERSION` bump.
- **Tests:** new `tests/scenarios/dash-worklist-rows.mjs` (tab count and grid rows ≥ 5 on each tab): 9 pages, 36 checks, 9 combinations, 0 failures. `dash-greeting`, `dash-rearrange` and `dash-sections` (`--quick`): 0 failures.
- **Not checked:** editing a demo row. The customer name edit is rejected because there is no lead behind the row, and the amount column is read-only on those rows.

## 76. Dashboard: animated gradient on the AI Daily Briefing button (2026-12-11)

Fast path (visual tweak).

- **What.** `.dash-ai-btn` is now filled with a multi-colour gradient: the theme primary, violet, pink, amber and cyan. The gradient is 4× the button's size and slides back and forth (`@keyframes dash-ai-flow`, 4 s, alternate; 2 s on hover), so the colour keeps changing. The sparkle icon is now white. The gradient starts and ends with `--los-primary`, so it follows the colour theme. The old dark-mode overrides were removed: the same look works in light and dark. With *reduce motion* set in the OS, the gradient stays still.
- **Code.** `scss/pages/_dashboard.scss`, mirrored by hand in `css/styles.css`. No markup or JS change.
- **Tests:** a new step in `tests/scenarios/dash-greeting.mjs` checks the gradient, the animation name, and that the background position changes over 400 ms: 9 pages, 45 checks, 9 combinations, 0 failures.
- **Not checked:** how it looks (no screenshot), the reduced-motion setting, and how readable the white icon is on the amber / cyan part of the gradient.

## 77. Dashboard: option 2 cards, charts and side panels; worklist removed (2026-12-11)

Fast path (layout and visual change, no data-model or workflow change). Built from `views/dashboard-option2.html` on request.

- **Summary cards.** Each card shows a trend line under its label ("12.8% vs. yesterday", with an up or down arrow; Percentage Denied in percentage points). Colours now follow option 2: Loan Originated Value primary, Value of Loan Denied red, Percentage Denied amber, Average Loan Value green. Values are still calculated from the store. The trends are demo figures (`DEMO_TREND`), because the store keeps no daily history.
- **Charts.** These are the option 2 designs, still using live data:
  - Task Completion is a doughnut with the Within TAT share in the centre and the % in the legend.
  - Application Status shows the value above each bar and has no value axis.
  - Product-Wise Status is a doughnut with the % in the legend.
  - Region-Wise Product Sales is unchanged.
  - Stage-Wise Application Status is now progress bars: the share of open applications at each stage, in the chart palette.
  - Cards wrap as a flex row, so the last row's cards widen to fill it.
  - Two reusable additions in `js/components/charts.js`: `dataset.legendValues` (a value after each legend label) and the `LOS.charts.valueLabels` plugin.
- **New sections.** Each is its own section, so Rearrange and Customize Dashboard → Sections handle them like the others:
  - **Today's Insights:** New Cases, Returned and Escalated counts from `data()`, a Monday–Sunday week strip in the current language, and a demo agenda for today. Other days show "No meetings scheduled".
  - **Key Alerts:** the escalation alert counts the open applications beyond TAT (and drives the "N Critical" badge). The bureau alert names a real application; the service and nearing-TAT notices are demo text.
  - **Company Broadcast:** three demo messages, picked with the dots; dates are relative to today.
  - "View All" and "All Broadcasts" are `data-los-soon`.
- **Layout.** From 1200px the sections sit in a grid: Summary full width; Charts on the left over two rows; Insights and Alerts in a 340px right column; Broadcast full width. `grid-auto-flow: dense` keeps a reordered layout tidy. If the charts are collapsed, Insights and Alerts share one row. Narrower screens show one column.
- **Worklist removed.** The AG Grid worklist and its scripts are off the dashboard; it comes back as a user preference. A saved section order that still lists `worklist` is cleaned up by `LOS.dashLayout.normalize`. Drag-and-drop and Customize Dashboard behave as before.
- **Code.** `views/dashboard.html` (markup and icon sprite), `js/pages/dashboard-page.js`, `js/components/charts.js`, `scss/pages/_dashboard.scss` and `scss/components/_chart-card.scss` (mirrored by hand in `css/styles.css`). There are 34 new `dash.*` locale keys in EN, AR and ES.
- **Tests:**
  - `tests/scenarios/dash-sections.mjs` was rewritten for the five sections. It checks the order, Home key, drag, chart-card drag, reload, Move down, Reset, an old `worklist` order being cleaned up, the panels' content, the side-column geometry at 1366px, the week strip and the broadcast dots. Result: 27 pages, 108 checks, 9 combinations, 0 failures.
  - `dash-rearrange` (81 checks) and `dash-greeting` (45 checks): 0 failures.
  - `sweep`: 297 pages, 0 failures.
  - `ag-grid` and `grid-edit-records` lost their dashboard worklist steps (`grid-edit-records` now sets lead 186 back to "Priya Nair" in the store, which later steps rely on). Both pass with `--quick`.
  - Unit tests pass.
  - Screenshots checked: EN light, AR dark, ES Ledger Green Spacious.
- **Not checked:** the full matrix for `ag-grid` and `grid-edit-records` (quick run only). There is no unit test for `shares()`, because it sits inside the page script. `tests/scenarios/dash-worklist-rows.mjs` (untracked) now fails because the worklist is gone; it was left in place to be deleted or kept for the preference.

- **Follow-up (same day): gap under the charts.** The right column was taller than the charts, which left an empty band under the chart cards.
  - Key Alerts now shows at most 3 alerts (`MAX_ALERTS`), the most important first: escalated, nearing TAT, bureau, then the service notice. They are listed newest first.
  - Today's Insights is shorter. The counters show just the trend % (the full "vs. yesterday" text is in the tooltip and for screen readers), and the counter, week strip and agenda spacing is tighter.
  - The chart grid now fills its section, so the cards stretch instead of leaving a band.
  - `dash-sections` checks for 2–3 alerts and no empty band under the cards: 108 checks, 0 failures. `dash-rearrange`: 0 failures.

## 78. Inbox tabs, Flag and Priority; no in-grid editing on record tables (2026-12-11)

SF-63 and SF-64 (request 2026-12-11). OQ-77 and OQ-78 raised.

- **Inbox tabs (SF-63).** All · **My Queue** · **Return** · Within TAT · Beyond TAT.
  - My Queue is "Allocated to Me" renamed, with the same rule (`inbox.mine` text changed in EN / AR / ES).
  - Return lists the applications sent back from a later stage.
  - The **My Roles** tab is removed. The Role column stays (SF-52); `LOS_APP.forRoles()` stays for its unit test.
  - The Inbox opens on My Queue when the user has applications there, else on All.
- **Flag column.** It replaces the checkbox column on the Inbox only (`selectable: false`); the other tables keep theirs (SF-59).
  - The flag is a button with a tooltip and `aria-label` (Flag for follow-up / Remove flag) and `aria-pressed`. It shows an outline when off and a filled flag in the danger colour when on.
  - Flags are saved in `LOS.tableStore` under `inbox-flags:<user>`, by application number, for the session (OQ-78).
  - The column sorts flagged first and exports as "Flagged".
  - `losDatatable` no longer opens the row when a button inside a cell is clicked.
  - New `.los-flag` style in `scss/components/_ag-grid.scss`, mirrored in `css/styles.css`.
- **Priority column.** High / Medium / Low as a status chip (red / amber / grey). It sorts High first and is filterable and exported. The value comes from the lead's new `priority` field; a lead without one shows Medium (OQ-77).
- **Seed** (`SEED_VERSION` 2026-12-11-1):
  - All 9 applications have a priority.
  - 11238 is returned from Disbursement to Pre-Disbursement.
  - 11219 is returned from Offering to Credit Assessment.
  - With 11249, the Return tab now lists 3 applications.
- **No in-grid editing on tables whose rows open a record (SF-64).**
  - Inbox, Lead List, Personal Details and the worklist lose their editable columns, `onEdit` and the save helpers. The worklist also loses its mock-row table store, and Personal Details its co-applicant store.
  - `losDatatable` loses the Edit toggle, `setEditMode`, the `.los-dt__edit` / `.is-editing` styles and the `dt.edit.toggle / on / off / fullName` keys.
  - `canEdit()` now refuses any table with `onRowClick`.
  - Data-entry tables (Address, Identification, Debt, Income / Deductions, masters, definitions, Dashboard Configuration) edit as before.
- **Tests:**
  - New `tests/scenarios/inbox-tabs-flag.mjs`. It checks the tabs and their counts, opening on My Queue, no checkbox column, Flag first and Priority present, the Return tab, Priority sort order, that the flag doesn't open the row, the flag being kept after reload, and unflag. Full matrix: 27 pages, 81 checks, 9 combinations, 0 failures.
  - `grid-edit-records.mjs` was rewritten: each record table is read-only and a row click still opens the record. Quick run: 0 failures.
  - `meeting-1210.mjs` now checks the Role column and the 5 tabs. In `ag-grid.mjs`, the SF-59 check moved to the Lead List, and the Inbox has no checkbox column. Quick runs: 0 failures.
  - `grid-edit-lines`, `grid-edit-lists` and `lead-to-app` (quick): 0 failures.
  - Unit tests pass.
  - `sweep`: 297 pages, 9 combinations, 0 failures.
- **Not checked:** the full matrix for the updated `grid-edit-records`, `meeting-1210` and `ag-grid` (quick runs only). `tests/scenarios/dash-worklist-rows.mjs` still fails because the dashboard has no worklist since P§77; this was not caused by this change.

## 79. Grid search placeholder, Inbox greeting row, Lead Creation currency / tenure unit / no Lead Type (2026-12-11)

Fast path (request 2026-12-11), no SF.

- **Grid search (every `losDatatable`).** The "Search:" label text is gone; the box shows a "Search" placeholder (also its `aria-label`). `dt.search` changed to Search / بحث / Buscar. Placeholder colour added to `.los-dt__search input` in `scss/components/_datatable.scss`, mirrored in `css/styles.css`.
- **Inbox greeting row.** The Dashboard's greeting (name, date and time), Quick launch links and AI Daily Briefing button now sit above the Inbox card. The Inbox link is marked as the current page; the briefing counts all open applications.
  - New shared `js/components/greeting.js` (`LOS.greeting.init(getApps)`, `LOS.greeting.brief(apps)`). The greeting and briefing code moved out of `dashboard-page.js`; the Dashboard still rebuilds the briefing when the team scope changes.
- **Lead Creation.**
  - **Lead Type removed** (control, cold-lead helper text, `syncCold`, `lead.coldHelp` key). Leads saved from this page no longer carry a lead type; seeded leads keep theirs, so the Lead List type column / chips and the cold-lead auto-close still work for them.
  - **Required Amount currency.** The FJD addon is now a select (`#lcCurrency`, saved as `lead.currency`). The list is `LOS_LEAD.CURRENCIES` (demo region pack: FJD first = default, AUD, NZD, USD, EUR, AED).
  - **Tenure unit.** Label is "Tenure" (no "(In Months)"); the Months addon is a Days / Months / Years select (`#lcTenureUnit`). Scheme limits stay in months: `LOS_LEAD.tenureMonths(value, unit)` converts (a day = 1/30 month). The lead keeps `tenureValue` + `tenureUnit` for the form and `tenure` in whole months for the rest of the journey. Changing the unit re-checks a tenure already shown in error.
  - New style `.los-field__addon--select` (chevron, RTL mirrored) in `scss/components/_fields.scss`, mirrored in `css/styles.css`.
  - New keys `lead.currency`, `lead.tenureUnit`, `lead.unit.days / months / years` in EN / AR / ES.
- **Tests:**
  - New unit test `tests/lead-tenure.test.js` (unit conversion, currency list). All unit tests pass.
  - New `tests/scenarios/ui-tweaks-1211.mjs`: grid search has a placeholder and no label text; Inbox greeting, 5 Quick launch links, briefing popover; Lead Creation has no Lead Type, has the currency and unit selects, and checks a tenure in years against the scheme's months. Full matrix: 27 pages, 36 checks, 9 combinations, 0 failures.
  - Full matrix, 0 failures: `dash-greeting`, `dash-sections`, `inbox-tabs-flag`, `ag-grid`, `lead-no-emi-optional`, `lead-reinit-custtype-group`, `lead-dedupe-reveal`, `lead-to-app`.
  - `sweep`: 297 pages, 9 combinations, 0 failures.
- **Not checked:** how the currency is shown downstream (Lead Basic Info, applications and reports still show amounts without it, in FJD formatting); tenure in days rounds to whole months for the application.

## 80. Greeting row on Lead List, Lead Creation, Lead Basic Info and Rejected Lead List (2026-12-11)

Fast path (request 2026-12-11), no SF.

- The Inbox greeting row (greeting with first name, date and time, Quick launch, AI Daily Briefing) now sits above the page card on `views/lead-list.html`, `views/lead-creation.html`, `views/lead-basic-info.html` and `views/rejected-lead-list.html` (added on a follow-up request the same day). No Quick launch link is marked current. The briefing counts all open applications, as on the Inbox.
- Each page loads `js/components/greeting.js` and calls `LOS.greeting.init(...)` in its page script. `lead-basic-info.html` now also loads the data scripts `app-data.js` needs (income, debt, ID, address, section progress, app data).
- No new SCSS or locale keys.
- **Tests:**
  - New `tests/scenarios/lead-greeting.mjs` (greeting, date, 5 quick links, none current, row above the card, briefing popover on each page). Full matrix: 36 pages, 72 checks, 9 combinations, 0 failures.
  - Quick runs, 0 failures: `lead-capture-flow`, `lead-basic-info-names`, `lead-dedupe-reveal`, `lead-to-app`, `back-chevron`. Unit tests all pass.
- **Not checked:** full `sweep`.

## 80. Lead Basic Info captures customer details; read-only customer view before Basic Details; greeting on Basic Details (2026-12-11)

SF-65, SF-66, SF-67 (request 2026-12-11). OQ-79 and OQ-80 raised.

- **Lead Basic Info captures customer details (SF-65).** On an open Individual lead (new or populated customer), Customer Details has editable, required **Name Title**, **Surname / Last Name**, **First Name**, **Mobile Number** (country code + number) and **Gender**.
  - Prefilled from the lead; a new customer gets the mobile from the dedupe search.
  - Names letters only; mobile 7–10 digits (Lead Creation rules). Checked on Submit; edits survive a language change.
  - Saved to the lead just before it converts. The customer master is not changed (OQ-79).
  - Corporate / Group leads unchanged (read-only Business Details, now with the mobile).
  - Replaces the names-only, new-customer-only fields of P§68/69.
- **Panels removed (on request).** Lead Basic Info now shows only the Lead and Customer / Business Details panels; Identification & Contact, Product & Loan and Lead Source are gone, along with the `lbi.sec.contact / product / source` keys. Date of Birth and Nationality are no longer shown in Customer Details.
- **Read-only customer view (SF-66).** `lead-basic-info.html?app=ID`: the same panels, read-only; breadcrumb Sales › Inbox › Customer Details; application number chip; Back (top chevron and bottom) → Inbox; Submit → `basic-info.html?app=ID`.
  - `LOS_LEAD.store.convert()` marks the lead `reviewPending`. New `store.byApp(appId)` and `store.markReviewed(appId)`; Submit on the view clears the mark.
  - The Inbox links a pending application to the view, otherwise to Basic Details. Seeded applications are never pending (OQ-80).
  - Mobile codes, titles and genders are now lists in `lead-data.js` (`PHONE_CODES`, `TITLES`, `GENDERS`).
- **Greeting row on Basic Details (SF-67).** The shared greeting section (`js/components/greeting.js`) sits above the application summary bar; the briefing counts all open applications.
- New keys `lbi.mobileNumber`, `lbi.appNotFound`, `lbi.appChip` in EN / AR / ES.
- **Tests:**
  - `tests/lead-store.test.js`: new SF-66 test (pending on convert, cleared by markReviewed, never on seeded applications). All unit tests pass.
  - New `tests/scenarios/lead-capture-flow.mjs`: seeded rows link to Basic Details; a converted application links to the view; the view is read-only with Back to the Inbox, breadcrumb and chip, and no removed panels; Submit opens Basic Details with the greeting row above the summary bar; the Inbox then links to Basic Details; unknown application.
  - `lead-basic-info-names.mjs` rewritten for the five fields (existing customer editable and prefilled, 5 errors when invalid, language change, saved on convert). `lead-to-app.mjs` updated: six editable controls, two panels, the new row opens the view, Submit opens Basic Details.
  - Full matrix (9 combinations), 0 failures: `lead-capture-flow` (54 checks), `lead-basic-info-names` (54), `lead-to-app` (81), `inbox-tabs-flag` (81), `basic-info-photo` (27), `back-chevron` (108), `section-flow` (171), `dash-greeting` (45), `ui-tweaks-1211` (36).
  - `sweep`: 297 pages, 9 combinations, 0 failures.
- **Not checked:** the Date of Birth / Nationality removal came in during the full run; its `lead-basic-info-names` step was run in quick mode only (0 failures). Lead List bulk conversion also marks applications pending (same `convert()`), but that path was not screen-tested.

## 81. Repayment, Additional Info (Family + Bank Details) and References (2026-12-12)

SF-68…73 (request 2026-12-12, build order 28). OQ-81…88 raised. The last three "Soon" entries of the Customer menu are now screens.

- **Repayment (SF-68, `repayment.html`, BRD §17.3.2).** One record per application (OQ-81): Customer (who pays) and Mode of Payment. Each mode shows its own panels.
  - **Payroll Deduction:** Employer from the Employer Master. It defaults to the payer's employer from Employment. MoU, Surcharge %, Surcharge Amount and Payroll Deduction Instalment (instalment + surcharge) are calculated. An employer without MoU shows the BRD alert.
  - **Direct Debit:** bank account, Mandate Number, From / End Date (End after From) and Mandate Status.
  - **PDC:** bank account, MICR, Number of PDCs, start date, received date (not future) and Cheque Leaf From. The end date, Leaf To and the cheque schedule are calculated. More cheques than instalments shows the BRD message; fewer shows how many are still to collect.
  - **Saved Account** fills the bank fields from the payer's Bank Details.
  - **Checks:** Save checks the mode's fields. Mark Completed also needs every PDC (OQ-85) and the MFL overlay rule: payroll for Unsecured Personal Loan (OQ-84). Save as Draft has no checks.
  - Instalment and number of instalments come from `LOS_APP.terms()`.
- **Additional Info (SF-69, SF-70, `additional-info.html`).** One screen for Family Details (§15.4.5) and Bank Details (§15.4.8), per customer (OQ-83).
  - **Family Details** (individuals; a company sees a note): every BRD field. Age is calculated, one spouse at most, and Ethnicity is shown only where the region pack has it (Fiji). ID Type / Number and Position are optional (OQ-88).
  - **Bank Details:** the Branch list follows the bank and the BSB comes from the branch. At most one account can be Use for Disbursement (OQ-87); duplicate accounts are refused.
  - **Totals:** family members, dependents, accounts and the disbursement account.
- **References (SF-71, `references.html`, §15.4.9).** Contact Type, Relationship, Name, country code + number (7–10 digits) and Status, plus Email, City, Years Known and Remarks. The BRD's mixed value lists were split as in OQ-86. Mark Completed needs 2 active references for an individual and 1 for a company (OQ-82). Totals: active, verified, still needed.
- **Data and region pack (SF-72).** New `js/pages/extra-data.js` (`LOS_EXTRA`) holds:
  - the lists, and the Fiji bank / branch / BSB master with nationalities and ethnicity;
  - the MFL overlay;
  - plain-function rules and calculations, and a session store (`los.extra`, cleared by demo reset).
  - Demo data for every seeded application (in `app-data.js` `DETAILS`): `summary()` returns `applicants[i].info` / `.refs` and `repayment`. `SEED_VERSION` is now `2026-12-12-1`.
- **Shared component.** New `js/components/record-editor.js` (`LOS.recordEditor`): the Debt list + form pattern as one component (fields from a list, dependent selects, calculated fields, Add / Update / Reset, datatable with Edit / View / Delete, rule errors). Family, Bank Details and References use it; Repayment uses its field builder. No new SCSS.
- **Section flow (SF-73).** The menu entries open the screens. Next goes Living Expenses → Repayment → Additional Info → References. Mark Completed is per application for Repayment and per customer for the other two. All three are tracked, so the Customer tick needs them. Data Verification lists the three.
- **Locales:** 173 new `ex.*` keys in EN / AR / ES (identical sets). Title, ID type, nationality, date of birth and age reuse existing keys.
- **Tests:**
  - New `tests/extra-rules.test.js` covers age, the payroll surcharge, cheque Leaf To, the PDC schedule, the BSB master, and the family / account / reference / repayment rules. It also checks the Mark Completed blockers, the seed, and the `summary()` link, including that every seeded record passes its own rules.
  - `section-progress.test.js` updated: References is tracked now.
  - New `tests/scenarios/repay-extra-refs.mjs` (30 checks): every mode, a blank record defaulting to the payer's employer, MoU alert, saved account, mandate checks, PDC exceeds / schedule / remaining, Mark Completed refused and passed, the UPL rule, family rules and age, dependent branch list and BSB, disbursement rule, Edit, company view, references and their completion, menu links, Next / Previous. It also includes an Indigo theme spot check on the seeded PDC application.
  - `section-flow.mjs` updated: Living Expenses' Next is now enabled.
  - Full matrix (9 combinations): `repay-extra-refs` 54 pages, 252 checks, 0 failures. Quick: `repay-extra-refs` + `section-flow` + `debt-living` 72 checks, 0 failures.
- **Not checked:**
  - The demo path in DEMO-SCRIPT §6b on a newly converted application (11282) was not run end to end. The same code path (blank record, employer from Employment) is screen-tested on 11281.
  - Spanish was checked by key parity only, not on screen.

## 82. Asset Details (collateral) and Follow Up (2026-12-12)

SF-74…78 (request 2026-12-12, build order 29). OQ-89…93 raised. The section menu entries Asset Details and Follow Up are now screens.

- **Asset Details (SF-74, `asset-details.html`, BRD §15.6.2.2).** One collateral list per application (OQ-89). The form follows the Collateral Type:
  - **Vehicle:** make (region pack list), model, year, chassis, engine, registration, colour, fuel, usage, condition, mileage, price, dealer, registry number (Fiji label: PPSR). A used vehicle needs valuer, valuation date and amount.
  - **Real Estate:** title and deed numbers, land type (Fiji: freehold, native (iTaukei), crown), area, address, town (Town Master), property age, mortgagor, mortgagee, valuation.
  - **Lien on Financial Instrument:** institution, account, instrument, balance, maturity (not past), lien amount (≤ balance), lien status.
  - **Bank Guarantee:** issuing bank (Bank Master), bill reference, issue and expiry dates (expiry after issue), amount.
  - **Common:** sub type (follows the type), owner (a customer of the application), charge type, covers this / other loans, value, coverage %, allocated value. Duplicate collateral IDs are refused.
- **Coverage (SF-75).** Coverage 0.01–100 %; a collateral found by search cannot take more than the share left after other loans; a fully used one is refused (BRD message). Coverage panel: loan amount, minimum coverage for the sub product (MFL: Home Loan 130 %, Motor Vehicle 115 %, Land 140 %, Equipment 120 %, Sub-division 150 %), total allocated and the ratio. Below the minimum is a warning, not a block (OQ-90); unsecured sub products show "No collateral is required" (OQ-91).
- **Feed.** `LOS_APP.summary().collateral` now reads Asset Details (saved record, else the demo data), so the Summary, Customer 360 and the Credit Assessment loan-to-value use it. Collateral type and sub type labels follow the language.
- **Collateral Search (SF-76).** Popup: Collateral Type, ID Type (follows the type), ID or Client ID. Results show the owner, value, linked loan accounts with their coverage, and the coverage used; Select fills the form with the coverage left. "No Collateral Result Found" when nothing matches. Sample lender data (D10).
- **Follow Up (SF-77, `follow-up.html`, §22.3).** Comments & Notes: Type (Comment / Note), Sub Type (Internal / External), stage and date-time (read-only), text up to 1,000 characters. A note is stored at once with the user and cannot be changed (OQ-92); history newest first. Follow-up tasks (not in the BRD, OQ-93): action, due date (a new open task cannot be due in the past), assignee, status, remarks; open tasks past due show **Overdue**. Totals: notes, open, overdue, done. The floating **Comments** action opens this screen.
- **Data and flow (SF-78).** New `js/pages/asset-data.js` (`LOS_ASSET`: lists, Fiji region pack, MFL minimums, rules, search data, store `los.assets`) and `js/pages/followup-data.js` (`LOS_FOLLOWUP`, store `los.followup`); both cleared by demo reset. Collateral seeded for 11281, 11264, 11201, 11257, 11238, 11226 and 11219 (the old `collateral` sample rows were replaced); notes and tasks for 11281, 11249 and 11257. `SEED_VERSION` is now `2026-12-12-2`. References → Asset Details → Follow Up by Next; Asset Details has Mark Completed and is tracked; Follow Up has no Mark Completed. Data Verification lists Asset Details.
- **Shared component.** `LOS.recordEditor` gained fields that show only for some values (`when`; hidden fields are disabled and saved empty), decimal `num` fields, a `format` for the View popup, and `prefill()` (fills the form as a new record). No new SCSS.
- **Locales:** 178 new `ast.*` / `fu.*` keys in EN / AR / ES (identical sets, 2,502 each).
- **Tests:**
  - New `tests/asset-rules.test.js` (lists, coverage, rules per type, search, summary feed) and `tests/followup-rules.test.js` (notes, tasks, overdue, counts, seed).
  - New `tests/scenarios/asset-followup.mjs` (20 checks): fields per type, valuation rule, search none / fully used / 60 % left, over-share refused, Mark Completed, Summary feed, 11226 warning, Credit Assessment LTV on 11264, Comments action, notes and tasks with Overdue, Previous.
  - Full matrix (9 combinations): `asset-followup` 54 pages, 180 checks, 0 failures.

## 83. Documentation: Document Checklist (2026-12-12)

SF-79…83 (request 2026-12-12, build order 30). OQ-94…98 raised. Document Verification (§15.9.3.3) is kept for a separate build. The section menu entry Documentation is now a screen.

- **Document Checklist (SF-79, `documentation.html`, BRD §15.7.1).** One list per application: every document each customer must give up to the current stage (OQ-95), with Customer Type, Customer Name, Document Group, Document Type, Is Mandatory, Expiry Applicable, Status (Uploaded / Pending / Deferred → stage) and Verification Status. The datatable's keyword search and a customer filter narrow it; totals show mandatory, uploaded, pending and deferred. Row actions: Upload, Scan (Soon), View, Download, Delete (back to Pending).
- **Upload form (SF-80).** Upload on a row (customer and document fixed), or **Add New Document** for one outside the checklist (an extra row). Fields: OSV confirmation, Customer Type + Customer Name, Document Group + Document Type, Document Custodian (logged-in user), Document Number and Expiry Date (mandatory when the checklist says so; expiry not past), Expiry Alert Required + Alert Date (before expiry), Choose Document (PDF / JPG / PNG ≤ 5 MB), Latitude / Longitude (typed, or **Use my location**, OQ-97), Defer Stage (a later stage) + Remarks (mandatory when deferred; no file needed). A new upload replaces the row's document and keeps the earlier one in the record.
- **Files (OQ-96).** Read in the browser. Files under 1 MB are kept for the session, so View shows a preview (image or PDF) and Download returns the file; larger ones keep the name and size. Seeded documents show "Sample document". If the browser storage is full, the details are saved without the file.
- **Checklist rules (SF-81).** New `js/pages/doc-data.js` (`LOS_DOCS`): rules by sub product, customer type, role and stage, each with mandatory, expiry and number-required flags. Fiji region pack: TIN for individuals, TIN Certificate for companies, driving licence for the Motor Vehicle Finance primary. MFL overlay (sample, the BRD sheet was not supplied, OQ-94): payslips and bank statements, employment letter for Unsecured Personal Loan, company documents, guarantor deed, collateral documents by Asset Details type (vehicle quotation and registration, title deed and valuation, deposit certificate, guarantee copy), offer letter, loan agreement, insurance, direct debit mandate.
- **Rules and feeds (SF-82).** Mark Completed is refused while a mandatory document is Pending (Deferred is allowed; a deferral counts as Pending again at its stage, OQ-98). Expired documents and those at their alert date are flagged in the grid and listed above the totals. Section menu, Next from Follow Up and the Data Verification "Edit" link open the screen; Documentation is tracked for the section ticks.
- **Demo data (SF-83).** Documents for 11281 (Arun's bank statement pending), 11264 (company and guarantor documents, guarantor accounts deferred to Pre-Disbursement), 11257, 11249 (payslips and employment letter pending) and 11226 (expired driving licence, insurance at its alert date). `SEED_VERSION` is now `2026-12-12-3`; demo reset clears `los.docs`.
- **Locales:** 103 new `doc.*` keys in EN / AR / ES (identical sets, 2,605 each).
- **Tests:**
  - New `tests/doc-rules.test.js` (13 tests): checklist per product, role, stage and collateral; status and deferral; latest upload wins and extra rows; file type and size; number / expiry / alert / coordinates / deferral rules; flags, counts, completion; seed; the seeded applications.
  - New `tests/scenarios/documentation.mjs` (19 checks): rows and totals, customer filter, Mark Completed refused then passed, fixed fields, defer rules, wrong file type, past expiry, Add New Document with OSV and a kept file, View preview and Download, sample document, Delete, mandatory number on re-upload, 11226 flags, Data Verification link, Previous.

## 84. Loan Details: Loan Parameters (2026-12-12)

SF-84…89 (request 2026-12-12, build order 31). OQ-99…102 raised. The Loan Details › Loan Parameters menu entry is now a screen; Step Up / Down and Free Format stay Soon.

- **Screen (SF-84, `loan-details.html`, BRD §15.6.3).** One Loan Details record per application (OQ-99), filled from the lead and the scheme:
  - **Product:** Product and Sub Product (read-only), Scheme (the sub product's schemes; a new scheme brings its rate), Rate Type.
  - **Loan Requirement:** Required Amount (lead amount + down payment), Tenure, Purpose, Total Collateral Price (Asset Details), Total Down Payment, Total Loan Amount Excluding Down Payment, Down Payment Paid To.
  - **Repayment:** Repayment Type (Equated, Balloon, Bullet; Free Format listed as Soon), Frequency (monthly to daily), Repayment Calculated On (Reducing Balance / Flat), Loan Start, Disbursement and First Instalment dates (dates follow the start date), No. of Instalments, Customer Age at Maturity, Grace Period (days, charges).
  - **Interest:** Fixed Rate, Variable Rate (margin), Effective Rate (fixed + variable), IRR, and the rate after the fixed period for Flexi (SF-88).
  - **Calculated:** Instalment, Last Instalment, Finance Amount, Total Amount To Be Paid, Total Interest, Coverage % (LTV); the key figures also as boxes at the top. Everything follows as the user types.
  - **Checks:** amount financed and tenure within the scheme, effective rate within the MFL band (scheme rate − 2 to + 5 points), disbursement not before the start, first instalment after the start, age at maturity ≤ 65 (sample overlay, OQ-101), down payment below the required amount, no negative grace values, collateral for secured sub products. Messages give the limits.
- **Calculate EMI and Repayment Schedule (SF-85).** Calculate EMI runs the checks and shows the instalment. The Repayment Schedule popup lists every instalment (Due Date, Instalment, Principal, Interest, Balance, Cumulative Principal and Interest) with export and Print. `LOS.loanCalc.simulate` gained **Bullet** and the **Flat** method; existing results are unchanged.
- **Feed (SF-86).** `LOS_APP.terms()` reads saved Loan Details: amount financed, tenure, effective rate, frequency and repayment type, and the instalment from the schedule when it isn't monthly / equated / reducing. Credit Assessment's terms still win (OQ-100). Until a record is saved, the terms are as before. `loan-calc.js` and the new `loan-data.js` load on every application view.
- **Linked collateral (SF-87).** Grid of the Asset Details collateral: ID, type, sub type, value, allocated, share of the loan and LTV per collateral. Secured sub products without collateral show a warning; unsecured ones "No collateral is required".
- **Data and flow (SF-89).** New `js/pages/loan-data.js` (`LOS_LOAN`: lists, MFL overlay limits, defaults, calculation, checks, store `los.loan`, cleared by demo reset). Demo Loan Details for 11281, 11264 (Flexi), 11257, 11249 and 11226; the amounts, tenure and rate match the lead, so seeded terms do not change. `SEED_VERSION` is now `2026-12-12-4`. Documentation → Loan Parameters by Next; Mark Completed (with the checks) and Save as Draft; tracked for the menu tick; Data Verification "Edit" opens it.
- **Locales:** 96 new `ln.*` keys in EN / AR / ES (identical sets, 2,701 each). Core wording uses "Down Payment" (the MFL "Deposit" belongs to the glossary overlay, not built yet).
- **Tests:**
  - New `tests/loan-rules.test.js` (7 tests): defaults, calculation by frequency and type, totals, IRR, age at maturity, LTV, per-collateral share, every check with its limits, seed, the seeded applications, and the `terms()` feed with Credit Assessment winning.
  - `tests/loan-calc.test.js`: Bullet and Flat.
  - `tests/guide-parse.test.js`: counts three-digit OQ / SF numbers (OQ-100 onwards).
  - New `tests/scenarios/loan-details.mjs` (14 checks): prefilled values and results, scheme limit, fortnightly, dates, Bullet, schedule, rate band, save, the Summary's terms, Mark Completed, age limit (11201), unsecured (11249), Data Verification link, Previous.

## 85. Charges: Charges Details, Ad Hoc Charges and Send for Payment (2026-12-12)

SF-90…95 (request 2026-12-12, build order 32). OQ-103…105 raised. The Charges menu entry is now a screen.

- **Screen (SF-90, `charges.html`, BRD §15.6.4).**
  - **Totals:** Total Charges, Total Waived, Net Charges and Pay Upfront Not Paid, plus the split by mode.
  - **Grid:** Select, Fees Type, Source (Standard / Ad hoc), Charge Amount, Max Waiver, Waived Amount, Net Charge Amount, Mode of Payment (Amortize / Pay Upfront / Deduct from Disbursement), Waiver Remarks, Status (Not Paid / Requested for Pay Upfront / Paid) and Remarks.
  - **Editing:** Waived Amount, Mode, Waiver Remarks and Remarks are edited in the grid (double-click). An edit is refused once the charge is sent for payment.
  - **Checks:** the waiver can't exceed the charge or the type's maximum waiver, and non-waivable types refuse it. A waiver without remarks is listed above the grid and blocks Save.
- **Charges Master (SF-91, OQ-103).** A sample MFL overlay in `charges-data.js`:
  - Processing Fee: 1 % of the amount financed, min 250, max 5,000; up to 50 % waivable; Pay Upfront.
  - Document Charges: PF 6,000 / BF 7,500; up to 25 % waivable; Deduct from Disbursement.
  - Insurance Charges: PF 1,250 / BF 2,500; Amortize.
  - Valuation Fee: 450, secured sub products only; Pay Upfront.
  - Stamp Duty: 0.5 %, Home and Land Loans; Deduct from Disbursement.
  - Ad hoc types: Courier, Registry Search Fee, Late Document Fee, Other.
  - Standard amounts follow the amount financed until a charge is requested or paid.
- **Ad Hoc Charges (SF-92).** Record editor with Fees Type (ad hoc types only), Amount, Waived, Waiver Remarks, Mode, Paid Amount (equal to the net marks it Paid) and Remarks. Edit and Delete are refused after a charge is sent for payment (the record editor gained `canDelete`).
- **Send for Payment (SF-93, OQ-104).** Sends the selected, valid, unpaid Pay Upfront charges to a mock LMS, which sets them to Requested; Refresh Status brings back Paid. Both are saved at once. **Offering refuses Submit** (unless the customer declines) while a Pay Upfront charge is not Paid; it shows a warning with an "Open Charges" link.
- **Feed (SF-94, OQ-105).** `LOS_APP.terms().charges` now holds the net charges with their modes and totals:
  - Net Disbursal Amount = amount financed − Deduct from Disbursement charges.
  - Offering lists each charge with its mode and shows "Charges Added to the Loan" (Amortize).
  - Offering, Disbursement and the Overview now say "Instalment Amount" and give the frequency (Loan Details may be fortnightly or weekly).
  - The Lead Creation EMI popup keeps its static list.
- **Data and flow (SF-95).**
  - New `js/pages/charges-data.js` (`LOS_CHARGES`, store `los.charges`, cleared by demo reset), loaded on every application view.
  - Demo charges:
    - 11281: document charges part-waived, processing fee paid, valuation unpaid.
    - 11264: processing waiver plus an ad hoc registry search.
    - 11201 (Offering): processing fee not paid, so Offering is blocked.
    - 11226: upfront charges paid.
  - `SEED_VERSION` is now `2026-12-12-5`.
  - **Next / Previous skip menu entries that are still Soon**, so Loan Parameters → Charges goes across Insurance.
  - Mark Completed and Save as Draft; tracked for the menu tick.
  - Data Verification "Edit" opens Charges. Every Data Verification form now opens a screen.
- **Locales:** 66 new keys (`chg.*`, `st.off.chargesUnpaid`, `st.off.openCharges`, `st.off.amortized`) in EN / AR / ES (identical sets, 2,767 each). `st.off.emi` is reworded to "Instalment Amount".
- **Tests:**
  - New `tests/charges-rules.test.js` (6 tests): master amounts (%, min / max, per product, secured, sub product), waiver rules, totals by mode, Send for Payment and Refresh, merge with the loan, seed.
  - `tests/section-progress.test.js`: Soon entries are skipped.
  - `tests/maker-checker.test.js` and `tests/scenarios/maker-checker.mjs`: no Data Verification form is Soon any more.
  - New `tests/scenarios/charges.mjs` (16 checks): opening values and totals, waiver refused / over limit, missing remarks block Save, mode change, Send for Payment needs a selection, Requested and locked, Refresh to Paid, ad hoc remarks and add, Mark Completed, the terms' net disbursal, Offering refused for 11201, Data Verification link, Next across Insurance, Previous.
  - Full matrix: `charges.mjs` 54 pages, 144 checks, 9 combinations, 0 failures.

## 86. Loan Details: Step-Up & Step-Down and Free-Format (2026-12-13)

SF-96…102 (request 2026-12-13, build order 33). OQ-106…108 raised. The last two Loan Details menu entries are now screens; Free Format is no longer Soon.

- **Shared plan shell (`js/components/loan-plan.js`, `LOS.loanPlan`).** Both screens have the same parts:
  - **Calculation Result:** first and last instalment, total interest and total paid, plus the Repayment Schedule popup with export and Print.
  - **Loan Terms:** read-only from Loan Parameters, with a link to edit them there.
  - **Plan grid:** in-cell editing, Add Row and a Delete button per row; rows with an error are marked, and errors and warnings show above the grid.
  - **Instalment per Period:** stacked bar chart of principal and interest per instalment (SF-102). It follows the theme and dark mode and runs right-to-left in AR.
  - Save, Save as Draft, Mark Completed and Previous / Next.
  - If the record's Repayment Type is another one, the screen says so and offers **Use <type>**. This sets the type and Reducing Balance. A scheme without steps gives the reason instead.
- **Step-Up & Step-Down (SF-96, `loan-step.html`, OQ-106).**
  - **Bands:** No. of Instalments and Change (%) from the band before are edited; From / To and each band's instalment are worked out.
  - **Plan tools:** Reset Plan gives two equal bands (level, then +10 %). Add Row splits the last band.
  - **Checks:** the scheme allows steps; Reducing Balance only; whole counts ≥ 1; each step −50 % to +100 % (OQ-108); no more step changes than the scheme's Max Step Up; the bands cover every instalment.
  - **Warning:** an instalment that is below the interest due (the balance grows).
- **Free-Format (SF-97, `loan-free-format.html`, OQ-107).**
  - **Lines:** Due Date and Principal are edited; Days, Interest, Instalment and Balance are worked out. Extra boxes show Total Principal and Balance Not Repaid.
  - **Plan tools:** Generate from Equated fills the lines from the equated schedule. Put Remainder on Last Line closes the gap to the amount financed.
  - **Checks:** at least two lines; due dates present and in order; the first on the First Instalment Date; the last within the tenure; principal ≥ 0; total principal = amount financed (the message gives the difference).
  - **Warning:** lines without principal pay interest only.
- **Engine (SF-98, `loan-calc.js`).**
  - `stepped(P, freq, rate, bands, firstDate)`: the base instalment is solved so the present value of the stepped instalments equals the amount; the last instalment clears the balance.
  - `freeFormat(P, rate, lines, fromDate, basis)`: interest on the balance for the actual days since the previous date (from disbursement for the first). The day basis comes from the region pack (Fiji 365; UAE / Spain 360). It returns the leftover balance and an annual IRR.
  - The IRR search is shared with `simulate`; existing results are unchanged.
- **Record and rules (SF-99, `loan-data.js`).**
  - Repayment Type gains **Step-Up / Step-Down**, and `SOON_TYPES` is now empty.
  - The record gains `steps` and `lines`; until they are saved, the defaults are two bands or the equated lines.
  - New functions: `checkSteps`, `checkLines`, `stepsOf`, `linesOf`, `linesFromEquated`, `periods`, `lastAllowed` and `region()`.
  - `check()` refuses a stepped type on a scheme without steps, and a plan with errors (the message points to the plan screen).
  - **Loan Parameters:** Step-Up / Step-Down is greyed "not offered by this scheme" where it isn't allowed, and a note links to the plan screen in use.
- **Feed and flow (SF-100).**
  - `LOS_APP.terms()` instalment = the plan's first instalment.
  - New `LOS_APP.sectionApplies(v, id)`: a plan screen applies only with its Repayment Type. Next / Previous skip the one not in use (`LOS_PROGRESS.neighbours(nav, id, skip)`; `sectionFlow` re-reads it on click), the Loan Details menu tick ignores it, and Data Verification lists only the one in use.
  - Both screens are tracked for Mark Completed.
- **Demo data (SF-101).**
  - Schemes HL01, HL02, LL01 (3 changes) and EF01, MS01, LS01 (2 changes) allow steps (`stepAllowed`, `maxSteps`; MFL overlay sample).
  - 11238 (Land Loan) is seeded stepped 36 / 36 (+15 %) / 48 (+15 %). 11219 (Working Capital) is seeded with 8 quarterly free-format lines totalling 120,000.
  - `SEED_VERSION` is now `2026-12-13-1`.
- **Locales:** 60 new keys (`lnp.*`, `lns.*`, `lnf.*`, `ln.repay.stepped`, `ln.err.reducingOnly`) in EN / AR / ES (identical sets).
- **Tests:**
  - New `tests/loan-plan.test.js` (10 tests): engine (level band = equated, stepped PV and IRR, step down, zero rate, free-format day interest, 360 basis, leftover), every step and line check, `calc` for plan types, `sectionApplies`, seeded plans and Data Verification.
  - Updated: `loan-rules.test.js` (Free Format and stepped in `check`), `section-progress.test.js` (skip), `maker-checker.test.js` and `scenarios/maker-checker.mjs` (Data Verification count per application), `scenarios/loan-details.mjs` (plan types offered).
  - New `tests/scenarios/loan-plans.mjs` (22 checks): seeded plans and chart, cover error and refused Save, grid range refusal, Reset and Save, Add Row, schedule popup, Ledger Green spot check, Mark Completed, Next skipping to Charges, Free-Format totals, difference message, Put Remainder and Save, order error, Generate, Previous from Charges, switching the type on 11281, the Loan Parameters note and the Summary's instalment, Next from Loan Parameters, a scheme without steps.

## 87. Insurance: Insurance Info and Insurance Quotation (2026-12-13)

SF-103…108 (request 2026-12-13, build order 34). OQ-109…112 raised. Both Insurance menu entries are now screens.

- **Insurance Info (SF-103, `insurance-details.html`).**
  - **Form:** every §17.2.4 field. Customer Type and Name come from the applicants. General Insurance Type, Coverage Type and Collateral (from Asset Details) show only for General or Life + General cover. Expiry follows Start Date + Year; Sum Insured follows the collateral value; Final Premium = Premium − Discount. "MFL Interest Noting" is the core label **Lender Interest Noted** (OQ-112).
  - **Checks:** required fields; expiry after start; positive amounts; discount ≤ premium; insurance amount ≤ sum insured; policy number unique per insurer (any case).
  - **Grid:** Edit / View / Delete; **Payment Status** edited in the grid (record editor: new datatable `onEdit` support, `pickOnly` for a dependent list with one option).
  - **Boxes:** policies, total premium, Upfront Not Received, Monthly Premium Recovery.
- **Payment and recovery (SF-104, OQ-109).** Payment Mode Upfront / Deduct from Disbursement / Amortized; Payment Status Pending / Received / Not Applicable. Deducted premiums lower the net disbursal in `LOS_APP.terms()`; monthly premiums not amortized show as Premium Recovery beside the instalment on Offering. The Insurance Charges charge stays an administration fee.
- **Coverage and alerts (SF-105, OQ-111).** Each collateral that needs cover (sub product minimum coverage, MFL overlay; land exempt) is *Covered*, *Under-insured*, *Expiring* (≤ 30 days), *Expired* or *Not insured*. Expiry alerts show on Insurance Info and in the Application Summary alerts.
- **Insurance Quotation (SF-106, `insurance-quotation.html`, D10).** Customer, Insurance Type, cover, collateral, years, frequency and sum insured (collateral value, or the loan amount for Life). **Get Quotes** prices the region pack's insurers from a sample rate table (% of sum insured with a minimum; third-party at a factor) as a mock adapter; the cheapest is marked. **Select** stores a prefill and opens Insurance Info with the record filled in. Quote sets are kept with Selected / Not Selected / Expired (30-day validity).
- **Gates (SF-107, OQ-110).** Offering: Submit refused with no policy or with an Upfront premium pending (after the charges check), with an **Open Insurance Info** warning. Pre-Disbursement: the insurance line in the document list is a status from the Insurance screen, not a tick box; Pre-Disbursement and Disbursement are refused until every collateral that needs cover is covered. Insurance Info's Mark Completed needs the coverage too.
- **Data (SF-108, `insurance-data.js`, `LOS_INSURANCE`).** Lists, region pack (Fiji insurers and rates), client overlay, checks, coverage, totals, gates, quotes and the session store `los.insurance` (cleared by the demo reset). Seeds: 11201 Sun comprehensive with the Upfront premium pending; 11238 BSP life cover and a saved quote set; 11226 Tower motor policy expiring in 19 days. `insurance-data.js` loads before `app-data.js` on every page. Both screens are on Data Verification, tracked for Mark Completed and in the Next / Previous flow (Loan Details → Insurance Quotation → Insurance Info → Charges). `SEED_VERSION` is now `2026-12-13-3`.
- **Locales:** 110 new keys (`ins.*`, `insq.*`, `st.off.insurance`, `st.off.recovery`) in EN / AR / ES (identical sets).
- **Tests:**
  - New `tests/insurance-rules.test.js` (9 tests): checks, expiry, coverage statuses, totals and recovery, gates, quotes and quote status, seeds.
  - Updated `scenarios/charges.mjs` and `scenarios/loan-plans.mjs` for the new Next / Previous order.
  - New `tests/scenarios/insurance.mjs`: seeded policy, coverage and expiry alert, required fields, General-only fields, discount check, add with recovery, duplicate policy number, Payment Status in the grid, Save, Disbursement gate, Summary alert, Get Quotes and Select into a prefilled record, Offering gate and Received, Pre-Disbursement status, Mark Completed refused, Indigo spot check, Next.

## 88. Policy Review: Credit Bureau Response, Affordability, Credit Score, Policy Check and Policy Exception (2026-12-13)

SF-109…116 (request 2026-12-13, build order 35). OQ-113…117 raised. The five Policy Review menu entries are now screens; the two "Simah" entries are renamed Affordability and Credit Bureau Response (the Fiji pack labels Affordability "Serviceability").

- **Credit Bureau Response (SF-115, `bureau-response.html`, D10).** Per customer: **Fetch from Bureau** calls a mock adapter for the region's bureau (Fiji CIRA, UAE AECB, Spain CIRBE): score, grade A–D, enquiries, reference and the facilities from Debt plus bureau-only lines; a write-off caps the score at 560. Lines editable and addable (source *Manual*); totals (open, exposure, instalments, overdue, worst days past due, written-off) and a warning for arrears / write-offs; remarks.
- **Affordability / Serviceability (SF-114, OQ-116, `affordability.html`).** Income, living-expense and commitment lines pre-filled from Income, Living Expenses and Debt (the co-applicant's income as spouse salary), editable, **Fill from Other Screens** to reset. **Check**: Total Income / Outgoings, Surplus Funds, the new monthly instalment from Loan Details, Surplus Available, Net Weekly Surplus (÷ 52 × 12) and IDR against the region pack (Fiji IDR ≤ 45 %, NWS ≥ 150; UAE 50 %; Spain 35 %). Three stress scenarios (income, expense or both, −20 … +20 %). Companies see a note (Corporate Serviceability left behind).
- **Credit Score (SF-111…113, OQ-114, OQ-115, `credit-score.html`).**
  - **Score Card:** parameters taken from the other screens (IDR, NWS, bureau score, worst days past due, years employed, age, LTV, relationship) with weights per product (client overlay sample); total 0–100, Low ≥ 70 / Medium ≥ 50 / High. **Generate Score** with a High rating raises an exception.
  - **Customer Risk Rating** tab: customer type, geography, product and channel, levels 1–3, Low / Medium / High.
  - **Corporate Credit Rating Scoresheet** (companies, instead of the Score Card): ten questions in four sections, Total Score / 26, rating 1–8, security coverage and Group Security Indicator A–D; Save / Reset.
- **Policy Check (SF-109, OQ-113, `policy-check.html`).** **Run Policy Check** evaluates rules P01–P12 (client overlay sample): age at maturity, minimum age, IDR cap, Serviceability, collateral coverage, exposure, years employed, ID validity, blacklist, bureau score, written-off accounts, arrears. Per rule Type, Dimension, Sub-Dimension, Criteria, actual value, Level of Authority and Pass / Fail / Fail-Deviated / NA; Overall Approve / Reject. Failed rules are ticked → **Deviate** with a mandatory reason (raises an exception). Knock-out rules (minimum age, IDR above 50 %, blacklist, written-off) cannot be deviated: a red banner and **Decline Application** only. A rerun drops deviations of rules that now pass.
- **Policy Exception (SF-110, OQ-117, `policy-exception.html`).** Exception Details: deviated rules and the High score listed automatically, manual exceptions raised from the rule list (Level of Authority from the rule). **Decide**: Pending / Recommended / Approved / Rejected / Waived, remarks required for Rejected / Waived; records who decided and warns when their level is below the rule's (sample levels: John Mathew L1; roles shown, not enforced, OQ-15). Banners for open, rejected and all-decided.
- **Gates and feed (SF-116).**
  - Application Summary **Submit** (Preliminary) runs the policy check first: refused with a banner while a knock-out fails or a failure is not deviated; with open exceptions the confirmation notes it.
  - Credit Assessment shows a **Policy Review** panel (overall, knock-outs, exceptions, score, rating, affordability) and refuses **Submit** while a knock-out fails, an exception is Pending or Rejected (Decline still allowed).
  - Pre-Disbursement **Deviations** follows Policy Exception (None / Approved / Pending); Pending refuses Submit.
- **Data.** New plain-function modules `bureau-data.js` (`LOS_BUREAU`), `afford-data.js` (`LOS_AFFORD`), `score-data.js` (`LOS_SCORE`), `policy-data.js` (`LOS_POLICY`) with session stores `los.bureau`, `los.afford`, `los.score`, `los.policy` (cleared by the demo reset); loaded before `app-data.js` on every application page. `app-data.js` builds the sources and seeds: applications past Preliminary get a fetched bureau, checked affordability, scores and a policy run. 11249 has a written-off Courts hire purchase (knock-out); 11281's IDR is about 47 % (deviable); 11264 has a Pending group-exposure exception; 11201 and 11226 have Approved deviations. Menu with Next / Previous (Charges → Credit Bureau Response → … → Policy Exception), Mark Completed, Data Verification. `SEED_VERSION` is now `2026-12-13-4`.
- **Fixes during the build.** The Corporate Scoresheet now recalculates when an answer changes (the handler was bound to a missing element).
- **Locales:** 412 new keys (`bur.*`, `aff.*`, `cs.*`, `pol.*`, `pex.*`, menu and gate texts) in EN / AR / ES (identical sets); `app.nav.simahAff` / `simahAffResp` removed.
- **Test tooling.** `tests/screens.mjs` serves the CDN libraries from `tests/.cdn-cache` (filled on first use from jsDelivr, or unpkg when jsDelivr is down; git-ignored), page-load wait 45 s, and a stopped scenario names its step.
- **Tests:**
  - New `tests/policy-review.test.js` (10 tests): bureau fetch and grades, affordability with the BRD example (NWS 288.39), scenarios, Score Card, risk rating, corporate scoresheet, policy evaluation / deviation / knock-outs / exceptions, and the seeded applications (11249 knock-out after fetch, 11281 deviable IDR, 11264 pending, 11201 approved, 11238 none).
  - New `tests/scenarios/policy-review.mjs`: menu and Fiji label, bureau fetch and manual line, knock-out on 11249 (no Deviate, Summary Submit refused, Decline), affordability with Check / stress scenarios / prefill, Score Card and risk rating, corporate scoresheet on 11264, deviation on 11281 with the Summary message, exception decisions and a manual exception, the Credit Assessment gate on 11264, Pre-Disbursement Deviations on 11238, Ledger Green spot check, Next from Charges.

## 89. Offering: Offer Details, Down Payment and Loan Kit (2026-12-13)

SF-117…122 (request 2026-12-13, build order 36). OQ-118…123 raised. The last Soon entries in the application section menu are now screens: **Offering → Offer Details · Down Payment · Loan Kit** (Loan Kit is a new entry, BRD §17.2.3).

- **Offer Details (SF-117, OQ-123, `offer-details.html`).** Every §17.2.2 field.
  - **Approved Offer** (read-only, from `LOS_APP.terms()`): Product, Sub Product, Offered Amount, Final Rate of Interest, Tenure, Instalment Amount with frequency, **Total Interest** (instalment × number of instalments − amount) and **Total Exposure** (amount + interest), offer date and validity. The BRD example's Total Interest does not match its own figures (OQ-123).
  - **Customer Decision:** Customer Offered Status Accepted / Declined / Appeal, Offer Acceptance Date (not later than today), Comments (required for Declined and Appeal). A note says what Submit at the stage will do.
  - **Payment Status:** Down Payment, Charges and Insurance statuses (Pending / Received / Not Applicable), each read from its own screen with a link. While one is Pending after acceptance, a warning lists it.
  - **Customer and Loan Account (SF-120, OQ-119, OQ-121, D10):** **Create Customer / Account** is enabled once the offer is Accepted and nothing is Pending. The mock core banking adapter returns the CIF (the existing one for a known customer) and the Loan Account No. `LN-<year>-<app no.>`, and the decision is then locked. **Interfacing Status** lists the customer, loan account and LMS schedule requests with response, time and status.
  - Editable only while the application is at Offering; before it a note says the offer comes after Credit Assessment, after it the screen is read-only.
- **Down Payment (SF-119, OQ-120, `down-payment.html`).** The amount and who receives it come from Loan Details (read-only, with a link). Payment Status Pending / Received; Not Applicable only with no down payment (then nothing to capture). Received needs the receipt date (not later than today) and number, plus the dealer's receipt (mock upload, the file name is kept) when it is paid to the dealer. Boxes: amount and status.
- **Loan Kit (SF-121, OQ-122, `loan-kit.html`).** Kit documents from a sample core template list: Offer Letter, Key Facts Statement, Loan Agreement, Repayment Schedule, Direct Debit Mandate, plus the Security / Mortgage Deed (secured sub products) and the Insurance Declaration (when insured). Per row **View Report** (the document filled from the application, the schedule's first 12 instalments, in a viewer with **Print**) and **Send to Customer** (mock e-mail to the lead's e-mail; date and address shown in Last Sent). Mark Completed needs the offer letter and the agreement sent.
- **Offering stage and Appeal (SF-118, SF-122, OQ-118).** The stage's Customer Acceptance panel is now a read-only summary of Offer Details (decision, date, payment statuses, loan account, comments) with links to the three screens. **Submit** follows the decision:
  - Accepted: refused while a Pay Upfront charge is unpaid, insurance is missing or pending, the down payment is pending or the account is not created.
  - Declined: closes the application as Declined (Rejected queue), reason from the comments.
  - Appeal: the button reads **Send for Appeal**; the new `LOS_APP.workflow.appeal` returns the application to Credit Assessment with "Customer appealed the offer: <comments>", recorded as a return marked `appeal`.
  - The decision, date, comments and account are copied into the stage data (the Overview's acceptance date). Disbursement uses the account created at Offering.
- **Data.** New plain-function module `offer-data.js` (`LOS_OFFER`): figures, checks, deposit status, payment statuses, acceptance issues, Create (mock core banking), stage gate and outcome, loan kit, send, seed, and the session store `los.offer` (cleared with the lead store). `app-data.js` adds `offer(v)`, `offerPayments(v)`, `depositOf(v)`. Seeds: 11201 accepted with the down payment received (processing fee and Upfront premium still unpaid); applications past Offering accepted, with the down payment received, the account created and the offer letter / agreement sent. `offer-data.js` loads before `app-data.js` on every page. Menu entries live with Next / Previous (Policy Exception → Offer Details → Down Payment → Loan Kit) and Mark Completed. `SEED_VERSION` is now `2026-12-13-5`.
- **Locales:** 132 new keys (`off.*`, `dp.*`, `kit.*`, `app.nav.loanKit`, the appeal texts) in EN / AR / ES (identical sets).
- **Tests:**
  - New `tests/offer-rules.test.js` (9 tests): figures, offer checks, deposit rules, payment statuses and issues, Create Customer / Account, stage gate and outcome, loan kit and send, seeds, and `LOS_APP` (11201 record and payments, Appeal back to Credit Assessment).
  - New `tests/scenarios/offering.mjs` (19 checks): Offer Details on 11201, Down Payment rules (missing receipt number, Pending, Received), Create enabled after the payments, CIF / account and Interfacing Status, the stage submitting to Pre-Disbursement with the account, read-only after Offering, Loan Kit documents / View Report / Mark Completed refused then done after Send, Appeal on 11264 (comments required, back to Credit Assessment), read-only before Offering, Next across the three screens, Indigo spot check. Full matrix: 9 combinations, 0 failures.
  - Updated `scenarios/charges.mjs` and `scenarios/insurance.mjs`: the stage no longer has acceptance fields to fill.

## 90. Dashboard: Application Analytics card with SLA stat tiles (2026-12-14)

Fast path (visual tweak, taken from `dashboard-option2.html`). The Dashboard charts now sit in one white card titled **Application Analytics**. Four stat tiles sit above the charts:

- **Assigned Cases:** open applications in the Team Viewer scope. The line under it shows how many are new at Preliminary since yesterday.
- **Critical Priority:** open applications past their current stage TAT.
- **TAT / SLA at Risk:** applications that have used at least 75% of their stage TAT but are not past it. The line under it shows how many branches they are in.
- **Within SLA:** share of open applications not past their TAT. The "vs. last week" trend is demo data (`DEMO_TREND.withinSla`).

The rule is the new plain function `LOS_APP.slaState(v)` (`ok | atRisk | breached | closed`, threshold `SLA_AT_RISK = 0.75`). The tile chevrons open the Inbox (Assigned Cases); the others are `data-los-soon`. **Collapse** still hides the whole charts section, now including the card. Rearranging the sections and chart cards is unchanged.

- **Styles:** `.dash-analytics`, `.dash-stats` and `.dash-stat` in `scss/pages/_dashboard.scss`, copied by hand into `css/styles.css`. They reuse `.dash-card`, `.dash-ico`, `.dash-icon-btn` and `.dash-trend`.
- **Locales:** 12 new keys (`dash.analytics`, `dash.stat.*`, `dash.trendWeek`) in EN / AR / ES.
- **Tests:**
  - New `tests/sla-state.test.js`. The full unit suite passes.
  - New `tests/scenarios/dash-analytics.mjs`: card, tiles above the charts, values and meta lines filled, collapse / expand. 9 combinations, 0 failures.
  - `dash-sections.mjs`: the empty-band check now allows for the card's padding. 9 combinations, 0 failures.
- **Today's Insights and Key Alerts collapse.**
  - Each card head has a chevron button (`.dash-card__toggle`, a Bootstrap collapse) that folds the card body. The head and View All stay.
  - The chevron points up when the card is open and down when it is folded. Its label and tooltip switch between Collapse and Expand, it has `aria-expanded`, and it is described by the card title.
  - A folded card shrinks to its head. The state is not saved, the same as the charts Collapse.
  - On wide screens (xl) the grid used to share the charts' height equally between the two right-hand rows, which left a 266px gap under a folded card. The new `fitSide()` in `dashboard-page.js` gives the open card's row the remaining height (`1fr`), so the cards stay stacked and the column still ends level with the charts. It runs again after folding, reordering, resizing, and language or preference changes.
  - Styles go in `scss/pages/_dashboard.scss` and `css/styles.css`. The gap under the head moved into `.dash-card__body`, so it folds with the body.
  - New scenario `tests/scenarios/dash-card-collapse.mjs`: chevrons and labels, fold and unfold, card height, and no gap on wide screens. 9 combinations, 0 failures. The other dashboard scenarios and the quick sweep pass.
- **Project Guide:** `tools/build-guide.js` skips design mock-ups (`views/*-option<n>.html`, e.g. the three dashboard options). They are not product screens, so they are not in the guide or the screen inventory, and the build prints no warnings for them.

## 91. Application summary bar: customer profile layout (2026-12-14)

A visual change only (fast path). The blue application summary bar (`.los-app-summary`, `js/components/application.js`) is now laid out like a customer profile header. It shows the same four facts as before. Because the component is shared, every application screen gets the new layout, not just Basic Details.

- **Layout:**
  - On the left is a round profile icon (`.los-app-summary__avatar`).
  - Next to it is the customer name in a larger font (1.25rem), with the small "Customer Name" label above it (`.los-app-summary__fact--hero`).
  - Application Number, Product and Requested Amount follow as outlined "Label: value" pills on the right. The Progress toggle is unchanged.
  - On phones the name takes a full line and the pills wrap below it.
- **Styles:** `scss/components/_application.scss`, copied by hand into `css/styles.css`. The skin and dark colours are unchanged because they still come from `--los-app-summary-bg` / `-accent`. No new locale keys.
- **Tests:**
  - New `tests/scenarios/app-summary-hero.mjs` checks the avatar, that the customer comes first, that the name is larger than the pills, and that the other facts are pills, on Basic Details and Income Details. 9 combinations, 0 failures.
  - `stepper-states.mjs`: 0 failures. `lead-capture-flow.mjs --quick`: 0 failures.

## 92. Greeting on every inside page, AI briefing on the Dashboard only, and a header progress bar (2026-12-14)

A visual change (fast path). It changes no data, but it adds one plain function (`LOS_PROGRESS.percent`).

- **Greeting row and Quick launch on every inside page.**
  - `js/components/greeting.js` now fills a placeholder `<section class="dash-greeting" data-los-greeting></section>` with the greeting, date and time, and the Quick launch links (Inbox, Customer 360, Reports, plus Letters and Documents as Soon). It starts the clock and language refresh by itself.
  - The placeholder and the script are on every page that has the app shell except the Dashboard, its design options, `components.html` and `masterlayout.html`. That covers all application screens, Inbox, the lead pages, Customer 360, App Overview, Reports, Report View, Dashboard Configuration, and the product, sub-product and scheme pages.
  - The hand-written greeting on Basic Details, Inbox, Lead Basic Info, Lead Creation, Lead List and Rejected Lead List was replaced by the placeholder. Their `LOS.greeting.init` calls were removed.
  - The greeting reads the user name from the session when `lead-data.js` is not loaded.
- **AI Daily Briefing (`.dash-ai-btn`) is on the Dashboard only.** The Dashboard keeps its hand-written greeting and `LOS.greeting.init`.
- **Header progress bar on application screens.**
  - `application.js` puts a small "N% Completed" bar (`.los-app-progress`, `role="progressbar"`) right after the page-header help (?) button on every page with the summary bar, which is every menu and submenu screen of the application.
  - The figure is the share of tracked sections the application uses that are marked completed: the new plain function `LOS_PROGRESS.percent(appId, applies)`.
  - `LOS.appNav.refresh()` redraws it, so Mark Completed and Reopen move it straight away. A new application starts at 0%.
- **Styles:** `.los-app-progress` in `scss/components/_application.scss`, copied by hand into `css/styles.css`. No new locale keys: it reuses `flow.completed` and `app.progress`.
- **Tests:**
  - `tests/section-progress.test.js` has a new `percent` test. The full unit suite passes.
  - New `tests/scenarios/greeting-progress.mjs` checks:
    - the Dashboard keeps the AI briefing, and Inbox, Product Master and the application screens have the greeting and Quick launch but no AI briefing;
    - the bar sits right after the help button and matches its value and fill;
    - the bar grows after Mark Completed.
    9 combinations, 0 failures.
  - Full sweep: 477 pages, 9 combinations, 0 failures.

## 93. Dashboard: compact right column with Company Broadcast under Key Alerts (2026-12-14)

A visual change (fast path).

- **No empty space in Today's Insights and Key Alerts.** From xl the side cards used to stretch so the right column ended level with the charts, which left empty space inside them. They now keep their own height (`align-self: start`). When the charts are folded, the side sections still share a row at equal heights.
- **Company Broadcast moved under Key Alerts.** It is now a side section (`dash-block--side`), and the charts span three rows instead of two.
  - **Follow-up (same day): the card stretches to the bottom.** From xl the Broadcast block stretches (`align-self: stretch` on `[data-block="broadcast"]`), so the right column ends level with the charts.
    - Its layout matches the other cards: the head has the megaphone icon and "Company Broadcast" (`.dash-card__title`).
    - Under the head, the message sits in a tinted panel with a primary edge, centred vertically.
    - The date, dots and All Broadcasts are pinned to the bottom.
    - The old art box and kicker are gone. `#dashBcKicker` is now the head title, so the carousel keeps its accessible name.
  - Below xl it spans the full width at its own height.
  - Rearrange still works. A side section moved to the top sits beside the charts from xl.
- **`fitSide()` (`dashboard-page.js`)** now always gives the last side row the spare height (`1fr`), not only when a card is folded, so the three cards stay stacked with no gaps between them. It also runs on load. The unused `folded()` helper was removed.
- **Styles:** `scss/pages/_dashboard.scss` (`.dash-blocks`, `.dash-broadcast`), copied by hand into `css/styles.css`.
- **Tests:**
  - `dash-sections.mjs` now checks that the three side cards are stacked directly under each other beside the charts, that there is no empty space under the alerts, and that the broadcast is under 200px tall. Its after-reload check now accepts a side section beside the charts. The follow-up replaced the under-200px check with "Broadcast ends level with the charts".
  - `dash-card-collapse.mjs` no longer requires Key Alerts to end level with the charts.
  - Both: 9 combinations, 0 failures. `dash-rearrange`, `dash-analytics`, `dash-greeting`, `greeting-progress` and the dash-layout unit tests all pass.

## 94. Loan summary cards moved from the Dashboard to the Inbox (2026-12-14)

A visual change (fast path).

- **Inbox:** the four summary cards (Loan Originated Value, Value of Loan Denied, Percentage Denied, Average Loan Value, each with its change vs. yesterday) now sit above the applications table, under the page header (`#inboxSummary`). Figures cover every application and rejected lead (the Inbox has no Team Viewer). They are redrawn on language change.
- **Dashboard:** the Summary cards section is gone. **Application Analytics** is now the first section under the toolbar; the sections are Analytics · Today's Insights · Key Alerts · Company Broadcast. A saved order that still lists `summary` is cleaned up on load. The unused `dash.block.summary` locale key was removed (EN / AR / ES).
- **New shared component `js/components/loan-summary.js` (`LOS.loanSummary`):** `compute(apps, rejected)` is a plain function; `render(el)` builds the cards. The calculation and the demo trends moved here from `dashboard-page.js`. The styles (`.dash-summary`, `.dash-kpi`) are unchanged, so no SCSS / CSS change.
- **Tests:**
  - New `tests/loan-summary.test.js` (calculation, no-data case) and `tests/scenarios/inbox-summary.mjs` (four cards above the Inbox table; none on the Dashboard; Analytics first): 9 combinations, 0 failures.
  - `dash-sections.mjs` updated for four sections (default order, grips, drag, Move down, old saved order): 9 combinations, 0 failures.
  - `dash-card-collapse`, `dash-rearrange`, `dash-analytics`, `inbox-tabs-flag` and the sweep (`--quick`) pass; all unit tests pass.

## 95. Dashboard: Work Queue tiles in their own card; Inbox summary cards outside the table card (2026-12-14)

A visual change (fast path).

- **Dashboard:** the four work-queue tiles (Assigned Cases, Critical Priority, TAT / SLA at Risk, Within SLA) moved out of the Application Analytics card into their own white card above it: a new section `stats` (`.dash-stats-card`, screen-reader title "Work Queue", new key `dash.block.stats` in EN / AR / ES). The sections are now Work Queue · Application Analytics · Today's Insights · Key Alerts · Company Broadcast. The tiles stay visible when the charts are collapsed. They can be rearranged like the other sections. A saved order without `stats` gets it added in its default place.
- **Inbox:** the loan summary cards (P§94) moved out of the table card. They now sit above it, under the greeting.
- **Styles:** `.dash-stats` no longer has a bottom margin (`scss/pages/_dashboard.scss`, copied by hand into `css/styles.css`).
- **Tests:** `dash-analytics.mjs` (tiles in their own card above Analytics; Collapse hides Analytics only), `dash-sections.mjs` (five sections), `inbox-summary.mjs` (cards outside the table card) and `dash-greeting.mjs` (greeting above the tiles; it still looked for the old summary strip): 9 combinations each, 0 failures. `dash-card-collapse`, `dash-rearrange`, `inbox-tabs-flag` and the sweep (`--quick`) pass; all unit tests pass.

## 96. Dashboard: Work Queue tiles restyled as separate white cards (2026-12-14)

A visual change (fast path). Same data and texts; only the look changed.

- **No wrapping card.** The `.dash-card` around the four tiles is gone. Each tile is now its own white card (`--los-surface`, 8px radius, light shadow) in a four-column grid (`.dash-stats`, min 220px per tile).
- **Tile layout (new design):** a round tinted icon (`.dash-ico--round`, 44px); the value in large dark text above its label (muted); the meta text (e.g. "1 new since yesterday", "Flagged for immediate action", "2.1% vs. last week") at the top end of the tile, right-aligned. Inside the meta the trend is inline, so the arrow stays next to its text when it wraps.
- **Follow-up (same day):** the meta text is centred vertically in the tile; the circle is smaller (38px, 16% tint) with a larger icon (24px); the tiles use new solid icons (`dash-i-users-b`, `-flag-b`, `-clock-b`, `-shield-b` in the dashboard sprite; the outline icons stay for the rest of the dashboard). Tile corners 8px. `dash-analytics.mjs` checks the icon-to-circle size, the solid icons and the centred meta: 9 combinations, 0 failures.
- **Chevron links removed** from the tiles, as in the design (Assigned Cases linked to the Inbox; the other three were Soon). The Inbox is still in Quick launch and the sidebar.
- **Styles:** `scss/pages/_dashboard.scss` (`.dash-stats`, `.dash-stat`, `.dash-ico--round`), copied by hand into `css/styles.css`.
- **Tests:** `dash-analytics.mjs` now checks no wrapping `dash-card`, white tiles, a round icon and the value above the label; `dash-greeting.mjs` measures against `.dash-stats`. `dash-analytics`, `dash-sections`, `dash-greeting`: 9 combinations each, 0 failures. `dash-card-collapse`, `dash-rearrange`, `inbox-summary` and the sweep (`--quick`) pass. Checked with one screenshot at 1440px.

## 97. Dashboard: AI Daily Briefing card above Today's Insights (2026-12-14)

A visual change (fast path).

- **New side section `ai`** (`.dash-ai-card`) at the top of the right column, above Today's Insights. Head: sparkle icon, "AI Daily Briefing" and an "AI Powered" badge (`los-status--info`). Body: a tinted panel with a bulb icon in a white tile, the heading "A smarter start to your day", the focus line in primary (bold) and a muted detail line.
- **Text (demo stand-in for an AI summary, from the live data):** the focus line is the same rule as the greeting's AI briefing popover (`LOS.greeting.briefing(apps)`, now exported): cases beyond TAT and sent back. The detail names the at-risk cases and their branches from the Application Analytics figures, or says none are nearing SLA. It follows the Team Viewer scope and the language. The popover button in the greeting row stays.
- New locale keys `dash.ai.badge`, `dash.ai.heading`, `dash.ai.detail`, `dash.ai.detailClear` (EN / AR / ES); new sprite icons `dash-i-sparkle`, `dash-i-bulb`.
- **Layout:** from xl the charts now span four rows (AI, Insights, Alerts, Broadcast beside them). The card can be rearranged like the other sections; a saved order without `ai` gets it in its default place.
- **Styles:** `scss/pages/_dashboard.scss` (`.dash-ai-card`, `.dash-blocks` row span), copied by hand into `css/styles.css`.
- **Tests:** `dash-analytics.mjs` checks the card (title, badge, focus and detail filled, directly above Today's Insights); `dash-sections.mjs` updated for six sections and checks the AI card beside the charts with Insights directly below it. Both: 9 combinations, 0 failures. `dash-card-collapse`, `dash-rearrange`, `dash-greeting`, `greeting-progress` and the sweep (`--quick`) pass; unit tests pass. Checked with one screenshot at 1440px.

## 98. AI briefing button removed from the greeting row; plain AI card text (2026-12-14)

A visual change (fast path).

- **Greeting row:** the animated AI briefing button (`#dashAiBrief`) and its popover are gone. The AI Daily Briefing card (P§97) replaces them. Quick launch now ends the row on the Dashboard, as on the inside pages.
  - `greeting.js`: the popover code (`brief()`) was removed; `init()` now only starts the clock, and `briefing(apps)` stays for the card.
  - The `.dash-ai-btn`, `@keyframes dash-ai-flow` and `.dash-ai-pop` styles were removed (SCSS and `css/styles.css`).
- **AI Daily Briefing card:** the blue tinted panel behind the text was removed; the text now sits on the card's white surface. The bulb icon tile has a light primary tint instead of white, so it still stands out.
- **Tests:** `dash-greeting.mjs` checks there is no AI button in the row and that the card is there; `greeting-progress`, `lead-greeting`, `lead-capture-flow` and `ui-tweaks-1211` no longer expect the button or popover; `dash-analytics.mjs` checks the card text has no tinted background. `dash-analytics` and `dash-greeting`: 9 combinations, 0 failures; the others, `dash-sections` and the sweep (`--quick`) pass; unit tests pass.

## 99. AI Daily Briefing: "AI Powered" under the title, Kiya AI logo in the corner (2026-12-14)

A visual change (fast path).

- **"AI Powered"** is no longer a pill at the end of the head. It is small primary text (0.7rem) under the "AI Daily Briefing" title, lined up with the title text (`.dash-ai-card__badge`).
- **Kiya AI logo** (`assets/images/logo/kiya-ai-search.png`, 30px) in the top end corner of the card (`.dash-ai-card__logo`). It is decorative (`alt=""`); the title names the card. In AR it moves to the top left.
- **Styles:** `scss/pages/_dashboard.scss` (`.dash-ai-card .dash-card__head` keeps the head on one line, top-aligned), copied by hand into `css/styles.css`.
- **Tests:** `dash-analytics.mjs` checks that "AI Powered" is under the title and smaller, and that the logo is loaded and in the top end corner: 9 combinations, 0 failures. `dash-sections`, `dash-greeting` and the sweep (`--quick`) pass. Checked with one screenshot at 1440px.

## 100. Dashboard: Work Queue tiles in the soft tinted style (option B, compact) (2026-12-14)

A visual change (fast path). Mockup: `mocks/dashboard-stat-tiles.html` / `.png` (options A / B / C); option B chosen, kept compact.

- **Tile:** a soft tint of the tile's tone in the top start corner fading to the surface (`color-mix` with `--los-surface`, so it works in dark mode and every colour theme), and a border tinted with the tone. The layout and height are as before: icon · value over label · meta at the end.
- **Icon:** a 40px circle with a gradient of the tone, a white icon and a soft glow ring (`.dash-ico--round`). The clock and shield tile icons (`dash-i-clock-b`, `dash-i-shield-b`) are now bold outlines, so they show in white on the circle.
- **Value** in the tone colour (blue, red, amber, green); the **label** is in the main text colour.
- **Meta** is a pill: grey by default, green when it carries a trend (Assigned Cases with new cases, Within SLA; CSS `:has(.dash-trend)`), red on Critical Priority. No data or script change.
- **Follow-up (same day):** the meta text has no pill background any more (colour only: grey, green with a trend, red on Critical Priority; right-aligned). Within SLA shows the arrow and "2.1%" on the first line and "vs. last week" on the second: the key `dash.trendWeek` ("{val}% vs. last week") was replaced by `dash.vsLastWeek` (EN / AR / ES), and the percentage is formatted on its own (`.dash-stat__meta-sub`). `dash-analytics.mjs` checks no background and the two lines: 9 combinations, 0 failures.
- **Styles:** `scss/pages/_dashboard.scss` (`.dash-stat`, `.dash-ico--round`), copied by hand into `css/styles.css`.
- **Tests:** `dash-analytics.mjs` now checks the tinted tile, the gradient circle with a white icon, the value in the tone, the meta pill and a compact height (≤ 90px): 9 combinations, 0 failures. `dash-sections` and `dash-greeting`: 9 combinations, 0 failures; sweep (`--quick`) passes. Checked with one screenshot (1440px, light).

## 101. Kiya AI Spotlight search (SF-123 – SF-126, OQ-124) (2026-12-14)

A Spotlight-style global search that answers in place. It replaces the header search dropdown.

- **Kiya AI logo is a button (SF-123).** The logo on the Dashboard AI Daily Briefing card (`.dash-ai-card__logo-btn`) has a tooltip and `aria-label` "Ask Kiya AI". On hover it lifts, scales up a little and glows in the theme primary; it has a focus ring, and stays still when reduced motion is set. Click opens the search.
- **Overlay (SF-124).** Markup from `js/shell.js` (`spotlight()`, `#losSpotlight`, `role="dialog"`), behaviour in `js/app.js` (`Search`, rewritten).
  - **Empty:** a centred pill (magnifier, field, Kiya AI logo) over a dimmed, blurred page.
  - **Typing** (2+ characters): it grows into a panel with suggestion chips, the best match as a large row, then **Loan Applications**, **Leads** and **Screens**.
  - **Chips:** five example questions, plus up to three screens opened from search in this session.
  - **Keys:** ↑ / ↓ move, Enter opens, Esc or a click on the backdrop closes, Tab stays inside the dialog, and focus goes back to whatever opened the search.
- **Answers in place (SF-125).**
  - **Records:** the active application or lead shows a preview card beside the list: product, status, loan amount, mobile, officer, created on, and **Open**. On a phone the card is under the list.
  - **Questions:** pending applications (optionally in a stage, e.g. "pending in underwriting"), total loan amount (optionally in a stage), disbursed, rejected leads, leads this week / today. These show a Kiya AI answer card (count or total) and up to 5 matching records.
  - **Question words** are locale keys (`spotlight.intent.*`, EN / AR / ES). English words also work in AR and ES. Stage names come from the workflow, plus `spotlight.alias.creditAssessment` ("underwriting").
  - **Screens:** "Go to …" rows open the page. A name shared by several screens shows its parent ("Product Master › Maker").
- **One search everywhere (SF-126).** The header search icon, **Ctrl / Cmd K** and **/** open the same overlay; the old dropdown is gone (`#globalSearch` is kept as a wrapper, the dashboard mock-ups insert after it). Amounts use the region-pack currency (`LOS_LEAD.CURRENCIES[0]`); the hard-coded FJD is removed.
- **Logic:** `js/components/search-core.js` (`LOS.SearchCore`: `records`, `match`, `intent`, `answer`, `currency`). These are plain functions, with no DOM. They are loaded after `app.js` on every view (54 views, one line each).
- **Text:** `dash.ai.ask`, `spotlight.*` (EN / AR / ES; same key sets). `search.placeholder`, `search.hint` and `search.menu` are removed.
- **Styles:** `scss/components/_spotlight.scss` replaces `_search.scss` in `main.scss`; `.dash-ai-card__logo-btn` in `scss/pages/_dashboard.scss`. Both are copied by hand into `css/styles.css`, where the old `.global-search` rules are removed. Density sets the field height and row padding. Dark mode uses a deeper shadow. Layout uses logical properties, so it mirrors in AR.
- **Assumption:** the answers come from fixed demo rules, with no AI service (OQ-124, Built as now). The product model's integrations table has a new "Search / AI assistant" row.
- **Tests:**
  - **Unit:** `tests/search-core.test.js` (11 tests) covers ranking, digit-only mobile matches, screens, each question rule in EN / AR / ES, every suggestion chip in every language, the English fallback, counts and totals against the seed, "this week" / "today" with a fixed date, and the region-pack currency. Full unit suite: 224 pass.
  - **Screens:** `tests/scenarios/spotlight.mjs` covers the logo button, opening on click, the empty pill, a question with an answer, a chip, the record preview with Open, arrow keys, the Go to row, Esc returning focus, Ctrl K and the header icon on another page, Enter navigating, and an Indigo Modern spot check: 9 combinations, 108 checks, 0 failures. `dash-analytics`, `dash-greeting`, `dash-sections`: 0 failures. Sweep: 504 pages, 0 failures.
  - **Screenshots:** pill, record, answer, screen, dark AR and 390px. They led to the chip scrollbar being hidden and the phone preview moving under the list.
  - **Not checked:** the hover lift is not covered by the headless checks (only the CSS and the pointer cursor); look at it in a real browser.

## 102. Dashboard: "AI Daily Briefing" renamed "AI Insights" (2026-12-14)

A text change (fast path).

- **Title:** `dash.aiBrief` is now "AI Insights" (EN), "رؤى الذكاء الاصطناعي" (AR), "Perspectivas con IA" (ES); the key is unchanged, so the card title and its entry in Customize Dashboard both follow. Fallback text in `views/dashboard.html` updated.
- **Docs:** DEMO-SCRIPT.md, the Project Guide (`content.js`) and the comments in `greeting.js`, `dashboard-page.js` and the dashboard scenarios use the new name. Earlier PROGRESS sections and gaps history keep the old name (they record what was built then). The `dashboard-option1–3.html` mock-ups are unchanged.
- **Tests:** `dash-analytics`, `dash-greeting`, `dash-sections`: 9 combinations, 171 checks, 0 failures. Locale key sets identical.

## 103. Quick launch: coloured pills on the Dashboard and every inside page (2026-12-14)

A visual change (fast path).

- **Pills:** each quick launch link is a fully rounded pill with a soft tint of its tone and a tone-tinted border. Inbox is primary, Customer 360 is success and Reports is warning, using the existing theme-aware `.dash-tone-*` classes, so the colours follow the three colour themes and dark mode. Letters and Documents (Soon) are grey, with their Soon label.
- **Icon:** a 28px round gradient of the tone with a white icon, matching the Work Queue tiles.
- **Hover:** the text and border take the tone, with a 1px lift and a soft glow in the tone. Soon links do not lift. Reduced motion: no lift. There is a focus ring in the tone.
- **Where:** `views/dashboard.html` (static markup) and `js/components/greeting.js` (the greeting row on every inside page) both carry the tone classes.
- **Styles:** `.dash-quick` in `scss/pages/_dashboard.scss`, copied by hand into `css/styles.css`.
- **Tests:** `dash-greeting.mjs` now checks the three tones and tints, the pill shape and the round white-on-gradient icon, on the Dashboard and on Basic Details: 9 combinations, 45 checks, 0 failures. Checked with screenshots (Dashboard light EN, Basic Details dark AR).

## 104. Inbox summary cards: blue → green tiles (2026-12-14)

A visual change (fast path). The figures, trends and their calculation are unchanged.

- **Tiles:** the four cards (Loan Originated Value, Value of Loan Denied, Percentage Denied, Average Loan Value) are separate tiles with a 0.75rem gap, in a deep blue → green series (`.dash-kpi--1…4`: `#2C4FA3`, `#33689F`, `#418790`, `#52A585`) with white text, 10px corners and a soft shadow in the tile colour. These colours are fixed, the same in every colour theme and in dark mode.
- **Layout:** the label and the trend vs. yesterday are on the start side. On the end side is a large light number (2.35rem) with its unit under it: the region-pack currency (`LOS_LEAD.CURRENCIES[0]`) for the amounts, "Percent" for Percentage Denied. The percent sign is split out in small raised type (`formatToParts`, so it works in AR). The tiles stack one per row at 390px.
- **Code:** `js/components/loan-summary.js` (markup only; `compute()` unchanged). The cards no longer use `.los-info-box`, so the colour-theme skins do not restyle them. New key `dash.unitPercent` (EN / AR / ES).
- **Styles:** `.dash-kpi` in `scss/pages/_dashboard.scss`. The wider gap applies only to the Inbox tiles (`.dash-summary:has(> .dash-kpi)`); the other `.dash-summary` rows keep 0.5rem. Copied by hand into `css/styles.css`.
- **Tests:** `inbox-summary.mjs` now checks four different tile colours, white text, the unit under each number, the split percent sign and a gap of at least 8px between tiles: 9 combinations, 27 checks, 0 failures. The unit suite passes; sweep (`--quick`) 53 pages, 0 failures. Checked with screenshots (light EN, dark AR, 390px).

## 105. Inbox summary cards: more compact, new trend badge (2026-12-14)

A visual change (fast path). Data unchanged.

- **Height:** the cards are now 64px (compact) to 71px (spacious), down from 96px. Padding follows the density (`--los-space-panel-body`). The value is 1.75rem (was 2.35rem), the label 0.85rem and the unit 0.72rem.
- **Trend:** a frosted pill (white at 16 % with a light border) holding an 18px white round badge with a "trending" line arrow, then the figure. Up is green (`#15803D`) and down is red (`#DC2626`). The arrow is mirrored in AR. The arrow is still marked up or down for screen readers.
- **Files:** `js/components/loan-summary.js` (icons and badge markup), `.dash-kpi` in `scss/pages/_dashboard.scss`, copied by hand into `css/styles.css`.
- **Tests:** `inbox-summary.mjs` also checks a height of 80px or less, the white badge and the arrow colour per direction: 9 combinations, 27 checks, 0 failures. Checked with screenshots (light EN, dark AR).

## 106. Inbox: Tile View / Grid View switch (2026-12-14)

A visual change (fast path). Data unchanged.

- **Switch:** a segmented **Tile View | Grid View** control in the Inbox page header (new generic `.los-view-switch`, in `scss/components/_tabs.scss`). Grid View is the default; the choice is kept for the session (`los.inbox.view`). On phones the switch shows icons only (labels stay as `aria-label` / tooltip).
- **Tile View:** the same rows as the grid (the search, the queue chip and the sort apply) as cards in three lanes, **High / Medium / Low priority**, each with its case count. A card shows the Application No. (link), the stage (plus Return), the flag, the name, the loan amount in the region currency, the product, the priority, the TAT (**Due in 5h 12m** or, in red with a red border, **Beyond TAT · 2h**), the allocated user and the date. A click on a card opens the application as a row click does; the flag toggles without opening it. The grid body and the page-size select hide; the collapse arrow hides the tiles too. Lanes stack on screens under 992px and scroll after about 38rem.
- **Files:** `views/inbox.html`, `js/pages/inbox-page.js`, `js/locales.js` (8 keys × EN / AR / ES), `.inbox-tiles` / `.inbox-lane` / `.inbox-tile` in `scss/pages/_application-pages.scss`, all copied by hand into `css/styles.css`.
- **Tests:** new `tests/scenarios/inbox-tiles.mjs` (default grid, three lanes with the right rows, chip and search, tile flag, kept after reload, back to grid): 9 combinations, 63 checks, 0 failures. `inbox-tabs-flag.mjs` (quick) and the unit suite pass. No screenshots taken.

## 107. Header search icon is now the Kiya AI "Ask AI" button (2026-12-14)

A visual change (fast path). Data unchanged.

- **Header:** the magnifier icon in the main header is replaced by the Kiya AI logo button (`.dash-ai-card__logo-btn`, same hover lift / glow and focus ring as on the Dashboard AI card). A new `.app-header__ai-btn` modifier sizes it like the other header icons (30 × 32 button, 22px logo). It still opens the Spotlight search (SF-126); Ctrl K is unchanged.
- **Tooltip:** both the header button and the Dashboard AI card logo now read **Ask AI** (`dash.ai.ask`: EN "Ask AI", AR "اسأل الذكاء الاصطناعي", ES "Pregunta a la IA"). `header.search` is no longer used by the header.
- **Files:** `js/shell.js`, `views/dashboard.html`, `js/locales.js`, `scss/components/_header.scss` (copied by hand into `css/styles.css`), `tests/scenarios/spotlight.mjs`.
- **Tests:** `spotlight.mjs` now checks the header button class, tooltip and 22px logo, and the label on the Dashboard logo: 9 combinations, 108 checks, 0 failures. Unit suite passes.

## 108. Inbox: Priority pills same width and centred (2026-12-15)

A visual change (fast path). Data unchanged.

- **Inbox grid:** the Low / Medium / High pills in the Priority column now share one width (`.los-status--fixed`, min-width 4.75rem, label centred) and the column (header and cells) is centred.
- **Inbox Tile View:** the priority pill on each tile uses the same `.los-status--fixed` width. The pill stays in its place on the tile row; only its label is centred.
- **Datatable:** new column option `center: true` adds `is-center` to the header and cells (`.ag-cell.is-center`, `.ag-header-cell.is-center`).
- **Files:** `js/components/datatable.js`, `js/pages/inbox-page.js`, `scss/components/_feedback.scss`, `scss/components/_ag-grid.scss` (copied by hand into `css/styles.css`), `tests/scenarios/inbox-tabs-flag.mjs`, `tests/scenarios/inbox-tiles.mjs`.
- **Tests:** `inbox-tabs-flag.mjs` now checks all Priority pills have the same width and sit centred in their cell: 9 combinations, 90 checks, 0 failures. `inbox-tiles.mjs` checks the tile pills have the same width with a centred label: 9 combinations, 72 checks, 0 failures.

## 109. Dashboard: toolbar under the tiles, Collapse All; page name instead of the greeting on inside pages (2026-12-15)

A visual change (fast path). Data unchanged.

- **Order:** the four Work Queue tiles move up, directly under the greeting; the toolbar is under them. When a user moves the tiles down in Rearrange, the toolbar stays above all sections.
- **Collapse All / Expand All:** the toolbar button folds or opens all five cards (Application Analytics, AI Insights, Today's Insights, Key Alerts, Company Broadcast), with the same labels and rule as the form pages ("Expand All" while any card is folded). The tiles stay.
- **Arrow per card:** Application Analytics, AI Insights and Company Broadcast get the same fold arrow as Today's Insights and Key Alerts. A folded card keeps its head. With the charts folded, the other cards sit two by two.
- **Greeting:** only the name, day, date and time; the dot and "Here’s your operational overview for today" are gone (`dash.greetSub` removed in EN / AR / ES). The greeting shows on the Dashboard only.
- **Inside pages:** the row shows the page name with Quick launch. It is the page's own `<h1>`, moved into the row by `js/components/greeting.js`, so stage, report and application titles still update. Personal details of one customer uses `data-page-name`; Product Master got its missing `<h1>`.
- **Files:** `views/dashboard.html`, `js/pages/dashboard-page.js`, `js/components/greeting.js`, `js/locales.js`, `scss/pages/_dashboard.scss` (copied by hand into `css/styles.css`), comments in the inside views.
- **Tests:** 9 combinations, 0 failures in `dash-card-collapse`, `dash-greeting`, `dash-sections`, `dash-rearrange`, `dash-analytics`, `greeting-progress` (page name on the inside pages), `lead-greeting`, `ui-tweaks-1211` and `lead-capture-flow`. Sweep (`--quick`) 53 pages, 0 failures. Unit suite passes. Checked with screenshots (light EN, dark AR).

## 110. Quick launch: Letters and Documents coloured, no Soon label (2026-12-15)

A visual change (fast path). Letters (violet) and Documents (teal) are coloured pills like the other three, with a lighter tone in dark mode; the Soon label is removed. Both screens are still not built: they keep `data-los-soon`, so a click shows the "coming soon" message.

- **Files:** `views/dashboard.html`, `js/components/greeting.js` (inside pages), `scss/pages/_dashboard.scss` (new `.dash-tone-violet` / `.dash-tone-teal`, copied by hand into `css/styles.css`).
- **Tests:** `dash-greeting.mjs` checks five tones and tints, no Soon label, and the message on click: 9 combinations, 45 checks, 0 failures. Checked with screenshots (light EN, dark AR).

## 111. Dashboard: compact two-column legend on Product-Wise Status (2026-12-15)

A visual change (fast path). The product legend is now two columns of smaller text with the share right after the name (new generic `.los-chart-legend--grid`), instead of one row per product: 79px high instead of 110px at 1366px. Long names wrap and are never cut off. On wide screens the chart cards still stretch to match the right-hand column.

- **Files:** `views/dashboard.html`, `js/components/charts.js` (a space before the value so the line can break), `scss/components/_chart-card.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-sections.mjs` also checks two columns, the height and no cut-off text: 9 combinations, 108 checks, 0 failures. Checked with screenshots (light EN, dark AR, 1366px).

## 112. Inside pages: breadcrumb under the page name; day, date and time under the user name (2026-12-15)

A visual change (fast path). Data unchanged. The Dashboard is not affected.

- **Breadcrumb:** on every inside page the breadcrumb, with its Back chevron, sits under the page name in the title row. `js/components/greeting.js` moves it out of the page card's header; the action buttons stay there on the end side. Dashboard Configuration had no breadcrumb and got one (Home › Miscellaneous › Dashboard Configuration).
- **User name in the header:** inside pages show the day, date and time under it, in the current language, refreshed every minute. It replaces the branch line there; the branch stays in the header's Branch list (hidden below 1200px). The Dashboard keeps the branch line. Below 992px the header shows only the photo, as before.
- **Files:** `js/shell.js`, `js/components/greeting.js`, `views/dashboard-configuration.html`, `scss/components/_header.scss`, `scss/components/_page-header.scss`, `scss/pages/_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** `back-chevron` and `greeting-progress` check the new places; with `lead-greeting`, `lead-capture-flow`, `lead-dedupe-reveal`, `ui-tweaks-1211` and `dash-greeting`: 9 combinations, 0 failures. Sweep (`--quick`) 53 pages, 0 failures. Unit suite passes. Checked with screenshots (EN, AR, ES; 1366, 1200 and 390px).

## 113. List pages: table controls at the start of the card header (2026-12-15)

A visual change (fast path). Data unchanged. With the breadcrumb under the page name (§112), the start side of the card header above a table was empty.

- **Inbox:** the Tile View / Grid View switch sits at the far start side (left; right in Arabic). Lead List, Help and the collapse arrow stay at the end.
- **Other lists:** the table's own buttons moved the same way: Lead List (Reject Lead, Convert To App, New Lead), Product Master and Scheme Master (Copy, Delete, Add), Sub Product Master (Add), Personal Details (Delete, Add). Help and the collapse arrow stay at the end; on Personal Details so do Previous / Next and the progress bar.
- **Not changed:** Rejected Lead List has only Help and the collapse arrow, so there is nothing to move.
- **Files:** new `.page-header__start` in `scss/components/_page-header.scss` (copied by hand into `css/styles.css`), the six views, `js/pages/personal-info-page.js`.
- **Tests:** new `table-actions-start.mjs`; with `inbox-tiles`, `inbox-tabs-flag`, `lead-to-app` and `grid-edit-lists`: 9 combinations, 0 failures. `section-flow` (`--quick`) and the sweep (`--quick`, 53 pages): 0 failures. Checked with screenshots (EN, AR, 390px).

## 114. Quick launch: icons only, with tooltips (2026-12-15)

A visual change (fast path). Inbox, Customer 360, Reports, Letters and Documents show only their coloured round icon; the name is now the tooltip (and the `aria-label`), in the current language. The pill border and tint are gone and the icons are larger (circle 28 → 36px, drawing 15 → 20px). Same on the Dashboard and every inside page.

- **Files:** `views/dashboard.html`, `js/components/greeting.js` (inside pages), `scss/pages/_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-greeting.mjs` checks the tooltip text, `aria-label`, size, colours and that no text or border is left; with `greeting-progress`, `lead-greeting`, `ui-tweaks-1211` and `lead-capture-flow`: 9 combinations, 0 failures. Sweep (`--quick`) 53 pages, 0 failures. Unit suite passes.

## 115. Tighter page padding, smaller title row and quick launch icons (2026-12-15)

A visual change (fast path), on every page.

- **Page area:** `.app-content` padding 1rem 1.25rem 1.5rem → 0.6rem 0.8rem 1.5rem.
- **Title row:** greeting / page name 1.2 → 1rem; date and time under the Dashboard greeting 0.8 → 0.6rem.
- **Quick launch:** circle 36 → 28px, drawing 20 → 16px to fit it, gap between icons 0.5 → 0.75rem.
- **Files:** `scss/layout/_layout.scss`, `scss/pages/_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-greeting`, `greeting-progress`, `dash-sections` and `table-actions-start`: 9 combinations, 0 failures. `section-flow` (`--quick`) and the sweep (`--quick`, 53 pages): 0 failures.

## 116. Dashboard charts on AG Charts; Stage-Wise chart removed (2026-12-15)

A visual change (fast path), on the Dashboard only.

- **Charts:** Task Completion, Application Status, Product-Wise Status and Region-Wise Product Sales are drawn with AG Charts Community 11.3.2 (AG Grid's free chart library) instead of Chart.js. Same figures, colours, HTML legends (click to hide a slice or line), right-to-left axes and hidden screen-reader tables. The line chart's tooltip lists every product for the region.
- **Removed:** the Stage-Wise Application Status card and its switch in Customize Dashboard. A saved order or hidden list that still names it is ignored.
- **Size:** charts may grow to 320px (was 230px), so the taller rows have no empty band under them.
- **Different from before:** no entrance animation (AG Charts Enterprise only).
- **Not changed:** Dashboard Configuration, the three dashboard option pages, Report Viewer, Lead Creation and the two repayment plan screens stay on Chart.js.
- **Files:** new `js/components/ag-charts.js`; `js/components/charts.js` gives only the palette when Chart.js is not on the page; `views/dashboard.html`, `js/pages/dashboard-page.js`, `_chart-card.scss`, `_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** new `dash-ag-charts.mjs` (charts drawn at the card's size, legend toggles, Team Viewer, theme, fold / unfold, old saved settings); with `dash-sections`, `dash-rearrange`, `dash-analytics`, `dash-card-collapse` and `dash-greeting`: 108 pages, 378 checks, 9 combinations, 0 failures. Sweep, `reports`, `loan-plans` and `meeting-1210` (`--quick`): 0 failures. Unit suite passes. Checked with screenshots (EN, AR, dark, Ledger Green, 390px). `emi-breakdown-chart` and `dash-worklist-rows` still fail, as before: they test features already removed.

## 117. Dashboard 01: one-screen split layout (2026-12-16)

A second dashboard page, `views/dashboard-01.html`, from `mocks/dashboard-compact-option-2.html`. Same data and sections as `dashboard.html`, which is unchanged; login and the header still open `dashboard.html`.

- **Layout:** from 1200px the page fits the window: slim Work Queue tiles, charts 60% (2 × 2, doughnut legends beside the ring), the other sections 40% (2 × 2). Today's Insights comes first, then AI Insights. Page actions are in the greeting row. Below 1200px the sections stack and scroll.
- **Fold arrows:** each chart and each section has its own (8 cards). On one screen, a folded card gives its height to the card above or below it. Collapse All / Expand All does all eight; the tiles stay.
- **Rearrange:** drag, arrow keys, Customize Dashboard and Reset layout, as on `dashboard.html`. The tiles go to the top or bottom, the charts to either side, the other sections swap places. Saved per user, apart from the `dashboard.html` layout. The page scrolls while rearranging on a laptop.
- **Company Broadcast:** five demo messages (was three) with sender, date and longer text; one open, the others listed under it; a click opens one. EN / AR / ES.
- **Files:** `views/dashboard-01.html`, `js/pages/dashboard-page.js` (`data-layout="split"`), `js/components/dash-layout.js` (`frame`, `snap`, `slots`), `js/locales.js`, new `scss/pages/_dashboard-split.scss` (copied by hand into `css/styles.css`).
- **Tests:** five new unit tests in `dash-layout.test.js`; new `dash-split.mjs`: 9 combinations, 117 checks, 0 failures.

## 118. Dashboard 01 is the main dashboard (2026-12-16)

Login, the header's Dashboard icon, the Module list, Reset demo data and every Home breadcrumb now open `dashboard-01.html` (§117). `dashboard.html` is kept as it was, opened by its address only. A layout a user saved on `dashboard.html` is not carried over.

- **Files:** `js/shell.js`, `js/pages/login-page.js`, the Home breadcrumb in the inside pages, `DEMO-SCRIPT.md` §1.
- **Tests:** `dash-split.mjs` also checks that the header icon, the Module list and a Home breadcrumb open the new page; new `login-dashboard.mjs` signs in and lands on it. 0 failures.

## 119. Dashboard: Task Completion gauge, Product-Wise Status bars (2026-12-16)

A visual change (fast path) on `dashboard-01.html`, from two reference images. Figures unchanged; `dashboard.html` keeps its doughnuts.

- **Task Completion:** half-ring gauge with the share within TAT, two tiles (share and tasks within / beyond TAT), a split bar and the total. On low cards (laptops) the tiles sit beside the gauge. The gauge is an AG Charts doughnut with an unseen second half (`half: true` in `ag-charts.js`), as the gauge type is Enterprise only.
- **Product-Wise Status:** one row per product: icon, name, bar with the number of applications, share; totals under them. Icons come from words in the product name, with a general icon for any other.
- **Both:** an info icon with a short description, also shown under the title when the card is tall. The click-to-hide legends of these two charts are gone; the hidden screen-reader tables stay.
- **Files:** `views/dashboard-01.html`, `js/pages/dashboard-page.js`, `js/components/ag-charts.js`, `js/locales.js` (8 keys, EN / AR / ES), `scss/pages/_dashboard-split.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-split.mjs` checks totals, rows, alignment and the half ring.

## 120. Dashboard: period lists on the charts, fuller side cards (2026-12-16)

On `dashboard-01.html` (fast path).

- **Period:** each chart has its own Daily / Weekly / Monthly / Yearly list (last 24 hours, 7, 30 and 365 days). Figures come from the dates in the demo store: stages that ran in the period (Task Completion), applications that moved or closed in it, leads created in it (Region-Wise) and leads rejected in it (Application Status). Yearly on every page load; the demo data is all within a year, so Yearly equals the earlier figures. Tiles and side cards do not follow the lists.
- **AI Insights:** bulb icon removed, "AI Powered" under the title, three facts added from the open applications: most overdue, due next (both link to the application), busiest stage.
- **Today's Insights, Key Alerts, Company Broadcast:** rows share the height of the card; Key Alerts shows up to four.
- **Quick launch:** drawings 16px, as on the other pages.
- **Fixed:** bars kept their old colour after new data; `ag-charts.js` now redraws such charts from scratch.
- **Files:** `views/dashboard-01.html`, `js/pages/dashboard-page.js`, `js/components/ag-charts.js`, `js/components/dash-layout.js` (`inPeriod`), `js/locales.js` (15 keys, EN / AR / ES), `scss/pages/_dashboard-split.scss` (copied by hand into `css/styles.css`).
- **Tests:** two unit tests for `inPeriod`; `dash-split.mjs` checks the lists and the side cards.

## 121. Dashboard: radial Application Status, Region-Wise half rings; slimmer Inbox cards (2026-12-16)

A visual change (fast path), from two reference images. Figures unchanged; `dashboard.html` keeps its bar and line charts.

- **Application Status** (`dashboard-01.html`): one radial bar per status over three quarters of a circle, dark to light in the theme colour; status name and count in the free quarter. The highest count sets the scale.
- **Region-Wise Product Sales** (`dashboard-01.html`): one half ring per region (length = share of the total), total in the middle, share and units beside it. The split by product moved from the lines to the tooltip and the screen-reader table. Short description under the title and in an info icon.
- **How:** both are AG Charts Community doughnut series (`LOS.agCharts.rings`), as the radial-bar type is Enterprise only. Mirrored in Arabic.
- **Inbox:** the four summary cards are 40px high (was 64px), like the Dashboard tiles; the unit sits beside the number.
- **Files:** `js/components/ag-charts.js`, `js/pages/dashboard-page.js`, `views/dashboard-01.html`, `js/locales.js` (5 keys, EN / AR / ES), `_dashboard-split.scss`, `_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-split.mjs` checks both charts against the figures; `inbox-summary.mjs` checks the card height.

## 122. Dashboard: shorter Key Alerts and Company Broadcast; Inbox opens on Grid View and All (2026-12-16)

Fast path.

- **Today's Insights** (`dashboard-01.html`): the trend arrow and percentage moved to the top end corner of each counter.
- **Key Alerts, Company Broadcast:** three rows each (Company Broadcast: the open message and three rows under it, was four). The two cards are as high as their content; Today's Insights and AI Insights take the height that is freed, their rows spread over it. When Rearrange puts one of the two beside another section, the cards share the height equally.
- **Page background:** #E8E8E8 in the light theme, on every page and in every colour theme (new token `--los-page-bg`). Tinted areas inside cards keep `--los-body-bg`; dark is unchanged.
- **Inbox:** more space between the label and the trend in the summary cards. Grid View is the first button and always the opening view (the last choice is no longer kept). The list opens on All, not My Queue.
- **Files:** `js/pages/dashboard-page.js`, `js/pages/inbox-page.js`, `views/inbox.html`, `_dashboard-split.scss`, `_dashboard.scss`, `_theme.scss`, `_base.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-split.mjs`, `inbox-tiles.mjs` and `inbox-tabs-flag.mjs` updated.

## 123. Dashboard: AI Insights pastel background, lighter chart heads (2026-12-16)

Fast path, on `dashboard-01.html` unless noted.

- **AI Insights:** very light pastel gradient that drifts slowly; still when the system asks for reduced motion; dark tints in the dark theme.
- **Charts:** info icons removed (the description under the title stays on tall cards); the period lists have a bottom border only; smaller Total Sales text in Region-Wise Product Sales.
- **Today's Insights:** the trend is centred on the line of the number.
- **Greeting row (every page that has it):** date and time in the muted text colour.
- **Files:** `views/dashboard-01.html`, `_dashboard-split.scss`, `_dashboard.scss` (copied by hand into `css/styles.css`).
- **Tests:** `dash-split.mjs` updated.

## 124. One title row on every page; Basic Details: compact summary bar, stage progress in AG Grid (2026-12-16)

Fast path.

- **Title row and Quick launch:** `dashboard-01.html` no longer has its own sizes. Circles 28px, drawings 16px, gaps, row height and margins are the same on the Dashboard, the Inbox, Basic Details and the other inside pages. The Back chevron no longer makes the row taller.
- **Basic Details, summary bar:** lower (class `los-app-summary--compact`); smaller avatar, name and pills.
- **Basic Details, Progress panel:** the stages are a one-row AG Grid (`data-los-progress="ag-grid"`), one column per stage with its name, the share done and a progress bar (done green, current amber). AG Grid has no progress bar or stepper component of its own, so a cell renderer draws them. The current stage's share is `stageProgress` from the application. Without AG Grid the old stepper shows.
- **Other application screens** keep the earlier bar and stepper.
- **Files:** `js/components/application.js`, `js/pages/app-data.js` (`progress` per stage), `views/basic-info.html`, `_application.scss`, `_dashboard.scss`, `_dashboard-split.scss` (copied by hand into `css/styles.css`).
- **Tests:** new `app-summary-grid.mjs`.

## 125. Basic Details: stepper back, % completed in the Progress button (2026-12-16)

Fast path.

- **Progress panel:** the AG Grid progress bars of §124 are removed; the earlier stage stepper is back.
- **Progress button:** shows the share of the workflow done, the same figure as % Completed in the Inbox. The "N% Completed" bar beside the help icon is a different figure: sections marked completed.
- **Files:** `js/components/application.js` (`data-los-progress="percent"`), `js/pages/app-data.js` (`pct`), `views/basic-info.html`, `_application.scss` (copied by hand into `css/styles.css`).
- **Tests:** `app-summary-grid.mjs` is now `app-summary-compact.mjs`.

## 126. Dashboard: lighter line under the period lists (2026-12-16)

Fast path. The line under Daily / Weekly / Monthly / Yearly on `dashboard-01.html` is light and shorter than the list; it takes the theme colour on hover. Files: `_dashboard-split.scss` (copied by hand into `css/styles.css`); `dash-split.mjs` updated.

## 127. Dashboard: chart and side cards in line again (2026-12-16)

Fast path. On `dashboard-01.html` the two rows of side cards have the same top and bottom edges as the two rows of charts (§122 had made Key Alerts and Company Broadcast as high as their content). They keep three rows each, spread over the card, so no space is left under them. Files: `js/pages/dashboard-page.js`, `_dashboard-split.scss` (copied by hand into `css/styles.css`); `dash-split.mjs` checks the edges.

## 128. Dashboard: fewer words on the side cards (2026-12-17)

Fast path, from the user's mockup. On `dashboard-01.html` only (`dashboard.html` is unchanged):
- **Today's Insights:** agenda rows show time, title and length; no icon or row arrow.
- **AI Insights:** no "A smarter start to your day" heading and no at-risk sentence; the focus line, then two facts (Most overdue, Due next). The "busiest stage" fact is gone.
- **Key Alerts:** title and time only; no sub-line.
- **Company Broadcast:** no open message; three rows (dot, title, date), newest first. A row is a Soon link until All Broadcasts is built.

Files: `views/dashboard-01.html`, `js/pages/dashboard-page.js`, `_dashboard-split.scss` (copied by hand into `css/styles.css`); `dash-split.mjs` updated. Locale keys kept (still used by `dashboard.html`).

## 129. Dashboard: agenda length under the time, AI Insights as bullets (2026-12-17)

Fast path, from the user's mockup. On `dashboard-01.html` only:
- **Today's Insights:** the meeting length (30 min, 45 min) sits under its time; the dot and the details (Team meeting, Due today, Conference room 2) are gone. New key `dash.agenda.minutes`.
- **AI Insights:** under the focus line, three one-line bullets in plain text (no icons, nothing to click): the case furthest beyond TAT, the next to reach TAT, and the stage holding the most cases. Long text ends in "…" with the full line as a tooltip. Keys `dash.ai.line.*` replace the unused `dash.ai.overdue / dueNext / busiest / hoursLate / hoursLeft / none` (EN, AR, ES).

Files: `js/pages/dashboard-page.js` (`aiFactLines`), `js/locales.js`, `_dashboard-split.scss` (copied by hand into `css/styles.css`); `dash-split.mjs` updated.

## 130. Dashboard: tinted Today's Insights counters (2026-12-17)

Fast path. On `dashboard-01.html` the New Cases, Returned and Escalated boxes take a light tint of their own colour (green, blue, red; mixed with the card surface, so dark mode follows), and there is more space (0.75rem) between them and the week strip. Files: `_dashboard-split.scss` (copied by hand into `css/styles.css`); `dash-split.mjs` checks both.

## 131. Dashboard: taller stat cards (2026-12-17)

Fast path. On `dashboard-01.html` from 1200px up, the stat cards' vertical padding goes from 0.35rem to 0.55rem (sides stay 0.7rem). Files: `_dashboard-split.scss` (copied by hand into `css/styles.css`).

## 132. Inbox: taller summary cards (2026-12-17)

Fast path. The summary cards (`.dash-kpi`) go from 0.3rem to 0.55rem vertical padding (sides stay 0.7rem), matching the dashboard-01 stat cards. Files: `_dashboard.scss` (copied by hand into `css/styles.css`); `inbox-summary.mjs` height limit raised from 46px to 50px (cards are now 48px).

## 133. Responsive pass: every screen, phone to extra large, portrait and landscape (2026-12-17)

Fast path, from the user's screenshots (Dashboard title row on narrow screens). From 1200px up the layouts are as before, apart from the five summary tiles and the large-screen charts below.

- **Dashboard title row:** the greeting no longer wraps word by word. Below 1200px: greeting and quick launch on one row, the page actions on the next; on phones the actions are a two-column list. Inside pages keep quick launch on the title row from 576px.
- **Tiles and charts:** no card left alone on a row (Work Queue, Inbox summary, key figures, Dashboard Configuration, Overview status). Charts two by two on tablets; side sections two by two from 768px. On `dashboard.html` charts are also two by two from 1600px (were four tall, mostly empty cards).
- **Tables:** below 992px search and export share a row with the filter chips under them; on phones search takes the full width. A table without rows shows its column names in full.
- **Application screens:** summary facts on one line under the name (nothing cut at 320px); completion bar on its own line on phones; bottom buttons equal, two a row; a hint under a field no longer touches the next label.
- **Header:** fits 320px; notifications stay on the screen. Phones held sideways: the section menu scrolls away, and the action button is smaller.
- **Files:** new `scss/base/_responsive.scss` (same block in `css/styles.css`, before the skins), `_dashboard.scss`, `main.scss`, `js/components/datatable.js` (`fitHeaders`).
- **Tests:** `tests/screens.mjs --devices` (16 sizes, layout checks) and `--shots=<folder>`; new `responsive.mjs`.

## 134. One dashboard address, Home icon, Basic Details summary bar on every application screen (2026-12-18)

Fast path, from the user's request and reference image.

- **Dashboard address:** the main dashboard is now `views/dashboard.html` (the user renamed `dashboard-01.html`; the previous layout is gone). Login, the header, the Module list, Reset demo data and every Home breadcrumb link to it.
- **Header:** the square Dashboard icon (`dashboard.svg`) is removed. The Home icon (`home.svg`) opens `dashboard.html` on every page (it opened `masterlayout.html`) and is marked current on the dashboard. The Kiya.ai logo and the Home breadcrumb on the internal Master layout and Components pages open it too (they opened `masterlayout.html`). Locale key `header.dashboard` removed (EN / AR / ES).
- **Application summary bar:** every application screen uses the Basic Details bar (§124–125): lower bar (`los-app-summary--compact`) and the share of the workflow done in the Progress button (`data-los-progress="percent"`). 30 views changed; no SCSS change.
- **Files:** `js/shell.js`, `js/app.js`, `js/locales.js`, `js/pages/login-page.js`, `views/*.html`, comments in `js/pages/dashboard-page.js`, `js/components/dash-layout.js`, `scss/pages/_dashboard*.scss`; tests `dash-split.mjs`, `login-dashboard.mjs`, `app-summary-compact.mjs`, `responsive.mjs`, `dash-layout.test.js`; `../0-Guide/content.js`.
- **Tests:** unit suite passes; `app-summary-compact.mjs` across the full matrix (27 pages, 9 combinations) 0 failures; `dash-split`, `login-dashboard`, `app-summary-hero`, new `header-home.mjs` and `sweep.mjs` (50 pages) with `--quick`, 0 failures.

## 135. India localisation: India region pack replaces Fiji (2026-12-18)

From the user's request (₹ / INR, lakh / crore grouping, en-IN, Indian English, DD-MM-YYYY, 12-hour AM/PM, metric). The user chose to replace Fiji with India and to add India data as well as the formats. SF-127…132, OQ-125…128. Design, layout, workflow and calculations are unchanged.

- **One active-region switch (SF-127):** new `js/region.js` (`LOS_REGION`, `LOS.region`, `LOS.fmt`), loaded by every view before `locales.js`. Packs `in` (active), `ae`, `es`: locale, currency, date separator, 12 / 24-hour, dial code, time zone, tax ID rule. The ten region tables (address, afford, asset, bureau, doc, extra, id, income, insurance, loan) read the active pack instead of their own `fj` default.
- **Formatters (SF-128):** `LOS.fmt.number / money / whole / compact / percent / date / time / dateTime / dayMonth / monthYear` (en-IN: `₹12,34,567`, `12L` / `1.2Cr`, `18-12-2026`, `02:30 PM`). Every hard-coded `en-US` / `en-GB` / slash-date / 24-hour call goes through them: header clock, worklists, grids, AG Charts and Chart.js axes, loan summary, Inbox, Reports, Dashboard, Lead Creation, the master / definition lists. Amounts and dates keep the pack format in AR and ES (OQ-126).
- **Party data (SF-129):**
  - States and towns with PIN codes, +91.
  - ID types PAN, Aadhaar, Passport, Driving Licence, Voter ID; company PAN, CIN, GSTIN. PAN is required, checked against `AAAAA9999A` and cleaned to capitals. Aadhaar takes 12 digits.
  - Nationality: Indian resident / NRI / OCI. No ethnicity field in the India pack.
  - Banks SBI / HDFC / ICICI / Axis with IFSC codes.
  - Employment: the FNPF field is now UAN.
  - Ten Indian employers.
- **Credit and collateral (SF-130):**
  - CIBIL bureau.
  - Affordability is "Affordability (FOIR)" with a 45 % limit. The plan said 50 %; 45 % keeps the 11281 Serviceability deviation in the demo.
  - Indian vehicle makes; the seeded truck is an Ashok Leyland.
  - Land types freehold / leasehold / government land; CERSAI registry.
  - Insurers LIC, HDFC ERGO, ICICI Lombard, Bajaj Allianz.
  - Dashboard zones are West, South and North & East: three, as the region card is designed for.
- **Demo data (SF-131):**
  - Indian names, companies, addresses, emails, branches (Mumbai Fort, Pune, Bengaluru, Kolkata, Ahmedabad, Chennai, Jaipur), PAN / Aadhaar / CIN numbers and 10-digit mobiles.
  - Money in the seed, charges, insurance minimums and policy limits ×40 (OQ-125).
  - INR first in the currency list.
  - `SEED_VERSION` `2026-12-18-in2`.
- **Indian English and labels (SF-132):**
  - EN spellings: Licence, utilised.
  - New keys for State, PAN, Aadhaar, UAN, CIBIL, FOIR, IFSC, CERSAI, the states and the zone "North & East".
  - Fiji-only keys removed.
  - EN / AR / ES: 3,582 keys each, identical sets.
- **Not changed:**
  - Native date inputs still show the operating system's format (OQ-127).
  - The MFL client overlay is kept (OQ-128).
  - Metric units were already used throughout.
- **Files:**
  - New: `js/region.js`, `tests/region-format.test.js`, `tests/scenarios/india-locale.mjs`.
  - Views: all `views/*.html` (script tag); `lead-creation.html`, `employment-details.html`, `basic-info.html`, `personal-info-detail.html`.
  - Scripts: `js/app.js`, `js/shell.js`, `js/locales.js`, `js/components/worklist.js` / `charts.js` / `ag-charts.js` / `loan-summary.js`, the region tables and seed files in `js/pages/`, and the page scripts that formatted dates or amounts.
  - Tests: unit tests and scenarios updated to India values.
  - Docs: `docs/gaps.md`, `docs/product-model.md`, `CLAUDE.md` (demo packs line), `DEMO-SCRIPT.md`, `../0-Guide/content.js`.
- **Tests:**
  - Unit suite passes.
  - Every scenario with `--quick` passes, except six older dashboard scenarios (`dash-analytics`, `dash-sections`, `dash-card-collapse`, `dash-rearrange`, `dash-ag-charts`, `dash-worklist-rows`). They test the dashboard layout removed in §134 and fail without this change. `emi-breakdown-chart` is retired (2026-12-10).
  - Scenario updates were for India values, ×40 amounts, PAN / Aadhaar formats and DD-MM-YYYY. Also `repay-extra-refs`: References now leads to Asset Details.
  - Full matrix (Compact / Spacious × Light / Dark × EN / AR, plus a colour theme): `india-locale` (126 pages), `dash-split`, `address`, `charges`, `loan-details`, `dedupe-blacklisted`: 9 combinations each, 0 failures.
  - `sweep.mjs --devices` (800 pages, 16 sizes) first found the Loan Details label "Total Amount To Be Paid" squeezed by the wider ₹ amounts at 320, 600 and 1280px. The info box now lets the amount move under the label when the label would be narrower than 7rem (`_info-box.scss`, copied by hand into `css/styles.css`); at normal widths the boxes look the same. Re-run: 0 failures.
  - `responsive.mjs --devices`: 1 failure, outside this change. At 2560×1440 the spotlight search panel overlaps the dashboard card controls under it (the period list and the fold button).

## 136. Status pills: text centred vertically (2026-12-18)

Fast path, from the user's screenshot of the Inbox Priority column (Low / Medium / High sat low in the pill).

- **Cause:** the pill box was centred, but Inter leaves more space above the capitals than below the baseline, so the text looked low in a short pill.
- **Fix:** `.los-status` trims the text box to the capitals and the baseline (`text-box: trim-both cap alphabetic`), so the padding above and below the text is equal.
  - `text-box` needs a block container, so the pill is an inline-block inside `@supports`, and the dot keeps its spacing with a margin.
  - Pill height unchanged (20.2px).
  - Browsers without `text-box` keep the previous flex pill.
  - Applies to every status pill, not only Priority.
- **Files:** `scss/components/_feedback.scss` (copied by hand into `css/styles.css`).
- **Tests:**
  - Measured in headless Edge: the content box is now exactly the capital height. One zoomed screenshot confirmed it.
  - `inbox-tiles`, `inbox-tabs-flag`, `inbox-summary`: 9 combinations, 0 failures.

## 137. Dashboard and Inbox: tiles two a row on phones (2026-12-18)

Fast path, from the user's screenshots (one tile per row on a phone in portrait: Dashboard Work Queue, then the Inbox summary cards).

- **Change:** up to 575.98px the four Work Queue tiles sit two a row.
  - Each tile is more compact: 32px icon, smaller figure and label.
  - The note (e.g. "1 new since yesterday") moves under the figure, across the tile, and wraps there.
  - Inbox summary cards: also two a row. The figure (e.g. 8.5Cr INR) moves under the label and trend pill; the gap between cards is kept.
  - Tablet and larger layouts are unchanged.
- **Files:** `scss/base/_responsive.scss` (copied by hand into `css/styles.css`); `tests/scenarios/inbox-summary.mjs` (phones: up to 90px high, two a row).
- **Tests:**
  - Checked at 390×844 and 320×568 (two a row, no cut text; screenshots) and 768×1024 (unchanged).
  - `inbox-summary`, `inbox-tiles`: 390×844, 320×568, 390×844 AR, 844×390, 0 failures. `dash-split`: full matrix, 0 failures. `sweep.mjs --devices`: 0 failures.
  - `dash-greeting` at 844×390 (landscape) reports the quick-launch links not below the greeting. That width is outside this rule (phones up to 575px), so it is not from this change.

## 138. Tables on phones: toolbar on one row, filter chips scroll sideways (2026-12-18)

Fast path, from the user's screenshot (Inbox table on a phone: search, export and page size on three lines, queue chips wrapping onto two).

- **Change:** up to 575.98px, on every AG Grid table (`losDatatable`):
  - Search, the export icons and the page-size select share one row. Search takes the remaining width.
  - The "Export" and "Records" words are hidden on screen but kept for screen readers.
  - The filter / queue chips stay on one line under that row and scroll sideways.
  - Tablet and larger layouts are unchanged.
- **Files:** `scss/base/_responsive.scss` (copied by hand into `css/styles.css`); new `tests/scenarios/dt-toolbar-phone.mjs`.
- **Tests:**
  - `dt-toolbar-phone`: 390×844, 360×740, 390×844 AR, 768×1024, 0 failures.
  - `sweep.mjs --devices` (390, 360, 390 AR): 0 failures.
  - `responsive.mjs --devices`: 16 sizes, 0 failures (after the fix below).
- **Test fix, spotlight at 2560×1440:** the layout check reported the open spotlight input overlapping the dashboard period select and a card toggle. This was a false alarm: those controls sit under the spotlight backdrop, and the input is on top.
  - `tests/screens.mjs`: the overlap check now compares only controls on the same fixed layer (page, overlay or dialog).
  - `responsive.mjs` spotlight step: also checks that the input is the top element at its centre.

## 139. One icon system: Google Material Symbols Rounded (SF-133, 2026-12-18)

Every UI icon now comes from one font, Material Symbols Rounded, through one component. It replaces four mixed sources: 131 PNG / SVG files in `assets/images/svg` and `assets/images/icons`, about 280 inline SVGs, the dashboard SVG sprite, and colour filters that recoloured the image icons for dark mode and the colour themes.

- **Component:**
  - `js/icons.js` (new, loaded in `<head>` on every page before `prefs-boot.js`): `LOS.icon(name, { size, tone, filled, directional, label, cls, active, disabled })` returns the icon markup. A plain function, so it is unit tested.
  - `NAMES` is the only list of glyphs. The font request is built from it: Rounded only, optical size 20–24, weight 300–500, fill 0–1, subset with `icon_names`, `display=block`.
  - `scss/components/_icons.scss` (new): `.los-icon` draws the glyph from `data-icon` (`::before { content: attr(data-icon) }`), so icon names are never text content (button labels, copy / paste and the raw-key check stay clean).
  - The box is 1em square with `overflow: hidden`, so the layout does not shift while the font loads.
  - Size scale `--los-icon-2xs` … `--los-icon-hero`: 14 / 16 / 18 / 20 / 24 / 28 / 32 / 40 / 48px.
  - Tones: primary, success, warning, danger, info, muted, inverse. Filled for active and selected states (`--los-icon-fill`). Disabled controls dim their icons.
- **Look and feel:**
  - Colour is `currentColor` everywhere, so light / dark and the Ledger / Indigo themes work with no filters. The `--los-header-icon-filter`, `--los-btn-icon-filter` and `--los-sidebar-icon-filter` hacks are removed.
  - Header buttons, help, menus, the photo action and the upload zone use the theme primary.
  - The active sidebar module icon is filled. Outlined icons everywhere else.
  - Alerts and toasts choose their glyph from the tone (info, check_circle, warning, error, filled, in the alert colour). Page scripts no longer pass icon file names.
  - Existing sizes snapped to the scale (for example 22px → 24px, 13–14px → 14px). Directional icons (Back, Previous / Next, dual-list arrows, dashboard arrows) still mirror in RTL.
- **Mapping (by meaning):**
  - Sidebar: Sales `storefront`, Products `inventory_2`, Security `admin_panel_settings`, Employees `badge`, Workflow `account_tree`, Reports `analytics`, Miscellaneous `widgets`.
  - Stages: `edit_note`, `fact_check`, `verified_user`, `policy`, `request_quote`, `payments`.
  - Application actions: Approve `task_alt`, Decline `cancel`, Return `undo`, Submit `send`, KIV `visibility`, Comments `comment`, Workflow `account_tree`, Print `print`.
  - Header and user menu: `home`, `language`, `chat`, `mail`, `notifications`, `folder_open`, `account_circle`, `person`, `tune`, `restart_alt`, `logout`.
  - Page actions: `arrow_back`, `save`, `help`, `add`, `edit`, `delete`, `visibility` (view), `expand_more` (panel toggles).
- **Kept as images:** logos, the login banner, user and document photos, and the coloured CSV / Excel / PDF / TXT / XML / PNG file badges (the export menu and the upload list). Native form-control glyphs (select arrow, checkbox tick) stay CSS.
- **Cleanup:** 125 unused icon files deleted (`assets/images/icons` is gone; `assets/images/svg` keeps the 6 badges). Old icon CSS and stale usage comments updated.
- **Files:**
  - New: `js/icons.js`, `scss/components/_icons.scss` (copied by hand into `css/styles.css`), `tests/icons.test.js`, `tests/scenarios/icons.mjs`.
  - Changed: every view (`<head>` script and icon markup); `js/shell.js`, `js/app.js`, `js/menu.js`, the shared components and page scripts that build icons; the SCSS partials that sized `img` / `svg` icons (each copied by hand into `css/styles.css`); `tests/helpers/browser.js` (preloads `js/icons.js`, as the pages do); ten scenarios updated from `svg` / `img` to `.los-icon`.
- **Tests:**
  - Unit: `icons.test.js` covers the markup, labels and escaping, the font URL and the subset. It fails if a page uses a glyph missing from `NAMES`, or if `NAMES` lists one nothing uses. Full unit suite passes.
  - Screens, new `icons.mjs` (13 pages, plus checks for alert tone, filled active nav, and Indigo theme colours): every glyph is in the font subset (measured as a ligature), no icon text, aria-hidden or labelled, icon-only controls named, no old icon images. With `lead-dedupe-reveal`: 198 pages on the full matrix (Compact / Spacious × Light / Dark × EN / AR + 390px), 0 failures.
  - Updated scenarios (`header-home`, `back-chevron`, `section-flow`, `app-summary-hero`, `app-summary-compact`, `dash-split`, `inbox-summary`, `lead-dedupe-reveal`) on the full matrix: 0 failures. `dash-analytics` still fails, as before this change: it tests the dashboard layout removed in §134 (see §135).
  - `sweep.mjs`: 450 pages, 9 combinations, 0 failures. `sweep.mjs` + `responsive.mjs --devices`: 1008 pages, 16 sizes, 0 failures.
- **Not checked:** the login page in the screen runner (left out as in `sweep.mjs`: no density preference there). Its two icons (language, show password) are covered by the unit scan.

## 140. Quick launch icons: one colour (fast path, 2026-12-18)

- **What:** the five Dashboard Quick launch icons (Inbox, Customer 360, Reports, Letters, Documents) now share one background, a fixed blue gradient (`#0063BA`, the Classic Blue primary), instead of five tones. The blue is the same in every colour theme and in dark mode.
- **Files:** `views/dashboard.html` (tone classes removed from the links); `scss/pages/_dashboard.scss` (`--dash-tone: #0063BA` on `.dash-quick__item`, copied by hand into `css/styles.css`).
- **Tests:** `sweep.mjs --quick`: 50 pages, 0 failures.

## 141. Quick launch one colour on every page (fast path, 2026-12-18)

- **What:** the fixed blue Quick launch icons from §140 now show on every inside page as well, not just the Dashboard. The inside pages' greeting row (built by `greeting.js`) still added a `.dash-tone-*` class to each link, and that class overrode the blue.
- **Files:** `js/components/greeting.js` (tone classes removed from the Quick launch list); `tests/scenarios/dash-greeting.mjs` (now checks there are no tone classes and that all five icons are the same `#0063BA` blue, on the Dashboard and on Basic Details).
- **Tests:** `dash-greeting.mjs` full matrix: 18 pages, 45 checks, 9 combinations, 0 failures.

## 142. Dashboard greeting on phones: icon bar (fast path, 2026-12-18)

- **What:** below 576px the Dashboard greeting row has four round icon buttons beside the greeting, in place of the page-action toolbar and the Quick launch row (both hidden there): **New Application** (link), **Quick launch** (menu with the five round icons), **Other links** (menu: View Application, Customize Dashboard, and Team Viewer's three scopes), **Collapse All / Expand All** (chevron). From 576px up nothing changes. Rearrange is left out on phones (the order can still be changed in Customize Dashboard).
- **Behaviour:** the Quick launch menu gets a copy of the row's links (`initPhoneBar`, without tooltips; names in `aria-label`). The scope items and the collapse button use the same handlers as the toolbar, so both stay in step (`syncScopeMenu`, `initCollapse`). Buttons are 32px (28px below 360px so the greeting stays on one line at 320px).
- **Files:** `views/dashboard.html` (`.dash-mbar`); `js/pages/dashboard-page.js`; `scss/pages/_dashboard.scss` (`.dash-mbar`) and `scss/base/_responsive.scss` (the phone toolbar grid replaced by hiding the toolbar and Quick launch row), both copied by hand into `css/styles.css`; `js/locales.js` new key `dash.otherLinks` (EN / AR / ES); `js/icons.js` new glyph `link`.
- **Tests:** `dash-greeting.mjs` extended (phone bar on the greeting row, 4 named 32px buttons, both menus inside the screen, scope shared with Team Viewer, collapse state and label): 18 pages, 81 checks, 9 combinations, 0 failures. `responsive.mjs` title-row check covers the bar (320, 360, 390 EN / AR: 0 failures). `dash-split.mjs` selectors scoped to the row's Quick launch: 0 failures. `sweep.mjs --quick` 0 failures; unit suite passes.
- **Not fixed:** `dash-sections.mjs` and `dash-card-collapse.mjs` fail in every combination on checks unrelated to this change (old section order, card counts), as with `dash-analytics` in §139.

## 143. Header: App Summary icon replaces Messages, Email and Documents (fast path, 2026-12-18)

- **What:** the app header on every page no longer has the Messages, Email or Documents (Soon) icons. In their place, after the notification bell, is an **App Summary** icon (`summarize`, tooltip and `aria-label` "Application Summary"). It opens `views/app-summary.html` for the open application: it carries `?app=` from the current page, otherwise App Summary uses the last opened application. It shows at every width, phones included (no `header-icon-btn--optional`).
- **Files:** `js/shell.js` (`appSummaryHref`); `js/icons.js` (`summarize` added; `chat` and `folder_open` removed, now unused); `js/locales.js` (`header.messages`, `header.email` removed from EN / AR / ES; `header.documents` stays, the Quick launch uses it). No SCSS change.
- **Tests:** new `tests/scenarios/header-app-summary.mjs` (old icons gone, App Summary link, label and `?app=`, click opens App Summary, visible inside the screen at every width): 18 pages, 27 checks, 9 combinations, 0 failures; with `--devices` (16 phone / tablet / laptop sizes) 0 failures. `responsive.mjs --devices`: 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. Unit suite passes.

## 144. Inside pages: breadcrumb back in the page card; button text centred; space in short amounts (fast path, 2026-12-19)

- **Breadcrumb:** undoes the breadcrumb part of §112. On every inside page the breadcrumb, with its Back chevron, stays in the page card's header (above the table or the form) instead of moving under the page name. The title row now shows only the page name, vertically centred, and Quick launch. The day, date and time under the user name stay as in §112.
- **Table controls:** with the breadcrumb back at the start of the card header, the list controls from §113 (Inbox Grid / Tile View, Lead List Reject / Convert / New Lead, Product, Scheme and Sub Product Master Copy / Delete / Add, Personal Details Delete / Add) sit on the end side, just before Help and the collapse arrow. Below 768px the breadcrumb has its own line; the controls go under it with Help and the arrow at the end.
- **Button text alignment (bug):** a broken line in `css/styles.css` (`--los-btn-icon-  display: inline-flex;`) dropped `display: inline-flex` from `.los-btn`, so every button showed its text at the top-left instead of centred (e.g. Lead List on the Inbox). The SCSS was right; only the compiled CSS was fixed.
- **Short amounts:** `LOS_REGION.fmt.compact` puts a non-breaking space between the number and the unit (8.5 Cr, 12 L) where the locale writes them together. The Inbox / Dashboard summary tiles now use it instead of their own formatter.
- **Files:** `js/components/greeting.js` (breadcrumb no longer moved), `js/region.js`, `js/components/loan-summary.js`, `scss/components/_page-header.scss`, `scss/base/_responsive.scss`, `scss/pages/_dashboard.scss` (comment), all copied by hand into `css/styles.css`; `CLAUDE.md` (Page actions).
- **Tests:** `back-chevron.mjs`, `greeting-progress.mjs` (breadcrumb in the page content, page name vertically centred) and `table-actions-start.mjs` (breadcrumb at the start, controls at the end) updated; `region-format.test.js` expects `12 L` / `1.2 Cr`. The three header scenarios, `inbox-summary` and `inbox-tiles` on the full matrix (9 combinations): 0 failures apart from the Dashboard step below. `sweep.mjs --quick`: 50 pages, 0 failures. `sweep` + `responsive` with `--devices`: 1008 pages, 16 sizes, 0 failures. Unit suite passes.
- **Not fixed:** the Dashboard step of `greeting-progress.mjs` times out: it waits for 5 Quick launch links, but since §142 the phone menu holds a copy (10). Not related to this change.

## 145. Application summary: stage progress as a chevron pipeline (fast path, 2026-12-20)

- **What:** the panel that opens under **Progress** in the application summary bar (every application screen) shows the six stages as chevron blocks instead of the round stepper. It was chosen from five mockups. Each block has the stage name and a status line:
  - **Done:** green, with a tick, the finish date and the time taken (`16-12-2026 · 1d 21h`).
  - **Current:** amber, with time used against the stage TAT (`6h 0m of 1d`), a clock icon when past the TAT, or **Declined**.
  - **Later:** grey, **Not Started**.
- **Footer:** "Stage 5 of 6 | Allocated to Priya Lal" on the start side and the Estimated Completion Date on the end side. It replaces the centred date column and the phone-only "current stage" line.
- **Narrow screens:** the blocks keep a minimum width, so on narrow screens the row scrolls sideways. When the panel opens it scrolls to the current stage. On phones the blocks are wider, so the longest stage name fits. RTL mirrors the arrows. The checklist popover still opens from a stage icon when the stage has a checklist.
- **Data:** nothing new is stored. `LOS_APP.shellConfig()` passes each stage's finish date and time taken, and the current stage's time used, TAT, over-TAT flag and owner, all from the existing `timeline()`. Durations are formatted when shown, so they follow the language.
- **Files:**
  - `js/pages/app-data.js` (`shellConfig`).
  - `js/components/application.js` (pipeline markup, `pipeMeta` / `fillPipeline`, scroll to the current stage; popover and "Stage n of 6" on the new markup).
  - `scss/components/_application.scss` (`.los-app-pipeline`, `.los-app-summary__foot`; the summary's stepper rules removed), copied by hand into `css/styles.css`.
  - `js/locales.js`: new keys `app.pipe.used`, `app.allocated`, `app.dur.d` (EN / AR / ES).
- **Tests:**
  - New unit test `tests/app-pipeline.test.js` (`shellConfig` stage fields; unit suite passes).
  - New scenario `tests/scenarios/app-pipeline.mjs`: Pre-Disbursement, over-TAT and declined applications, and on phones the current stage is in view. Full matrix: 27 pages, 36 checks, 9 combinations, 0 failures. `--devices` (16 sizes): 0 failures.
  - `app-summary-compact.mjs` selector updated. `app-summary-hero` and `header-app-summary`: 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures.
  - Checked visually at 1366 and 390px, in EN Light and in AR Dark.
- **Not checked / not fixed:**
  - Colour themes other than Classic Blue were not checked visually. The block colours are fixed state colours.
  - `app-summary-compact.mjs` still fails its Dashboard title-row steps in every combination. It measures the first Quick launch icon, which since §142 is the hidden phone copy (0px). This change did not cause it, same cause as the §144 note.

## 146. Application Overview: stage track uses the chevron pipeline (fast path, 2026-12-20)

- **What:** the stage track under **Progress of Application** on the Application Overview is now the same chevron pipeline as the summary bar (§145), in place of the round stepper with a date under each stage. Completed stages show the finish date and time taken. The current stage shows the time used against its TAT, with the clock icon when past it. The status tiles above and the App Tracker table below are unchanged.
- **Stopped stages:** a new red block (`is-stopped`) marks a **declined** current stage and a **later stage that sent the application back**. The returned block shows "20-12-2026 · Return", as the old stepper did. The summary bar now shows a returned stage the same way. Before, it said "Not Started" (e.g. 11238, sent back from Disbursement).
- **Shared code:** the pipeline renderer moved out of `renderSummary` into `LOS.application.pipeline` (`html`, `fill`, `scrollToCurrent`). The Overview loads `application.js` for it. With no summary, menu or action placeholders on that page, nothing else renders. Status lines are refilled on every pipeline after a language change.
- **Files:**
  - `js/components/application.js`.
  - `js/pages/app-overview-page.js` (`trackStages`, `renderTrack`).
  - `views/app-overview.html` (pipeline class, script tag).
  - `js/pages/app-data.js` (`shellConfig`: `returned` state).
  - `scss/components/_application.scss` (`is-stopped`) and `scss/pages/_application-pages.scss` (old `.app-track` stepper rules removed), copied by hand into `css/styles.css`.
  - No new locale keys (`appStatus.return` / `appStatus.declined` reused).
- **Tests:**
  - `tests/app-pipeline.test.js`: new case for the returned stage; unit suite passes.
  - `tests/scenarios/stepper-states.mjs` rewritten for the Overview pipeline: Offering, sent back from Disbursement, declined; colours, status lines, current stage in view on phones.
  - `app-pipeline.mjs` checks the returned block in the summary bar.
  - Both scenarios, full matrix: 54 pages, 63 checks, 9 combinations, 0 failures. `--devices`: 96 pages, 16 sizes, 0 failures.
  - Checked visually at 1366px (EN Light).

## 147. Customer photo: circular photo on a blurred copy, lined up with the fields (fast path, 2026-12-21)

- **What:** the customer photo on **Basic Details** and **Personal Details (customer)** fills the whole photo column. The photo is a centred circle (white ring, soft shadow, about 88% of the box height). Behind it is the same image, blurred and translucent, so the box never looks empty whatever the photo's shape. Camera and gallery buttons sit in a frosted pill at the bottom centre. With no photo, the initials show in the circle on the plain primary tint. On phones the box is full width and 12rem tall, above the fields. Agreed from mockup option E.
- **Alignment fix:** the box height was `100% − 2.15rem`, which matched the field gap only in Spacious. In Compact and Comfortable the photo ended short of the last field. It is now `100% − .55rem − var(--los-space-field)`, so the top lines up with the first field border and the bottom with the last field border at every density. At 768–1199px a field hint takes its own line (responsive field rule). When the last field row beside the photo has a hint, a matching rule in `_responsive.scss` takes the hint's height off the photo too.
- **Column width:** the photo column is a quarter of the panel at every width from md up (`col-md-3`, was `col-xl-2` on large screens), the same width as Resident Status below it. The field column beside it is `col-md-9`, so on large screens its three field columns line up with Nationality, Gender and Marital Status below.
- **Backdrop:** a new shared helper `LOS.photoBackdrop(box)` in `js/app.js` sets `--los-photo-bg` from the photo in the box. It runs on every photo load (capture-phase `load` listener) and on page ready, so the sample photo and uploads need no page code. `personal-info-detail-page.js` calls it after removing the photo for applicants without one.
- **Files:**
  - `scss/components/_application.scss` (`.los-photo--cover`) and `scss/base/_responsive.scss` (photo / field-hint rule), copied by hand into `css/styles.css`.
  - `js/app.js` (`photoBackdrop`), `js/pages/personal-info-detail-page.js`.
  - `views/basic-info.html`, `views/personal-info-detail.html` (photo and field column classes only). No locale changes.
- **Tests:**
  - `tests/scenarios/basic-info-photo.mjs`: new checks that the backdrop is set (and cleared without a photo), the photo is round, inside the box and large enough, and the box top and bottom are within 1.5px of the first and last field borders beside it; on large screens the box is the width of the Resident Status field below. Basic Details and Personal Details (customer) are both checked.
  - Full matrix: 54 pages, 54 checks, 9 combinations, 0 failures. `--devices`: 96 pages, 16 sizes, 0 failures. Before the hint rule, 7 tablet / small-laptop sizes were 10px off.
  - Unit suite passes. `sweep.mjs --quick`: 50 pages, 0 failures.
  - Checked visually at 1440px (EN Light, Compact).
- **Not checked:** colour themes other than Classic Blue, visually. If a field hint wraps onto two lines beside the photo at tablet widths, the photo ends one hint line short.

## 148. Customer photo: sample photo by gender, shown in the summary bar, opens large with zoom (fast path, 2026-12-21)

- **Photo by gender:** individuals show a sample photo by gender, male `ahmad.jpg` and female `user1.jpg` (`assets/images/users/`). Companies and applicants without a gender keep the initials. One rule, `LOS_APP.photo(applicant)` in `js/pages/app-data.js`, is used by Basic Details (primary applicant), Personal Details (each applicant, co-applicants included) and the summary bar. It replaces the fixed `user3.png` (§70) and the Personal Details `girl.jpg`, which is no longer in the folder (only 11281's primary applicant had a photo there).
- **Summary bar:** the round avatar in the blue application summary bar shows the primary applicant's photo (`shellConfig` → `photo`) in place of the person icon. The icon stays for companies and comes back if the photo cannot load. A photo uploaded on Basic Details, or on Personal Details for the primary applicant, shows in the bar at once (`LOS.application.setAvatar`). Uploads are not stored, so other pages show the sample again.
- **Viewer:** clicking the photo (or Enter / Space; it is a labelled button once a photo has loaded) opens a shared viewer (`js/app.js`, one Bootstrap modal built on first use). It has the customer's name as the title and the photo up to 75% of the screen height, scaled up if the file is small. The magnifier, or a click on the photo, zooms to twice the size; the body scrolls to pan. Closing resets the zoom. Initials do not open the viewer.
- **Files:**
  - `js/pages/app-data.js` (`photo`, `shellConfig.photo`), `js/components/application.js` (`setAvatar`), `js/app.js` (viewer, photo box as a button).
  - `js/pages/basic-info-page.js`, `js/pages/personal-info-detail-page.js`, `views/personal-info-detail.html` (starts with initials, no fixed image).
  - `scss/components/_application.scss` (summary avatar image, `.is-viewable`, `.los-photo-viewer`), copied by hand into `css/styles.css`.
  - `js/icons.js`: `zoom_in`, `zoom_out`. `js/locales.js`: `photo.title`, `photo.view`, `photo.zoomIn`, `photo.zoomOut`, `photo.close` (EN / AR / ES).
  - `DEMO-SCRIPT.md` §4: customer photo note.
- **Tests:**
  - New `tests/customer-photo.test.js`: the gender rule, and every seeded application's summary config matches it (the seed has both men and women). The unit suite passes.
  - `tests/scenarios/basic-info-photo.mjs` rewritten (now "Customer photo"):
    - male, female and company on Basic Details, in the box and the summary bar;
    - the viewer opens by click and by Enter, zoom doubles the height with room to pan, Close and Escape close it and reset the zoom;
    - an upload reaches the box and the summary bar;
    - Personal Details: female primary, male co-applicant (the summary keeps the primary photo), and company;
    - a newly converted application follows its lead's gender;
    - plus the §147 alignment checks.
  - Full matrix: 72 pages, 189 checks, 9 combinations, 0 failures. `--devices`: 128 pages, 336 checks, 16 sizes, 0 failures.
  - `app-summary-hero.mjs` now accepts the photo or the person icon as the avatar (18 checks, 0 failures). `header-app-summary` and `app-pipeline` pass. `sweep.mjs --quick`: 50 pages, 0 failures.
  - Viewer checked visually at 1440px (EN Light), open and zoomed.
- **Not checked:** the viewer in Arabic and on a phone, visually (the tests ran there). Changing Gender on Basic Details does not swap the sample photo; it follows the saved applicant data.

## 149. Coloured summary tiles removed from the application pages (fast path, 2026-12-21)

- **What:** the strip of coloured summary tiles (`.dash-summary` with `.los-info-box`) is removed from every application page. Agreed with the user: remove every strip, including those that were the only place a result showed. Dashboard, Inbox, Dashboard Configuration, Customer 360 and the Components showcase keep their tiles. The `.los-info-box` component and its styles stay.
- **Pages:** Additional Info, Affordability, Application Summary, Asset Details, Bureau Response, Charges, Credit Score (three strips), Debt, Documentation, Down Payment, Employment, Follow Up, Income, Insurance Info, Living Expenses, Loan Details, Loan Step, Loan Free Format, Policy Check, Policy Exception, References and Repayment. The Credit Assessment stage (`app-stage-page.js`: score, grade, DBR, LTV) and the Group Exposure popup on the Overview (`app-overview-page.js`) lose theirs too. The Insurance Summary panel held only the strip, so it is removed.
- **No longer shown on screen:** Credit Score total and rating, corporate scoresheet total and rating, Policy Check overall status, the Affordability decision, the loan instalment / interest / LTV figures, and DBR / LTV on Credit Assessment. The calculations and the stored data are unchanged.
- **Left in place:** the page scripts still write to the removed tiles. With jQuery these writes do nothing, so the tiles can come back by restoring the markup.
- **Files:** 22 `views/*.html`, `js/pages/app-stage-page.js`, `js/pages/app-overview-page.js`, `DEMO-SCRIPT.md` (lines that pointed at the boxes or totals). No SCSS or locale changes.
- **Tests:**
  - 12 scenarios asserted on tile values. They now check the grid rows, the stored record or the data module instead (for example `LOS_POLICY.overall`), or drop the tile check: `asset-followup`, `charges`, `debt-living`, `documentation`, `grid-edit-lines`, `income-employment`, `insurance`, `loan-details`, `loan-plans`, `offering`, `policy-review`, `repay-extra-refs`. All pass (`--quick`). The totals logic is still covered by the unit tests.
  - Unit suite passes. `sweep.mjs --quick`: 50 pages, 0 failures.
  - Quick run of every scenario: the failures that remain are on pages this change does not touch (`dash-*` and `greeting-progress` on the Dashboard, `app-summary-compact` on the Dashboard / Inbox / Basic Details title row, `emi-breakdown-chart` on Lead Creation). The Dashboard and Lead Creation files already had uncommitted changes before this one.
- **Not checked:** the full matrix (Spacious, Dark, AR) and `--devices` on the changed pages.

## 150. Inside pages: compact Home + Quick launch bar; Inbox view switch icons (fast path, 2026-12-21)

- **What:**
  - Every inside page's title row now shows the compact bar of the Dashboard's phone bar (`.dash-mbar`, here `.dash-mbar--page`) instead of the row of five quick-launch circles: a **Home** button (Dashboard, tooltip) and a **Quick launch** button (`apps` icon) that opens a menu with the five shortcuts, as on the Dashboard phone menu. It sits beside the page name at every width (phones included). The Dashboard's own quick launch is unchanged.
  - First version (same day) showed Home + the five shortcuts as six round buttons; the user asked for the compact menu instead.
  - Inbox Grid View / Tile View switch: on phones the icons were hidden along with the text (the rule hid every `span`). The icons now always show (one step larger, `--los-icon-sm`), the text shows on phones too, and only below 360px does the switch go icon-only.
- **Files:** `js/components/greeting.js` (compact bar and menu), `scss/pages/_dashboard.scss` (`.dash-mbar--page`), `scss/components/_tabs.scss`, `css/styles.css`. No locale changes (Home uses `header.home`, the menu `dash.quick`).
- **Tests:**
  - New `quick-launch-btns.mjs`: Home first with tooltip, Quick launch label, button and icon sizes, bar beside the page name, menu opens on screen with the five shortcuts; view-switch icons and text; Dashboard unchanged. Full matrix: 27 pages, 54 checks, 9 combinations, 0 failures. `--devices`: 48 pages, 96 checks, 0 failures.
  - `dash-greeting.mjs` (inside-page step now opens the menu, then the same icon checks) and `app-summary-compact.mjs` (title row compares height and position only) updated; both pass. `lead-greeting`, `ui-tweaks-1211`, `inbox-tiles`, `lead-capture-flow` pass. Unit suite passes. `sweep.mjs --quick`: 50 pages, 0 failures. `responsive.mjs --devices`: 208 pages, 336 checks, 0 failures.
  - `greeting-progress.mjs` fails on its Dashboard step with or without this change (pre-existing, as noted in §149).
- **Not checked:** visually (DOM checks only).

## 151. Poppins font; phone Inbox view switch icon-only; phone page-header actions fold (fast path, 2026-12-21)

- **What:**
  - **Font:** Poppins is the app font on every page and in every colour theme. It replaces Inter (Classic Blue), IBM Plex Sans / Serif (Ledger Green) and Plus Jakarta Sans (Indigo Modern). Noto Sans Arabic stays next in the font list, because Poppins has no Arabic letters. Charts and AG Grid already used the body font. The theme previews in Preferences now also use Poppins, and `prefs-boot.js` no longer loads a font for each theme.
  - **Inbox Grid / Tile switch:** below 576px it shows only the icons. The buttons keep their tooltip and `aria-label`. This replaces the phone rule from §150, which showed the text down to 360px.
  - **Page-header actions on phones:** below 576px, a page header with 4 or more actions (Help not counted) hides them behind a round chevron button at the end of the breadcrumb row. The actions start hidden; the chevron shows and hides them. An example is Basic Details opened from the Inbox: Quick Info, Eligibility, AML Check, Previous / Next, Mark Completed, Collapse All, Save and Help. The rule applies to every such header, so all application step pages get it. List pages that use `.page-header__start` are not affected. To opt a page out, put `data-collapsible="false"` on `.page-header__actions`. The button reuses the `.los-table-toggle` look. Wider screens are unchanged.
  - **Side fix:** the wider font pushed a long Required IDs pill ("PAN (Permanent Account Number) · Provided") past a 320px screen. Status pills inside an inline list can now wrap.
- **Files:** 51 `views/*.html` (font link), `scss/abstracts/_variables.scss`, `scss/base/_bootstrap-overrides.scss`, `scss/base/_skins.scss`, `scss/components/_prefs-panel.scss`, `scss/components/_tabs.scss`, `scss/components/_page-header.scss`, `scss/components/_feedback.scss`, `css/styles.css`, `js/prefs-boot.js`, `js/components/charts.js` (fallback font), `js/components/ui.js` (actions toggle), `js/locales.js` (`ph.showActions`, `ph.hideActions` in EN / AR / ES).
- **Tests:**
  - New `phone-header.mjs`: body font is Poppins; the switch shows icons only on phones and icons with text from 576px; on Basic Details the actions start hidden on phones, the chevron opens them, and the chevron sits on the breadcrumb row; wider screens have no chevron. It passed in the full matrix (27 pages, 45 checks, 9 combinations, 0 failures) and with `--devices` at 390, 390 AR, 320, 768 and 1366 (0 failures).
  - `quick-launch-btns.mjs` updated for the icon-only switch on phones; it passes.
  - The unit suite passes.
  - `sweep.mjs --devices` found 1 failure: the Required IDs pill at 320px. After the fix, the sweep at 320 and 390 AR has 0 failures.
  - `responsive.mjs --devices`: 208 pages, 336 checks, 0 failures.
- **Not checked:** how the pages look. The checks read the DOM only; Poppins is wider than Inter, so some text may wrap in new places. The sweep was not re-run at the other device sizes after the pill fix.

## 152. Home icon in the top header bar on inside pages (fast path, 2026-12-21)

- **What:**
  - The Home button in the inside-page title row (§150) is removed. That row keeps only the Quick launch button.
  - Home is now in the top header bar on every inside page, at every width. Before this, the header Home was hidden below 992px. The Dashboard still hides it below 992px, because Home is the current page there and the Dashboard has its own phone bar.
  - Below 360px the header logo is a little smaller (20px tall) and the header gaps are tighter, so the extra icon fits and the user menu stays on screen at 320px.
- **Files:** `js/components/greeting.js`, `scss/components/_header.scss`, `scss/base/_responsive.scss`, `css/styles.css`. No locale changes.
- **Tests:**
  - `quick-launch-btns.mjs` updated. It now checks that the title row has one Quick launch button and no Home, that Home is visible inside the header bar on the Inbox and Basic Details, and that the Dashboard hides the header Home below 992px. It passed in the full matrix (27 pages, 54 checks, 9 combinations, 0 failures) and with `--devices` at 320, 390, 390 AR, 768 and 1366 (0 failures).
  - `header-home`, `dash-greeting`, `dash-split`, `app-summary-compact` and `phone-header` pass with `--quick`.
  - The unit suite passes.
  - `sweep.mjs --devices`: 800 pages, 0 failures.
  - `responsive.mjs --devices`: 208 pages, 336 checks, 0 failures.
- **Not checked:** how the pages look (the checks read the DOM only).

## 153. Stage detail card under the chevron pipeline on Basic Details (fast path, 2026-12-21)

- **What:**
  - On Basic Details, **Progress** still opens the chevron pipeline. Each chevron is now a tab: click it (or use the arrow keys, Home or End; mirrored in AR) to show that stage in a detail card below. The current stage opens first; once every stage is done, the last one opens first. The chosen chevron has a bar along its bottom edge.
  - The card, tinted and edged in the stage colour (amber current, green done, red returned / declined, grey upcoming), shows:
    - Left: stage icon, the kind of stage (Current / Completed / Upcoming / Returned / Declined), the stage name, "Started DD-MM-YYYY · Day n of N" (N = stage TAT in days; red once past it), or the time taken for a done stage, or the TAT for a later stage. Below that: Owner with role, and Next stage.
    - Middle: the stage's processing steps (e.g. Pre-Disbursement: Beneficiary Details Verification, Document Compliance Check, Process Compliance Check). A done step has a green tick, the current one an amber in-progress icon, a later one an empty circle. Two columns on desktop, one on phones.
    - Right: a ring with the share of the stage done (the current stage uses the stage progress already used for the application %), and a date: Completed On, Due By (start + TAT), Expected By (an estimate for a later stage), Returned On or Declined On.
  - It replaces the "Stage n of 6 | Allocated to" line. The application's Estimated Completion Date stays under the card.
  - Layout: on tablets (below 1200px) the stage and ring share the top row and the steps go underneath. On phones (below 576px) it is one column: stage, steps, then ring + date. The pipeline keeps its sideways scroll, and the chosen chevron is scrolled into view.
  - It is opt-in with `data-los-stage-detail` on the summary placeholder; only Basic Details has it so far. Other application screens keep the old line.
- **Files:** `js/pages/app-data.js` (`stageDetail()`, `stages[i].detail` in `shellConfig`), `js/components/application.js` (card, tabs, `scrollStepIntoView`), `views/basic-info.html`, `scss/components/_application.scss`, `css/styles.css`, `js/icons.js` (`progress_activity`, `radio_button_unchecked`), `js/locales.js` (19 `app.sd.*` keys in EN / AR / ES).
- **Tests:**
  - New `tests/stage-detail.test.js`: current stage (day n of N, owner, role, next, step states, %, due date), earlier and later stages (all done / 100% / finish date; nothing done / expected dates in order), returned and declined date kinds. `app-pipeline.test.js` updated for the `detail` field. The unit suite passes.
  - New `stage-detail.mjs`: the card opens on the current stage, click and arrow-key selection, completed / returned / upcoming cards, and the phone order. It passed in the full matrix together with `app-pipeline`, `app-summary-compact` and `basic-info-photo` (144 pages, 333 checks, 9 combinations, 0 failures), and with `--devices` (16 sizes, 0 failures). `sweep.mjs --quick`: 50 pages, 0 failures.
- **Found:** an older page shift in AR at 390px when opening Progress; fixed in §154.
- **Not checked:** how the card looks (the checks read the DOM only).

## 154. Fix: page shifted sideways in AR on phones when Progress opened (fast path, 2026-12-21)

- **What:** in AR at 390px, opening **Progress** on an application whose current stage is past its TAT (e.g. 11264) shifted the whole page 47px, pushing the user chip and the floating actions button past the edge. It happened on every application screen.
- **Cause:** the over-TAT chevron carries a visually-hidden "Beyond TAT" text, which is absolutely positioned. The pipeline row (`.los-app-pipeline`) scrolls sideways but was not positioned, so that text escaped the row's clipping. In RTL it sat off the left edge of the screen, and the phone viewport widened to fit it.
- **Fix:** `.los-app-pipeline` gets `position: relative`, so its absolute children stay inside the scroll box. The section menu strip is sticky (already positioned), so it is not affected.
- **Files:** `scss/components/_application.scss`, `css/styles.css`.
- **Tests:**
  - `app-pipeline.mjs` has a new step: with the over-TAT application open, the page has no sideways scroll. It fails without the fix ("page shifted -47 / 437") and passes with it.
  - The `stage-detail.mjs` layout step now checks the whole page again.
  - `stage-detail` + `app-pipeline` with `--devices`: 80 pages, 208 checks, 16 sizes, 0 failures. In the full matrix with `app-summary-compact`: 72 pages, 153 checks, 0 failures. `sweep.mjs --devices` at 390, 390 AR and 768 AR: 150 pages, 0 failures. The unit suite passes.

## 155. Header Home icon on the right on phones (fast path, 2026-12-21)

- **What:** below 992px the Home icon sat in the middle of the header. It now sits on the right, directly beside the Kiya AI button, on every inside page. The Dashboard has no Home icon on phones, as before.
- **Cause:** both the centre block (Home) and the actions block had `margin-inline-start: auto`, so the free space was split around Home.
- **Fix:** on phones the actions block drops the auto margin and cancels the header gap with a negative start margin (-0.75rem, -0.4rem at ≤400px, -0.25rem below 360px). RTL mirrors through the logical property.
- **Files:** `scss/components/_header.scss`, `scss/base/_responsive.scss`, `css/styles.css`.
- **Tests:** `header-home.mjs` has a new phone step: Home is 0–4px from the AI button (LTR and RTL). With `--devices`: 32 pages, 48 checks, 16 sizes, 0 failures; full matrix: 18 pages, 0 failures. `sweep.mjs --devices`: 800 pages, 0 failures.
- **Not checked:** how it looks (the checks read the DOM only).

## 156. Lead Basic Info: existing customer read-only, with Employment Details (SF-134, 2026-12-21)

- **What:** on Lead Basic Info, a lead filled by **Populate** from a dedupe match (an LMS customer or an earlier lead) is an existing customer:
  - **Customer Details** are read-only, like Lead Details (no Title / names / mobile / gender controls).
  - A read-only **Employment Details** panel follows, from the customer master: Nature of Employment, Employer Name, Position, Employment Type, Date of Employment, Experience (years, calculated) and Income (Monthly). When the customer has none on record (e.g. populated from an earlier lead with no CIF), it says "Not captured yet".
  - A new customer (**+ Create Lead**) is unchanged: editable fields (SF-65), no Employment panel.
- **Data:** Populate saves `populatedFrom` ("cif" | "lead"), `cif` and `sourceLead` on the lead; Create Lead clears them. Each LMS customer (CIF) in the seed has an `employment` record (codes as on Employment Details). Seed lead 299 (Madhuri Patil) is marked as populated from CIF 40219. New helpers `LOS_LEAD.isPopulated(lead)` and `LOS_LEAD.employmentOf(lead)`. SEED_VERSION → 2026-12-21-emp.
- **Text:** existing keys only (`bi.sec.employment`, `bi.empNature`, `bi.employer`, `emp.*`, `bi.income`, `inc.noEmployment`); no new locale keys.
- **Files:** `js/pages/lead-data.js`, `js/pages/lead-creation-page.js`, `js/pages/lead-basic-info-page.js`, `views/lead-basic-info.html` (comment).
- **Questions:** OQ-129 (how an existing customer's details are corrected), OQ-130 (should this employment prefill the application's Employment Details). OQ-79 now applies to new customers only.
- **Tests:** unit test in `tests/lead-store.test.js`. New scenario `lead-existing-customer.mjs`: seeded populated lead (read-only + employment values, region date format), AR re-render, new customer (editable, no panel), populated without CIF (note), and the real Populate path from Lead Creation (source saved, employment from the CIF). `lead-basic-info-names.mjs` step 1 now uses a non-populated copy of lead 299.

## 157. Login: language picker removed (fast path, 2026-12-21)

- **What:** the globe (language) menu at the top right of the Login page is gone; only the Dark mode switch stays there. The page still opens in the saved language, and the header language menu changes it after sign-in.
- **Files:** `views/login.html`. The shared `#languageMenu` handlers in `js/app.js` find nothing on this page and do nothing. No SCSS change (the tools box is anchored to the end, so the switch keeps its place).
- **Tests:** `login-dashboard.mjs` --quick: 0 failures. Covered by the pre-demo `sweep.mjs` run.

## 158. Inside pages: Quick launch shown in the title row on tablets and up (fast path, 2026-12-21)

- **What:** on every inside page, the five Quick launch shortcuts (Inbox, Customer 360, Reports, Letters, Documents) now show as round icons in the title row from 576px, as on the Dashboard. The single Quick launch menu button is kept for phones only (below 576px).
- **Files:** `js/components/greeting.js` (adds the `nav.dash-quick` row before the phone menu), `scss/pages/_dashboard.scss` (`.dash-mbar--page` no longer shown at every width), `scss/base/_responsive.scss` (the row hides on phones on every page, not only the Dashboard), `css/styles.css`.
- **Tests:** `quick-launch-btns.mjs` now expects the row (5 items, beside the page name, no menu button) at ≥576px and the menu on phones. `dash-greeting`, `greeting-progress`, `lead-capture-flow`, `lead-greeting`, `ui-tweaks-1211` count the row's items (the page now holds the row and the phone menu); this also fixes the `greeting-progress` Dashboard step, which already timed out. Full matrix on all six: 0 failures. `responsive.mjs --devices`: 208 pages, 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures.
- **Not checked:** how it looks (the checks read the DOM only).

## 159. Basic Details: Progress panel as a segmented bar with the current-stage card (fast path, 2026-12-21)

- **What:** on Basic Details, **Progress** now opens the "Segmented bar + current-stage focus" design (option 2 of the progress-panel mockup) in place of the chevron row. Each stage is a thin segment: done green, current amber filled to its stage % (e.g. 50%), a returned or declined stage red, later stages grey. The stage name sits under each segment, with a tick on done stages. The segments are still the tabs of the stage detail card (§153): click or use the arrow keys, Home or End. The chosen segment gets a ring. The card, the dates and the completion date under it are unchanged.
- **Phones (below 576px):** only the segments show, with larger tap areas. A caption under the bar names the chosen stage (in its state colour) and "Stage n of 6". The names stay for screen readers. The card stacks in one column as before. RTL mirrors the bar and the fill.
- **Other screens:** the summary bar on the other application screens and the Application Overview keep the chevron pipeline. The bar is used only where the summary has `data-los-stage-detail`.
- **Files:** `js/components/application.js` (`los-app-pipeline--bar` on the list, `--los-seg-pct` on the current stage, the phone caption `.los-stage-cap`, updated by `showStage`), `scss/components/_application.scss`, `css/styles.css`. No new locale keys (the caption uses `app.stageOf`).
- **Tests:** `stage-detail.mjs` now also checks the bar (class, current fill = stage %, thin gradient segment), the names on wide screens, the phone caption, and that the caption follows a click. Full matrix: 18 pages, 81 checks, 9 combinations, 0 failures. `--devices` (16 sizes): 0 failures. `app-pipeline.mjs --quick` (chevrons elsewhere): 0 failures. Unit suite passes. Screenshots checked at 1300px and at 390px in EN and AR.

## 160. Segmented bar + stage card on every application screen (fast path, 2026-12-21)

- **What:** the Progress panel from §159 (segmented bar, current-stage card, phone caption) now opens from the summary bar on all 31 application screens, not only Basic Details. Clicking a segment shows that stage in the card on every screen. The old footer line ("Stage n of 6 | Allocated to …") is replaced by the card, which shows the owner and the stage position. The Estimated Completion Date stays under it.
- **Not changed:** the Application Overview stage track keeps the chevron pipeline (§146). The component still draws chevrons and the old footer for a summary without `data-los-stage-detail`, but no screen uses that now.
- **Files:** the 30 remaining `views/*.html` with `data-los-app-summary` (added `data-los-stage-detail`). No JS / SCSS change.
- **Tests:** `app-pipeline.mjs` rewritten for the bar on other screens (Personal Info, Address Details, Application Summary, stage screen): done / current / returned / declined segments, current chosen first, fill = stage %, card stage, over-TAT shown on the card, phone caption, no sideways shift. Full matrix: 36 pages, 63 checks, 9 combinations, 0 failures. `--devices`: 0 failures. `responsive.mjs --devices`: 208 pages, 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. `stage-detail`, `app-summary-compact`, `stepper-states`, `basic-info-photo` --quick: 0 failures. Unit suite passes.

## 161. Application Overview: stage track as the segmented bar (fast path, 2026-12-21)

- **What:** the stage track under **Progress of Application** on the Application Overview is now the same segmented bar as the summary bar (§159), in place of the chevrons (§146). Colours and the current fill are the same: done green, current amber filled to its stage %, returned / declined red, later grey. The Overview has no stage card, so each stage's status line stays under its name (finish date and time taken, time used vs TAT with the clock icon when past it, Return / Declined / Not Started). On phones only the segments show; the status tiles above and the App Tracker below give the details. The status tiles and the App Tracker are unchanged.
- **Fix:** in AR, a declined current stage showed amber instead of red in the bar (the RTL fill rule outranked the red one). This affected the summary bar too. The RTL rule now skips stopped stages.
- **Files:** `views/app-overview.html` (`los-app-pipeline--bar los-app-pipeline--meta` on `#ovTrack`), `js/pages/app-overview-page.js` (`pct` on the current stage from `stageProgress`), `js/components/application.js` (the fill reads `s.pct` as well as the stage detail's %), `scss/components/_application.scss` (new `--meta` modifier, RTL fix), `css/styles.css`.
- **Tests:** `stepper-states.mjs` now checks the bar on the Overview: segment colours, the current gradient and its fill, status lines on wide screens and none on phones, no sideways scroll. Full matrix: 27 pages, 0 failures (it first caught the AR declined colour). `--devices`: 0 failures. `app-pipeline.mjs` now also checks the declined segment is red; full matrix: 0 failures. `responsive.mjs --devices`: 208 pages, 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. `stage-detail --quick`: 0 failures. Unit suite passes. Screenshot checked at 1300px (EN).

## 162. Application summary bar: phone layout from the progress mockup (fast path, 2026-12-21)

- **What:** on phones (below 576px) the blue summary bar on every application screen now follows the mockup's phone header. The avatar and customer name are on the first row. Under them, one outlined box holds **App No. | Product | Req. Amount** (short labels above the values, amount end-aligned) and, under a divider, the full-width Progress button: the current stage in bold · "Stage n of 6", the % and the chevron, with an amber track bar filled to the % below. Once every stage is done the button says "Completed". Before, the facts wrapped as pills and the button was a small "75% ⌃" in the top corner. From 576px up nothing changes.
- **Removed:** the phone rules in `scss/base/_responsive.scss` that pinned the avatar and the button to the top corners and padded the name (the new grid replaces them).
- **Text:** new keys `app.appNo.short` and `app.amount.short` (EN "App No." / "Req. Amount", AR, ES). The button uses `app.stageOf` and `appStatus.completed`.
- **Files:** `js/components/application.js` (short labels in the facts, `.los-app-summary__now` and `.los-app-summary__track` in the button, `fillNow()` on render and language change), `scss/components/_application.scss` (phone grid: the `<dl>` is `display: contents` so the facts share the bar's grid), `scss/base/_responsive.scss`, `css/styles.css`, `js/locales.js`.
- **Tests:** `app-pipeline.mjs` has a new first step: on phones the facts are on one row with short labels, the order is name → facts → button, the button is full width and names the current stage and "Stage n of 6", and the track matches the %; from 576px up the phone parts are hidden. Full matrix: 0 failures. `--devices`: 0 failures. `responsive.mjs --devices`: 208 pages, 0 failures. `sweep.mjs --devices`: 800 pages, 0 failures. `stage-detail`, `app-summary-compact` --devices: 0 failures. Screenshots checked at 320, 390 (EN, AR) and 600px.

## 163. Page-header Help icon in the theme colour (fast path, 2026-12-21)

- **What:** the round **?** Help button at the end of every page header (Basic Info, Inbox, Lead Basic Info and the other pages) is now in the theme's primary colour instead of the body text colour, so it follows Classic Blue / Ledger Green / Indigo Modern and light / dark.
- **Cause:** `scss/components/_page-header.scss` already set `color: var(--los-primary)` on `.page-header__help`, but the line was missing from the hand-compiled `css/styles.css`.
- **Files:** `css/styles.css`.
- **Tests:** CSS-only sync of an existing SCSS rule. `sweep.mjs --quick`: 50 pages, 0 failures.

## 164. Lead Basic Info Save; Inbox opens Basic Details (SF-135, SF-136, 2026-12-21)

- **Save (SF-135):** Lead Basic Info has Back · **Save** · Submit at the bottom. On an open lead of a new customer, Save checks Name Title, names, Mobile Number and Gender, saves them to the lead without converting, shows "Lead {id} saved." and stays on the page. Hidden where nothing is editable (populated customer, converted / closed lead, `?app=` view). Submit and the convert popup are unchanged.
- **Inbox (SF-136):** every application, a newly converted one too, opens `basic-info.html?app=` from its row, tile or Application No. The read-only customer view (SF-66) is no longer a step from the Inbox; `lead-basic-info.html?app=` still works by URL.
- **Files:** `views/lead-basic-info.html`, `js/pages/lead-basic-info-page.js`, `js/pages/inbox-page.js`, `js/locales.js` (`lbi.saved`, EN / AR / ES).
- **Tests:** unit suite passes. `lead-to-app.mjs` (new Save step; row opens Basic Details): 9 combinations, 0 failures. `lead-capture-flow.mjs` (link goes to Basic Details; Save hidden on `?app=`): 0 failures. `lead-basic-info-names.mjs`: 0 failures. `lead-existing-customer.mjs --quick`: 0 failures.

## 165. Dashboard side cards: row text at 0.75rem / weight 500 on desktop (fast path, 2026-12-22)

- **What:** at desktop width (1200px and wider) the row text of the four side cards is now 0.75rem with font weight 500 (was 600–700 on agenda, alert and broadcast titles and times). The broadcast weight goes on `.dash-bc__name`, which set its own 600. This covers the Today's Insights agenda time and title, the AI Insights facts, the Key Alerts title and time, and the Company Broadcast rows. Before, these were mixed sizes between 0.65rem and 0.72rem. Secondary text (durations, dates, counters, week strip) and the AI focus line are unchanged. Large monitors still zoom the side cards by 1.25. The agenda and alert times stay at weight 600 so they stand out from the titles. The AI Insights bullet is now 7px (was 5px), the same as the Company Broadcast dots, at every width.
- **Files:** `scss/pages/_dashboard-split.scss`, `css/styles.css`.
- **Tests:** `dash-split.mjs`: 45 pages, 0 failures. Re-run after the weight change: 0 failures. `dash-ag-charts.mjs` and `dash-card-collapse.mjs` show chart-size, toggle and timeout failures; these come from chart and markup checks, not from this CSS-only text-size change.

## 166. Dashboard: no squashed first paint on desktop (fast path, 2026-12-22)

- **What:** at 1200px and wider, the side cards and chart cards are placed by `--fit-row` / `--fit-col`, which `dashboard-page.js` (`fitSplit`) sets only after the CDN scripts load. Until then the cards had no grid position and collapsed to 9–42px rows for about a second. The grid rules now have CSS fallback places for the default layout (stats strip on top, charts first, nothing folded): the side cards at rows 3/6 and 7/10 in columns 2 and 3, and the charts at rows 1/4 and 5/8 in columns 1 and 2, chosen by `:nth-child(… of …)`. The script still overrides them for saved orders and folded cards. A saved non-default order can still move once when the script runs, but nothing is squashed.
- **Files:** `scss/pages/_dashboard-split.scss`, `css/styles.css`.
- **Tests:** a probe that removes the script-set places now shows the same card sizes as the final layout (before the fix: every card 9–42px tall). `dash-split`, `dash-card-collapse`, `dash-rearrange` and `dash-sections`: 63 failures, the same list with and without this change (already there, mostly in `dash-sections`). `dash-split.mjs --devices` at 1280, 1366, 1920 and 1024 AR: 1 failure at 1024px (broadcast list spacing), below the width where this rule applies.

## 167. Notes Manager in the Progress panel (SF-137, 2026-12-22)

- **What:** a **Notes Manager** link under the Progress panel, at the start of the row with the Estimated Completion Date, on all 31 application screens. It opens a modal with two tabs:
  - **Notes** (open by default): AG Grid list of the application's notes, newest first: No · Category (Note Code · SubCode) · Note · Date · Author · Processing Stage, with search, export and page size (25).
  - **Add Note**: Note Code (Comment / Note) and Note SubCode (Internal / External) with the lookup, Note Date (today, read-only), Processing Stage (read-only) and Note Details (up to 1000 characters). Cancel and Save at the bottom of the tab. Save checks the fields, stamps the stage and user, adds the note and goes back to Notes with the new row on top. Cancel clears the form and goes back to Notes.
- **Same notes as Follow Up (SF-77):** the modal reads and writes the `LOS_FOLLOWUP` store, so a note added in either place shows in the other. An open Follow Up screen refreshes its list when the modal saves (`los:notes:change`); its unsaved task edits are kept. Notes still cannot be changed or deleted (OQ-92).
- **Loading:** `js/components/notes-manager.js` and anything the page lacks (`followup-data.js`, AG Grid, `table-store.js`, `datatable.js`, `lookup.js`) load on the first click, so screens that never open it download nothing extra. No `<script>` tags were added to the views.
- **Lookup in a modal:** the lookup now sits above another open modal and its backdrop (`.los-lookup--stacked`), and the page stays locked when it closes.
- **Phones:** the modal is full screen below 576px; the two tabs split the width; Cancel / Save split the width; the form fields stack. The link and the date share one row and wrap when there is no room.
- **Shared helper:** `LOS_FOLLOWUP.noteRows(notes)` (newest first, numbered) is used by both Follow Up and Notes Manager.
- **Files:** `js/components/notes-manager.js` (new), `js/components/application.js`, `js/components/lookup.js`, `js/pages/followup-data.js`, `js/pages/follow-up-page.js`, `js/locales.js` (`nm.*`, EN / AR / ES), `js/icons.js` (`sticky_note_2`), `scss/components/_application.scss`, `scss/components/_fields.scss`, `css/styles.css`, `tests/followup-rules.test.js`, `tests/scenarios/notes-manager.mjs` (new).
- **Tests:** unit suite passes (new `noteRows` test). `notes-manager.mjs`: 9 combinations, 108 checks, 0 failures; `--devices` (16 sizes): 0 failures. A DOM check of the open modal and the footer at 320, 390 (EN / AR), 600, 844 landscape, 768 and 1366px: nothing outside the modal, no sideways scroll, link and date do not overlap.

## 168. Notes Manager: wide Note column, long notes on hover, Processing Stage highlighted (fast path, 2026-12-22)

- **What:** in the Notes tab of Notes Manager (SF-137) the **Note** column starts at 360px (240px on phones) and wraps up to 3 lines; a longer note ends with "…" and shows in full in a popover on hover (or when its cell gets keyboard focus). Short notes show no popover. The **Processing Stage** column (header and cells) is tinted with the primary colour and set in semibold.
- **Datatable column options (core, reusable):** `width` (fixed starting width, not auto-sized), `wrap: n` (wrap up to n lines, then cut with the full text in a popover) and `highlight` (tinted column). The popover is disposed on mouse leave, scroll and when a modal holding the grid closes.
- **Files:** `js/components/datatable.js`, `js/components/notes-manager.js`, `scss/components/_ag-grid.scss`, `css/styles.css`, `tests/scenarios/notes-manager.mjs`.
- **Tests:** `notes-manager.mjs` (new steps: Note is the widest column, Stage highlighted, short note no popover, a 900-character note is cut at 3 lines and shown in full on hover, no popover left after closing): 9 combinations, 144 checks, 0 failures; `--devices` (16 sizes): 0 failures. Unit suite passes. `grid-edit-lines`, `grid-edit-records`, `asset-followup`: 0 failures. `ag-grid.mjs` fails at "Lead List: row click opens the lead" with and without this change (already there).

## 169. Unknown application: "Application not found" on every application screen (fast path, 2026-12-22)

- **What:** an application number that is not in the store (for example one converted in a session that was later reset by a `SEED_VERSION` change) used to show the built-in sample application on Basic Details, Personal Info and Personal Info Detail: its summary bar with the old chevron pipeline and the sample stages. These screens now show "Application {app} was not found." with a link to the Inbox and hide the form, the summary bar, the section menu and the floating actions, as the other application screens already did. App Stage showed the message but still showed the sample summary bar; it now hides it too.
- **Shared helper:** `LOS.appNotFound(hide)` in `js/components/application.js` (message before the screen's content, then hides it and the application bars).
- **Not changed:** a known application keeps the segmented bar + current-stage card (P§159–160).
- **Files:** `js/components/application.js`, `js/pages/basic-info-page.js`, `js/pages/personal-info-page.js`, `js/pages/personal-info-detail-page.js`, `js/pages/app-stage-page.js`, `tests/scenarios/app-not-found.mjs` (new).
- **Tests:** `app-not-found.mjs` (all 31 application screens with an unknown number, plus a known application keeping the segmented bar): 9 combinations, 288 checks, 0 failures. `lead-to-app`, `stage-detail`, `notes-manager`, `section-flow`, `sweep` (`--quick`): 0 failures. Unit suite passes.

## 170. Notes Manager: default demo notes; long notes cut after 3 lines again (fast path, 2026-12-22)

- **What:** an application without its own demo notes (11201, 11264, 11238, 11226, 11219 and any application converted in the session) now opens Notes Manager / Follow Up with 3 default notes: a KYC note, a long customer-call comment (cut after 3 lines, full text in the popover on hover) and a short note at the current stage. Applications with their own demo notes (11281, 11257, 11249) are unchanged. `SEED_VERSION` bumped (`2026-12-22-notes`), so saved notes from older sessions are cleared.
- **Fix (datatable, core):** `autoSizeAllColumns()` in AG Grid 33 also widened the fixed-width Note column (`width` + `suppressAutoSize`) to the note's full single-line length (1256px in a 1108px grid), so long notes were never cut. Fixed-width columns now keep their `width` after auto-size and take any spare width themselves; `sizeColumnsToFit` (which evened the columns out and shrank Note to 293px in AR) is used only for tables without one. The same rule applies to "Autosize all columns" in the column menu.
- **Files:** `js/pages/app-data.js` (`defaultNotes`), `js/pages/lead-data.js` (`SEED_VERSION`), `js/components/datatable.js` (`autoSizeFree`, `fitColumns`), `tests/scenarios/notes-manager.mjs`.
- **Tests:** `notes-manager.mjs` (new step: app 11264 shows 3 default notes, the long one is cut and shows a popover): 9 combinations, 153 checks, 0 failures. `asset-followup`, `sweep` (`--quick`): 0 failures. Unit suite passes. `--devices` not run.

## 171. Notes Manager: no part of a 4th line under a cut note; default notes over several stages (fast path, 2026-12-22)

- **What:** a note cut after 3 lines showed the top of its 4th line under the "…", because the cell's vertical padding sits inside the clipped box. The spacing is now a transparent border (`.los-dt__clamp`), which is outside it, so exactly 3 lines show. The default demo notes are now 4, over Preliminary → Verification → Credit Assessment → the current stage (at Preliminary the last note reads as sent back), so the Processing Stage column shows several stages. `SEED_VERSION` bumped (`2026-12-22-notes2`).
- **Files:** `scss/components/_ag-grid.scss`, `css/styles.css`, `js/pages/app-data.js` (`defaultNotes`), `js/pages/lead-data.js`, `tests/scenarios/notes-manager.mjs`.
- **Tests:** `notes-manager.mjs` (step on 11264 now checks 4 rows, at least 3 stages, the No column filled, and the long note's visible height equal to 3 lines): 9 combinations, 153 checks, 0 failures. `asset-followup`, `sweep` (`--quick`): 0 failures. Unit suite passes.

## 172. Progress panel footer: Notes Manager link and completion date on one line (fast path, 2026-12-22)

- **What:** the footer under the Progress panel aligned its items on the text baseline; the Notes Manager button takes its baseline from its icon, so the link sat higher than "Estimated Completion Date". The footer now centres its items: link text, icon and date share the same middle (EN and AR, Compact and Spacious). Phones keep wrapping the date to the next row when there is no room.
- **Files:** `scss/components/_application.scss` (`.los-app-summary__foot`), `css/styles.css`.
- **Tests:** DOM check on Basic Details and Charges: same vertical centre for link text, icon and date in 8 desktop combinations. `notes-manager`, `stage-detail`: 9 combinations, 0 failures; `sweep` (`--quick`): 0 failures.

## 173. Header search bar with typed sample searches (fast path, 2026-12-23)

- **What:** the small Kiya AI icon on the right of the header is now a search bar in the empty space between the Kiya.ai logo and Home: Kiya AI logo, the placeholder "Ask Kiya AI or search applications, leads and screens" and a **Ctrl K** key badge. It opens the same Spotlight overlay as before (click, Ctrl K, /); the search itself is unchanged. The first time each day per user, and on every Dashboard visit, the bar types sample searches with a blinking cursor and an accent border glow: "Find" + a lead name and "Open" + an application number from the demo data, then "Ask" + two Spotlight questions (Pending applications, Leads this week); 3 times through, then the placeholder. Opening the search ends it for the day. No hint with the OS "reduce motion" setting. Colours from the theme tokens (all colour themes, light / dark), mirrored in AR. Phones (below 992px) keep the icon-only Kiya AI button beside Home. Idea taken from the UCBP CASA Back Office prototype; only the look was copied.
- **Core logic (plain functions):** `LOS.SearchCore.hintSamples`, `hintFrames` (type 70 ms, hold 1.6 s, erase 30 ms, 400 ms gap), `dayKey`, `hintDue`; the driver is `Search.hint()` / `hintStop()` in `js/app.js` (localStorage `los.searchHint.<user>`).
- **Files:** `js/shell.js` (header markup), `js/app.js`, `js/components/search-core.js`, `js/locales.js` (`header.searchKey`, `searchHint.find|open|ask` in EN / AR / ES), `scss/components/_header.scss`, `scss/base/_responsive.scss`, `css/styles.css`, `tests/search-core.test.js`, `tests/scenarios/header-search.mjs` (new), `tests/scenarios/spotlight.mjs`, `tests/scenarios/responsive.mjs` (both now select the bar by id).
- **Tests:** unit suite passes (3 new tests in `search-core.test.js`: samples from the data in EN / AR, frame timing, once-a-day rule). `header-search.mjs` (bar between logo and Home, placeholder / key badge / aria-label, a sample is typed, click opens Spotlight and stores today, no replay on another page, Indigo Modern border colour), `spotlight.mjs`, `header-home.mjs`: 9 combinations, 180 checks, 0 failures. `sweep` (`--quick`): 0 failures. `--devices` (16 sizes) on `sweep`, `responsive`, `header-search`, `header-home`: 0 failures. Not checked: the OS reduce-motion setting (not emulated in the runner; covered by code path only).

## 174. Header order: Home and context selects beside the logo, search bar beside the utility icons (fast path, 2026-12-23)

- **What:** the search bar (P§173) and the three context selects (Tenant, Module, Branch) swap places, as marked on the user's screenshot, and Home moves before the first select. The header now reads: menu · Kiya.ai logo · Home · Tenant · Module · Branch · (space) · search bar · language / notifications / App Summary · user. The bar is up to 380px wide and shrinks to 160px on narrower laptops. Below 1200px the context selects hide, as before. Phones are unchanged: Home and the Kiya AI icon on the right. Behaviour is unchanged.
- **Files:** `js/shell.js` (`.app-header__center` holds Home and the context selects; new `.app-header__find` holds the search slot and takes the free space; on phones the Home block takes it, as before), `scss/components/_header.scss`, `scss/base/_responsive.scss`, `css/styles.css`, `tests/scenarios/header-search.mjs` (checks the reading order in LTR and RTL).
- **Tests:** `header-search.mjs` (reading order logo → Home → selects → bar → icons, LTR and RTL), `header-home.mjs`, `spotlight.mjs`: 9 combinations, 180 checks, 0 failures. `--devices` (16 sizes) on `sweep`, `responsive`, `header-search`, `header-home`: 1088 pages, 464 checks, 0 failures.

## 175. Dedupe result as a verdict banner; user menu restyled (fast path, 2026-12-23)

- **What (chosen from mockups: dedupe option A, user menu option P3):**
  - **Dedupe Search result** (Lead Creation) is no longer a collapsible tinted panel. It sits in the page flow under Search as one **verdict banner**: round tone badge, "Dedupe Search Results" kicker, a large headline (about 21px; 18px on phones), a sub line, and the next step (**+ New Lead** / **Populate**) as a full-size button at the end. Verdict: any hard alert → red "Hard alert raised"; other matches → amber "Existing records found"; none → green "No duplicates found". Each reason (blacklisted, active lead, same-product application, other application, rejected lead, existing customer) is its own line at body+ size (1rem, was .8125rem) with its tone icon. The matches table follows under a "Matching records" title with a count. Logic and messages are unchanged.
  - **User menu** (header): identity block (initials avatar, name, role from the signed-in user, branch), **Account** and **Session** groups, every row on one icon · label · trailing column (Dark mode now has an icon and its switch sits on the same row; the Soon badge sits at the end). 3px primary top border on a faint primary background; on open the menu fades down and the rows cascade in; a rail slides in beside the hovered row (red for Logout). A chevron after the user name turns while the menu is open. No motion under the OS "reduce motion" setting. Colours from theme tokens (all colour themes, light / dark), mirrored in AR.
- **New core component:** `.los-verdict` (tone `--success | --warning | --danger`) and `.los-verdict-records` in `scss/components/_feedback.scss`; `.user-menu` and `.user-chip__caret` in `scss/components/_header.scss`.
- **Files:** `views/lead-creation.html`, `js/pages/lead-creation-page.js` (`reasonHtml`, `renderDedupeAlerts`, `renderDedupe`), `js/shell.js` (user menu markup, `initials()`, `userRole`), `js/icons.js` (`block`, `dark_mode`, `location_on`), `js/locales.js` (`dd.records`, `dd.v.blocked|match|clear`, `dd.v.blocked.sub`, `dd.v.match.sub`, `user.group.account|session` in EN / AR / ES), `scss/components/_feedback.scss`, `scss/components/_header.scss`, `css/styles.css`, `tests/icons.test.js` (also counts verdict glyphs), `tests/scenarios/lead-dedupe-reveal.mjs` (new selectors), `tests/scenarios/verdict-user-menu.mjs` (new).
- **Tests:** unit suite passes. `verdict-user-menu.mjs` (clear and hard-alert verdicts out of any panel, headline ≥ 18px, reasons ≥ 14px, records count; user menu identity, two groups, icons in one column, switch on the Dark mode row, primary top border): 9 combinations, 27 checks, 0 failures. `lead-dedupe-reveal.mjs`: 9 combinations, 81 checks, 0 failures. `dedupe-blacklisted`, `meeting-1210`, `greeting-progress`, `sweep` (`--quick`): 0 failures. `responsive.mjs --devices` (16 sizes): 0 failures. Not checked: the OS reduce-motion setting (not emulated in the runner).

## 176. Dedupe review banner in the theme colour; user menu position and colours (fast path, 2026-12-23)

- **What (feedback on P§175):**
  - **Dedupe:** the "Existing records found" banner was amber / brown. Its badge, borders and kicker now use the theme colour (the Populate button colour) on a light theme-colour background. Red (hard alert) and green (no duplicates) are unchanged.
  - **User menu:** it opened over the bottom of the header (menu top 45px, header bottom 50px). It now opens 8px below the header edge, its right edge still lined up with the user block. Avatar initials are white (were dark on the theme colour). Menu background is the plain surface colour (white; dark surface in Dark mode), not light blue. "Soon" badge removed from My Profile; the row is still marked not built (`data-los-soon`).
- **Files:** `scss/components/_feedback.scss`, `scss/components/_header.scss`, `css/styles.css`, `js/shell.js`, `tests/scenarios/verdict-user-menu.mjs` (new step for the review banner colour; menu position, white initials, surface background, no Soon badge).
- **Tests:** `verdict-user-menu.mjs`: 9 combinations, 36 checks, 0 failures. `lead-dedupe-reveal`, `sweep` (`--quick`): 0 failures. `responsive.mjs --devices` (16 sizes): 0 failures. Unit suite passes.

## 177. Section submenus like the user menu; footer logo alignment; field hints never overlap (fast path, 2026-12-23)

- **What (from the user's screenshots):**
  - **Section submenus** (Customer ▾, Asset Details ▾ … on Basic Details and every application page): were on the grey page background. They now match the user menu: surface background (white; dark surface in Dark mode), 3px theme-colour top edge, 10px corners, shadow, fade-in on open, and a theme-colour rail beside the hovered and the current item.
  - **All dropdowns** (Bootstrap `.dropdown-menu`: grid menus, Quick launch, floating actions …) now sit on the surface colour with the same shadow and a light theme-colour hover, instead of the page background.
  - **Footer:** "Powered by" and the Kiya.ai wordmark now share one text baseline (the logo was centred on its box, so the wordmark sat off the text line).
  - **Field hints** (e.g. "Joint applicants and guarantors are added in the application." under Customer Type on Lead Creation): on large screens the hint was absolutely placed in a one-line gap, so in Compact, or when it wrapped in a narrow column, it was cut off or ran into the next field label. A field with a hint now gives the hint its own space at every width (was below 1200px only). The photo beside the fields on Basic / Personal Details still ends on the last field border at three fields a row.
- **Files:** `scss/base/_bootstrap-overrides.scss`, `scss/components/_application.scss`, `scss/components/_footer.scss`, `scss/base/_responsive.scss`, `css/styles.css`, `tests/scenarios/ui-polish-menus-hints.mjs` (new).
- **Tests:** `ui-polish-menus-hints.mjs` (submenu background = card surface, shadow, top edge, rail on current item; footer logo on the text baseline; no hint overlaps a label on Lead Creation, Basic Details, Identification, Employment, Personal Details): 9 combinations, 72 checks, 0 failures. `basic-info-photo.mjs` (photo lines up with the fields): 9 combinations, 189 checks, 0 failures. `sweep` + `responsive` `--devices` (16 sizes): 1008 pages, 336 checks, 0 failures. Unit suite passes. Not checked by eye: the footer alignment was verified from the DOM (logo bottom on the text line), not from a screenshot.

## 178. Notes link and modal renamed "Manage Notes"; Notes Manager table: no No column, Date first (fast path, 2026-12-23)

- **What:** the link in the Progress panel (Basic Details and every application screen, shared summary bar) and the modal title now read **Manage Notes** (AR إدارة الملاحظات, ES Gestionar notas); the toasts and export title use the same text. The notes table no longer has the serial-number column (No), and **Date** is now the first column (Date · Category · Note · Author · Processing Stage). Row data is unchanged.
- **Files:** `js/components/notes-manager.js` (column order), `js/locales.js` (`nm.title` text, `nm.col.no` removed, EN / AR / ES), `tests/scenarios/notes-manager.mjs` (no No column, Date first, link and modal title), `DEMO-SCRIPT.md`, `../0-Guide/content.js`.
- **Tests:** `notes-manager.mjs`: 9 combinations, 153 checks, 0 failures. Unit suite passes (locale key sets identical).

## 179. Customer Type hint on one line, full text in a tooltip (fast path, 2026-12-23)

- **What:** on Lead Creation the hint under Customer Type ("Joint applicants and guarantors are added in the application.") now stays on one line and ends with "…" when it does not fit. Hovering a cut hint shows the full text in a tooltip; a hint that fits shows none. The text is read at hover, so the tooltip follows the current language and column width. Reusable modifier `.los-field__helper--clip` for other one-line hints.
- **Files:** `scss/components/_fields.scss`, `css/styles.css`, `js/components/ui.js` (hover tooltip), `views/lead-creation.html`, `tests/scenarios/lead-hint-one-line.mjs` (new), `tests/scenarios/ui-polish-menus-hints.mjs`.
- **Tests:** `lead-hint-one-line.mjs` (hint one line; tooltip with the full text only when cut): 9 combinations, 18 checks, 0 failures. `lead-reinit-custtype-group.mjs --quick`: 0 failures. `ui-polish-menus-hints.mjs` (section 177) now skips `--clip` hints in its "never cut" check: 9 combinations, 72 checks, 0 failures. Unit suite passes. Not checked: touch devices have no hover, so on phones the cut hint shows no tooltip.

## 180. All field hints on one line; full text in the Notes Manager popover (fast path, 2026-12-23)

- **What:** extends §179 to every field hint (`.los-field__helper`: Lead Creation, Basic / Personal Details, Identification, Employment, Address, Living Expenses, Offer, Debt, record editors, financial grids, Notes Manager). Each hint stays on one line and ends with "…" when it does not fit. Hovering a cut hint now shows the full text in the same popover as a long note in the Notes Manager (`.los-dt-popover`: surface background, border, shadow), below the hint so it does not cover the field; a hint that fits shows nothing. The popover closes on mouse-out, scroll, language change or when a modal closes. The `--clip` modifier from §179 is gone: the rule is now on `.los-field__helper` itself.
- **Files:** `scss/components/_fields.scss`, `scss/components/_ag-grid.scss` (comment), `css/styles.css`, `js/components/ui.js` (popover replaces the §179 tooltip), `views/lead-creation.html`, `tests/scenarios/lead-hint-one-line.mjs` (now every hint on Lead Creation, Basic Details, Identification, Living Expenses, Address), `tests/scenarios/ui-polish-menus-hints.mjs` (hints one line instead of never cut).
- **Tests:** `lead-hint-one-line.mjs` (every visible hint one line; popover with the full text only when cut, on screen, gone on mouse-out; one hint narrowed so the cut case runs at every width): 9 combinations, 54 checks, 0 failures. `ui-polish-menus-hints.mjs`: 72 checks, 0 failures. `notes-manager.mjs` (shares the popover; its character counter is a hint): 153 checks, 0 failures. `basic-info-photo.mjs` (photo height assumes one hint line): 189 checks, 0 failures. `sweep` + `responsive` `--devices` (16 sizes): 1008 pages, 336 checks, 0 failures. Unit suite passes. Not checked: touch devices have no hover, so on phones a cut hint cannot be opened; keyboard focus does not open the popover (screen readers still read the full hint).

## 181. Field hint popover opens on tap on touch screens (fast path, 2026-12-23)

- **What:** follow-up to §180. Phones and tablets have no hover, so a cut field hint could not be read in full. A tap on a cut hint now opens the same popover; a second tap on it, or a tap anywhere else, closes it (scroll still closes it too). Mouse hover is unchanged. The mouse events a browser fires after a tap are ignored for 800ms, so they do not reopen or close the popover.
- **Files:** `js/components/ui.js`, `tests/scenarios/lead-hint-one-line.mjs` (tap step).
- **Tests:** `lead-hint-one-line.mjs` (adds: tap opens with the full text, second tap closes, tap elsewhere closes): 9 combinations, 63 checks, 0 failures. `notes-manager.mjs --quick` (shares the popover): 0 failures. Unit suite passes. Not checked: taps were simulated with touch pointer events in headless Edge, not on a real phone; keyboard focus still does not open the popover.

## 182. Section menu tick badge and required (*) submenu items; Cancel on lead Basic Info (fast path, 2026-12-23)

- **What:** three small changes.
  - **Completed tick (SF-35):** the tick after a completed section name in the application section menu is now a small filled green `check_circle` badge (16px) on a surface disc, so it stays visible on the blue pinned menu. It used to be a 14px plain `check`. Same on the submenu items. Demo seed: application **11238** (Pre-Disbursement) has Basic Details, Asset Details and Documentation completed until something is marked, so the ticks show without clicking Mark Completed first. `SEED_VERSION` bumped to `2026-12-23-progress`.
  - **Required sections:** the Customer submenu shows a red * after **Income** and **Employment**, as on required form labels, with a hidden "Required" for screen readers (`app.nav.required`). Driven by `required: true` on the menu entry in `LOS_APP_NAV`; which sections are required is a client overlay value (MFL: Income, Employment).
  - **Lead Basic Info Cancel:** while a lead is being created (open lead, `?lead=`), the footer has **Cancel** at the start in place of the bottom Back, and Save / Submit at the end. Cancel goes to the Lead List without saving; if a customer field was edited and not saved it first asks "Discard changes?" (Keep Editing / Discard). The top Back chevron stays. Converted or rejected leads and the `?app=` customer view keep the bottom Back.
- **Files:** `js/components/application.js`, `js/pages/section-progress.js` (seed), `js/pages/lead-data.js` (`SEED_VERSION`), `js/pages/lead-basic-info-page.js`, `views/lead-basic-info.html` (Cancel, confirm modal), `js/locales.js` (`app.nav.required`, `lbi.cancelTitle`, `lbi.cancelMsg`, `lbi.keepEditing`; EN / AR / ES), `scss/components/_section-flow.scss`, `css/styles.css`, `tests/section-progress.test.js` (seed), `tests/scenarios/nav-tick-cancel.mjs` (new).
- **Tests:** `nav-tick-cancel.mjs` (seeded ticks with the badge icon, no tick on Charges; * only on Income and Employment with the hidden text; Cancel at the start, no bottom Back, top chevron kept; Cancel unedited → Lead List; edited → dialog, Keep Editing stays, Discard leaves without saving; `?app=` keeps Back): 9 combinations, 81 checks, 0 failures. `--quick`: section-flow, lead-capture-flow, lead-basic-info-names, lead-to-app, back-chevron, lead-existing-customer, lead-reinit-custtype-group, loan-plans, stage-detail, app-pipeline, stepper-states, insurance, policy-review: 0 failures. Unit suite passes. SWEEP_RESULT Not checked: a real screen reader reading the hidden "Required" / "Completed" text.

## 183. User menu opens flush under the header (fast path, 2026-12-23)

- **What:** the user menu (avatar chip, top right) opened 8px below the header, so a strip of the page (e.g. the blue page-header line) showed between the header and the menu's blue top border. It now opens flush against the header's bottom edge.
- **Files:** `scss/components/_header.scss` (`.user-menu[data-bs-popper]` top: dropped the `+ .5rem`), `css/styles.css`.
- **Tests:** a one-off headless Edge check opened the menu and measured it after the open animation: the menu top equals the header bottom (50px) in all 9 combinations (Compact / Spacious × Light / Dark × EN / AR, and 390px). Not checked: other colour themes (position only, no colour change).

## 184. Header search bar fixed at 240px; Spotlight types the same hints and shows an Esc key (fast path, 2026-12-23)

- **What:**
  - The header search bar is now a fixed 240px on desktop (≥992px) instead of growing to 380px. On phones it is still the icon-only Kiya AI button.
  - The typing hint animates only the text. The box no longer turns to the accent colour or glows (`--hint` class kept as a state hook only).
  - Spotlight (Kiya AI popup) types the same sample searches over its empty field. The samples loop while the popup is open. They hide as soon as the user types and stop when it closes. Never with reduced motion.
  - Spotlight shows an "Esc" key in the field row (desktop). Clicking it closes the popup, as the Esc key does. Phones keep the close (X) button.
- **Files:** `scss/components/_header.scss`, `scss/components/_spotlight.scss` (`__field`, `__hint`, `__esc`), `css/styles.css`, `js/shell.js` (Spotlight markup), `js/app.js` (`Search.fieldHint` / `fieldHintSync` / `fieldHintStop`), `js/locales.js` (`spotlight.escKey` in EN / AR / ES), `tests/scenarios/header-search.mjs`.
- **Tests:** `header-search.mjs`: bar 240px and the same width while typing, no box animation, field hint is a sample and stays inside the field, Esc key shown (hidden on phones), typing hides the hint, Esc key closes the popup and stops the hint, Indigo Modern caret colour: 9 combinations, 72 checks, 0 failures. `--devices` on `header-search.mjs` and `responsive.mjs`: 0 failures. `sweep.mjs --quick`: 0 failures. Unit suite passes. Not checked: by eye in a real browser.

## 185. View Workflow link and modal next to Manage Notes (fast path, 2026-12-24)

- **What:**
  - The Progress panel (Basic Details and every application screen, shared summary bar) has a **View Workflow** link beside **Manage Notes** (AR عرض سير العمل, ES Ver flujo de trabajo). Both links sit together at the start of the panel foot and wrap on narrow screens.
  - It opens a modal: a strip with the Application Number and Customer Name, then a table of the processing-stage history, oldest first: No · Stage · Processing Stage · Status (pill) · Role · Staff · Start Time · End Time · Duration. The first row is the lead conversion (lead created → application). Each stage reached lists its processing stages (e.g. Verification Maker / Checker, the Checker step under the TL / Manager role); the current stage lists its finished steps and the open one, highlighted, with no end time and a running duration. A stage that sent the application back shows a Return row; a declined application ends on a Declined row.
  - Rows come from the stage timeline (`LOS_APP.workflowRows`, plain function). The time of a stage is shared evenly between its steps until the workflow service gives step-level history. Read-only. The modal script loads on first click.
- **Files:** `js/pages/app-data.js` (`workflowRows`), `js/components/workflow-viewer.js` (new), `js/components/application.js` (link, lazy load), `scss/components/_application.scss` (`.los-app-summary__links`, `.los-workflow`), `css/styles.css`, `js/locales.js` (`wf.*` in EN / AR / ES), `tests/workflow-rows.test.js`, `tests/scenarios/view-workflow.mjs`.
- **Tests:** `workflow-rows.test.js` (order, numbering, checker role, even split, open step, return, declined, lead date fallback, every seeded application): pass. `view-workflow.mjs` + `notes-manager.mjs`: 9 combinations, 189 checks, 0 failures. `view-workflow.mjs --devices`: 16 sizes, 0 failures. Unit suite passes. Not checked: other colour themes, by eye in a real browser.

## 186. Lead ID Number follows the ID Type's format: Aadhaar = 12 digits (fast path, 2026-12-24)

- **What:**
  - Lead Creation (new and existing lead): when an ID Type other than the tax ID is chosen, the ID Number field uses the region pack's number format from `LOS_ID` (the same rules as the Identification screen). India: **Aadhaar** drops anything that isn't a digit while you type, is limited to 12 characters, shows the numeric keypad on phones, and Search / Save show "Aadhaar must be 12 digits" (AR / ES too) until all 12 digits are entered.
  - The same pack rules now apply to CIN, GSTIN (format check) and Voter ID (capitals, max 10). Passport and Driving Licence stay free text (max 30). PAN is unchanged (tax ID rule). Changing the ID Type re-checks a number already in error.
  - No country value in the page script: the formats stay in the region pack (`id-data.js`).
- **Files:** `js/pages/id-data.js` (`digitsOnly`), `js/pages/lead-creation-page.js` (`idFormatError`, `syncIdType`, input cleaning), `js/locales.js` (`lead.err.idFormat` in EN / AR / ES), `tests/id-rules.test.js`, `tests/scenarios/lead-aadhaar-format.mjs` (new).
- **Tests:** unit suite passes. `lead-aadhaar-format.mjs` (new and existing lead): 9 combinations, 72 checks, 0 failures. `lead-capture-flow`, `lead-existing-customer`, `lead-dedupe-reveal`, `lead-reinit-custtype-group`, `lead-to-app`, `dedupe-blacklisted` `--quick`: 0 failures. Not checked: by eye in a real browser.

## 187. Compact dedupe result, grids end after the last row, footer "Powered by" centred (fast path, 2026-12-24)

- **What:**
  - Dedupe Search result banner (`.los-verdict`) is more compact: less padding top / bottom, badge 56 → 44px (icon 32 → 26px; phones 38 / 22px), headline 1.45 → 1.2rem, sub text, kicker and reason lines slightly smaller.
  - Data tables (AG Grid, auto height) no longer keep AG Grid's 150px minimum body, so the Matching records table (and every other short table) ends right after its last row. The empty state is still the component's own `.los-dt__empty`.
  - Footer: "Powered by" is vertically centred on the Kiya logo (was baseline-aligned).
- **Files:** `scss/components/_feedback.scss`, `scss/components/_ag-grid.scss`, `scss/components/_footer.scss`, `css/styles.css`, `tests/scenarios/dedupe-compact.mjs` (new).
- **Tests:** `dedupe-compact.mjs`: 9 combinations, 18 checks, 0 failures. `lead-dedupe-reveal`, `dedupe-blacklisted` `--quick`: 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. Not checked: by eye in a real browser, `--devices`.

## 188. Login: animated globe in the brand panel, no dark-mode switch (fast path, 2026-12-24)

- **What:**
  - The login brand panel shows an animated globe in place of the static banner image: a slowly turning dot sphere with a graticule, pulsing hub points and arcs that grow between them, then fade. Drawn on a `<canvas>` (no video file, no new image); decorative (`aria-hidden`). Lines and dots use the panel's text colour, arcs and hubs `--login-globe-accent`. With reduced motion it is one still frame. It sizes to the panel (max 420px, never taller than 44% of the screen) and stops drawing while the panel is hidden.
  - The brand panel stays hidden below 992px (phones and tablets show only the sign-in card); unchanged.
  - The Dark mode switch is removed from the login page. The saved theme still applies; it is changed from the header after sign-in. The form side lost the top padding that made room for the switch.
- **Files:** `js/components/globe.js` (new, `LOS.globe` / `LOS.globeMath`), `views/login.html`, `js/pages/login-page.js`, `scss/pages/_login.scss` (`.login-brand__globe`; `.login-tools` removed), `css/styles.css`, `tests/globe.test.js` (new), `tests/scenarios/login-globe.mjs` (new).
- **Tests:** `globe.test.js`: pass. `login-globe.mjs` + `login-dashboard.mjs`: 9 combinations, 54 checks, 0 failures. `login-globe.mjs --devices`: 16 sizes, 0 failures. Unit suite passes. Not checked: by eye in a real browser; the unused `assets/images/background/login-banner.png` is kept.

## 189. Footer "Powered by" smaller and on the logo's wordmark (fast path, 2026-12-24)

- **What:**
  - "Powered by" is smaller (.75 → .65rem) and now lines up with the Kiya.ai wordmark. Centring it on the whole logo (P§187) left it too high, because the wordmark sits in the lower part of the logo and the tick rises above it. The text is wrapped in `.app-footer__powered-text` and nudged down by .15em.
- **Files:** `js/shell.js` (text span), `scss/components/_footer.scss`, `css/styles.css`, `tests/scenarios/dedupe-compact.mjs` and `tests/scenarios/ui-polish-menus-hints.mjs` (footer check: text centre at 50–75% of the logo height, smaller than the footer text; replaces the older centred / baseline checks).
- **Tests:** `dedupe-compact.mjs` + `ui-polish-menus-hints.mjs`: 9 combinations, 90 checks, 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. Alignment compared in a zoomed render before choosing. Not checked: by eye in the real app, `--devices`.

## 190. Login brand panel redesigned: dark navy with a network map (fast path, 2026-12-24)

- **What:**
  - The login brand panel follows the supplied mock-up; its text is unchanged (title, description, copyright). Layout top to bottom: Kiya.ai logo, short green accent rule, large title, description, network map, then a foot with a legend (Regional hub · Connection route) and the copyright.
  - The map replaces the rotating globe from P§188: a dotted world map on an elliptical (Hammer) projection with a graticule and dotted centre axes. Nine regional hubs (Calgary, New Jersey, London, Dubai, Mumbai, Singapore, Sydney, Cape Town, São Paulo) have labels and pulse. Six bright routes and three faint ones bow between them, each with a light that travels along it. The map fills the space left in the panel. Reduced motion shows one still frame. The panel is still hidden below 992px.
  - Land comes from Natural Earth 1:110m (public domain, world-atlas), stored in the script as a 2° bit mask, so there is no download at run time.
  - The panel is fixed dark navy in light and dark mode. Its colours are in `_login.scss` (`$login-*`).
  - New text in EN / AR / ES: `login.legendHub`, `login.legendRoute`, `login.city.*` (9 hubs).
- **Files:** `js/components/network-map.js` (new, `LOS.networkMap` / `LOS.networkMapMath`; replaces `js/components/globe.js`), `views/login.html`, `js/pages/login-page.js` (`MAP_HUBS`), `scss/pages/_login.scss`, `css/styles.css`, `js/locales.js`, `tests/network-map.test.js` and `tests/scenarios/login-map.mjs` (new; replace `globe.test.js` / `login-globe.mjs`).
- **Tests:** `network-map.test.js` (projection, land mask, fit, routes): pass. `login-map.mjs` + `login-dashboard.mjs`: 9 combinations, 54 checks, 0 failures. `login-map.mjs --devices`: 16 sizes, 0 failures. Unit suite passes. Compared with the mock-up in headless renders at 1728×1117 and 1024×768. Not checked: AR labels by eye.

## 191. Screen tests run on macOS; supporting folders restored (tooling, 2026-12-28)

- **What:**
  - `tests/screens.mjs` now also finds Chrome on Windows, and Edge, Chrome or Brave on macOS (it only knew Edge on Windows). It waits up to 30 s for the browser to start (was 10 s). Safari cannot be used: it has no DevTools protocol.
  - `docs/`, `requirments/`, `mocks/`, `tests/`, `tools/` and `README.md` restored from the P§187 copy. `.gitignore` added; the downloaded libraries in `tests/.cdn-cache/` and the old `test/` copy of the app are no longer tracked.
- **Files:** `tests/screens.mjs`, `.gitignore`.
- **Tests:** unit suite passes. All 73 scenarios `--quick` in Brave: 22 failures in 11 scenarios (`dash-analytics`, `dash-sections`, `dash-card-collapse`, `dash-worklist-rows`, `dash-ag-charts`, `dash-rearrange`, `emi-breakdown-chart`, `verdict-user-menu`, `ag-grid`, `loan-details`, `ui-polish-menus-hints`). The same 11 give identical results on the P§187 code; not yet investigated. Not checked: the full matrix, `--devices`, Windows.
- **Still missing:** `tests/network-map.test.js`, `tests/scenarios/login-map.mjs` (P§190), the P§189 version of `ui-polish-menus-hints.mjs`, and `../0-Guide/`, so the guide was not rebuilt.

## 192. Lead Creation form, OTP verification and Lead Conversion page (SF-138, SF-139, SF-140, 2026-12-28)

- **What:**
  - **Lead Creation** follows the supplied screen: Basic Details and More Details (Optional), with separate first, middle and last names (Company Name for Corporate / Group). Footer: Reset, Save, Convert. Convert saves the lead and opens Lead Conversion.
  - **Lead Conversion** (new page, replaces Lead Basic Info): lead summary, customer details, product and loan, and customer search results from LMS, core banking, leads and applications. Submit creates the application and opens the Inbox; it is stopped for a blacklisted customer, an open lead or an application for the same product.
  - **OTP:** mobile and ID are verified in a popup opened from under the field. A verified field is locked, with a green tick and a Verified tag, and stays so after a reload. Demo code 123456; nothing is sent.
  - **Lead List:** Convert opens Lead Conversion for one selected lead. The bulk convert popup is removed.
  - **Removed with the Basic Info page:** the read-only customer view (`?app=`) and the Employment Details panel for populated customers.
  - **Also fixed:** in Arabic, the arrow of every searchable select sat on top of its text. A lead saved without a lead type or source showed a raw key or a wrong value in lists.
  - Demo data: customer CIF 00125 (Richard Miles) in LMS and core banking; `SEED_VERSION` raised.
- **Files:** `views/lead-conversion.html`, `js/pages/lead-conversion-page.js`, `js/pages/lead-form.js` (rules shared by both pages), `js/components/otp-verify.js` (new); `views/lead-creation.html`, `views/lead-list.html`, `js/pages/lead-creation-page.js`, `lead-list-page.js`, `rejected-lead-list-page.js`, `lead-data.js`, `id-data.js`, `app-data.js`, `inbox-page.js`, `basic-info-page.js`, `personal-info-detail-page.js`, `credit-score-page.js`, `js/locales.js`, `scss/components/_fields.scss`, `_select-search.scss`, `scss/base/_responsive.scss`, `css/styles.css`. Removed: `views/lead-basic-info.html`, `js/pages/lead-basic-info-page.js` and five scenarios for the old flow (`lead-to-app`, `lead-basic-info-names`, `lead-existing-customer`, `lead-dedupe-reveal`, `lead-no-emi-optional`).
- **Tests:** unit suite passes (new: `otp-rules.test.js`). `lead-conversion.mjs` (new), 9 combinations: 171 checks, 0 failures. Both lead pages on 16 device sizes: 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures. All other scenarios `--quick`: 17 failures in 10 scenarios (`ag-grid`, `dash-ag-charts`, `dash-analytics`, `dash-card-collapse`, `dash-rearrange`, `dash-sections`, `dash-worklist-rows`, `emi-breakdown-chart`, `loan-details`, `verdict-user-menu`), the ones already failing in P§191; not investigated. Not checked: Safari, `responsive.mjs`.
- **Docs:** `docs/screen-inventory.md` was edited by hand and the Project Guide was not updated, because `../0-Guide/` is missing.
- `tests/network-map.test.js`, `tests/scenarios/login-map.mjs` and the P§189 `ui-polish-menus-hints.mjs`, listed as missing in P§191, are restored.

## 193. Lead Creation: Customer Category in Basic Details, "Proceed to Conversion" (fast path, 2026-12-28)

- **What:** Customer Category moves from More Details to the first field of Basic Details and is mandatory; Individual stays preselected. The Convert button on Lead Creation reads **Proceed to Conversion** (EN / AR / ES). The Lead List button is still Convert. On phones the last visible footer button spans the row even when hidden buttons follow it.
- **Files:** `views/lead-creation.html`, `js/locales.js` (`lead.proceedConversion`), `js/pages/lead-creation-page.js` (comments), `scss/base/_responsive.scss`, `css/styles.css`, `tests/scenarios/lead-conversion.mjs`.
- **Tests:** unit suite passes. `lead-conversion.mjs`: 9 combinations, 171 checks, 0 failures. `sweep.mjs --quick`: 50 pages, 0 failures; `--devices`: 16 sizes, 0 failures. Six other lead scenarios `--quick`: 0 failures. Not checked: Safari.

## 194. Lead Conversion: Dedupe Check, Submit locked until ready (SF-141, 2026-12-28)

- **What:**
  - Layout follows the supplied screen, with Middle Name kept: Application Type is a dropdown, Surname comes before First Name, Scheme stays optional (on request; the screen shows a *), and "Verified" / "Not verified" are tags with a Verify button.
  - **Dedupe Check** (footer) runs the customer search. Search Again and the search on page load are removed. Submit is disabled, with a hint, until the numbers are verified and the check is done. Changing mobile, email or ID clears the result.
  - ID Type starts on Aadhaar for an individual without an ID; an ID type without a number counts as no ID.
  - The result banner shows only for a hard alert, a rejected lead or no match. Every row has View Details; View Exposure is inside it for LMS customers. The LMS customer is preselected.
  - Demo data: application 11207 (Richard Miles, MSME loan, Verification), so the search also finds LOS. It adds one row to the Inbox and the Dashboard figures. `SEED_VERSION` raised.
- **Files:** `views/lead-conversion.html`, `js/pages/lead-conversion-page.js`, `lead-form.js`, `lead-data.js`, `id-data.js`, `js/locales.js`, `scss/components/_fields.scss`, `css/styles.css`, `tests/lead-convert-rules.test.js` (new), `tests/otp-rules.test.js`, scenarios `lead-conversion`, `lead-reinit-custtype-group`, `dedupe-blacklisted`, `dedupe-compact`, `verdict-user-menu`.
- **Tests:** unit suite passes. `lead-conversion.mjs`: 9 combinations, 189 checks, 0 failures; `lead-reinit-custtype-group`, `dedupe-blacklisted`, `dedupe-compact`: 9 combinations, 0 failures. Lead Conversion on 16 device sizes and `sweep.mjs --quick` (50 pages): 0 failures. All other scenarios `--quick`: the same 17 failures in the same 10 scenarios as P§192. Not checked: Safari.

## 195. Lead Conversion: compact verification row (fast path, 2026-12-28)

- **What:** "Verified" / "Not verified" are smaller tags and Verify is a small link again (was a button). They fit in the normal space between two field rows, so the rows no longer move apart.
- **Files:** `scss/components/_fields.scss`, `scss/base/_responsive.scss`, `css/styles.css`, `js/pages/lead-conversion-page.js`, `tests/scenarios/lead-conversion.mjs` (checks the row spacing and that nothing touches the next label).
- **Tests:** `lead-conversion.mjs`: 9 combinations, 189 checks, 0 failures. Lead Conversion on 16 device sizes: 0 failures. Not checked: Safari.

## 196. Lead Conversion: Dedupe Check result as a banner again (fast path, 2026-12-28)

- **What:** the result of Dedupe Check shows on the page as the large verdict banner used before (green No duplicates found, blue Existing records found, red Hard alert raised, each with its reasons), above Customer Search Results, for every result. It replaces the toast. The page scrolls to it. With no match the empty results panel is hidden. Replaces the P§194 rule that hid the banner on a plain match.
- **Files:** `views/lead-conversion.html`, `js/pages/lead-conversion-page.js`, `js/locales.js` (`lcv.found` removed), `tests/scenarios/lead-conversion.mjs`.
- **Tests:** unit suite passes. `lead-conversion`, `lead-reinit-custtype-group`, `dedupe-blacklisted`, `dedupe-compact`: 9 combinations, 0 failures. `verdict-user-menu`: only the known user-menu position failure. Lead Conversion on 16 device sizes: 0 failures. Not checked: Safari.

## 197. Lead Conversion: Dedupe Check only after verification (SF-141, 2026-12-28)

- **What:** Dedupe Check runs only when the mobile and the ID number are both verified. The button is always enabled: when something is missing, a toast and the fields say "Verify the mobile number to proceed", "Verify the ID number to proceed" or both. ID Type and ID Number are therefore required on Lead Conversion (OQ-138 closed). Save still works without an ID. Also fixed: on a phone field in error, the error icon no longer covers the country code, and in Arabic it no longer covers the digits (phone, email and number fields on every page).
- **Files:** `scss/components/_fields.scss`, `css/styles.css`, `views/lead-conversion.html`, `js/pages/lead-conversion-page.js`, `js/pages/lead-data.js` (`readyToCheck`), `js/locales.js` (`lcv.verifyMobile`, `lcv.verifyId`, `lcv.verifyBoth`; `lcv.verifyFirst` removed), `tests/lead-convert-rules.test.js`, `tests/scenarios/lead-conversion.mjs`.
- **Tests:** unit suite passes. `lead-conversion` (216 checks), `lead-reinit-custtype-group`, `dedupe-blacklisted`, `dedupe-compact`: 9 combinations, 0 failures. Lead Conversion on 16 device sizes and `sweep.mjs --quick`: 0 failures. Not checked: Safari.

## Open items

Moved to [`docs/gaps.md`](docs/gaps.md) §7 (2026-11-27): features SF-01…03, questions OQ-01…24, and other actions. Completed items that were struck through here (Inbox / Customer 360 screens, Group Exposure, Link Analysis, later stage screens, Basic Details demo data, light / dark / RTL check) are recorded in sections 22–26 and were not carried over.
