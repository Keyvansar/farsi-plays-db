# Pre-Launch Operator & Security Gate Checklist

This checklist tracks all remote/operator-only controls that cannot be executed or verified from a local workspace, alongside the exact commands to verify them before production launch.

---

## 1. P1 — Historical Backup CSV Purge Verification (`docs/github-history-purge-runbook.md`)
- [ ] Completed Steps 1–3 of `docs/github-history-purge-runbook.md` (rewrote all branches/tags via `git-filter-repo` and force-pushed).
- [ ] **Step 4:** Submitted GitHub Support request to purge cached commits/raw views for the removed backup CSV paths.
- [ ] **Step 5:** Verified that every previously committed raw URL returns **HTTP 404** (run from an unauthenticated shell):
  ```bash
  curl -s -o /dev/null -w "%{http_code}\n" "https://raw.githubusercontent.com/<owner>/<repo>/<OLD_COMMIT_SHA>/backups/<filename>.csv"
  ```
- [ ] Recorded completion date & operator initials in internal release log (do not commit raw PII or old commit contents).

---

## 2. P2 — Hosted Supabase Secrets, Cron & Deploy Sync
- [ ] **Provision `GUEST_RATE_LIMIT_SALT`** (eliminates service-role-key fallback in `submit-guest-intake`):
  ```bash
  supabase secrets set GUEST_RATE_LIMIT_SALT="$(openssl rand -hex 32)"
  ```
- [ ] **Push pending migrations & deploy all Edge Functions** (eliminates deploy drift):
  ```bash
  supabase db push
  supabase functions deploy submit-guest-intake
  supabase functions deploy admin-user-ops
  supabase functions deploy get-script-sample-url
  supabase functions deploy notify-contact-request
  supabase functions deploy upload-script-sample
  ```
- [ ] **Verify `pg_cron` retention schedules** on hosted Supabase:
  ```sql
  SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobname;
  ```
- [ ] **Optional post-deploy Storage lock-down**: Once `upload-script-sample` is deployed and verified live, optionally restrict direct client `INSERT` on `storage.objects` for `script-samples` so all uploads flow exclusively through the server-side `%PDF-` verifier.

---

## 3. P2 — GitHub Repository Branch Protection
- [ ] Verified `@ksarreshteh` (or current owner handle) in `.github/CODEOWNERS`.
- [ ] Enabled branch protection / ruleset on `main`:
  - Require pull requests before merging (minimum 1 approval).
  - Require Code Owner review for migrations, Edge Functions, CI workflows, and RLS tests.
  - Require passing CI status checks (`lint-and-build`, `edge-functions`, `db-authorization`, `secret-scan`).
  - Removed unnecessary bypass actors; restricted deploy keys to deployment-only workflows.

---

## 4. P2 — Backup Restoration Drill
- [ ] Executed `docs/backup-restore-drill-runbook.md` against an isolated scratch database.
- [ ] Ran `node scripts/verify-backup-restore.mjs` against the restored scratch DB and archived the timing/integrity result.

---

## 5. Agent & CLI Environment Safety Rules
- **Staging-only default for AI agents:** Automated agents and local experiments must point `.env.local` and `supabase link` at local Supabase or a dedicated staging project—never production credentials.
- **Production write guard:** `scripts/imports/catalog-import.mjs --apply` refuses to write against the production project ref (`fznjnpbomymaufuskeyt`) unless `--allow-production` or `ALLOW_PRODUCTION_WRITES=true` is passed explicitly after human review of the `--dry-run` report.
- **Local assistant configs:** `.aistudio/`, `.claude/`, `.cursor/`, `.env`, and `.env.*` (except `.env.example`) are ignored by Git; `.agents/skills/` remains shared and credential-free.
