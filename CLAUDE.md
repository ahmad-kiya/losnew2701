# LOS 2026 – HTML prototype

Clickable prototype of a **multi-region, multilingual Loan Origination product** (Retail + Corporate). The client BRD (MFL, Fiji) is the first client's requirements, not the product definition: see `docs/product-model.md` and the product decisions D1–D15 in `docs/gaps.md` §6a. Static files only: open `views/login.html` in Edge or Chrome. There is no server and no build step.

## Stack and conventions

- **Pages:** `views/*.html`. Each page has its own script in `js/pages/<page>-page.js`.
- **Shared JS:** `js/app.js`, `js/shell.js`, `js/menu.js`, `js/prefs-boot.js`, and `js/components/*`. Shared code goes on the `LOS.*` namespace.
- **Libraries:** jQuery 4, Bootstrap 5.3, Google Material Symbols Rounded (icons, subset font from `js/icons.js`), Chart.js 4 (`js/components/charts.js`), AG Charts Community 11 (`js/components/ag-charts.js`, Dashboard only) and AG Grid Community 33 (behind the `losDatatable` component), all loaded from a CDN.
- **Styles:** source is `scss/` (`main.scss` → abstracts / base / components / layout / pages).
  - There is no Sass compiler here. Every SCSS change must also be applied by hand to `css/styles.css`, so that recompiling would give the same result.
- **Demo data:**
  - `js/pages/lead-data.js` (`LOS_LEAD`) and `js/pages/app-data.js` (`LOS_APP`, workflow), stored in sessionStorage.
  - Bump `SEED_VERSION` whenever the seed data changes.
- **Text:** every user-visible string is a key in `js/locales.js` for EN, AR and ES.
  - The three key sets must stay identical.
  - AR is RTL.
  - Master data has a description per language, falling back to the default language. Codes never change with language.
- **Product layers** (`docs/product-model.md`):
  - **Core:** generic, configurable features. Never hard-code a country or client value in a page script.
  - **Region pack:** country rules and data (currency, locale formats, ID types, name and address formats, credit bureau, affordability limits, holidays). Demo packs: India (active, replaced Fiji on 2026-12-18), UAE, Spain / LatAm. The active pack and all number / date / time formats come from `js/region.js` (`LOS_REGION`); page scripts format through it, never with a hard-coded locale.
  - **Client overlay:** one lender's products, approval levels, letters and wording. MFL is the first.
  - Where the BRD is silent or unclear, use the standard default in gaps §6a; the client's answer changes only its overlay.
- **Glossary layer:** core text uses neutral terms (Instalment, Down Payment, Loan Amount). A client overlay overrides a term per language (MFL: Repayment, Deposit, Net Amount Financed) without changing the core keys.
- **User preferences:**
  - Density: `compact | comfortable | spacious`.
  - Light / dark.
  - Colour themes: Classic Blue · Ledger Green · Indigo Modern.
  - Language: EN / AR / ES.
- **Icons:** only Material Symbols Rounded, through `<span class="los-icon" data-icon="name" aria-hidden="true">` or `LOS.icon(name, opts)` (`js/icons.js`, `scss/components/_icons.scss`). Size with the `--los-icon-*` scale, colour with `currentColor` or a tone. A new glyph name goes in `NAMES` in `js/icons.js` (`tests/icons.test.js` checks it). No new PNG / SVG icon files.
- **Reuse before you add:** build from the existing components (`.los-icon`, `.los-card`, `.los-panel--tinted`, `.los-field`, lookup, searchable select, dual list, datatable (AG Grid), worklist, modals). Add new SCSS only when nothing existing fits.
- **Page actions:** top Back is a chevron link on the left, directly before the breadcrumb (`.page-header__crumbs` > `.page-header__back`); write both in the page card's header, where they stay (the title row above shows only the page name and Quick launch); never put a Back button in the right-hand page-header actions. Top Save / Submit are icon-only (tooltip + `aria-label`). The bottom Back / Save keep their text.
- **Screens not built yet:** keep them visible and mark them `data-los-soon`. Never leave a dead link.

## Documents

