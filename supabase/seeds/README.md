# Catalog Seed & Bulk Import Scripts

Put **future bulk catalog imports, publisher backfills, and metadata enrichment SQL** in this directory rather than in `supabase/migrations/`.

## Why separate seeds from schema migrations?

- `supabase/migrations/` is strictly for **schema, indexes, RLS policies, triggers, and RPCs** so every migration stays small, reviewable, and fast to replay on a fresh PostgreSQL instance.
- `scripts/check-migration-invariants.mjs` (`npm run check:migrations`) enforces a guardrail on all new migrations after `20261226030000`:
  - Maximum file size: **100 KB**
  - Maximum bulk catalog `INSERT` statements (`works`, `farsi_editions`, `books`, `person_profiles`, `publisher_profiles`): **50**
- Historical data migrations already applied in production are grandfathered and must never be edited.

## Conventions for seed scripts

1. Name files descriptively, e.g. `YYYYMMDD_publisher_catalog_import.sql`.
2. Make every statement **idempotent** (`ON CONFLICT DO NOTHING` / `WHERE ... IS NULL`) so scripts can be re-run safely.
3. Wrap multi-table batches in `BEGIN; ... COMMIT;`.
4. Run against a local or staging database first using `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seeds/<file>.sql` before applying to production.
5. Never commit raw CSV scrapes, HTML dumps, or database backups to the repository (`scripts/repoHygiene.test.js` guards against tracked bulk dumps).
