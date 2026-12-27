# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-27*

## 1. Current Goal
Staged remediation of agreed Security (S1–S8), UX/Accessibility (V1–V6), and Code Hygiene/Documentation (C1, C4–C5) audit findings is complete and verified locally.

## 2. Completed & Verified
- **Security & Database Hardening (Stage 1)**:
  - `scripts/netlifyHeaders.mjs` & `vite.config.js` — Added explicit `media-src 'self' blob:` CSP directive and optional `VITE_GUIDE_AUDIO_BASE_URL` origin pinning in `media-src` and deduplicated `connect-src`.
  - `src/utils/errorReporting.ts` & `errorReporting.test.ts` — Scrubbed OAuth/recovery query params (`code`, `token`, `token_hash`, `access_token`, `refresh_token`, `id_token`, `provider_token`, `provider_refresh_token`, `type`) and URL fragments from error reports.
  - `supabase/functions/admin-user-ops/handler.ts` & `src/components/admin/AdminAuditLogTab.tsx` — Added durable `sessions_revoked` entries to `admin_audit_log` (with optional `reason` and `ban_duration`) and Persian audit-log labels.
  - `supabase/functions/submit-guest-intake/handler.ts` & `.env.example` — Added once-per-instance structured warning (`guest_rate_limit_salt_fallback`) when `GUEST_RATE_LIMIT_SALT` is unset and documented the dedicated 32+ byte secret.
  - `supabase/migrations/20261226060000_fail_closed_invites_column_grants_and_rls_initplan.sql` — Made `handle_new_user()` fail-closed to `'contributor'`, scoped `authenticated` `SELECT` column grants to hide internal `submitted_by`/`updated_by`/`created_by`/`added_by` UUIDs (with `src/utils/curatedLists.ts` returning explicit columns), and wrapped remaining `public.get_user_role()` RLS calls in `(SELECT public.get_user_role())` for `initPlan` caching.
  - `scripts/check-migration-invariants.mjs` & `tests/db/rls-authorization.test.mjs` — Enforced fail-closed invite trigger invariants, column-grant assertions for `authenticated`, and Test 19 verifying invited users receive `'contributor'`.
- **UX, Touch Targets, Accessibility & Styling (Stage 2)**:
  - Upgraded sub-40px interactive touch targets to `>= 40px` (`SiteAnnouncementBanner`, `PersonProfileHeader`, `HomePage`, `LoginForm`).
  - `src/components/LoginForm.tsx` & `src/utils/authRedirect.ts` — Wired ARIA `tablist`/`tab`/`tabpanel` attributes & arrow/Home/End keyboard navigation, anti-enumeration neutral duplicate-signup response, and safe post-login redirect handling (honoring `location.state.from` and safe `?next=`).
  - `src/index.css` & `scripts/repoHygiene.test.js` — Synced `<select>` chevron SVG strokes with `tokens.dtcg.json` OKLCH muted-ink tokens via `--select-chevron-svg` and `:dir(rtl)`/`:dir(ltr)` selectors, and improved catalog scroll anchoring with `contain-intrinsic-block-size: auto 260px`.
  - `package.json` — Declared explicit `browserslist` floor (`Chrome >= 120`, `Edge >= 120`, `Safari >= 16.4`, `iOS >= 16.4`, `Firefox >= 120`).
  - `e2e/a11y.spec.ts` & `.github/workflows/ci.yml` — Expanded Playwright `axe-core` WCAG 2.2 AA audits to authenticated routes (`/account`, `/library`, `/moderate`, `/admin`) across light & dark themes with stress fixtures (long bilingual titles, missing optional fields).
- **Code Hygiene & Living Docs (Stage 3)**:
  - `src/App.tsx` — Replaced `window.location.pathname` inside `onAuthStateChange` with `pathnameRef` synced to `location.pathname`.
  - `src/lib/supabase.ts` & `src/hooks/useUserRole.ts` — Deduplicated PostgREST `PGRST303` clock-skew and expired-JWT payload detection into shared helpers.
  - Updated `PROJECT_STATE.md`, `HANDOFF.md`, `public/audio/guide/README.md`, and `docs/canonical-rpcs.md` (**89 migrations**, **151 active public functions**, **86 verified RPCs**, **28 required indexes**).

## 3. Operational Follow-Ups & Deferred Items
- **Deploy DB & Edge Functions**: Apply `20261226060000_fail_closed_invites_column_grants_and_rls_initplan.sql` via `supabase db push` and redeploy `admin-user-ops` and `submit-guest-intake`.
- **Set Dedicated Rate-Limit Salt**: Provision a random 32+ byte `GUEST_RATE_LIMIT_SALT` secret in Supabase Edge Function secrets so `submit-guest-intake` stops emitting `guest_rate_limit_salt_fallback`.
- **Verify `pg_cron` & Warning Logs**: Confirm hosted `pg_cron` retention schedules (`SELECT jobname, schedule, active FROM cron.job;`) and monitor Postgres/Edge `WARNING` logs.
- **Manual Accessibility Check**: Run a manual 200% browser zoom pass and Persian screen-reader verification (NVDA/VoiceOver) on core flows.
- **Branch & Local Hygiene**: Delete stale local branch `fix/flag-type-enum` (`git branch -D fix/flag-type-enum`) and remove or archive any untracked local ElevenLabs scratch MP3s outside the 15 committed Gemini-TTS clips in `public/audio/guide/`.
- **Deferred Refactors**: Splitting the 6 large components (`C3`), migration squashing (`C2`), and extra TS strictness flags (`C6`) were intentionally deferred.

## 4. Run / Test Commands
- `bun install --frozen-lockfile` — install dependencies (canonical lockfile: `bun.lock`)
- `bun run lint` / `bun run typecheck` / `bun run build` — lint, TS check (app + e2e), production build
- `bun run check:migrations` / `node scripts/generate-canonical-rpc-index.mjs --check` — migration invariants & RPC index
- `bun run test` — run Vitest unit suite
- `bun run test:e2e` — run Playwright smoke, guide, workflow, public & authenticated WCAG 2.2 AA & focus-trap suites
- `deno test --frozen --config supabase/functions/deno.json supabase/functions/edge_functions.deno.test.ts` — Edge Function tests
- `node --test tests/db/rls-authorization.test.mjs` — runtime RLS suite (requires local Supabase/Docker; see `tests/db/README.md`)
