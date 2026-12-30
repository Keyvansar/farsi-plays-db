# Pre-Launch Operator & Security Gate Checklist

This checklist tracks all remote/operator-only controls that cannot be executed or verified from a local workspace, alongside the exact commands and deployment order to verify them before production launch.

---

## 1. P1 — Historical Backup CSV Purge Verification (`docs/github-history-purge-runbook.md`)
- [ ] Completed Steps 1–3 of `docs/github-history-purge-runbook.md` (rewrote all branches/tags via `git-filter-repo` and force-pushed).
- [ ] **Step 4:** Submitted GitHub Support request to purge cached commits/raw views for the removed backup CSV paths.
- [ ] **Step 5:** Verified that every previously committed raw URL returns **HTTP 404** (run from an unauthenticated shell):
  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" "https://raw.githubusercontent.com/Keyvansar/farsi-plays-db/<OLD_COMMIT_SHA>/backups/<filename>.csv"
  ```
- [ ] Recorded completion date & operator initials in internal release log (do not commit raw PII or old commit contents).

---

## 2. P1 / P2 — Hosted Supabase Secrets, Deploy Order & Cron Verification
- [x] **Provision `GUEST_RATE_LIMIT_SALT`** (eliminates service-role-key fallback in `submit-guest-intake`) — *verified present via `supabase secrets list` (`updated_at: 2026-12-27T14:31:53.140Z`), along with `ALLOWED_ORIGINS` and `APP_PUBLIC_URL`.*
  ```bash
  supabase secrets set --project-ref fznjnpbomymaufuskeyt GUEST_RATE_LIMIT_SALT="$(openssl rand -hex 32)"
  ```
- [x] **Deploy Edge Functions FIRST (important before pushing migration `20261227030000`):** — *all 5 verified `ACTIVE` via `supabase functions list` (`get-script-sample-url` v9, `notify-contact-request` v11, `upload-script-sample` v3, `admin-user-ops` v6, `submit-guest-intake` v9 — redeployed `2026-12-30` for `site_feedback`).*
  Migration `20261227030000_lock_direct_script_samples_uploads.sql` revokes direct client `INSERT`/`UPDATE` on `script-samples`. Deploy `upload-script-sample` (and all updated Edge Functions) **before** running `supabase db push` so uploads stay uninterrupted:
  ```bash
  supabase functions deploy upload-script-sample
  supabase functions deploy submit-guest-intake
  supabase functions deploy admin-user-ops
  supabase functions deploy get-script-sample-url
  supabase functions deploy notify-contact-request
  ```
- [x] **Push pending database migrations:** — *all 99 migrations pushed to `fznjnpbomymaufuskeyt` (`2026-12-30`).*
  ```bash
  supabase db push
  ```
- [x] **Verify `pg_cron` retention schedules** on hosted Supabase SQL Editor: — *verified `cleanup_edition_interaction_throttle` (`17 3 * * *`) is `active: true` (`2026-12-28`).*
  ```sql
  SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;
  ```
  Confirm `cleanup_edition_interaction_throttle` (`17 3 * * *`) is active.
- [ ] **Optional CAPTCHA hardening (post-launch / if guest spam increases):** IPv6 `/64` prefix grouping and per-IP + global DB throttles are active in `submit-guest-intake`; adding Cloudflare Turnstile or hCaptcha requires provisioning hosted site/secret keys.

---

## 3. P1 / P2 — GitHub Repository Ruleset & CODEOWNERS Enforcement
- [x] Confirmed `.github/CODEOWNERS` references `@Keyvansar` (repository owner) on all security-sensitive paths. — *verified `2026-12-30`.*
- [ ] Updated the active GitHub ruleset on `main` (`Protection` #20888938):
  - [x] Require pull requests before merging with **minimum 1 approval** (or sole-maintainer explicit policy documented if solo). — *verified `required_approving_review_count: 1` (`2026-12-30`).*
  - [x] Enable **Require review from Code Owners**. — *verified `require_code_owner_review: true` (`2026-12-30`).*
  - [x] Enable **Dismiss stale pull request approvals when new commits are pushed**. — *verified `dismiss_stale_reviews_on_push: true` (`2026-12-30T11:12:32Z`).*
  - [x] Require passing CI status checks (`lint-and-build`, `edge-functions`, `db-authorization`, `secret-scan`). — *verified all 4 strict required checks active (`2026-12-30`).*
  - [ ] **Reduce bypass actors**: remove unnecessary `always-bypass` actors and confirm any `DeployKey` or automation bypass cannot bypass PR/review protections on `main` unintentionally. — *not exposed by unauthenticated API; review in GitHub Ruleset UI.*

---

## 4. P2 — Backup Restoration Drill & Search Performance Verification
- [x] Executed `docs/backup-restore-drill-runbook.md` against an isolated scratch database (covering `public`, `auth`, and `script-samples` Storage bucket check; prod currently has `0` `script-samples` PDFs / `0` edition references, bucket verified `public = false`; both `sync-script-samples-backup.mjs --restore` and `verify-backup-restore.mjs` fail closed against production `fznjnpbomymaufuskeyt`). — *completed 2026-12-29 on local Docker; GoTrue skew & script fixes logged in runbook.*
- [x] Ran `node scripts/verify-backup-restore.mjs --min-editions 2000 --require-rls-proof` against the restored scratch DB and logged the RTO & result in the runbook table. — *PASS (`3,198` total / `1,864` anon-visible editions; all 3 private tables `verified_permission_denied`; sentinels cleaned).*
- [x] Ran `DATABASE_URL="postgresql://..." node scripts/benchmark-search-rpcs.mjs --runs 3 --max-median-ms 250 --max-ms 500` on the restored catalog to verify end-to-end `EXPLAIN (ANALYZE, BUFFERS)` latencies (median + max), nested RPC `auto_explain` GIN trigram index usage, direct index probes, index disk footprint, and rolled-back write overhead. — *PASS via `supabase_admin` (all 9 RPCs under 250 ms median / 500 ms max; 5/5 direct + all nested `auto_explain` GIN indexes hit; 32 trgm indexes = `30.29 MB`).*

---

## 5. Agent & CLI Environment Safety Rules
- **Staging-only default for AI agents:** Automated agents and local experiments must point `.env.local` and `supabase link` at local Supabase or a dedicated staging project—never production credentials.
- **Fail-closed production write guard:** `scripts/imports/catalog-import.mjs --apply` refuses to write both when the target project ref matches production (`fznjnpbomymaufuskeyt`) **and** when the linked project ref cannot be verified, unless `--allow-production` or `ALLOW_PRODUCTION_WRITES=true` is passed explicitly after human review of the `--dry-run` report. (Note: direct `supabase db query --linked` or manual SQL bypasses this CLI rail and must follow the same staging-first discipline.)
- **Local assistant configs:** `.aistudio/`, `.claude/`, `.cursor/`, `.env`, and `.env.*` (except `.env.example`) are ignored by Git; `.agents/skills/` remains shared and credential-free.
