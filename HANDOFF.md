# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-27 20:29*

## 1. Current Goal
Stages 0, 1, 2, and Stage 3 catalog expansion (Tracks 3A, 3B, 3D, Wave 3D-2, 44-play homonym import, and Track 3C duplicate/typo cleanup) are applied and verified on live Supabase (`fznjnpbomymaufuskeyt`). Remaining work is the **Track 3C enrichment backlog** in [`docs/stage3-catalog-expansion-plan.md`](docs/stage3-catalog-expansion-plan.md): `1,453` missing synopses, `1,165` Persian works missing `written_year`, remaining `person_profiles` bios (`529 / 657` have bios), `1` unprofiled publisher (`انتشارات اشرافی`), `10` Stage 2A micro-tail tag links, and the open `اولئانا` / `مرگ و استعاره` ISBN collision.

## 2. Completed & Verified
- **Stage 0 (Applied unapplied local backups):** `cast_total`: `558` → **835** · `duration_minutes`: `101` → **262** · `publication_year_solar`: `1,182` → **1,544** · `books.publication_year_solar`: `905` → **1,182** · `external_references`: `2,297` → **2,647**.
- **Stage 1 (`scripts/imports/` Bulk Data-Import Pipeline):** Contract-compliant harness per `docs/data-import-pipeline.md`: `--dry-run` default, normalized-key matching (zero hardcoded UUIDs), PII guard, `pg_trgm >= 0.7` ambiguous routing, `COALESCE` fill-empty-only + `--overwrite-fields` allowlist/audit, auto-chunking (>150 KB), `--farsi-only-productions`, `--accept-distinct`, `--allow-production` (production write guard via `origin/main`), and reports in gitignored `backups/imports/<batch-id>/`.
- **Stage 2 (Parallel `flash` Enrichment):** Wave 2A `edition_tags`: `8` → **5,434** (`1,492 / 1,704`, `87.6%`) · Wave 2B `publisher_profiles`: `26` → **54 / 55**, `person_profiles`: `555` → **657** (**529** w/ bio) · Wave 2C translated missing `original_title`: `73` → **25**, `works.written_year`: `754` → **800**, `external_references`: **2,672**.
- **Stage 3 Track 3B (Original Farsi + Persian Adaptations, Unpublished Stage Productions):** 10/10 `flash` shards across 100 creators (`include_persian_adaptations: true`; straight translations excluded) → `289` works/books/editions (`staged_unpublished`), `1,126` tags, `356` `productions` (`2` → **358**). Policy assertions all `0`; both batches re-ran as `statements=0`. Saved `301` published-play leads (`wave-3b-published-spillover.json`) and `10` homonyms.
- **Stage 3 Track 3D (55 Existing Publishers Audit):** 12/12 `flash` shards → `343` new editions, `259` planned new works, `1,507` tags (`12/12` ISBN spot-checks OK), `15` deferred homonyms. Exported & hardened `sqlWorkLocator()` in `scripts/imports/planner.mjs` with `playwright_latin` fallback and cross-field/exact `lower(btrim(...))` matching (2 targeted tests).
- **Stage 3 Wave 3D-2 (6 High-Gap Publishers Deep Audit):** 12/12 `flash` shards (max 4 concurrent) → `+250` editions, `+211` works, `+129` books, `+883` tags (`12/12` ISBN spot-checks OK, `10` new homonyms deferred, `0` warnings/overwrites). Totals: `قطره` `440→521`, `افراز` `69→113`, `سوره مهر` `54→95`, `نمایش` `50→90`, `امیرکبیر` `33→65`, `بوتیمار` `12→24`.
- **Stage 3 Track 3A (13 Missing Iranian Drama Publishers):** 13/13 `flash` shards (max 4 concurrent, 66 Track 3B spillover leads verified) → `213` raw → **`+204` editions, `+186` works, `+108` books, `+669` tags, `+13` publisher profiles** (`3` punctuation-aligned, `9` deferred homonyms, `13/13` spot-checks OK, `0` bad URLs/ISBNs/dup works). Applied follow-up 1-statement `COALESCE` enrichment (`هنر` → `original_title`/`title_en = 'Art'`); re-run confirmed `statements=0` (`skipped_duplicates=873`, `skipped_noop=13`). Totals: `کتاب نیستان` **59**, `خانه فرهنگ و هنر گویا` **27**, `نیماژ` **22**, `کارگاه نمایش` **20**, `آواژ` **17**, `شورآفرین` **14**, `ادبیات نمایشی` **13**, `ایشکا` **10**, `خاموش` **9**, `دامون` **5**, `نگاه معاصر` **4**, `امیرخانی` **2**, `گیلگمش` **2**.
- **Homonym Import (44 Deferred Verified-Distinct Plays):** Added opt-in `--accept-distinct` flag (`catalog-import.mjs` → `planner.mjs` `acceptDistinct`, default off; covered by new test). Applied `wave-homonyms-published-batch.json` (`34` = 15 3D + 10 3D-2 + 9 3A → `+33` works, `+14` books, `+34` editions, `+139` tags; two Zeller `پدر` editions share one work), `wave-homonyms-staged-batch.json` (`10` 3B → `+10` works/editions, `+44` tags), and `wave-homonyms-productions-batch.json` (`10` productions, `358` → **368**). All three re-ran as `statements=0`, `flagged_ambiguous=0`.
- **Track 3C Cleanup (Direct SQL, not a batch file):** Merged the 4 Track 3D duplicate `works` pairs (`Heimarbeit`, `Selbstbezichtigung`, `Publikumsbeschimpfung`, `Red Cross`) into the correctly-spelled work (editions repointed; deleted work IDs `d123f766-f988-436e-b146-03ee313c60e9`, `49573264-583c-477b-a357-991eecb3e9ed`, `e0d416df-4c81-49aa-9f91-85672acaf818`, `6d8aae98-840a-49e0-8da1-183aa2986988`; `works`: `2,521` → **2,517**) and fixed `پاییز` author typo (`8e288964…`) to `نادر برهانی‌مرند`. Snapshot refreshed.
- **Live DB verified counts (`fznjnpbomymaufuskeyt`, post-cleanup):**
  - `works`: **2,517** · `books`: **2,095** · `farsi_editions`: **2,834** (`2,533` `published` + `301` `staged_unpublished`) · `productions`: **368**
  - `edition_tags`: **9,802** (`2,622 / 2,834` tagged, **92.5%**) · `external_references`: **2,672**
  - `person_profiles`: **657** (**529** w/ bio) · `publisher_profiles`: **67 / 68** (unprofiled: `انتشارات اشرافی`)
  - `missing_synopses`: **1,453** · `persian_missing_written_year`: **1,165**
  - Hygiene: `bad_ext_urls=0` · `bad_pub_urls=0` · `bad_prod_urls=0` · only bad ISBN: `اولئانا`
