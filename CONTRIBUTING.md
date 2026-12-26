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

1. **Schema only in `supabase/migrations/`**: Keep migrations focused on tables, indexes, RLS, triggers, and RPCs. Put bulk data imports and publisher backfills in `supabase/seeds/` (see `supabase/seeds/README.md`).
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

- Executable CLI entry points live directly under `scripts/` (e.g., `scripts/phaseB-enrich.mjs`, `scripts/phaseC-enrich.mjs`, `scripts/generate-guide-audio.mjs`).
- Pure, testable helper libraries live under `scripts/lib/` (e.g., `scripts/lib/phaseBEnricher.mjs`, `scripts/lib/phaseCEnricher.mjs`).

## Guide Narration Audio

The interactive guide reads `/audio/guide/manifest.json` and MP3 clips from `public/audio/guide/` by default.

- To avoid growing Git object history on future regenerations, host the audio directory on external object storage or a CDN (e.g. Supabase Storage public bucket, Cloudflare R2, or S3) and set `VITE_GUIDE_AUDIO_BASE_URL` in your deployment environment (see `.env.example`).
- When regenerating clips locally with `npm run guide:audio`, re-run `npm run guide:audio:manifest` to refresh `manifest.json`.

## Pre-PR Verification

```bash
npm run check:migrations
npm run typecheck
npm run lint
npm run test
npm run build
```