| File | Purpose |
|---|---|
| `requirments/` | All client requirements (BRD, field specs, any new requirement files). **Read-only.** |
| `docs/gaps.md` | The only list of gaps, features (SF-xx), open questions (OQ-xx) and product decisions (Dxx, §6a). Register in §7. |
| `docs/product-model.md` | Product layers (core, region pack, client overlay), configuration model, region packs, glossary, main entities and statuses, build phases P0–P10. |
| `docs/screen-inventory.md` | Every prototype view and "Soon" entry with its status. **Generated** by `tools/build-guide.js`; don't edit by hand. BRD screen mapping is still to be added at baseline. |
| `PROGRESS.md` | Changelog of what was built, one numbered section per change. Refers to SF / OQ IDs; does not keep its own open-item list. |
| `DEMO-SCRIPT.md` | Stakeholder walkthrough. Update it when a change affects the demo flow. |
| `../0-Guide/` | Project Guide (team only), outside this folder. Open `0-Guide/index.html`. `data.js` is generated by `node tools/build-guide.js`; `content.js` is hand-written (roles, journey, feature catalogue, screen descriptions). |

IDs: **SF-xx** = scope feature (something to build or change). **OQ-xx** = open question for the client / BRD owner. **Dxx** = product decision (standard default). Numbers are never reused.

## Development process

0. **Baseline** (once, then one BRD module at a time): compare the BRD with the prototype. The user chooses what to take. Create or update the gaps doc, product model, screen inventory and PROGRESS.md.
1. **Receive:** a requirement arrives as text in chat, or as a file in `requirments/` (read-only).
2. **Compare** (in chat only, don't write files yet). Sort into **Already built / Worth taking / Leave behind**. Tag each item with:
   - BRD § reference
   - Layer: core | region pack | client overlay
   - Retail | Corporate | Both
   - UX impact (theme, density, layout, RTL)
   - Size S / M / L
3. **Choose:** the user picks. Do not proceed without that choice.
4. **Record:** add SF-xx / OQ-xx rows (with build-order step) to `docs/gaps.md` §7. Assumptions made to keep building become OQ-xx rows with "Built as now".
5. **Plan:** a plan in chat. The user approves it before any code changes.
6. **Build:** code + tests, then report.
   - **Tests:**
     - Unit checks for calculation and policy logic (EMI, DBR / LTV, scores, limits, workflow rules). Keep that logic in plain functions, not inside DOM code.
     - Screen checks in headless Edge: no JS errors, raw locale keys, `undefined` / `NaN`, or sideways scroll at 390px.
   - **How to test (keep token use low):**
     - **Unit:** Node's built-in runner (Node 24, nothing to install). Tests go in `tests/*.test.js`.
       - Run with `node --test --test-reporter=dot "tests/**/*.test.js"`. Node 24 needs the pattern; a bare folder name fails.
       - A passing run prints only dots. Read details only when something fails.
       - Browser scripts are loaded unchanged with `load([...files])` from `tests/helpers/browser.js` (in-memory sessionStorage), e.g. `load(["js/pages/lead-data.js"]).LOS_LEAD`.
       - New calculation or policy code: plain functions with no DOM access, so they can be loaded this way.
     - **Screens:** `node tests/screens.mjs tests/scenarios/<name>.mjs [--quick]`.
       - It runs headless Edge across the check matrix below; `--quick` runs Compact · Light · EN only.
       - Generic checks on every page: JS errors, raw locale keys, `undefined` / `NaN`, sideways scroll, preferences applied.
       - Output: one line per failure plus a `N pages, N checks, N combinations, N failures` summary.
       - Add one scenario file per build (`go` / `do` / `wait` / `expect` steps; see the header of `screens.mjs`).
       - `tests/scenarios/sweep.mjs` loads every page; run it before a demo.
       - `--devices` runs 16 phone / tablet / laptop / large sizes (portrait and landscape) with layout checks instead of the matrix below; use it with `sweep.mjs` and `responsive.mjs` after a layout change. Cross-component width rules live in `scss/base/_responsive.scss`.
       - Don't screenshot unless a layout question can't be settled from the DOM.
     - Run only the tests for the area that changed, and the full suite at the end of a build.
   - **Check matrix:**
     - Compact and Spacious
     - Light and Dark
     - EN and AR (RTL)
     - One other colour theme on a spot check
   - **Report:** what changed, what was tested and its result, and anything not checked.
7. **Sync:**
   - Mark the SF done in §7.
   - Update the product model and screen inventory if they changed.
   - Add a PROGRESS.md section and a history line in gaps §8.
   - Update DEMO-SCRIPT.md if the demo flow changed.
   - **Project Guide:** update `../0-Guide/content.js` if roles, the customer journey, a feature's status or a screen changed (new view → add a `screens` entry). Then run `node tools/build-guide.js` last, after PROGRESS.md and gaps.md are updated. It must print no warnings.

**Fast path:** small visual tweaks (about an hour, no data-model or workflow change) can skip steps 4–5. Go Compare → user OK → Build → Sync. The tweak still gets a PROGRESS.md entry.

## Version control

- The folder is a git repository (working branch `Agatsya-UI`). Commit or push only when the user asks.
