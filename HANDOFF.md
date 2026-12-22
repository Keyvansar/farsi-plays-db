# Handoff — Persian Plays Database (بانک اطلاعات نمایشنامه‌های فارسی)
*Updated: 2026-12-23 01:41*

## 1. Current Goal
CI fixes, accessibility/focus-trap hardening, SHA-pinned GitHub Actions, and the `books` RLS initPlan forward migration are complete, verified, pushed to `origin/main`, and applied to remote Supabase (`https://farsiplays.netlify.app`).

## 2. Completed & Verified
- **Recent Repo Milestones (`18b507e` → `main`)**:
  - Data enrichment: Phases A (Wikidata), B (Open Library/Wikipedia EN), C (Concord/DPS), and Gisoom/first-print workflows merged.
  - Features shipped: Lending & ownership tracking (`20261221010000`), Interactive Guide with audio narration (`GuideView`, `generate-guide-audio.mjs`), SEO metadata hooks, dark mode polish, and automated WCAG 2.2 AA audits (`e2e/a11y.spec.ts`).
  - Security & CI hardening: Migrations `20261222010000`–`20261222030000` (already applied on remote; `script_sample_path` strict UUID CHECK validated cleanly against prod) + forward migration `20261223010000_books_rls_initplan.sql` (pushed to remote), Deno Edge Function tests, PostgreSQL RLS matrix (`tests/db/rls-authorization.test.mjs`), `.github/CODEOWNERS`, and `docs/github-history-purge-runbook.md`.
- **CI, A11y & DB Fixes Shipped This Session**:
  - `tests/db/rls-authorization.test.mjs` — Fixed Test 13 mistyped column names (`email_notification_*`) and added setup/claim error assertions (committed in prior push).
  - `package-lock.json` — Removed via `git rm`; `scripts/repoHygiene.test.js` switched to `git ls-files -z` for ignored artifacts; `scripts/generate-canonical-rpc-index.mjs` normalized `\r\n`; `vite.config.js` set `testTimeout: 15_000` (committed in prior push).
  - `src/index.css` & `e2e/a11y.spec.ts` — Fixed mid-fade-in contrast flakiness (`animation-delay: 0ms !important` under reduced motion + animation/skeleton waits), expanded audits to 10 public routes × 2 themes (`/`, `/works`, `/lists`, `/guide`, `/stats`, `/submit`, `/about`, `/people`, `/publishers`, `/login`), and added real-browser focus-trap tests for `QuickSearchModal` and `#mobile-nav-drawer`.
  - `src/components/stats/StatsView.tsx` & `StatsView.test.tsx` — Removed overriding `aria-label={displayLabel}` on `BarListCard` links (added space before count) to fix WCAG 2.5.3 `label-content-name-mismatch`.
  - `src/components/search/QuickSearchModal.tsx` — Wired `getFocusableElements` + `trapTabKeyInElements` from `menuKeyboard` for Tab/Shift+Tab trapping.
  - `.github/workflows/ci.yml` — SHA-pinned `denoland/setup-deno` (`v2.0.5`) and `supabase/setup-cli` (`v3.2.0`) so all CI actions are SHA-pinned.
  - `src/utils/menuKeyboard.ts` & `menuKeyboard.test.ts` — Hardened `isElementInteractive()` to walk ancestors for `hidden` / `display: none` and use `checkVisibility({ visibilityProperty: true })` in browsers (fixing P2 tablet focus-trap escape with `sm:hidden` drawer footer); added ancestor-hidden unit test.
  - `e2e/a11y.spec.ts` — Added `768×1024` tablet `#mobile-nav-drawer` focus-trap E2E test confirming `a[href="/login"]` is hidden and Tab/Shift+Tab stays contained.
  - `tests/db/rls-authorization.test.mjs` — Added Test 14 verifying 7 parallel `submit_person_contact_request` calls across distinct recipients enforce the 5/24h cap (`5` succeed, `2` rejected).
  - `supabase/migrations/20261223010000_books_rls_initplan.sql` — Forward migration wrapping `public.get_user_role()` in `(SELECT public.get_user_role())` (initPlan caching) in `"Books are publicly viewable"` (applied cleanly via `supabase db push`).
