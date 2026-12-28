# Contributing to Farsi Plays Database

## Commit Messages

Use short, descriptive **Conventional Commits** instead of date-only messages (e.g., avoid `fix 23122026`):

```text
<type>(<optional-scope>): <imperative summary>
```

Common types:
- `feat`: new user-facing capability or RPC
- `fix`: bug fix or security/RLS hardening
- `refactor`: structural cleanup without behavior change
- `chore`: tooling, scripts, docs, or dependency updates
- `test`: unit, invariant, or E2E test additions

Examples:
- `fix(lending): split public lending_terms from private borrower_note`
- `refactor(sql): introduce jsonb search RPCs with shared filter helpers`
- `chore(scripts): move Phase B/C enricher libraries into scripts/lib`

## Database Migrations & Typed Client

1. **Schema only in `supabase/migrations/`**: Keep migrations focused on tables, indexes, RLS, triggers, and RPCs. Run bulk catalog imports through `scripts/imports/catalog-import.mjs` (see `docs/data-import-pipeline.md`) or place standalone idempotent SQL backfills in `supabase/seeds/` (see `supabase/seeds/README.md`).
2. **Verify migration invariants** before pushing:
   ```bash
   npm run check:migrations
   ```
   This verifies PostgreSQL `SQLSTATE 42P13` signature compatibility, RLS policies, `SECURITY DEFINER` hardening, and the new-migration size/bulk-INSERT guardrail.
3. **Keep `src/types/database.ts` in sync**: After pushing or applying schema/RPC changes locally, regenerate the typed Supabase client definitions:
   ```bash
   npm run db:types
   ```
   Avoid `any` and `@ts-ignore` in application code; use `Tables<'...'>`, `TablesInsert<'...'>`, `TablesUpdate<'...'>`, and `AppSupabaseClient` from `src/types/database.ts` and `src/lib/supabase.ts`.

## Scripts Organization

- Executable CLI entry points live directly under `scripts/` (e.g., `scripts/benchmark-search-rpcs.mjs`, `scripts/verify-backup-restore.mjs`, `scripts/sync-script-samples-backup.mjs`, `scripts/phaseB-enrich.mjs`, `scripts/generate-guide-audio.mjs`) and `scripts/imports/` (`catalog-import.mjs`).
- Pure, testable helper libraries live under `scripts/lib/` (e.g., `scripts/lib/restoreTargetGuard.mjs`, `scripts/lib/phaseBEnricher.mjs`, `scripts/lib/phaseCEnricher.mjs`).

## Guide Narration Audio

The interactive guide reads `/audio/guide/manifest.json` and MP3 clips from `public/audio/guide/` by default.

- To avoid growing Git object history on future regenerations, host the audio directory on external object storage or a CDN (e.g. Supabase Storage public bucket, Cloudflare R2, or S3) and set `VITE_GUIDE_AUDIO_BASE_URL` in your deployment environment (see `.env.example`).
- When regenerating clips locally with `npm run guide:audio`, re-run `npm run guide:audio:manifest` to refresh `manifest.json`.

## Pre-PR Verification

```bash
npm run check:migrations
npm run check:unused
node scripts/generate-canonical-rpc-index.mjs --check
npm run typecheck
npm run lint
npm run test
npm run build
```

## GitHub Branch Protection Ruleset Checklist

Configure the `main` branch ruleset in **GitHub → Settings → Rules → Rulesets** to protect database migrations and security boundaries:

1. **Require all 4 CI status checks to pass before merging**:
   - `lint-and-build`
   - `edge-functions`
   - `db-authorization`
   - `secret-scan`
2. **Restrict bypass actors**:
   - Remove broad **Repository admin / Repository role** and third-party **GitHub App / integration** bypass entries from the bypass list so routine pushes cannot skip migrations or authorization checks.
   - If an emergency break-glass path is needed, restrict bypass to a dedicated, audited emergency step (temporarily enable, merge hotfix, then remove immediately).
3. **Require a pull request before merging**:
   - Enable **Require a pull request before merging** and **Dismiss stale pull request approvals when new commits are pushed**.
   - **Multi-maintainer team**: require at least **1 approving review** (plus code-owner review for `supabase/migrations/` and `supabase/functions/`).
   - **Solo maintainer**: require PRs with all 4 CI checks green and zero direct pushes to `main`; set required approvals to `0` while solo, and raise to `1` as soon as a second reviewer is added.
4. **Prevent history rewriting**:
   - Keep **Block force pushes** and **Restrict deletions** enabled on `main`.
5. **Deployment proxy check (`submit-guest-intake`)**:
   - Ensure the edge proxy (Supabase / Cloudflare) overwrites `cf-connecting-ip` / `x-real-ip` on every request; `submit-guest-intake` ignores client-supplied `x-forwarded-for` headers and falls back to the TCP peer `remoteAddr`.

