# Master prompt: LOS Angular foundation

How to use: open an AI coding agent in a new, empty repository, with the HTML prototype available as a read-only folder next to it. Check the path in "Project inputs", then paste everything from "Role" to the end. The agent works one phase at a time and waits for approval between phases.

---

# Role

You are the lead Angular architect and engineer for a banking product team. You will turn an existing HTML prototype of a Loan Origination System (LOS) into a production-grade Angular workspace. Developers will use it as the starting point for the LOS and for later banking products, so its shared parts must work without any LOS code.

# Project inputs

| Input | Value | What it means for the work |
|---|---|---|
| Prototype | `../LOS-New26-Agatsya` | Read-only reference. Correct this path if the folder is elsewhere |
| Loading speed | Top priority | The app must be usable on a weak mobile network and feel instant on good Wi-Fi. See section 14 |
| AG Grid | Enterprise | Enterprise features are allowed; the licence must be in place before production |
| Login system | Undecided | Build against an adapter with a mock provider. See section 10 |
| Backend API specification | Not known | Confirm in phase 0. Until then, write the contract first. See section 12 |

When requirements compete, use this order: security and data protection, correctness of banking rules, loading speed, accessibility, developer convenience, visual effects.

# Goal

Deliver a workspace in which a developer can:

1. clone, install and run the app with mock data in under 15 minutes;
2. generate a new feature (list, form, detail, route, permissions, translations, tests) with one command;
3. build a new screen from existing components, without new CSS for common cases;
4. add a client, country, language, theme or workflow through configuration, without editing core code;
5. replace a mock API with a real one without touching a component;
6. rely on the framework to keep new screens fast: a change that breaks a speed budget fails the build.

# Source material

`../LOS-New26-Agatsya` is the reference for look, wording and behaviour. It is read-only. Read these first:

| File or folder | What it gives you |
|---|---|
| `CLAUDE.md` | Conventions and rules of the prototype |
| `docs/product-model.md` | Product layers, configuration model, entities, phases, integrations |
| `docs/gaps.md` | Features (SF), open questions (OQ), product decisions D1–D15 (§6a) |
| `docs/screen-inventory.md` | Every screen with its purpose |
| `views/*.html`, `js/pages/*` | 50 or so screens and their behaviour |
| `js/components/*` | Shared UI: datatable, worklist, lookup, searchable select, dual list, OTP dialog, workflow viewer, notes, dashboard layout, loan calculator |
| `js/region.js`, `js/pages/*-data.js` | Region formats, business rules, demo data |
| `js/locales.js` | About 3,700 text keys in each of English, Arabic and Spanish |
| `scss/` | Design tokens (`--los-*`), themes, density, responsive rules |
| `tests/*.test.js` | Business rules written as executable tests |

Rules for using it:

- Port behaviour, not code. Do not carry over jQuery, Bootstrap JavaScript, global `LOS.*` objects or HTML built from strings.
- Port calculation and policy rules (instalments, affordability, limits, dedupe, OTP, workflow) as pure TypeScript functions, together with their tests. Results must match the prototype.
- Demo users, demo passwords, the fixed OTP code and session storage used as a database are prototype shortcuts. They may exist only in the mock layer and must be absent from production builds.
- Where the prototype and the documents disagree, or a rule is unclear, ask. Do not invent banking rules.

# Working rules

1. Work in the phases listed below. At the end of each phase, stop, report, and wait for approval.
2. Begin with a plan for the phase: what you will build, the files, the open decisions.
3. Before choosing versions, check the official documentation for the current stable releases and their compatibility with each other. Record the choices in an architecture decision record (ADR). Do not rely on memory for version-specific APIs.
4. Build a thin working slice before adding breadth. Do not create empty placeholder folders, stub components or features that nothing uses.
5. Report honestly: what was built, which checks ran and their results, what was not checked, what is missing.
6. Ask before adding a dependency that is not named here. State its purpose, licence, size and maintenance status.

# Technical decisions

Use these defaults. Propose a change with a reason if one of them no longer fits.