- **Repo checks:** `oxlint` (`0` warnings/`0` errors), `typecheck`, `check:migrations` (`92` migrations, `86` RPCs, `28` indexes), `check:unused` (incl. architectural boundary checks), canonical RPC index, and full `vitest` (`89` files / `545` tests, including `scripts/imports`: `17` tests) all pass after merging `origin/main` (`0764e03`) with the post-review security hardening pass.

## 3. Key Files & Symbols
- `docs/stage3-catalog-expansion-plan.md` — Stage 3 blueprint (Tracks 3A–3D & checklist).
- `docs/data-import-pipeline.md` — Mandatory bulk-import contract (keep `supabase/migrations/` schema-only).
- `scripts/imports/iranian-stage-creators-100.json` — 100 curated Iranian directors & playwrights.
- `scripts/imports/{catalog-import.mjs,planner.mjs,schema.mjs,normalize.mjs,importPipeline.test.js}` — Bulk import pipeline & tests.
- `backups/imports/wave-{3a,3d2}-audit-summary.json` — Track 3A & Wave 3D-2 audit notes.
- `backups/imports/wave-{3b,3d,3d2,3a}-homonym-distinct.json` — 44 deferred plays (now all imported via `wave-homonyms-{published,staged,productions}-batch.json`).
- `backups/imports/wave-3b-published-spillover.json` — `301` Track 3B published-play leads.
- `backups/imports/catalog-snapshot.json` — **FRESH (`exported_at: 2026-12-27T12:55:16Z`, 0 PII keys)**: `2,517` works, `2,095` books, `2,834` editions, `9,802` tags, `368` productions, `67` publisher profiles.

