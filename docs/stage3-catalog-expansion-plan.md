# Stage 3 Plan — Catalog Expansion & Original Farsi Stage Productions

> **Status:** Ready to execute · **Pipeline:** `scripts/imports/catalog-import.mjs` (contract: [`data-import-pipeline.md`](./data-import-pipeline.md))
>
> **Creator roster (Track 3B):** [`scripts/imports/iranian-stage-creators-100.json`](../scripts/imports/iranian-stage-creators-100.json) (100 curated Iranian directors & playwrights)

---

## 1. Post-Stage-2 Baseline (Verified Live DB: `fznjnpbomymaufuskeyt`)

| Entity / Metric | Count | Notes |
| :--- | ---: | :--- |
| `farsi_editions` | **1,704** | `835` w/ cast, `262` w/ duration, `1,544` w/ solar year (`90.6%`) |
| `works` | **1,525** | `800` w/ `written_year`, only `25` translated missing `original_title` |
| `books` | **1,285** | `1,182` w/ solar year (`92.0%`) |
| `edition_tags` | **5,434** | **1,492 / 1,704** editions tagged (`87.6%`) |
| `publisher_profiles` | **54 / 55** | All `54` w/ Persian description, `32` w/ verified website |
| `person_profiles` | **657** | `529` w/ verified Persian biography |
| `external_references` | **2,672** | Clean verified URLs (no redirect proxies) |
| `productions` | **2** | **Primary Stage 3B gap** |

Fresh anonymized snapshot: `backups/imports/catalog-snapshot.json` (gitignored, 0 PII keys).

---

## 2. Track 3A — New Published Works (`publication_status = 'published'`)

**Goal:** Expand the published Persian plays catalog beyond the top 4 publishers (قطره، نیلا، نی، بیدگل), focusing on under-represented houses and newer `1400–1405` print releases.

- **Priority publishers:** نشر چشمه، انتشارات افراز، نشر هرمس، انتشارات نمایش، نشر مرکز، انتشارات مروارید، انتشارات نگاه، نشر ماهی، انتشارات سروش، نشر ثالث، انتشارات علمی و فرهنگی، نشر بیدگل، انتشارات نیلا، نشر قطره (جدیدها)، نشر فرهنگ جاوید، انتشارات مکتب تهران.
- **Grounded sources:** `ketab.ir`, NLAI OPAC (`opac.nlai.ir`), `gisoom.com`, and official publisher product pages.
- **Workflow:**
  1. Fan out parallel `flash` agents (`self` + `search_web`, sharded by publisher, ~15–20 plays per shard) returning strict `catalog_entries` records (with `isbn`, `publisher`, `publication_year_solar`, `page_count`, `playwright_fa`, `translator_fa` if translated, `source_language`, `synopsis` if verified, and clean `external_references`).
  2. Strip any temporary `vertexaisearch.cloud.google.com` grounding redirect URLs.
  3. Dry-run validate via:
     ```bash
     bun run import:catalog -- --in backups/imports/wave-3a-published-batch.json --snapshot backups/imports/catalog-snapshot.json
     ```
  4. Review `ambiguous.json` (`pg_trgm >= 0.7` near-matches) and spot-check ~10 records for ISBN/title/author accuracy before passing `--apply`.

---

## 3. Track 3B — Original Farsi Unpublished Stage Productions (`staged_unpublished` + `productions`)

**Goal:** Build a rich archive of **original Farsi, unpublished stage productions** by Iran's leading theater directors and playwrights.

- **Target roster:** [`scripts/imports/iranian-stage-creators-100.json`](../scripts/imports/iranian-stage-creators-100.json) — **100** unique Iranian directors and playwrights (`20` classic masters, `40` contemporary auteurs, `40` active/new-wave stage creators).
- **Execution shape:** Shard into **10 parallel `flash` agents** (10 creators per shard via `run_workflow`) using `search_web`.

### Mandatory Inclusion & Exclusion Rules (Zero Translated Plays)