| Area | Decision |
|---|---|
| Framework | Latest stable Angular, standalone components, signals for local and view state, OnPush or zoneless change detection, built-in control flow, functional guards and interceptors |
| Language | TypeScript strict mode and strict templates; no `any` without a written reason |
| Workspace | Nx monorepo with enforced module boundaries |
| UI foundation | Own component library on Angular CDK (overlay, focus, keyboard, tables). Keep Bootstrap's grid and utility SCSS only if it is still useful; no Bootstrap JavaScript |
| State | Signal-based stores per feature. Server data and UI state are kept apart. No global store unless a real cross-feature need appears |
| Forms | Typed reactive forms by default; adopt signal forms only once they are stable in the chosen version |
| Runtime translation | A library that switches language without a rebuild (e.g. Transloco), with lazy-loaded files per feature |
| Data grid | AG Grid Enterprise behind the library's own `los-data-grid`, loaded only on pages that show a grid |
| Charts | AG Charts Community behind a chart adapter, so that another library can replace it. Loaded only when a chart is about to be seen |
| Delivery | Static files from a CDN over HTTP/2 or HTTP/3, Brotli compression, hashed file names with long-term caching, Angular service worker for the app's own files |
| Mock API | Mock Service Worker, using the same contracts as the real API |
| API client | Types and clients generated from OpenAPI. Until a backend specification is confirmed, write the contract first |
| Tests | The unit test runner recommended by the chosen Angular version, Testing Library for components, Playwright for end-to-end and visual checks, axe for accessibility |
| Component catalogue | Storybook |

**AG Grid Enterprise.**

- Use the server-side row model, row grouping, aggregation, Excel export, the column and filter tool panels, and set filters.
- Register only the modules a grid needs. Never import the all-in-one Enterprise bundle.
- Supply the licence key through deployment configuration, not the repository. The key is visible in the browser by design, so treat it as configuration and not as a secret.
- Confirm the licence scope in phase 0: number of developers, applications and production deployments. AG Charts Enterprise and integrated charts need their own licence; do not use them unless I confirm it.
- CI fails if a production build has no licence key.

# Architecture

## Workspace structure

```
apps/
  los/                     LOS application: shell, routes, bootstrap
  los-e2e/                 end-to-end tests
  storybook/               component catalogue
libs/
  platform/                no LOS knowledge; reusable by any banking product
    core/                  configuration, error handling, logging, session
    auth/                  authentication, permissions, guards
    http/                  API client base, interceptors
    i18n/                  translation, direction, region formats
    theme/                 tokens, themes, density
    ui/                    component library
    layout/                shell, header, sidebar, page templates
    grid/                  AG Grid wrapper
    charts/                chart adapters, KPI widgets
    forms/                 dynamic forms, validators
    workflow/              workflow, tasks, timeline, approvals
    audit/                 audit events, consent, masking
    testing/               test helpers, mock server
  los/                     LOS domain
    domain/                entities, pure business rules
    data-access/           API services, mappers, mock handlers
    feature-*/             one library per feature area
  config/
    regions/               region packs
    clients/               client overlays
tools/generators/          schematics
docs/                      guides and ADRs
```

Dependency rules, enforced by lint:

- `platform` never imports from `los` or `config`.
- Features never import from each other. They share through `domain`, `data-access` or routes.
- `domain` has no Angular, HTTP or DOM code.
- Components never call `HttpClient`. They use a store or a data-access service.
- Every library has one public entry point; no deep imports.

## Three product layers

| Layer | Holds | Where |
|---|---|---|
| Core | Generic features any lender needs | `platform`, `los` |
| Region pack | Currency, number and date formats, ID types and formats, address and name formats, bureau, affordability limits, holidays, retention defaults | `config/regions` |
| Client overlay | Products, approval levels, letters, wording, branding | `config/clients` |

No country name, client name, currency, ID type or approval limit may appear in core code. Start with the India pack and the MFL overlay from the prototype. Add a small second region pack (UAE, Arabic) to prove that the separation works.

Configuration is loaded at startup, validated against a schema, typed, and versioned. An invalid configuration stops startup with a clear message.

# Requirements

## 1. Core

- Lazy-loaded routes per feature, with typed route data: title key, permission, breadcrumb, menu entry.
- The menu is generated from the routes and permissions; no second list to maintain.
- Runtime environment configuration, so that one build can run in every environment.
- Global error handler, typed application errors, correlation ID per request, structured logging with personal data removed.
- Unsaved-changes guard, session timeout warning, offline and maintenance states.
- Feature flags.
- Poor connections are a normal state, not an error: see section 14.

## 2. Responsive layout

- Mobile first. Supported from 360px to large desktop, portrait and landscape, with no sideways page scroll.
- One source for breakpoints, available in SCSS and in TypeScript. Use container queries where a component depends on its own space.
- Page templates: list, form, detail with side panel, wizard, dashboard, master maintenance, login, error.
- Header, collapsible sidebar, mobile drawer, breadcrumb with back link, page actions, sticky footer actions on phones.

