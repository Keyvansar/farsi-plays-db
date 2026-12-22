# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-20 02:56*

## 1. Current Goal
Data population & enrichment (Phases A–F) for the Persian Plays Database (`https://farsiplays.netlify.app`). Phases A & B are completed and cleaned up; recent work focuses on Gisoom / first-print enrichment scripts (`scripts/first-print-enrich.mjs`, `scripts/firstPrintFinder.mjs`).

## 2. Completed & Verified
- **Phase A (Wikidata + Wikipedia)**: Enriched people (`wikidata-people.sql`, 535 rows) and works (`wikidata-works.sql`, 652 statements); applied in Supabase SQL Editor.
- **Phase B (Open Library + Wikipedia EN)**: Hardened in commit `1921abb` (no foreign `page_count` into `farsi_editions`, playwright-verified Wikipedia EN matches, `fa` solar calendar conversion, `person_name_norm` lookup, `WHERE EXISTS` & year bounds guards, `director` role support). Clean re-run produced `backups/phaseb-clean.{json,sql}` (648 approved, 919 refs).
- **Corruption Cleanup**: User executed `backups/selective_undo_enrichment.sql` in Supabase (removed 45 wrong Wikipedia EN refs, 2 bad Open Library refs, 4 wrong Wikidata years, 58 Phase B reprint years, 7 homonym people, 2 impossible birth/death rows). Do NOT re-run `backups/phaseb-repair.sql`.
- **Recent Commits (HEAD `18b507e` on `main`)**:
  - `18b507e` fix(search): update Gisoom search URL endpoint
  - `b5c058b` feat(enrichment): add Gisoom scraper support and update review UI props
  - `b6b5094` feat(ui): enhance UI animations and transition effects for catalog items
  - `0a6c112` refactor(layout): remove moderation and admin links from app header profile menu
  - `9398190` feat(admin): add duplicate entity merging and curated lists tabs
- **Previous Session Checks**: `bun run lint` (0 errors/warnings), `bun run typecheck` (0 errors), `bunx vitest run scripts/` (5/5 files, 41/41 passed) — *not re-run in this session after `18b507e`*.

## 3. Key Files & Symbols
- `scripts/first-print-enrich.mjs` — **modified (uncommitted)** (+224/-? lines in `git diff --stat`)
- `scripts/firstPrintFinder.mjs` — **modified (uncommitted)** (+119 lines in `git diff --stat`)
- `scripts/phaseBEnricher.mjs`, `scripts/phaseB-enrich.mjs` — Phase B Open Library + Wikipedia EN enricher (also contains unused `parseTheatricalMetricsFromText` for Concord/DPS)
- `scripts/wikidataEnricher.mjs`, `scripts/wikidata-enrich.mjs` — Phase A Wikidata enricher
- `backups/` — **removed from Git & strictly gitignored** (never commit CSV/SQL/HTML dumps; see `.gitignore` and `scripts/repoHygiene.test.js`). Anonymized fixtures live in `src/test/fixtures/anonymizedCatalog.ts`. Local history scrub (`git filter-repo --path backups --invert-paths`) is required on the maintainer's local clone to purge historical commits.

## 4. Open Issues / Blockers
- Uncommitted edits in `scripts/first-print-enrich.mjs` and `scripts/firstPrintFinder.mjs` (302 insertions, 41 deletions).
- **Future feature backlog (user reminder)**: Lending / borrowing feature — *"کی فلان نمایشنامه رو داره؟"* (track which user owns which `farsi_edition`, availability status: available/lent/private, holder list & borrow request on play detail page).

## 5. Run / Test Commands
- `bun run dev` — start local dev server
- `bun run lint` — run oxlint
- `bun run typecheck` — run TypeScript check
- `bunx vitest run` — run unit tests (`scripts/` for enricher tests)
- `bun run enrich:phaseb:run` / `bun run enrich:phaseb:apply` — Phase B CLI

## 6. Immediate Next Step
Review and verify the uncommitted changes in `scripts/first-print-enrich.mjs` and `scripts/firstPrintFinder.mjs` (run `git diff`, `bun run lint`, and relevant tests), then either commit them or continue with the next enrichment phase (Phase C / Concord-DPS for `cast_total` & `duration_minutes`).
