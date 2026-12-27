# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-27 14:50*

## 1. Current Goal
Stages 0, 1, 2, **Stage 3 Track 3B**, **Stage 3 Track 3D**, and **Stage 3 Wave 3D-2** are applied and verified on live Supabase (`fznjnpbomymaufuskeyt`). Next up in [`docs/stage3-catalog-expansion-plan.md`](docs/stage3-catalog-expansion-plan.md):
1. **Track 3A (New Iranian drama publishers not yet in the DB):** `نشر نیماژ`, `نشر ایشکا`, `نشر خانه فرهنگ و هنر گویا`, `نشر خاموش`, `نشر شورآفرین`, `نشر آواژ`, `نشر کتاب نیستان`, `نشر گیلگمش`, `نشر دامون`, `نشر نگاه معاصر`, `نشر امیرخانی`, `کارگاه نمایش`, `نشر ادبیات نمایشی`.
2. **Homonym batch follow-up:** Import the **35** verified-distinct deferred plays (`10` from 3B + `15` from 3D + `10` new from 3D-2).
3. **Track 3C (Enrichment & cleanup):** Remaining backlog (`1,329` missing synopses, Persian `written_year`, remaining `person_profiles` bios, `1` unprofiled publisher, `10` Stage 2A micro-tail tag links, **4 duplicate `works` pairs from Track 3D** prior to the `sqlWorkLocator` fix, and the 2 pre-existing DB typos below).

## 2. Completed & Verified
- **Stage 0 (Applied unapplied local backups):**
  - `cast_total`: `558` → **835** · `duration_minutes`: `101` → **262** · `publication_year_solar`: `1,182` → **1,544** · `books.publication_year_solar`: `905` → **1,182** · `external_references`: `2,297` → **2,647**.
- **Stage 1 (`scripts/imports/` Bulk Data-Import Pipeline):**
  - Contract-compliant harness per `docs/data-import-pipeline.md`: `--dry-run` default, normalized-key matching (zero hardcoded UUIDs), PII guard, `pg_trgm >= 0.7` ambiguous routing, `COALESCE` fill-empty-only + `--overwrite-fields` allowlist/audit, auto-chunking (>150 KB), `--farsi-only-productions`, and JSON/Markdown reports in gitignored `backups/imports/<batch-id>/`.
- **Stage 2 (Parallel `flash` Enrichment — Applied & Verified):**
  - **Wave 2A (Taxonomy):** `edition_tags`: `8` → **5,434** (`1,492 / 1,704` editions tagged, `87.6%`).
  - **Wave 2B (Profiles):** `publisher_profiles`: `26` → **54 / 55** · `person_profiles`: `555` → **657** (**529** w/ bio).
  - **Wave 2C (Original Titles):** translated missing `original_title`: `73` → **25** · `works.written_year`: `754` → **800** · `external_references`: **2,672**.
- **Stage 3 Track 3B (Original Farsi + Persian Adaptations, Unpublished Stage Productions — Applied & Verified):**
  - Updated policy in `docs/stage3-catalog-expansion-plan.md`, `scripts/imports/iranian-stage-creators-100.json`, and `scripts/imports/importPipeline.test.js` (`include_persian_adaptations: true`; straight translations strictly excluded).
  - 10/10 parallel `flash` shards across 100 creators → applied `289` works/books/editions (`staged_unpublished`), `1,126` tags, and `356` `productions` (`2` → **358**).
  - Live policy assertions: `bad_staged_non_farsi=0`, `bad_prod_non_farsi=0`, `bad_prod_urls=0`, `bad_ext_urls=0`.
  - Both 3B batches re-ran as pure idempotent no-ops (`statements=0`).
  - Saved `301` published-play spillover leads to `backups/imports/wave-3b-published-spillover.json` and `10` verified-distinct homonyms to `backups/imports/wave-3b-homonym-distinct.json`.