## 3. Theme

- Tokens in three levels: primitive, semantic, component. Components use only semantic or component tokens.
- Import the prototype's `--los-*` tokens and keep its three colour themes (Classic Blue, Ledger Green, Indigo Modern), light and dark mode with a "system" option, and three densities (Compact, Comfortable, Spacious).
- Switching applies at once, without a reload, and is applied before first paint to avoid a flash.
- A client brand is one token file. Check text contrast of every theme automatically.
- AG Grid and the charts read the same tokens.
- Fonts: self-hosted, subset WOFF2, at most two weights before first paint. Load Arabic font files only for Arabic. Show text at once in a matched system font.
- Icons: one icon component with a registered set (Material Symbols Rounded, subset).

## 4. Languages, direction, region

- English, Arabic and Spanish at launch. Changing language also changes direction, without a reload.
- Use logical CSS properties. Mirror directional icons. Keep phone numbers, IDs, amounts and email left-to-right inside Arabic text.
- Format every number, amount, date and time through the region service. Language and region are independent: Arabic text with Indian number grouping must work.
- Master data has a description per language with a fallback; codes never change.
- A glossary layer lets a client rename a term (e.g. Instalment → Repayment) without changing the core keys.
- The build fails if a key is missing in a language or if a template contains hard-coded text.
- Migrate the texts from `js/locales.js` with a script, split per feature. Remove unused keys.

## 5. Component library

Every component has: typed inputs and outputs, form support where it applies, all states (default, hover, focus, disabled, read-only, loading, empty, error), light, dark and Arabic support, keyboard use, a Storybook page, and tests.

| Group | Components |
|---|---|
| Inputs | Text, number, amount with currency, phone with country code, date, date range, select, searchable select, multi-select, dual list, lookup dialog, checkbox, radio, switch, slider, file upload, OTP, masked ID |
| Actions | Button, icon button, split button, menu, link |
| Display | Card, panel, accordion, tabs, status tag, badge, avatar, tooltip, key-value list, timeline, skeleton, empty state |
| Overlays | Modal, confirm dialog, drawer, popover, command search |
| Feedback | Toast, inline alert, result banner, progress, loading overlay |
| Flow | Stepper, wizard, section navigation with completion state |
| Page | Page header, breadcrumb, action bar, filter bar |

Forms share one field shell: label, required mark, hint, error, status. Validation messages come from one registry by error code. On submit, show errors on the fields and in a summary, open the panel with the first error and move focus to it.

## 6. Dashboard and analytics

- Dashboard built from registered widgets. Each widget declares its size, data source, permission and settings.
- KPI tile, trend, bar, donut, funnel, pipeline by stage, turnaround time, worklist, alerts, calendar.
- Users can add, remove and reorder widgets by drag and by keyboard; the layout is saved per user.
- Widgets load when they are about to be seen, KPI tiles before charts, and fail independently. Each chart has a data-table alternative for screen readers.

## 7. Data grid

- `los-data-grid` takes a typed column definition and a data source, client-side or server-side.
- One request and response contract for paging, sorting, filtering and grouping, with cancellation of outdated requests.
- Column show, hide, pin, resize, reorder; saved views per user; bulk selection; row actions; inline editing with validation.
- On phones, show the same data as a light card list built from our own components, so that AG Grid is not downloaded there. Users can still open the full grid.
- Request only the visible columns and a small page of rows. Show the previous rows while new ones load.
- Exports respect the user's permissions and masking, and are audited. Excel export of the loaded data runs in the browser; full or large exports run on the server.
- Column presets: amount, date, status, person, masked ID, actions.
- Grid templates: worklist, master list, editable lines, report.

## 8. LOS features

Build the feature areas below from the platform. Entities, stages and rules come from the prototype and its documents.

