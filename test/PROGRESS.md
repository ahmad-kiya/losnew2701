# LOS 2026 – UI Progress

Changes to the HTML/SCSS prototype. Every SCSS change is also hand-applied to the compiled `css/styles.css` (no Sass compiler in this folder); recompiling `scss/main.scss` should produce the same result.

Last updated: 2026-11-18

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

---

## Open items

- [ ] Confirm the Back target for Basic Details (currently `dashboard.html`).
- [ ] Decide whether to add the Back / Save actions to the other application pages (Customer, Asset Details, …).
- [ ] Optional: tighten horizontal field spacing (`gx-4` → `gx-3`).
- [ ] Check all changes in the browser (light, dark and RTL).
