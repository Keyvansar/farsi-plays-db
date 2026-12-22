# UI & Bilingual Architecture Specification — Farsi Plays Database

> Persistent Phase 1 design contract for **بانک اطلاعات نمایشنامه‌های فارسی (`farsi-plays-db`)**, authored under the `building-bilingual-ui` engineering standard.

## 1. Product Domain & Subject Grounding

- **Product / Screen Name:** بانک اطلاعات نمایشنامه‌های فارسی (`Farsi Plays Database`)
- **Primary User Goal & Opening Architecture:**
  - **Root (`/` — Card Catalog Search Landing):** Opens on a restrained, archival search-first landing view (`HomePage`) with a prominent search bar, search-scope selector (`آثار`، `پدیدآورندگان`، `ناشران`، `فهرست‌ها`), recent/suggested queries, a random-play discovery action, live catalog totals, and direct entry into the full bibliographic catalog (`/works`).
  - **Catalog Workspace (`/works` — Full Bibliographic Catalog):** Two-pane research workspace combining a sticky search bar, multi-facet filter sidebar, and scannable grouped works/editions list (`PlayCard`) structured into three clear information tiers: **Primary** (Persian title, playwright, translator), **Secondary** (publication year, publisher, original title, edition summary), and **Expandable** (synopsis, cast/productions, references, and extended metadata).
- **Domain Visual Vernacular:** Option 10 — **MUBI / Letterboxd / WorldCat Editorial Archive ("Deep Petrol Slate-Blue")**. High-signal, ultra-clean neutral paper canvas (`H = 225°`, minimal chroma `0.003–0.006`), crisp archival ink foreground, and a single restrained Deep Petrol accent (`oklch(0.42 0.06 225)` light / `oklch(0.71 0.07 220)` dark) so multilingual play titles, playwrights, translators, and edition metadata dominate without distraction.
- **Explicit Anti-Slop Exclusions:** Zero `indigo`/`purple` SaaS washes, zero gradient headlines, zero decorative eyebrow labels, zero pulsing `"LIVE"` dots, zero nested card cages, zero mixed emoji/SVG icons (standardized on `lucide-react` `currentColor` icons), and zero multi-rainbow badge overload on cards.
- **Brief-Approved Exceptions:**
  - `src/utils/textUtils.ts`, `src/utils/textUtils.test.js`, `src/components/submit/submitActions.test.ts`: intentional test/normalization fixtures for Arabic Kaf/Yeh (`\u0643`, `\u064A`, `\u0649`) use Unicode escape sequences or documented `ui-audit-ignore` comments.

## 2. Information Architecture, Breakpoints, & Navigation

- **Navigation Topology:** Compact sticky **top navigation bar (`56–64px`)** for flat top-level destinations (`آثار` (`/works`)، `پدیدآورندگان` (`/people`)، `ناشران` (`/publishers`)، `فهرست‌ها` (`/lists`)، `ثبت اثر` (`/submit`)، plus moderator/admin menus and account/library/theme controls anchored at `inline-end`). Pressing `Escape` dismisses any open menu and restores focus to its trigger; `Tab` closes open dropdowns cleanly without trapping focus.
- **Workspace Switcher Placement:** N/A (single open bibliographic archive); quick-search trigger, personal library shortcut, theme toggle (`روشن` / `تاریک`), and auth/account controls pinned at header `inline-end`.
- **Material Design 3 Adaptive Breakpoint Plan:**
  - `Compact (< 600px)`: 1 pane, `16px` inline margins, compact header with mobile navigation drawer and collapsible filter accordion (`≤ 360px` safe).
  - `Medium (600–839px)`: 1 pane, `24px` margins, mobile/tablet drawer navigation and collapsible filter panel.
  - `Expanded (840–1199px)`: Adaptive desktop/tablet navigation (`md`/`lg` spacing verified at `840px`, `900px`, and `1024px` so Persian labels and account controls never crowd or wrap awkwardly), 2 panes in `/works` (compact filter sidebar + main catalog) with `24px` spacer.
  - `Large (1200–1599px)`: 2 panes (fixed `288px` filter sidebar + fluid catalog list), `24px` margin and spacer.
  - `Extra-Large (≥ 1600px)`: Centered container up to `1360px` max-width (2 panes, balanced whitespace, never `> 3` panes).
- **Spacing Scale:** Constrained 8px progression with 4px half-steps (`0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`), enforcing `outer spacing > inner spacing`.
- **Touch Target Minimums:** Interactive buttons, tabs, filter pills, and clickable data rows maintain a minimum height of `40px` (`44px` preferred on mobile) across Catalog, Library, Stats, and Admin views.
- **Form Chunking Budget:** Group fields into `~4` semantic chunks (اطلاعات اصلی اثر، مشخصات چاپ و نشر، ترکیب بازیگران و اجرا، برچسب‌ها و پیوندها), keeping required fields compact (`4–6` inputs) and optional sections cleanly grouped.