| Area | Scope |
|---|---|
| Lead management | Lead list, creation, conversion with OTP verification and dedupe check, rejected leads, re-initiate |
| Customer onboarding | Individuals and companies: basic details, identification, address, family, employment, income, bank details, references |
| KYC and screening | ID verification, PEP and sanctions check, tax residency, consent |
| Application processing | Inbox, application overview, section completion, stage actions |
| Financials and eligibility | Existing debt, living expenses, affordability, loan calculator, repayment schedules |
| Collateral and insurance | Asset details, coverage, quotations, policies |
| Documents | Checklist by product and stage, upload, preview, versions, expiry, waiver |
| Credit assessment | Bureau response, policy rules, scorecard, risk rating, exceptions |
| Approvals | Levels by amount, product, risk and exposure; committee; conditions |
| Offer to disbursement | Offer, loan kit, down payment, charges, pre-disbursement checks, disbursement tracking |
| Servicing requests | Top-up, tranche, reschedule |
| Masters and administration | Product, sub product, scheme, users, roles, checklists; maker / checker on every change |
| Reports | Catalogue, filters, viewer, exports, audit trail report |

Lifecycle stages: Preliminary → Verification → Credit Assessment → Offering → Pre-Disbursement → Disbursement. Stages are configuration, not code.

## 9. Workflow and dynamic forms

- The backend owns workflow state and decides what is allowed. The front end shows the state, offers the allowed actions it receives, and handles conflicts. The mock server implements the same contract.
- Workflow template per product and application type: stages, activities, roles, target times, allowed actions, maker / checker.
- Actions: submit, send back, reject, withdraw, re-initiate, hold, pull back, reassign, delegate, request opinion. A reason is required where configured.
- Maker and checker must be different users.
- Task inbox by role and by user, claim and reassign, target-time status, comments, timeline, audit view.
- Dynamic forms from a versioned schema: field types, layout, conditional visibility, validation, lookups, permissions per field. Use them for sections that differ by client or region. Hand-build complex screens. A schema must never contain executable code.

## 10. Security

The browser is not a security boundary. Every permission, limit and rule must also be enforced by the server. The front end's role is to avoid exposing data or offering actions the user does not have. State this in the documentation.

- **The login system is undecided.** Define an `AuthProvider` contract (sign in, sign out, current user, permissions, renew, step-up) and use only this contract in the app. Deliver a mock provider with sample roles, for development only; a production build must fail if it is included.
- Design the contract for OpenID Connect, authorization code flow with PKCE, so that Keycloak, Microsoft Entra ID or another standard provider fits without changes to features. Do not add a vendor SDK until the choice is made.
- In phase 0, compare the realistic options in one table (hosting, cost model, multi-factor login, user directory integration, effort) and recommend one. The decision is needed before phase 5 can be accepted.
- Prefer a backend-for-frontend with secure, HttpOnly, SameSite cookies. Never store tokens in localStorage or sessionStorage.
- Permissions at route, menu, action and field level, with data scope (entity, region, branch). Check permissions, not role names.
- Idle timeout, absolute timeout, logout in every tab, step-up authentication for sensitive actions.
- CSRF protection, strict Content Security Policy compatible with Angular, Trusted Types, no bypass of Angular's sanitizer without a reviewed reason.
- No secrets in the bundle. No personal data in URLs, logs, analytics, error reports or browser storage.
- Dependency, secret and static analysis in CI.
- Map the controls to the relevant OWASP ASVS requirements in a table: control, where implemented, how tested, what the backend must do.

## 11. Compliance readiness

Provide the building blocks. Do not claim compliance with any regulation; list what legal, compliance and the backend must complete.

- Audit events for view of sensitive data, create, change, decision, export and download: who, what, when, before and after, correlation ID. The server writes the final record.
- Consent component: purpose, version of the text, language, time, withdrawal.
- Sensitive data arrives masked from the API. Revealing it needs a permission and a reason, is limited in time, and is audited.
- Documents: type and size checks, malware scan status from the server, short-lived links, watermark on preview, controlled download.
- Retention rules by region and data type are configuration that the UI shows; the server executes them.

## 12. API integration

**It is not known whether a backend specification exists.** In phase 0, ask who owns the backend and look for any existing specification.

- If one exists: generate the client from it, and list what is missing for the screens.
- If none exists: write an OpenAPI contract, starting with the endpoints of phase 6 only. Mark it as a proposal until the backend team approves it.
- Either way, the app runs fully on the mock server, and mappers keep API models away from the screens, so a later change stays in `data-access`.
- Shape the contract for slow networks: paging, field selection, one combined request for a screen's first view, ETag revalidation, compressed responses.