- **Stage 3 Track 3D (All 55 Existing Publishers Completeness Audit — Applied & Closed):**
  - 12/12 parallel `flash` shards across all 55 existing publishers → `343` new editions, `259` planned new works, `1,507` tags (`12/12` ISBN spot-checks exact matches).
  - Deferred `15` verified-distinct homonym/sequel works to `backups/imports/wave-3d-homonym-distinct.json`.
  - **Snapshot refreshed & `+267` vs `+259` `works` delta diagnosed:** `sqlWorkLocator()` in `scripts/imports/planner.mjs` previously checked only `playwright_fa` without `playwright_latin`, creating **4 duplicate `works` pairs** (`Heimarbeit`: `فرانتس کساور/کسافر کروتس` — also causing Track 3D re-run dry-run `statements=1` on `کلبه والدین`; `Selbstbezichtigung` & `Publikumsbeschimpfung`: `پتر هاندکه/هانتکه`; `Red Cross`: `سام شپرد/شپارد`), plus `6` plays across `4` multi-play books where JS `resolveWork()` matched a pre-3D single-edition non-collection ISBN (`9789641852599`, `9786223131356`, `9786226863049`, `9789642130719`) while Postgres correctly kept them separate.
  - **Pipeline fix (`scripts/imports/planner.mjs` + `scripts/imports/importPipeline.test.js`):** Exported & hardened `sqlWorkLocator()` with `playwright_latin` fallback and cross-field/exact `lower(btrim(...))` matching for accented/non-Latin titles; added 2 targeted tests (`505/505` passing).
- **Stage 3 Wave 3D-2 (6 High-Gap Publishers Deep Audit — Applied & Verified):**
  - 12/12 parallel `flash` shards (2 per publisher, max 4 concurrent, 0 failures) → `282` raw plays → `262` unique (`0` off-list publishers, `0` invalid ISBNs, `0` redirect URLs, `0` unapproved tags, `0` lang/translator mismatches, `20` merged duplicates).
  - Resolved `14` ambiguous items (`1` internal dup `به زیر پاهات نگاه کن!` dropped, `2` aligned to existing works: `رقصی چنین...` & `قصاب` / `نیکلاس بیلن`, `11` distinct deferred — `10` new in `backups/imports/wave-3d2-homonym-distinct.json`, `1` already in `wave-3d-homonym-distinct.json`).
  - **Spot-checked 12 applied ISBNs (2 per publisher) — 12/12 exact matches** (`9789640013380` on deferred `مروارید` nulled as unconfirmed; replaced by verified `9789640012956` `داغ دل جبهه`).
  - Applied `wave-3d2-high-gap-batch.json` (`2026-12-wave-3d2-high-gap-v1`) across `8/8` chunks: **`+250` editions, `+211` works (`+209` planned; `0` duplicate works), `+129` books, `+883` tags** (`0` warnings, `0` overwrites).
  - Per-publisher totals (before → after 3D-2):
    - `نشر قطره`: `440` → **521** (`+81`)
    - `انتشارات افراز`: `69` → **113** (`+44`)
    - `انتشارات سوره مهر`: `54` → **95** (`+41`)
    - `انتشارات نمایش`: `50` → **90** (`+40`)
    - `انتشارات امیرکبیر`: `33` → **65** (`+32`)
    - `انتشارات بوتیمار`: `12` → **24** (`+12`)
  - Refreshed `backups/imports/catalog-snapshot.json` and confirmed **pure idempotent no-op (`statements=0`, `skipped_duplicates=1133`)**.
- **Live DB post-3D-2 verified counts (`fznjnpbomymaufuskeyt`):**
  - `works`: **2,292** (`+767` from `1,525` pre-3B)
  - `books`: **1,964** (`+679` from `1,285` pre-3B)
  - `farsi_editions`: **2,586** (`2,295` `published` + `291` `staged_unpublished`)
  - `productions`: **358**
  - `edition_tags`: **8,950** (`2,374 / 2,586` tagged, **91.8%**)
  - `external_references`: **2,672** · `person_profiles`: **657** · `publisher_profiles`: **54**
  - `bad_ext_urls`: **0** · `bad_prod_urls`: **0** · `bad_isbn_len_3d2`: **0** · `missing_synopses`: **1,329**
- **Repo checks passed:** `oxlint` (`0` warnings/`0` errors), `tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit`, `check:migrations` (`89` migrations, `86` RPCs, `28` indexes), `vitest` (`84` files, `505` tests).

## 3. Key Files & Symbols
- `docs/stage3-catalog-expansion-plan.md` — Full Stage 3 blueprint (Tracks 3A, 3B w/ adaptations, 3C, 3D Existing Publishers Audit, checklist).
- `docs/data-import-pipeline.md` — Mandatory bulk-import contract (keep `supabase/migrations/` schema-only).
- `scripts/imports/iranian-stage-creators-100.json` — 100 curated Iranian directors & playwrights.
- `scripts/imports/catalog-import.mjs` / `planner.mjs` / `schema.mjs` / `normalize.mjs` / `importPipeline.test.js` — Bulk import pipeline & tests.
- `backups/imports/wave-3d2-audit-summary.json` — Wave 3D-2 summary & per-publisher audit notes.
- `backups/imports/wave-3b-homonym-distinct.json` (`10`), `backups/imports/wave-3d-homonym-distinct.json` (`15`), & `backups/imports/wave-3d2-homonym-distinct.json` (`10`) — `35` verified-distinct deferred plays.
- `backups/imports/wave-3b-published-spillover.json` — `301` Track 3B published-play leads.
- `backups/imports/catalog-snapshot.json` — **FRESH (post-3D-2, 0 PII keys)**: `2,292` works, `1,964` books, `2,586` editions, `8,950` tags.

