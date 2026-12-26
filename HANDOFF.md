# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-26 21:35*

## 1. Current Goal
Stages 0, 1, and 2 are applied and verified on live Supabase (`fznjnpbomymaufuskeyt`). Next up is **Stage 3** ([`docs/stage3-catalog-expansion-plan.md`](docs/stage3-catalog-expansion-plan.md)):
1. **Track 3A:** Add new **published** plays (`published`) across under-represented Iranian drama publishers (`1400–1405` releases).
2. **Track 3B:** Populate **original Farsi, unpublished stage productions** (`staged_unpublished` + `productions`) by the curated **100 top Iranian directors & playwrights** ([`scripts/imports/iranian-stage-creators-100.json`](scripts/imports/iranian-stage-creators-100.json)) — **strictly ZERO translated plays**.

## 2. Completed & Verified
- **Stage 0 (Applied unapplied local backups to live DB):**
  - `phasec-smoke.sql` + `first-print.sql` + `first-print-retry.sql` applied & idempotency re-run verified.
  - `cast_total`: `558` → **835** (+277) · `duration_minutes`: `101` → **262** (+161) · `publication_year_solar`: `1,182` → **1,544** (+362, 90.6%) · `books.publication_year_solar`: `905` → **1,182** (+277, 92.0%) · `external_references`: `2,297` → **2,647** (+350).
- **Stage 1 (`scripts/imports/` Bulk Data-Import Pipeline):**
  - Contract-compliant harness per `docs/data-import-pipeline.md`: `--dry-run` default, normalized-key matching (zero hardcoded UUIDs), PII guard, `pg_trgm >= 0.7` ambiguous routing, `COALESCE` fill-empty-only + `--overwrite-fields` allowlist/audit, auto-chunking (>150 KB), and JSON/Markdown reports in gitignored `backups/imports/<batch-id>/`.
- **Stage 2 (Parallel `flash` Enrichment — Applied & Verified):**
  - **Wave 2A (Taxonomy):** 16/16 shards → `edition_tags`: `8` → **5,434** links (**1,492 / 1,704** editions tagged, **87.6%**).
  - **Wave 2B (Profiles):** 13/13 shards → `publisher_profiles`: `26` → **54 / 55** (all w/ desc, 32 w/ URL) · `person_profiles`: `555` → **657** (**529** w/ bio, +120).
  - **Wave 2C (Original Titles):** 8/8 shards → translated missing `original_title`: `73` → **25** (-48) · `works.written_year`: `754` → **800** (+46) · `external_references`: **2,672** (+25 verified URLs; 23 grounding-redirect URLs stripped).
- **Stage 3 Prep:**
  - Added `--farsi-only-productions` mechanical guard in `scripts/imports/catalog-import.mjs` & `planner.mjs` (rejects non-Farsi/translated `staged_unpublished` entries & `productions`).
  - Fixed `bookWhere` + `bookByTitlePub` in `planner.mjs` to scope by `publication_status` when `publisher` is `NULL` (prevents `staged_unpublished` colliding with `published`).
  - Created `scripts/imports/iranian-stage-creators-100.json` (100 unique canonicalized Iranian directors & playwrights) and `docs/stage3-catalog-expansion-plan.md`.
- **Verified checks:** `bun run lint` (0 errors/warnings), `bun run typecheck`, `bun run check:migrations` (83 migrations, 76 RPCs, 27 indexes), `bun run build`, and `bun run test` (all suites passing, incl. `importPipeline.test.js` & `repoHygiene.test.js`).

## 3. Key Files & Symbols
- `docs/stage3-catalog-expansion-plan.md` — Full Stage 3 blueprint (Tracks 3A, 3B, 3C, rules & verification checklist).
- `docs/data-import-pipeline.md` — Mandatory bulk-import contract (keep `supabase/migrations/` schema-only).
- `scripts/imports/iranian-stage-creators-100.json` — 100 curated Iranian directors & playwrights (`exclude_translated_plays: true`).
- `scripts/imports/catalog-import.mjs` — CLI entrypoint (`--export-snapshot`, `--snapshot`, `--dry-run`, `--apply`, `--farsi-only-productions`, `--overwrite-fields`).
- `scripts/imports/planner.mjs` — `planImportBatch`, `OVERWRITABLE_FIELDS_ALLOWLIST`, `sqlEditionLocator({ workScope })`, `farsiOnlyProductions` guard.
- `scripts/imports/schema.mjs` — Strict Zod schemas (`catalog_entries`, `edition_enrichments`, `person_profiles`, `publisher_profiles`, `productions`) & recursive PII blocker.
- `scripts/imports/normalize.mjs` — Pure ESM mirror of `src/utils/textUtils.ts` + `normalizeIsbn` + `pg_trgm` `trigramSimilarity`.
- `scripts/imports/importPipeline.test.js` — Parity, PII, `workScope`, `staged_unpublished`, `--farsi-only-productions`, and 100-creator roster tests.
- `backups/imports/catalog-snapshot.json` — Gitignored post-Stage-2 anonymized live snapshot (0 PII keys).

## 4. Open Issues / Blockers
- **Working tree:** Untracked `.agents/` exists locally (never run `git add -A` / `git add .`).
- **Web-search URL hygiene:** Always strip temporary `vertexaisearch.cloud.google.com` / `grounding-api-redirect` URLs from `flash` agent batches before importing.
- **Stage 2A micro-tail:** 10 edge-case tag links skipped on idempotency re-run (harmless JS/SQL normalization delta on ~2 works).
- **Remaining catalog gaps:** `productions` = **2**, missing synopses = `1,116`, Persian `written_year` missing = `427`, `person_profiles` w/ 2 editions missing bio = `84`, unprofiled publisher = `1`.
- **Deferred:** Stale local branch `fix/flag-type-enum`, local Docker stopped, 24 optional `/break-ui` edge-case findings.

## 5. Run / Test Commands
- `bun run import:snapshot` — refresh `backups/imports/catalog-snapshot.json` (0 PII)
- `bun run import:catalog -- --in <batch.json> --snapshot backups/imports/catalog-snapshot.json [--farsi-only-productions] [--apply]`
- `bun run lint` / `bun run typecheck` / `bun run check:migrations` / `bun run test` / `bun run build`
- `bunx supabase db query --linked "<sql>"` — verify remote DB state (`fznjnpbomymaufuskeyt`)

## 6. Immediate Next Step
Launch **Stage 3 Track 3B** (10 parallel `flash` shards over `scripts/imports/iranian-stage-creators-100.json` to collect verified, unpublished, original-Farsi stage productions — checking `catalog-snapshot.json` + Ketab.ir/Gisoom to confirm unpublished status, dry-running with `--farsi-only-productions`, spot-checking, and applying) and/or **Track 3A** (new published works from priority Iranian drama publishers) per `docs/stage3-catalog-expansion-plan.md`.