## 4. Open Issues / Blockers
- **`اولئانا` / `مرگ و استعاره` ISBN collision:** edition `c65e8748-d42d-451a-9d22-059095238dd3` (`اولئانا`, نشر بیدگل ۱۳۸۸) has invalid ISBN `978-600-5193-01-05`. Web sources give Olyana as `9786005193015`, but that ISBN is stored on `مرگ و استعاره` (`4baa7068-8f74-41d6-8f81-5450480c1b43`, بیدگل ۱۳۸۹). Verify `مرگ و استعاره`'s real ISBN before updating either.
- **Git state:** `04bd0b8` (`data fill 3`) merged with `origin/main` (`651605d`), conflict in `scripts/imports/catalog-import.mjs` resolved (retaining both `--accept-distinct` and `--allow-production`).
- **`--accept-distinct` caution:** treats every `pg_trgm` near-match in the batch as a distinct work — use only on human-reviewed batches.
- **Minor in-batch planner note:** if two editions of one new work appear in the same batch and only the second carries `original_title`/`title_en`, `planner.mjs` does not backfill them until a second run (seen once on `هنر` / `'Art'`, fixed).
- **Track 3B `source_url`:** `0/366` productions carry direct URLs because `search_web` returns grounding proxy URLs only.
- **Remaining anthology/series gaps:** `نشر گویا` (`طنزآوران جهان نمایش` 44+ vols), `نشر نیماژ` (translated series), `نشر کتاب نیستان` (collections), `کارگاه نمایش` (24-vol series), `انتشارات نمایش` (festival anthologies), `انتشارات سوره مهر` (`نمایشنامه‌های آسان`, `بچه‌های مسجد`), `انتشارات افراز` (`نمایشنامه‌های برتر جهان`).
- **Deferred:** stale local branch `fix/flag-type-enum`, local Docker stopped, 24 optional `/break-ui` findings.

## 5. Run / Test Commands
- `bun run import:snapshot` — refresh `backups/imports/catalog-snapshot.json` (0 PII)
- `bun run import:catalog -- --in <batch.json> --snapshot backups/imports/catalog-snapshot.json [--farsi-only-productions] [--accept-distinct] [--allow-production] [--apply]`
- `bun run lint` / `bun run typecheck` / `bun run check:migrations` / `bun run test` / `bun run build`
- `bunx supabase db query --linked "<sql>"` — verify remote DB state (`fznjnpbomymaufuskeyt`)

## 6. Workflow & Quota Hygiene
- Set `model="flash"` or `model="flash_lite"` on `run_workflow` fan-out `agent()` calls.
- Keep each worker small (~10–20 `search_web` calls max) so worker contexts stay lean.
- Prefer Python scripts for structured fetching on known URLs/APIs; reserve `search_web` for discovery.

## 7. Immediate Next Step
1. Run **Track 3C Synopsis Enrichment** (`1,453` missing synopses) via sharded `flash` workers (`10–20` `search_web` calls each) emitting `edition_enrichments` (`COALESCE` fill-empty-only); dry-run, spot-check, apply, refresh snapshot, and confirm `statements=0`.
2. Then: profile `انتشارات اشرافی`, resolve the `اولئانا` / `مرگ و استعاره` ISBN collision, fill the `1,165` Persian `written_year` values, remaining `person_profiles` bios, and `10` Stage 2A micro-tail tag links.
