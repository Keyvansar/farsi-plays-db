# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-23 00:51*

## 1. Current Goal
Fix both failing GitHub Actions CI checks from commit `72e10c0` (`CI / db-authorization` and `CI / lint-and-build`) and prepare the repository for a green push on `main` (`https://farsiplays.netlify.app`). Changes are currently **uncommitted** in the working tree for review.

## 2. Completed & Verified
- **Recent Repo Milestones (`18b507e` → `72e10c0` on `main`)**:
  - Data enrichment: Phases A (Wikidata), B (Open Library/Wikipedia EN), C (Concord/DPS), and Gisoom/first-print workflows merged (`addf4e5`, `7a87a6b`, `c7ac45e`).
  - Features shipped: Lending & ownership tracking (`20261221010000`, `LibraryLendingSection`, `PlayHoldersSection`, `BorrowRequestModal`), Interactive Guide with audio narration (`GuideView`, `generate-guide-audio.mjs`), SEO metadata hooks, dark mode polish, and automated WCAG 2.2 AA audits (`e2e/a11y.spec.ts`).
  - Security & CI hardening: Migrations `20261222010000`–`20261222030000` (rate-limit trigger & advisory locks, shared-work year guard, email notification delivery states, sybil-resistant 24h trusted flags, `books` RLS visibility, strict UUID sample paths), Deno Edge Function tests (`supabase/functions/edge_functions.deno.test.ts`), PostgreSQL RLS matrix (`tests/db/rls-authorization.test.mjs`), Dependabot action bumps, `.github/CODEOWNERS`, and `docs/github-history-purge-runbook.md`.
- **Today's Uncommitted CI Fixes**:
  - `tests/db/rls-authorization.test.mjs` — Fixed Test 13 mistyped column names (`notification_*` → `email_notification_status`, `email_notification_attempts`, `email_notification_updated_at`, `email_notification_last_error`), added `requester_user_id` filter matching `notify-contact-request`, and added assertions on setup queries and claim errors.
  - `package-lock.json` — Removed via `git rm` (re-introduced accidentally in `5326915`, breaking `scripts/repoHygiene.test.js` in CI).
  - `scripts/repoHygiene.test.js` — Switched ignored artifact checks (`backups/`, `*.csv`, debug `*.html`, `supabase/.temp/`) to `git ls-files -z` (with filesystem fallback if `.git` is absent) while keeping strict tracked + on-disk exclusion for `package-lock.json`.
  - `scripts/generate-canonical-rpc-index.mjs` — Normalized `\r\n` to `\n` in `--check` mode for Windows compatibility.
  - `vite.config.js` — Set Vitest `testTimeout: 15_000` to prevent 5s boundary timeouts in heavy `userEvent` suites.
  - `src/index.css` & `e2e/a11y.spec.ts` — Added `animation-delay: 0ms !important` under `@media (prefers-reduced-motion: reduce)`, emulated reduced motion in `e2e/a11y.spec.ts`, and awaited `[aria-busy="true"]` clearance and finite Web Animations so `axe-core` never measures `/lists` `.catalog-stagger-item` cards mid-fade-in (`opacity < 1`).
- **Verified Passing in This Session (local)**:
  - `bun install --frozen-lockfile` (installed `@axe-core/playwright@4.14.1`)
  - `bun audit --audit-level=high` (0 vulnerabilities, 291 packages)
  - `bun run lint` (0 warnings, 0 errors, 354 files)
  - `bun run typecheck` (`tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit`)
  - `bun run check:migrations` (78 migrations, 67 RPCs, 26 indexes OK)
  - `node scripts/generate-canonical-rpc-index.mjs --check` (124 active functions, 78 migrations)
  - `bun run test` (75/75 files, 412/412 tests passed)
  - `bun run build` (clean build in 1.75s)
  - `bun run test:e2e` (19/19 Playwright tests passed, including all 10 `e2e/a11y.spec.ts` WCAG 2.2 AA audits in light & dark themes)
  - `node --check tests/db/rls-authorization.test.mjs` (syntax OK)

## 3. Key Files & Symbols
- `tests/db/rls-authorization.test.mjs` — **modified** (Test 13 notification claim columns & assertions).
- `scripts/repoHygiene.test.js` — **modified** (tracks git-indexed files for `.gitignore`d artifacts).
- `scripts/generate-canonical-rpc-index.mjs` — **modified** (CRLF normalization in `--check`).
- `vite.config.js` — **modified** (`test.testTimeout: 15_000`).
- `package-lock.json` — **deleted (staged)** (`git rm package-lock.json`).
- `supabase/migrations/20261222010000_audit_security_and_relay_hardening.sql` — defines `email_notification_*` columns on `public.person_contact_requests`.
- `supabase/migrations/20261222030000_audit_db_hardening_phase2.sql` — latest migration (S2, S3, S4, S6 hardening).
- `supabase/functions/notify-contact-request/index.ts` — canonical `email_notification_*` claim update query.
- `docs/canonical-rpcs.md` — auto-generated RPC index; `docs/github-history-purge-runbook.md` — history scrub steps.

## 4. Open Issues / Blockers
- **Uncommitted changes** in working tree (`D  package-lock.json`, `M` on the 4 files above, plus updated `HANDOFF.md`).
- **`CI / db-authorization` runtime test not executed locally** — Docker Desktop was not running in this session; must verify Test 13 on GitHub Actions CI after pushing (or locally after starting Docker).
- **Local ignored files**: `backups/` and `supabase/.temp/cli-latest` still exist locally (gitignored); see `docs/github-history-purge-runbook.md` if historical `backups/` purge on GitHub/local clone is still pending.
- **Stale local branch**: `fix/flag-type-enum` (`86e93da`, ahead 40 / behind 40 vs origin).

## 5. Run / Test Commands
- `bun install --frozen-lockfile` — install dependencies (canonical lockfile: `bun.lock`)
- `bun run dev` — start local dev server
- `bun run lint` / `bun run typecheck` / `bun run build` — lint, TS check (app + e2e), production build
- `bun run check:migrations` — validate SQL migration invariants
- `node scripts/generate-canonical-rpc-index.mjs --check` — verify `docs/canonical-rpcs.md`
- `bun run test` — run Vitest unit suite
- `bun run test:e2e` — run Playwright smoke, guide, workflow & `axe-core` WCAG 2.2 AA audits
- `node --test tests/db/rls-authorization.test.mjs` — runtime RLS suite (requires local Supabase/Docker; see `tests/db/README.md`)

## 6. Immediate Next Step
Review `git diff` and `git status`, commit and push the CI fixes (plus `HANDOFF.md`), and confirm all 4 GitHub Actions checks (`lint-and-build`, `db-authorization`, `edge-functions`, `secret-scan`) pass on `main`.