## 4. Open Issues / Blockers
- **4 duplicate `works` pairs from Track 3D (pre-`sqlWorkLocator` fix, pending merge/cleanup):**
  1. `Heimarbeit` (`فرانتس کساور کروتس` `3d3be13b` / `کار خانگی` vs `فرانتس کسافر کروتس` `d123f766` / `کلبه والدین` — also causes Track 3D re-run dry-run `statements=1`).
  2. `Selbstbezichtigung` (`پتر هاندکه` `نشر چشمه` vs `پتر هانتکه` `انتشارات تجربه`).
  3. `Publikumsbeschimpfung` (`پتر هاندکه` `نشر چشمه` vs `پتر هانتکه` `انتشارات تجربه`).
  4. `Red Cross` (`سام شپرد` `نشر چشمه` vs `سام شپارد` `انتشارات تجربه`).
- **Pre-existing DB typos discovered:**
  1. `پاییز` (انتشارات نمایش، ۱۳۸۱، `work_id: 8e288964-1749-4ca0-b338-7bbe65325831`) lists `نادر برهانی‌مقدم` instead of `نادر برهانی‌مرند`.
  2. `اولئانا` (نشر بیدگل، `edition_id: c65e8748-d42d-451a-9d22-059095238dd3`) has invalid 14-digit ISBN `978-600-5193-01-05` (colliding with `مرگ و استعاره`'s `9786005193015`).
- **Working tree:** Modified tracked files: `HANDOFF.md`, `scripts/imports/planner.mjs`, `scripts/imports/importPipeline.test.js`. Zero untracked files.
- **Track 3B `source_url`:** `0/356` productions carry direct URLs because `search_web` only returns grounding proxy URLs.
- **Remaining anthology gaps noted in Wave 3D-2:** Multi-play festival anthologies at `انتشارات نمایش` and series volumes at `انتشارات سوره مهر` (`نمایشنامه‌های آسان`, `بچه‌های مسجد`), plus later `نمایشنامه‌های برتر جهان` issues at `انتشارات افراز`, still have unindexed plays for future passes.
- **Deferred:** Stale local branch `fix/flag-type-enum`, local Docker stopped, 24 optional `/break-ui` edge-case findings.

## 5. Run / Test Commands
- `bun run import:snapshot` — refresh `backups/imports/catalog-snapshot.json` (0 PII)
- `bun run import:catalog -- --in <batch.json> --snapshot backups/imports/catalog-snapshot.json [--farsi-only-productions] [--apply]`
- `bun run lint` / `bun run typecheck` / `bun run check:migrations` / `bun run test` / `bun run build`
- `bunx supabase db query --linked "<sql>"` — verify remote DB state (`fznjnpbomymaufuskeyt`)

## 6. Workflow & Quota Hygiene
- Set `model="flash"` or `model="flash_lite"` on `run_workflow` fan-out `agent()` calls — running 15+ parallel web-search workers on a heavier model multiplies quota burn.
- Keep each worker small (~10–20 `search_web` calls max) instead of 100–230 calls per worker, so individual worker contexts don't snowball past 300K tokens.
- Prefer Python scripts for structured fetching/scraping when you have known URLs or APIs, reserving LLM `search_web` calls only for discovery.

## 7. Immediate Next Step
1. Start **Track 3A** (missing Iranian drama publishers: `نشر نیماژ`, `نشر ایشکا`, `نشر خانه فرهنگ و هنر گویا`, `نشر خاموش`, `نشر شورآفرین`, `نشر آواژ`, `نشر کتاب نیستان`, `نشر گیلگمش`, `نشر دامون`, `نشر نگاه معاصر`, `نشر امیرخانی`, `کارگاه نمایش`, `نشر ادبیات نمایشی`) per `docs/stage3-catalog-expansion-plan.md`.
2. Or import the **35** deferred homonym/distinct plays (`wave-3b` + `wave-3d` + `wave-3d2`) and/or merge the **4 Track 3D duplicate `works` pairs** + 2 pre-existing DB typos as part of **Track 3C**.
