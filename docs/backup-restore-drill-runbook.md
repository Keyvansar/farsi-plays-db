# Backup & Restore Drill Runbook

> **Why this drill exists:** On Supabase's free tier, Point-in-Time Recovery (PITR) is not included, and CI schema replay verifies migrations on an *empty* database rather than restoring real production data. Running this quarterly (and before launch) proves that a real logical backup can be restored cleanly into an isolated scratch Postgres instance and that core catalog reads, RPCs, and RLS policies remain intact.

---

## Target Cadence & Objectives

- **Cadence:** Before public launch, then quarterly (and prior to any major schema or bulk catalog change).
- **Target RTO (Recovery Time Objective):** ≤ 30 minutes to a verified scratch instance.
- **Safety Rule:** **Never** restore onto the live production database (`fznjnpbomymaufuskeyt`). Always target either local Docker Supabase (`supabase start`) or an isolated staging/scratch project.

---

## Step 1 — Capture Logical Backup (Schema + Data)

Store temporary dump files inside the gitignored `backups/` directory (never commit dumps to Git):

```bash
mkdir -p backups/drills
STAMP=$(date +%Y%m%d-%H%M%S)

# 1a. Export schema (roles & extensions handled by target Supabase instance)
supabase db dump --linked --schema public -f "backups/drills/schema-${STAMP}.sql"

# 1b. Export data only (public schema)
supabase db dump --linked --schema public --data-only --use-copy -f "backups/drills/data-${STAMP}.sql"
```

Record the file sizes and SHA-256 checksums before proceeding:

```bash
sha256sum "backups/drills/schema-${STAMP}.sql" "backups/drills/data-${STAMP}.sql"
```

---

## Step 2 — Spin Up an Isolated Scratch Database

Use a fresh local Supabase stack (recommended) or a dedicated staging project:

```bash
supabase start
supabase db reset --local
```

> `supabase db reset --local` replays every migration in `supabase/migrations/` from scratch. You can then load the production data dump into this clean schema (preferred, as it also tests migration-to-data compatibility) OR restore `schema-${STAMP}.sql` + `data-${STAMP}.sql` into a blank scratch Postgres database.

---

## Step 3 — Restore Data into the Scratch Database

Retrieve the local Postgres connection string (`DB URL` from `supabase status`):

```bash
SCRATCH_DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"

# Truncate seeded demo rows if present, then load production data dump
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "SET session_replication_role = 'replica';" -f "backups/drills/data-${STAMP}.sql"
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "ANALYZE;"
```

*(If `data-${STAMP}.sql` references `auth.users` foreign keys such as `submitted_by`, run against a staging dump that includes anonymized `auth.users` stubs or drop/re-seed test user UUIDs in the scratch DB before loading.)*

---

## Step 4 — Run Automated Restore Verification

Run the read-only verification script against the **scratch** instance (using the scratch URL and anon key from `supabase status`):

```bash
RESTORE_TARGET_URL="http://127.0.0.1:54321" \
RESTORE_TARGET_ANON_KEY="<local-anon-key>" \
node scripts/verify-backup-restore.mjs
```

Optionally pass `--min-editions <N>` (for example, 95% of your current production `farsi_editions` count) so the script fails automatically if row counts look truncated:

```bash
RESTORE_TARGET_URL="http://127.0.0.1:54321" \
RESTORE_TARGET_ANON_KEY="<local-anon-key>" \
node scripts/verify-backup-restore.mjs --min-editions 2000
```

Also run the live RLS authorization & storage isolation suite against the restored scratch instance:

```bash
SUPABASE_URL="http://127.0.0.1:54321" \
SUPABASE_ANON_KEY="<local-anon-key>" \
SUPABASE_SERVICE_ROLE_KEY="<local-service-role-key>" \
node --test tests/db/rls-authorization.test.mjs
```

---

## Step 5 — Clean Up & Log the Drill Result

1. Delete temporary dump files containing any user/contributor data once verification passes:
   ```bash
   rm -f "backups/drills/schema-${STAMP}.sql" "backups/drills/data-${STAMP}.sql"
   ```
2. Record the drill outcome in the table below (do not paste PII or secrets).

### Drill Execution Log

| Date (UTC) | Operator | Target | Elapsed Time (RTO) | Verified Editions | `verify-backup-restore.mjs` | RLS Suite | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| *(pending first operator run)* | — | local / staging | — | — | — | — | Run prior to launch |