- **Verified Passing in This Session**:
  - `bun run check:migrations` (79 migrations, 67 RPCs, 26 required indexes OK)
  - `node scripts/generate-canonical-rpc-index.mjs --check` (124 active functions, 79 migrations)
  - `bun run lint` (0 warnings, 0 errors, 354 files) & `bun run typecheck` (`tsc --noEmit && tsc -p tsconfig.e2e.json --noEmit`)
  - `bunx vitest run src/components/stats/StatsView.test.tsx` (2/2 passed); full suite passed prior to `StatsView` edit (75/75 files, 412/412 tests)
  - `bun run build` (clean production build)
  - `bun run test:e2e` (**32/32 Playwright tests passed**, including 20 route/theme WCAG 2.2 AA audits and 3 real-browser focus-trap tests: `QuickSearchModal`, mobile 390px, tablet 768px)
  - `bunx vitest run src/utils/menuKeyboard.test.ts src/components/keyboardNavigation.test.tsx` (2/2 files, 12/12 tests passed)
  - `node --check tests/db/rls-authorization.test.mjs` (syntax OK; Test 14 awaits CI / local Docker run)
  - `supabase db push --yes` & `supabase migration list` (`20261223010000` present on both `local` and `remote`)

## 3. Key Files & Symbols
- `.github/workflows/ci.yml` — All 5 GitHub Actions SHA-pinned.
- `e2e/a11y.spec.ts` — 10 public routes × 2 themes `axe-core` audits + `QuickSearchModal` & `#mobile-nav-drawer` focus-trap E2E tests.
- `src/components/stats/StatsView.tsx` & `StatsView.test.tsx` — WCAG 2.5.3 accessible name fix.
- `src/components/search/QuickSearchModal.tsx` — Native `<dialog>` Tab/Shift+Tab focus trap.
- `supabase/migrations/20261223010000_books_rls_initplan.sql` — Latest applied migration (initPlan role caching on `public.books`).
- `docs/canonical-rpcs.md` — Auto-generated RPC index (79 migrations, 124 active functions).

## 4. Open Issues / Blockers
- **Untracked local audio files**: 15 `public/audio/guide/ElevenLabs_*.mp3` files left untracked/untouched (not staged in this commit).
- **Authenticated a11y pass**: `e2e/a11y.spec.ts` covers public routes only; authenticated surfaces (`/account`, `/library`, `/moderate`, `/admin`) still need a local-Supabase or manual a11y/focus-trap pass.
- **Query-plan monitoring**: Monitor `books` RLS `EXPLAIN ANALYZE` plans as catalog size grows.
- **Stale local branch**: `fix/flag-type-enum` (`86e93da`, ahead 40 / behind 40 vs origin).

## 5. Run / Test Commands
- `bun install --frozen-lockfile` — install dependencies (canonical lockfile: `bun.lock`)
- `bun run dev` — start local dev server
- `bun run lint` / `bun run typecheck` / `bun run build` — lint, TS check (app + e2e), production build
- `bun run check:migrations` / `node scripts/generate-canonical-rpc-index.mjs --check` — migration invariants & RPC index
- `bun run test` — run Vitest unit suite
- `bun run test:e2e` — run Playwright smoke, guide, workflow, WCAG 2.2 AA & focus-trap suites
- `node --test tests/db/rls-authorization.test.mjs` — runtime RLS suite (requires local Supabase/Docker; see `tests/db/README.md`)

## 6. Immediate Next Step
Verify all 4 GitHub Actions checks (`lint-and-build`, `db-authorization`, `edge-functions`, `secret-scan`) pass on `main`, and decide whether to rename/wire/remove the 15 untracked `public/audio/guide/ElevenLabs_*.mp3` files.