- Interceptors, in a documented order: base URL, correlation ID, authentication, CSRF, language and region, loading, retry, error mapping.
- Cancel requests that are no longer needed and merge identical ones in flight.
- Retry only safe or idempotent requests, with backoff. Send an idempotency key for submissions and payments.
- One error format (Problem Details, RFC 9457) mapped to field errors, page messages or toasts.
- Optimistic concurrency: detect that a record changed and let the user review it.
- API models are mapped to domain models at the boundary.
- Mock scenarios can be selected in development: success, slow, connection lost, empty, validation error, conflict, forbidden, server error.
- Contract tests keep the mocks and the API specification the same.

## 13. Developer experience

- Generators: feature, page from a template, component, grid page, form section, region pack, client overlay.
- Documentation: getting started, architecture, how to add a feature, how to add a client or region, component guidelines, security guide, testing guide, migration table from prototype screen to Angular route.
- Short ADR for each important decision.
- Formatting, lint and commit checks that run fast locally and again in CI.
- Semantic versioning and a changelog for the `platform` libraries.

## 14. Loading speed and weak networks

Speed is a feature of this framework, not a final clean-up. Design for a mid-range phone on a weak mobile network first; good Wi-Fi then follows.

**Targets.** Measured on production builds, on the mock API with a 200 ms response time. The phone profiles use 4× CPU slowdown.

| Network profile | Speed and round trip | First visit: login screen usable | Repeat visit: app shell usable | Open a list or form after login |
|---|---|---|---|---|
| Weak mobile | 400 Kbps, 400 ms | 8 s or less | 2.5 s or less | 4 s or less |
| Average mobile | 1.6 Mbps, 150 ms | 3 s or less | 1.5 s or less | 2 s or less |
| Good Wi-Fi | 30 Mbps, 20 ms, no CPU slowdown | 1.2 s or less | 0.8 s or less | 1 s or less |

"Usable" means that the main content is visible and reacts to input. Pages with a full data grid or charts have their own, separate targets, set in phase 4 after measuring. Confirm all targets on a thin build in phase 1. If one cannot be met, show the measurement and propose a new value; do not change it silently.

**Budgets.** Compressed sizes; CI fails when one is exceeded.

| Item | Budget |
|---|---|
| Everything for the first view of the login screen | 250 KB |
| JavaScript in that first view | 170 KB |
| Critical CSS / total CSS in the first view | 14 KB / 35 KB |
| Fonts before first paint | 50 KB |
| JavaScript added by a typical feature page, without grid or charts | 60 KB |
| Translation file per language and feature | 15 KB |
| API response for the first view of a screen | 50 KB |
| Grid and charts | Separate chunks, sizes recorded in phase 4, then fixed as a budget |

Field targets at the 75th percentile: Largest Contentful Paint 2.5 s, Interaction to Next Paint 200 ms, Cumulative Layout Shift 0.1.

**First load**

- Prerender the login page and a static app shell, so that something useful shows before JavaScript runs. Compare this with server rendering in an ADR; pages behind login do not need server rendering by default.
- The login screen must not download the shell, the grid, charts, other languages or other themes.
- Inline critical CSS. Load only the active language, region pack and client overlay.
- No render-blocking third-party scripts and no fonts, icons or libraries from public CDNs.
- Avoid request chains: configuration, user and permissions come in one startup response.

**After login**

- Lazy-load every feature route. Use `@defer` for tabs, dialogs, charts, long sections and anything below the first screen.
- Preload the likely next route when the browser is idle or the user points at a link. Do not preload when data saver is on or the network is weak.
- Show a skeleton with the final dimensions at once; never a blank page or a full-page spinner.
- Keep the last data on screen while newer data loads.
- Virtual scrolling for long lists; move heavy calculations to a web worker when measuring shows a need.

**Adapting to the network**

- One `NetworkService` gives a quality level: weak, average, good or offline. Use the browser's network information where it exists, and measured response times elsewhere, because Safari and Firefox do not provide it.
- Weak level: smaller pages of data, no preloading, no decorative animation, charts load on request with their data table shown first, image previews on request.
- The user can choose a "Low data" mode; the choice is remembered.
- Features use the service or the shared components. They never check the network on their own.

**When the connection drops**

- Show a quiet status, keep what the user has typed, and reconnect automatically.
- Save drafts to the server as the user works. Drafts and other personal data must not be written to browser storage.
- Never repeat a submission or payment blindly: use the idempotency key and show the real result.
- Document uploads are split into parts, resume after a break and show progress. Offer to reduce large photos before upload, with a check that the text stays readable.

**Caching**

