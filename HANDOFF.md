# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-26 22:15*

## 1. Current Goal
Stages 0, 1, 2, and **Stage 3 Track 3B** are applied and verified on live Supabase (`fznjnpbomymaufuskeyt`). Next up in [`docs/stage3-catalog-expansion-plan.md`](docs/stage3-catalog-expansion-plan.md):
1. **Track 3D (new):** Systematically audit all **55 existing publishers** for missing published plays (backlist + `1395–1405` releases), folding in the `301` published spillover titles found during Track 3B (`backups/imports/wave-3b-published-spillover.json`).
2. **Track 3A:** Expand catalog with new published plays across under-represented Iranian drama publishers (`1400–1405`).
3. **Track 3C:** Remaining enrichment backlog (`1,227` missing synopses, Persian `written_year`, remaining `person_profiles` bios, 1 unprofiled publisher, and clean up `10` deferred 3B homonym-title plays + 1 DB typo).

## 2. Completed & Verified
- **Stage 0 (Applied unapplied local backups to live DB):**
  - `phasec-smoke.sql` + `first-print.sql` + `first-print-retry.sql` applied & idempotency verified.
  - `cast_total`: `558` → **835** · `duration_minutes`: `101` → **262** · `publication_year_solar`: `1,182` → **1,544** · `books.publication_year_solar`: `905` → **1,182** · `external_references`: `2,297` → **2,647**.
- **Stage 1 (`scripts/imports/` Bulk Data-Import Pipeline):**
  - Contract-compliant harness per `docs/data-import-pipeline.md`: `--dry-run` default, normalized-key matching (zero hardcoded UUIDs), PII guard, `pg_trgm >= 0.7` ambiguous routing, `COALESCE` fill-empty-only + `--overwrite-fields` allowlist/audit, auto-chunking (>150 KB), `--farsi-only-productions`, and JSON/Markdown reports in gitignored `backups/imports/<batch-id>/`.
- **Stage 2 (Parallel `flash` Enrichment — Applied & Verified):**
  - **Wave 2A (Taxonomy):** `edition_tags`: `8` → **5,434** (`1,492 / 1,704` editions tagged, `87.6%`).
  - **Wave 2B (Profiles):** `publisher_profiles`: `26` → **54 / 55** · `person_profiles`: `555` → **657** (**529** w/ bio).
  - **Wave 2C (Original Titles):** translated missing `original_title`: `73` → **25** · `works.written_year`: `754` → **800** · `external_references`: **2,672**.
- **Stage 3 Track 3B (Original Farsi + Persian Adaptations, Unpublished Stage Productions — Applied & Verified):**
  - Updated policy in `docs/stage3-catalog-expansion-plan.md`, `scripts/imports/iranian-stage-creators-100.json`, and `scripts/imports/importPipeline.test.js`: **includes** Iranian-authored Persian dramatic adaptations/rewrites (e.g., Charmshir, Servati, Ghanizadeh) modeled as `source_language = 'fa'`, `translator_fa = []`, tag `اقتباس`/`اقتباس ادبی`; strictly excludes straight translations.
  - Added **Track 3D — Existing Publishers Completeness Audit** to `docs/stage3-catalog-expansion-plan.md` with snapshot baseline tiers across all 55 publishers.
  - Ran 10 parallel `flash` shards across all 100 creators (`303` raw staged works, `308` published spillover). Spot-checked 16 entries (100% unpublished/original-or-adapted accuracy); merged 2 intra-batch duplicates (`مترسک` → `مترسگ`, `فهرست` → `فهرست مردگان`); removed `پاییز` by `نادر برهانی‌مرند` (already in DB under typo `نادر برهانی‌مقدم`); deferred 10 verified-distinct homonym-title plays to `backups/imports/wave-3b-homonym-distinct.json`.
  - Applied `wave-3b-staged-plays-batch.json` (`289` works/books/editions + `1,126` tags across 8 chunks) and `wave-3b-productions-batch.json` (`356` productions across 5 chunks).
  - **Live DB post-3B totals:** `works`: **1,814** (+289) · `books`: **1,574** (+289) · `farsi_editions`: **1,993** (+289) · `staged_unpublished`: **291** (+289) · `productions`: **358** (+356) · `edition_tags`: **6,560** (`1,781 / 1,993` tagged, **89.4%**) · `external_references`: **2,672**.
  - **Policy & hygiene assertions (live DB):** `bad_staged_non_farsi=0`, `bad_prod_non_farsi=0`, `bad_prod_urls=0`, `bad_ext_urls=0`.
  - **Idempotency re-runs:** both `wave-3b-staged-plays-batch.json` (`skipped_duplicates=1415`) and `wave-3b-productions-batch.json` (`skipped_duplicates=356`) returned **`statements=0`**.
