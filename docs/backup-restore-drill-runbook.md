# Backup & Restore Drill Runbook

> **Why this drill exists:** On Supabase's free tier, Point-in-Time Recovery (PITR) is not included, and CI schema replay verifies migrations on an *empty* database rather than restoring real production data, Auth accounts, and Storage objects. **Disaster recovery is not considered verified until this full procedure has been executed end-to-end and recorded in the Drill Execution Log below.**

---

## Target Cadence, Safety & Data Protection Policy

- **Cadence:** Before public launch, then quarterly (and prior to any major schema or bulk catalog change).
- **Target RTO (Recovery Time Objective):** ≤ 30 minutes to a verified scratch instance.
- **Safety Rule:** **Never** restore onto the live production database (`fznjnpbomymaufuskeyt`). Always target local Docker Supabase (`supabase start`) or an isolated staging/scratch project.

### Sensitive Backup Handling, Encryption at Rest & Retention

Backups containing `auth` accounts, user libraries, contact requests, or private script samples contain sensitive personal data and credentials (password hashes, email addresses, private notes). Follow these rules on every export and drill:

1. **Restrict filesystem permissions before exporting:** Always run `umask 077` in the shell session so newly created files/directories are owner-only (`0600`/`0700`). Keep temporary files strictly inside the gitignored `backups/drills/` directory — **never** commit backups to Git or upload plaintext dumps to shared drives/chat.
2. **Encrypt at rest before storing off-host:** Any backup retained beyond an immediate local drill MUST be encrypted immediately with `age` or AES-256 `gpg` (storing the decryption key/passphrase in a separate password manager/vault):
   ```bash
   tar -C backups/drills -cf - "drill-${STAMP}" \
     | gpg --symmetric --cipher-algo AES256 --output "backups/drills/backup-${STAMP}.tar.gpg"
   chmod 600 "backups/drills/backup-${STAMP}.tar.gpg"
   ```
   Store encrypted archives only in a private, access-restricted vault/bucket with MFA-protected owner-only access.
3. **Retention policy:**
   - **Drill scratch artifacts:** Remove immediately after verification completes (within the same session).
   - **Encrypted production snapshots:** Retain at most 30 days of rolling encrypted backups (e.g., 4 weekly + 1 monthly), deleting expired archives on schedule.
4. **Honest secure-erasure note (`rm -f` is not physical erasure):** On modern SSDs (wear leveling) and copy-on-write filesystems (APFS, Btrfs, ZFS), neither `rm -f` nor `shred` guarantees physical block erasure. Therefore:
   - Run drills only on a **full-disk-encrypted workstation** (FileVault / LUKS / BitLocker) or a RAM-backed `tmpfs` mount (e.g. `/dev/shm` on Linux), and
   - Keep any retained off-host backup **encrypted at rest** so destroying its encryption key renders expired copies permanently unreadable.

---

## Step 1 — Capture Logical Database & Storage Binary Backup

Run in a shell with restrictive `umask 077` and full-disk encryption (or `tmpfs`):

```bash
umask 077
STAMP=$(date -u +%Y%m%d-%H%M%S)
DRILL_DIR="backups/drills/drill-${STAMP}"
mkdir -p "${DRILL_DIR}/storage"

# 1a. Public schema + data
supabase db dump --linked --schema public -f "${DRILL_DIR}/public-schema.sql"
supabase db dump --linked --schema public --data-only --use-copy -f "${DRILL_DIR}/public-data.sql"

# 1b. Auth accounts & identities (required to restore user_roles, libraries, claims, contact requests)
supabase db dump --linked --schema auth --data-only --use-copy -f "${DRILL_DIR}/auth-data.sql"

# 1c. Storage PDF binaries + SHA-256 manifest (`script-samples` bucket)
# Note: We intentionally do NOT dump/load raw `storage.objects` SQL rows.
# Bucket configuration (`public = false`) is recreated by `supabase/migrations/`,
# and `sync-script-samples-backup.mjs --restore` re-uploads each binary PDF via
# the Storage API — cleanly recreating `storage.objects` metadata and verifying
# every SHA-256 checksum round-trip.
SOURCE_SUPABASE_URL="https://fznjnpbomymaufuskeyt.supabase.co" \
SOURCE_SERVICE_ROLE_KEY="<production-service-role-key>" \
node scripts/sync-script-samples-backup.mjs --export --out-dir "${DRILL_DIR}/storage"

# 1d. Record SQL dump checksums
sha256sum "${DRILL_DIR}"/*.sql > "${DRILL_DIR}/sql-checksums.sha256"
cat "${DRILL_DIR}/sql-checksums.sha256"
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

## Step 3 — Restore Auth, Public Data & Storage Binaries into Scratch

Retrieve the local connection string and keys from `supabase status`:

```bash
SCRATCH_DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"

# Verify SQL dump integrity before restoring
sha256sum -c "${DRILL_DIR}/sql-checksums.sha256"

# 3a. Restore auth users first so FK references (user_roles, submitted_by, user_library_entries) resolve
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "SET session_replication_role = 'replica';" -f "${DRILL_DIR}/auth-data.sql"

# 3b. Restore public catalog & user data
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "SET session_replication_role = 'replica';" -f "${DRILL_DIR}/public-data.sql"
psql "${SCRATCH_DB_URL}" -v ON_ERROR_STOP=1 -c "ANALYZE;"