## 3. Bilingual (Farsi/English) & Regional Data Contract

- **Supported Locales (Current Phase):** Persian primary UI (`<html lang="fa" dir="rtl">`) engineered with full **bilingual-ready infrastructure** (100% CSS logical properties, `--dir` multiplier, UAX #9 bidi isolation, metric-harmonized Persian + Latin font stack, and RTL keyboard mirroring) so an English UI locale can be added cleanly later without layout rewrites.
- **Language Switcher:** Deferred per user preference (infrastructure ready at header `inline-end` when English UI copy is added).
- **Typography Stack:**
  - Latin Web Font: **IBM Plex Sans** (variable/multi-weight WOFF2, Latin `unicode-range`)
  - Persian Web Font: **Vazirmatn Non-Latin** (variable WOFF2, Arabic/Persian `unicode-range`, optically scaled via `size-adjust`)
  - Latin-scoped fallback `@font-face` (`unicode-range: U+0000-00FF, U+0100-024F`) prevents local Arial from swallowing Persian glyphs.
  - `:lang(fa)` hard CSS guards: `letter-spacing: 0 !important`, `line-height: 1.75`, `text-decoration-skip-ink: auto`, `text-underline-offset: 0.25em`, `word-break: normal`, `text-transform: none`, solid OKLCH text colors only (zero `opacity`/`rgba` on Persian text).
- **Bidi Isolation Surfaces:**
  - Known LTR tokens wrapped in `<span dir="ltr">`: ISBNs, emails, URLs, `playwright_latin`, `title_en`, Latin codes.
  - Dynamic / multilingual DB strings wrapped in `<bdi>`: `title_fa`, `original_title` (Greek, Cyrillic, Japanese, Latin, French, German, Spanish, etc.), `playwright_fa`, `translator_fa`, `publisher`, `collection_title`, user display names.
  - Mixed free-text search & composers: `dir="auto"`.
- **Regional Data Rules:**
  - Numerals: Display Persian digits (`۰–۹`) via `Intl.NumberFormat('fa-IR', { numberingSystem: 'arabext' })` with `tabular-nums` for counts, solar years, page counts, durations, and cast sizes; keep Gregorian years & ISBNs clearly isolated (`dir="ltr"`).
  - Numeric input parsing: Postel's Law (`parseFlexibleDigits`) accepting Persian (`۰–۹`), Arabic-Indic (`٠–٩`), and Latin (`0–9`) digits seamlessly on all numeric inputs.
  - Canonical Persian Unicode: `ک` (`U+06A9`), `ی` (`U+06CC`), ZWNJ (`U+200C`), Persian punctuation (`، ؛ ؟ « »`).

## 4. Five-State UI Stack Contract

| Screen / Widget | Ideal | Empty (Blank) | Loading (1–10s / >10s) | Partial (1–2 items) | Error (Input Preserved) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Search Catalog (`SearchView`)** | Filter sidebar + search bar + scannable editions/works cards + RTL pagination | Calm empty state with clear explanation + one-click «پاک کردن فیلترها» CTA | Layout-matched `SearchSkeleton` preserving card geometry | Natural stacked list without stretched cards | Clear non-apologetic error banner preserving search term & filters + «تلاش مجدد» button |
| **People Directory & Profile** | Tabbed playwrights/translators grid with Latin names & work counts | Clear empty message + reset search CTA | Grid skeleton matching card heights | Balanced grid without orphan stretching | Actionable error card + retry button |
| **Submit / Edit / Login Forms** | Chunked GOV.UK form with visible labels & inline hints | Clean defaults | Button feedback `≤ 100ms` (keeps interactive semantics) | N/A | Focused GOV.UK Error Summary (`tabindex="-1"`, no `role="alert"`) linking to each invalid field + preserved user input |
| **Detail / Edit / Confirm Modals** | Native `<dialog>` (`showModal()`) with sticky header, clean metadata hierarchy, and Escape/focus restore | Graceful `—` placeholders | Inline loading indicator for related editions | Clean compact section | Inline error alert with retry |

## 5. Verification & Human Review Gate

- [ ] `tokens.dtcg.json` committed and validated (`audit-ui.mjs --tokens tokens.dtcg.json` exit code `0`, `P0: 0, P1: 0`).
- [ ] Unit tests (`vitest`), `oxlint`, `tsc --noEmit`, and `vite build` passing.
- [ ] Browser verification across Light & Dark modes, `390px` mobile & `1440px` desktop, `200%` zoom, focus-not-obscured under sticky header, and RTL arrow-key mirroring.
- [ ] Visual critique (Grayscale, Squint, Stack-Count) and non-automated WCAG 2.2 / native Persian review gates reported to the user.