- **Verified checks:** `bun run lint`, `bun run typecheck`, `bun run check:migrations`, `bun run test` (79 files, 461 tests), `bun run build`.

## 3. Key Files & Symbols
- `docs/stage3-catalog-expansion-plan.md` — Full Stage 3 blueprint (Tracks 3A, 3B w/ adaptations, 3C, **3D Existing Publishers Audit**, checklist).
- `docs/data-import-pipeline.md` — Mandatory bulk-import contract (keep `supabase/migrations/` schema-only).
- `scripts/imports/iranian-stage-creators-100.json` — 100 curated Iranian directors & playwrights (`include_persian_adaptations: true`, `exclude_translated_plays: true`).
- `scripts/imports/catalog-import.mjs` / `planner.mjs` / `schema.mjs` / `normalize.mjs` / `importPipeline.test.js` — Bulk import pipeline & tests.
- `backups/imports/catalog-snapshot.json` — Gitignored post-Track-3B anonymized live snapshot (0 PII keys).
- `backups/imports/wave-3b-published-spillover.json` — `301` deduplicated published-play leads for Track 3D / 3A.
- `backups/imports/wave-3b-homonym-distinct.json` — `10` verified-distinct Iranian plays deferred solely because `planner.mjs` flags `bestSim >= 0.85` even when `shares_playwright === false` (`شکار روباه`، `یرما`، `ویتسک`، `شام آخر`، `همزاد`، `جن‌گیر`، `جنایت و مکافات` [رویا اسدی]، `حکومت نظامی`، `زمستان`، `تهران پاریس تهران / پل`).

## 4. Open Issues / Blockers
- **Working tree:** Modified tracked files: `docs/stage3-catalog-expansion-plan.md`, `scripts/imports/importPipeline.test.js`, `scripts/imports/iranian-stage-creators-100.json`. Untracked `.agents/` exists locally (never run `git add -A` / `git add .`).
- **Existing DB typo discovered during 3B:** `پاییز` (انتشارات نمایش، ۱۳۸۱، `work_id: 8e288964-1749-4ca0-b338-7bbe65325831`) lists `نادر برهانی‌مقدم` instead of `نادر برهانی‌مرند`. Fix the surname and optionally attach its 1381/1393 stage productions.
- **10 deferred homonym-title 3B plays:** In `backups/imports/wave-3b-homonym-distinct.json` — can be imported once reviewed or after adding an explicit `--allow-cross-playwright-homonyms` override in `planner.mjs`.
- **Stage 3B `source_url`:** `0/356` productions carry direct URLs because `search_web` only returned grounding proxy URLs (stripped cleanly to keep DB free of expiring redirects). Can backfill direct Tiwall/Theater.ir URLs in a future pass if desired.
- **Remaining catalog gaps:** `missing_synopses=1,227`, Persian `written_year` missing (~`427`+ new staged plays), `person_profiles` bios missing for newly added 3B creators + `84` existing 2-edition creators, `1` unprofiled publisher, `10` Stage 2A micro-tail tag links.
- **Deferred:** Stale local branch `fix/flag-type-enum`, local Docker stopped, 24 optional `/break-ui` edge-case findings.

## 5. Run / Test Commands
- `bun run import:snapshot` — refresh `backups/imports/catalog-snapshot.json` (0 PII)
- `bun run import:catalog -- --in <batch.json> --snapshot backups/imports/catalog-snapshot.json [--farsi-only-productions] [--apply]`
- `bun run lint` / `bun run typecheck` / `bun run check:migrations` / `bun run test` / `bun run build`
- `bunx supabase db query --linked "<sql>"` — verify remote DB state (`fznjnpbomymaufuskeyt`)

## 6. Immediate Next Step
Start **Track 3D** (existing publishers completeness audit across all 55 publishers in `catalog-snapshot.json`, starting with Tier 2 high-gap mid-size publishers + `backups/imports/wave-3b-published-spillover.json` leads) or **Track 3A** per `docs/stage3-catalog-expansion-plan.md`.
