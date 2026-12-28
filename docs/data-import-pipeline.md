# Bulk Catalog Data-Import Pipeline Specification

## Purpose

Schema migrations in `supabase/migrations/` are the source of truth for **database structure, indexes, RLS policies, triggers, and RPCs**. Historical catalog imports live in earlier migrations for backwards compatibility (and have been patched to replay cleanly on an empty database), but **all future bulk catalog ingestion and metadata enrichment must run through a dedicated, versioned data-import pipeline** rather than schema migrations.

Separating schema evolution from bulk data ingestion ensures:
1. **Clean Reviewability:** SQL PRs clearly separate DDL/security changes from bibliographic datasets.
2. **Fast, Reliable Rebuilds:** Fresh databases replay schema migrations cleanly without depending on production row UUIDs.
3. **Safe Rollbacks:** Reverting a schema change never destroys curated catalog data, and reverting an erroneous import batch targets only rows linked to that batch provenance ID.

## Pipeline Contract

Every bulk ingestion script placed under `scripts/imports/` must satisfy the following contract:

| Requirement | Standard Behavior |
| :--- | :--- |
| **Idempotent Upserts** | Match existing `works`, `books`, and `farsi_editions` by canonical normalized keys (`normalize_publisher_key`, `normalize_farsi_search_key`, ISBN, playwright/translator arrays) — **never** by hardcoded production UUIDs. Re-running the same batch must produce `0` duplicates. |
| **Dry-Run Mode (`--dry-run`)** | Default to `--dry-run` unless `--apply` is explicitly passed. Print planned inserts, updates, skips, and potential duplicate collisions without committing. |
| **Provenance Tracking** | Record `source_name`, `source_url`, `imported_at`, and `batch_id` (e.g., `2026-12-publisher-foo-v1`) in the import manifest and link publisher URLs in `external_references`. |
| **Duplicate Detection** | Before creating a new `work` or `edition`, check normalized Persian title, `original_title` / `title_en`, playwright match, and ISBN; log ambiguous near-matches (`pg_trgm` similarity >= 0.7) for human moderation review instead of auto-merging. |
| **Explicit Update Policies** | Never overwrite moderator-verified fields (`COALESCE(existing, incoming)` by default). Overwriting non-null fields requires an explicit `--overwrite-fields=...` allowlist and audit log entry. |
| **Import Summaries** | Emit a structured JSON/Markdown report (`inserted_works`, `inserted_books`, `inserted_editions`, `enriched_editions`, `skipped_duplicates`, `flagged_ambiguous`) after every run. |
| **Production Write Guard** | Treat `supabase/.temp/project-ref` as authoritative when executing `--linked` SQL; abort (fail-closed) if the project ref is unknown, disagrees with `SUPABASE_PROJECT_REF`, or targets production (`fznjnpbomymaufuskeyt`) unless `--allow-production` or `ALLOW_PRODUCTION_WRITES=true` is explicitly passed after human dry-run review. |
| **Reproducible Source Data** | Store raw source snapshots outside the public repository (e.g., private archival storage or ignored `backups/` directory). Commit only sanitized, schema-validated JSONL/CSV fixtures or reproducible transform scripts without contributor PII. |

## Local Rebuild & Anonymized Fixtures

- All schema migrations (`supabase/migrations/*.sql`) must replay cleanly from an empty PostgreSQL database (`supabase db reset`).
- Never commit raw production database exports (`backups/`, `*.csv` dumps containing `submitter_name`, `submitted_by`, or `submitter_email`) to Git.
- Automated tests (`tests/db/` and `e2e/`) must seed minimal, anonymized synthetic records during test execution and clean them up afterward.