1. **Original Farsi text ONLY (`source_language = "fa"`, `translator_fa = []`):**
   - **STRICTLY EXCLUDE** any translated play, foreign playwright, or direct adaptation of a non-Iranian play (e.g., Shakespeare, Chekhov, Brecht, Beckett, Pinter, Ibsen, McDonagh, etc.).
   - Enforced **mechanically** in `scripts/imports/catalog-import.mjs` via `--farsi-only-productions` (skips & logs any non-Farsi/translated `staged_unpublished` entry or `productions` target in `rejected_non_farsi`).
2. **Unpublished ONLY (`publication_status = "staged_unpublished"`):**
   - Before emitting a candidate, check both `backups/imports/catalog-snapshot.json` AND web/Ketab.ir/Gisoom searches to verify the script has **not** been published as a print book.
   - If a staged play **is** already published in print: do **not** put it in Track 3B (route it to Track 3A if missing from the DB).
3. **Required verified production metadata:**
   - `director_fa` (required)
   - At least one of `year_solar`, `venue`, or `city`
   - Include `cast_fa`, `theater_group`, `festival`, `is_premiere`, `notes` (short factual description if verified), and a **clean verified `source_url`** (`tiwall.com`, `theater.ir`, Fajr archive, `isna.ir`, `mehrnews.com`, `honaronline.ir`, etc. — **never** `vertexaisearch.cloud.google.com` redirects).
   - Never fabricate cast lists, venues, years, or URLs; leave unverified optional fields `null` / `[]`.
4. **Two-step ingestion via `scripts/imports/catalog-import.mjs`:**
   - Emit `wave-3b-staged-plays-batch.json` (`catalog_entries` with `publication_status: "staged_unpublished"`, `source_language: "fa"`, `translator_fa: []`, `publisher: null`, `isbn: null`) and `wave-3b-productions-batch.json` (`productions` referencing those works by normalized `(title_fa, playwright_fa)`).
   - Dry-run **with `--farsi-only-productions`** first:
     ```bash
     bun run import:catalog -- --in backups/imports/wave-3b-staged-plays-batch.json --snapshot backups/imports/catalog-snapshot.json --farsi-only-productions
     ```
   - Spot-check 10–15 entries (confirming original Farsi authorship AND unpublished status on Ketab.ir/Gisoom), apply `wave-3b-staged-plays-batch.json --apply`, refresh snapshot with `bun run import:snapshot`, then dry-run & apply `wave-3b-productions-batch.json --farsi-only-productions`.

---

## 4. Track 3C — Remaining Enrichment Backlog

- **Missing synopses:** `1,116` editions (prioritize Persian originals & top-viewed works).
- **Missing Persian `written_year`:** `427` works.
- **Remaining `person_profiles` bios:** `84` people with 2 editions (+ newly added Track 3A/3B creators).
- **Remaining unprofiled publisher:** `1` publisher out of `55`.
- **Stage 2A micro-tail:** `10` edge-case tag links skipped on idempotency re-run.

---

## 5. Verification & Hygiene Checklist

1. Strip temporary grounding redirect URLs (`vertexaisearch.cloud.google.com`, `grounding-api-redirect`) from every web-researched batch before dry-running.
2. Confirm `0` contributor PII keys (`submitter_name`, `submitter_email`, `submitted_by`) and `overwritten_field_count === 0`.
3. For Track 3B, confirm `rejected_non_farsi` is reviewed and **0** translated plays exist under `staged_unpublished` or `productions` after `--apply`.
4. Refresh `backups/imports/catalog-snapshot.json` via `bun run import:snapshot`.
5. Run idempotency `--dry-run` re-check against the refreshed snapshot (`statementCount === 0`).
6. Keep all batch JSON/SQL/report artifacts inside gitignored `backups/imports/` — never commit raw dumps or modify `supabase/migrations/` for data imports.
7. Run `bun run lint`, `bun run typecheck`, `bun run check:migrations`, and `bun run test` before committing any code updates.