- The service worker stores only the app's own files. It must not store API responses that contain personal or financial data.
- A returning user gets the app from the device. A new version downloads in the background and is applied when the user agrees, or at the next start, never in the middle of a form. Support a forced update for security fixes.
- Reference data (products, branches, code lists) is kept in memory and revalidated with ETags.

**Proof**

- CI runs the login page, the shell, one list and one form under all three network profiles and compares the results with the targets. Use the median of several runs.
- Report bundle size changes on every pull request, with the cause of any growth.
- Collect real-user speed measurements by page and network level, without personal data.
- Test on at least one real mid-range Android phone and one iPhone before each release.

## 15. Quality

- Unit tests for every business rule, including edge values, rounding and all region packs. Use decimal arithmetic for money, never binary floating point.
- Component tests through what the user sees and does.
- End-to-end tests for the main journeys: lead to application, application to approval, maker / checker, rejection, permission denied, session expiry, connection lost during a form.
- WCAG 2.2 AA: automated axe checks on every page and component, and a manual keyboard and screen reader checklist.
- Visual checks for a chosen set of screens: light and dark, English and Arabic, compact and spacious, phone and desktop. Do not run every combination.
- Coverage: 90 % for `domain`, 80 % for `platform`.
- Supported browsers: the two latest versions of Chrome, Edge, Safari and Firefox.

# Phases

| Phase | Deliver | Accepted when |
|---|---|---|
| 0. Discovery | Inventory of screens, components, rules and tokens; mapping to Angular; login system comparison; API specification status; risks; open questions; ADRs for the main choices | Plan approved |
| 1. Workspace | Nx workspace, boundaries, CI with speed budgets and network profiles, configuration, error handling, mock server, service worker | A clean clone builds, tests and runs; a thin login page and shell are measured against the targets |
| 2. Look and layout | Tokens, themes, density, translation, direction, region formats, shell, page templates | Theme, language and region switch live, on phone and desktop |
| 3. Components | Field shell, inputs, overlays, feedback, flow components, Storybook | Every component passes tests and accessibility checks |
| 4. Data | Grid, charts, dashboard, API layer | Worklist runs server-side against the mock API with grouping and Excel export; grid and chart budgets are set |
| 5. Security and audit | Authentication contract with mock provider, permissions, session, masking, audit, consent | Permission tests pass at route, action and field level; the login system is chosen and its provider works, or I have agreed in writing to postpone it |
| 6. First slice | Lead list → creation → conversion → inbox → overview | Behaves like the prototype, end-to-end tests pass, second region pack works, speed targets are met on all three network profiles |
| 7. Workflow | Tasks, stages, approvals, timeline, dynamic forms | An application moves through all stages with maker / checker |
| 8. LOS breadth | Remaining feature areas, one at a time, in an order I approve | Each area meets the definition of done |
| 9. Handover | Generators, guides, hardening, performance and security review | A developer new to the project adds a feature using only the guides |

Phase 6 is the test of the architecture. If the slice needs workarounds, fix the platform before going on.

# Definition of done

A piece of work is done when:

- it behaves like the prototype, or the difference is recorded and approved;
- types, lint, boundary rules, tests, size budgets and speed targets pass;
- it is usable on the weak mobile profile and survives a lost connection without losing input;
- it works in English and Arabic, light and dark, at 360px and on desktop;
- it works with the keyboard alone and has no serious axe findings;
- loading, empty, error and no-permission states exist;
- it contains no hard-coded text, colour, country or client value;
- its Storybook page or guide is up to date.

# Do not

- Rebuild a component that the CDK or the library already provides.
- Put business rules in components or templates.
- Add abstractions for needs that no current feature has.
- Copy real customer data into mocks, tests or screenshots.
- Weaken a lint rule, type or test to make a build pass.
- Add a library, font, image or script to the first load without showing its cost in KB.
- Describe something as secure, compliant or finished without evidence.

# Report after each phase

1. What was built, with paths.
2. Decisions made and why.
3. Checks run, with results, including failures.
4. What was not checked or not built.
5. Questions that need an answer before the next phase.

# Start now

Do phase 0 only. Read the source material, then give me:

1. a one-page summary of what the prototype does;
2. the mapping of screens, components and rules to the workspace;
3. the versions you propose, with links to the documentation you checked;
4. the ten most important risks, each with a mitigation;
5. the login system comparison and your recommendation;
6. what you found out about a backend API specification, and the plan for either case;
7. how you will meet the speed targets, with the expected size of each part of the first load;
8. the questions you need answered, most important first, each with your recommended answer.

Do not write application code until I approve the plan.