# 3c. Restore Storage PDF binaries via Storage API (run AFTER Step 3b so the
# utility can cross-check every restored `farsi_editions.script_sample_path`
# against `storage-manifest.json` before uploading).
# Destination safety (fail-closed): production (`fznjnpbomymaufuskeyt`) is
# unconditionally blocked. `localhost`/`127.0.0.1` is permitted by default;
# for a dedicated staging project, pass `--allow-target-ref <staging-ref>` or
# `RESTORE_ALLOWED_PROJECT_REFS=<staging-ref>`.
RESTORE_TARGET_URL="http://127.0.0.1:54321" \
RESTORE_TARGET_SERVICE_ROLE_KEY="<local-service-role-key>" \
node scripts/sync-script-samples-backup.mjs --restore --in-dir "${DRILL_DIR}/storage"
```

---

## Step 4 — Run Automated Restore, Strict RLS Proof & Isolation Tests

Run the verification script against the **scratch** instance using both the scratch `anon` key and `service_role` key. With `--require-rls-proof`:
- Every private table (`pending_submissions`, `user_library_entries`, `person_contact_requests`) is verified to have non-empty privileged rows (seeding and cleaning up ephemeral sentinels if any table is empty) and zero anonymous leakage.
- JWT/authentication errors (such as PostgREST `PGRST301`) fail the check rather than being mistaken for RLS denials.
- The `script-samples` Storage bucket is verified to exist with `public = false`.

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

Capture `EXPLAIN (ANALYZE, BUFFERS)` query plans, nested RPC `auto_explain` GIN trigram index usage, direct index probes, index disk footprint, and rolled-back write-overhead metrics on the restored scratch catalog:

```bash
DATABASE_URL="${SCRATCH_DB_URL}" \
node scripts/benchmark-search-rpcs.mjs --runs 3 --max-median-ms 250 --max-ms 500
```

---

## Step 5 — Clean Up & Log the Drill Result

1. Encrypt and move the bundle off-host ONLY if retaining a scheduled production snapshot; otherwise remove the plaintext scratch drill directory and stop the scratch container:
   ```bash
   rm -rf "${DRILL_DIR}"
   supabase stop --no-backup
   ```
   *(Per the Data Protection Policy above, rely on full-disk encryption / `tmpfs` and encrypted-at-rest key management rather than assuming `rm -rf` physically overwrites SSD blocks.)*
2. Record the completed drill outcome below (never commit PII, credentials, or dump files).

### Drill Execution Log

| Date (UTC) | Operator | Target | Elapsed Time (RTO) | Verified Editions | Auth & Storage SHA-256 Verified | `verify-backup-restore.mjs` | RLS Suite | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-29 | Keyvan + Antigravity | Local Docker (`supabase_db_farsi-plays-db`) | Split across 2 sessions (~4 min verification + benchmark; dump & restore completed in prior session prior to `psql.exe` install) | **3,198** total (`1,864` anon-visible); `2,850` works (`1,662` anon), `2,221` books (`2,222` w/ 1 RLS test fixture), `656` person profiles, `68` publisher profiles, `368` productions (`2` anon) | SQL SHA-256 verified (`auth-data.sql`, `public-data.sql`, `public-schema.sql`); `auth`: `7` users, `7` identities, `6` sessions, `6` `flow_state`, `6` `mfa_amr_claims`; Storage `script-samples`: `0` objects in prod (`0` edition refs), bucket verified `public = false` | **PASS** (`--min-editions 2000 --require-rls-proof`, exit `0`; `pending_submissions`: `151`, `user_library_entries`: `2`, `person_contact_requests`: `1` — all `verified_permission_denied`, sentinels cleaned) | **PASS** (`20/20` tests in `tests/db/rls-authorization.test.mjs`) | **Benchmark (`supabase_admin`, 3 runs):** **PASS** (median ≤ 250 ms, max ≤ 500 ms; worst case `editions_scope_publisher` 234.02 / 238.57 ms, `editions_broad_all` 212.38 / 226.12 ms; 5/5 direct GIN & all nested `auto_explain` GIN indexes hit; 32 trgm indexes = `30.29 MB`; rolled-back writes `12.61` / `20.80 ms`). **GoTrue skew findings (hosted vs local Docker):** (1) `auth.custom_oauth_providers` has `client_auth_method` and `client_assertion_audience` on hosted Supabase (missing locally; skipped table during restore); (2) `auth.mfa_recovery_code_sets` and `auth.mfa_recovery_codes` exist on hosted Supabase (missing locally). **Tooling bugs fixed during drill:** `scripts/verify-backup-restore.mjs` (replaced `.catch()` on `PostgrestFilterBuilder` with `try/catch`; switched anon count query from `*` to `id` for column-level privacy and checked `--min-editions` against privileged totals); `scripts/benchmark-search-rpcs.mjs` (handled `access to library .* is not allowed` on non-superuser `postgres` role). |

> **GoTrue Version-Skew Remediation Note:** When restoring a hosted Supabase `auth-data.sql` dump into a local Docker stack, either upgrade the local Supabase CLI/Docker GoTrue image to match hosted schema version, or skip empty/version-skewed OAuth/MFA tables (`custom_oauth_providers`, `mfa_recovery_code_sets`, `mfa_recovery_codes`) during local drills. For full nested `auto_explain` capture on local Docker, connect `benchmark-search-rpcs.mjs` as `supabase_admin` (since `postgres` is non-superuser in the Supabase Docker image).
