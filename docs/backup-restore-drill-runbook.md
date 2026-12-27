# Backup & Restore Drill Runbook

> **Why this drill exists:** On Supabase's free tier, Point-in-Time Recovery (PITR) is not included, and CI schema replay verifies migrations on an *empty* database rather than restoring real production data, Auth accounts, and Storage objects. Running this drill before launch (and quarterly thereafter) proves full end-to-end recovery into an isolated scratch environment.

---

## Target Cadence & Objectives

- **Cadence:** Before public launch, then quarterly (and prior to any major schema or bulk catalog change).
- **Target RTO (Recovery Time Objective):** ≤ 30 minutes to a verified scratch instance.
- **Safety Rule:** **Never** restore onto the live production database (`fznjnpbomymaufuskeyt`). Always target local Docker Supabase (`supabase start`) or an isolated staging/scratch project.

---

## Step 1 — Capture Logical Backup (Public Schema, Auth Metadata & Storage)

Store temporary dump files inside the gitignored `backups/` directory (never commit dumps to Git):

```bash
mkdir -p backups/drills
STAMP=$(date +%Y%m%d-%H%M%S)

# 1a. Public schema + data
supabase db dump --linked --schema public -f "backups/drills/public-schema-${STAMP}.sql"
supabase db dump --linked --schema public --data-only --use-copy -f "backups/drills/public-data-${STAMP}.sql"

# 1b. Auth accounts & identities (required if restoring user_roles, libraries, claims, or contact requests)
supabase db dump --linked --schema auth --data-only --use-copy -f "backups/drills/auth-data-${STAMP}.sql"

# 1c. Storage object metadata (`storage.buckets` + `storage.objects`)
supabase db dump --linked --schema storage --data-only --use-copy -f "backups/drills/storage-data-${STAMP}.sql"
```

**Important note on Storage object binaries (`script-samples`):**
Postgres dumps capture `storage.objects` metadata rows, **not** the underlying binary PDF files stored in Supabase Storage's object backend. Include an object export step (via Supabase Storage API / `s3` sync into an encrypted local backup folder) for every object referenced by `farsi_editions.script_sample_path`:

```sql
-- Export active script_sample_path inventory to cross-check against binary backup
SELECT id, script_sample_path, script_sample_size_bytes
FROM public.farsi_editions
WHERE script_sample_path IS NOT NULL;
```

Record checksums before restoring:
```bash
sha256sum backups/drills/*-"${STAMP}".sql
```

---

## Step 2 — Spin Up an Isolated Scratch Database

Use a fresh local Supabase stack (recommended) or a dedicated staging project:

```bash
supabase start
supabase db reset --local
```

> `supabase db reset --local` replays every migration in `supabase/migrations/` from scratch, recreating `public`, `auth`, and `storage` tables plus the private `script-samples` bucket (`public = false`) and all RLS policies.

---

## Step 3 — Restore Auth, Public Data & Storage into the Scratch Database

Retrieve the local Postgres connection string (`DB URL` from `supabase status`):

```bash
SCRATCH_DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"

# 3a. Restore auth users first so FK references (user_roles, submitted_by, user_library_entries) resolve
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "SET session_replication_role = 'replica';" -f "backups/drills/auth-data-${STAMP}.sql"

# 3b. Restore public catalog & user data
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "SET session_replication_role = 'replica';" -f "backups/drills/public-data-${STAMP}.sql"
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "ANALYZE;"
```

Then re-upload backed-up PDF sample binaries into the scratch `script-samples` bucket via `service_role` and verify every non-null `farsi_editions.script_sample_path` resolves cleanly via `get-script-sample-url`.

---

## Step 4 — Run Automated Restore & RLS Sentinel Verification

Run the verification script against the **scratch** instance using both the scratch `anon` key and `service_role` key (`--require-rls-proof` seeds and cleans up a known private sentinel row to prove non-empty RLS enforcement and verifies `script-samples` has `public = false`):

```bash
RESTORE_TARGET_URL="http://127.0.0.1:54321" \
RESTORE_TARGET_ANON_KEY="<local-anon-key>" \
RESTORE_TARGET_SERVICE_ROLE_KEY="<local-service-role-key>" \
node scripts/verify-backup-restore.mjs --min-editions 2000 --require-rls-proof
```

Also run the full PostgreSQL RLS & Storage isolation test suite against the restored scratch instance:

```bash
SUPABASE_URL="http://127.0.0.1:54321" \
SUPABASE_ANON_KEY="<local-anon-key>" \
SUPABASE_SERVICE_ROLE_KEY="<local-service-role-key>" \
node --test tests/db/rls-authorization.test.mjs
```

---

## Step 5 — Clean Up & Log the Drill Result

1. Securely delete temporary dump files containing any user/auth data once verification passes:
   ```bash
   rm -f backups/drills/*-"${STAMP}".sql
   ```
2. Record the completed drill outcome below (do not commit PII or secrets).

### Drill Execution Log

| Date (UTC) | Operator | Target | Elapsed Time (RTO) | Verified Editions | Auth & Storage Verified | `verify-backup-restore.mjs` | RLS Suite | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| *(pending first operator run)* | — | local / staging | — | — | — | — | — | Run prior to launch |
