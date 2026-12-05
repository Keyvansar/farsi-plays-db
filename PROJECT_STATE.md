# Farsi Plays Database — Project State (2026-12-05)

> Purpose: seed document for a fresh AI chat session or developer onboarding. Contains everything needed to continue work without prior context.

---

## 1. Overview

- **Project:** بانک اطلاعات نمایشنامه‌های فارسی / Farsi Plays Database
- **Mission:** open-source, research-oriented catalog of Persian-language plays and performance texts
- **Live:** https://farsiplays.netlify.app
- **Repo:** https://github.com/Keyvansar/farsi-plays-db
- **Version:** 0.1.0
- **UI:** Persian, RTL (`dir="rtl"` on containers). No i18n yet. Bilingual README.

## 2. Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19 + Vite 8 (manual vendor chunk splitting) |
| Styling | Tailwind CSS 4 + self-hosted `IRANSans` `.woff2` |
| Data Fetching / Cache | TanStack React Query 5 (`staleTime: 30s`, `retry: 1`) |
| Forms / Validation | React Hook Form 7 + Zod 4 |
| Routing | React Router DOM 7 (lazy route bundles) |
| Backend / DB | Supabase (PostgreSQL + Auth + RLS + PL/pgSQL RPCs) |
| Types / Linting | TypeScript 7 (`strict: true`, `allowJs: true`) + Oxlint |
| Testing | Vitest 4 + React Testing Library + jsdom |
| Package Manager & Hosting | pnpm (`pnpm-lock.yaml`) + Netlify (`netlify.toml`) |

## 3. Repository Structure

```text
src/
├── App.jsx                         # Auth state, lazy routes, role-gated /moderate, ProfileSetupGate
├── main.jsx                        # QueryClientProvider setup
├── vite-env.d.ts                   # Vite import.meta.env type declarations
├── types/index.ts                  # Shared domain & filter TypeScript interfaces
├── constants/editionConstants.ts   # Canonical status, language, ref-type, and role labels/options
├── lib/supabase.ts                 # Typed Supabase client (import.meta.env)
├── schemas/editionSchema.ts        # Shared Zod schema (Submit + Edit single source of truth)
├── utils/textUtils.ts              # normalizeFarsi, parseNamesToArray, joinNamesFromArray, sanitizeUrl
├── hooks/
│   ├── useSearch.ts                # URL-synced search/filters + React Query search_editions RPC
│   ├── useDuplicateDetection.ts    # React Query duplicate title search + merge/edition mode state
│   ├── useSubmitDraft.ts           # Debounced localStorage draft persistence
│   ├── useCastTotal.ts             # Shared cast auto-calculation (men + women + nonspecific)
│   └── useUserRole.ts              # React Query get_user_role RPC hook ({ role, canModerate, isAdmin })
└── components/
    ├── LoginForm.jsx
    ├── SubmitView.jsx              # Draft persistence, duplicate detection, role-aware submission
    ├── ModerationView.jsx          # Pending queue, optimistic bulk approve/reject via RPC
    ├── AccountView.jsx             # Profile display, display name + password update
    ├── ResetPasswordView.jsx       # /reset-password route (Supabase recovery token)
    ├── ui/
    │   ├── Modal.jsx               # Focus trap, Escape, aria-modal, backdrop click
    │   ├── ErrorBoundary.jsx       # Class error boundary wrapping each route
    │   ├── FieldError.jsx          # role="alert" error text, aria-describedby wiring
    │   └── AutocompleteSelect.jsx  # Debounced multi-select autocomplete
    ├── search/
    │   ├── SearchView.jsx          # Search bar, role-aware sidebar & modals
    │   ├── FilterSidebar.jsx       # RPC-backed autocomplete + scalar/boolean filters
    │   ├── SearchResults.jsx / PlayCard.jsx / SearchSkeleton.jsx / Pagination.jsx
    │   ├── PlayDetailModal.jsx     # Full details, sanitized links, other editions switcher, role-gated Edit
    │   ├── EditModal.jsx           # Moderators: direct edit with diff confirmation + work linking
    │   ├── EditSuggestModal.jsx    # mode: 'suggest' | 'flag' (Sonner toast feedback)
    │   └── DeleteConfirmModal.jsx  # Structured delete_suggestion proposals
    └── submit/
        ├── submitActions.ts        # Typed payload builder, direct writes, queued proposals, linking, getEditionFull
        ├── RequiredFields.jsx      # Title, playwright, source language, translator
        ├── OptionalFields.jsx      # Publication status, collection, years, ISBN, cast, tags, links
        ├── TagsSection.jsx         # Controlled tag list via useWatch/setValue + normalizeFarsi
        ├── ExternalLinksSection.jsx# Validated http(s) references with lockedFields support
        └── DuplicateWarning.jsx    # Match picker + complete / new_edition mode selector
```

Root & DB files: `README.md`, `ROADMAP.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE` (MIT), `.env.example`, `.prettierrc`, `.oxlintrc.json`, `netlify.toml`, `tsconfig.json`, `vite.config.js`, `.github/workflows/ci.yml` (lint, typecheck, test, build), `supabase/migrations/`, and synced `supabase_schema.sql`.

## 4. Database & Security Model (Supabase PostgreSQL)

### Core Tables
- `works` (`playwright_fa[]`, `source_language`, `original_title`, `alternative_titles[]`)
- `farsi_editions` (`work_id` FK, `title_fa`, `translator_fa[]`, `publisher`, `publication_status`, years solar/gregorian/original, `isbn`, `page_count`, `cast_*`, `synopsis`, `is_verified`, `flag_count`, `is_in_collection`, `collection_title`)
- `taxonomy` (`label_fa`, `category`, `is_approved`) & `edition_tags` (M2M)
- `external_references` (`url` CHECK `^https?://`, `ref_type`)
- `pending_submissions` (`action_type`: `new_submission` | `edit_suggestion` | `flag` | `delete_suggestion`; `payload` jsonb)
- `edit_history`, `flags` (unique index on `(edition_id, user_id, flag_type) WHERE user_id IS NOT NULL`), `user_roles` (`guest` | `contributor` | `moderator` | `admin`), `contributor_stats`

### RPCs (`SECURITY DEFINER` with `SET search_path TO 'public'`) & Permissions
- `search_editions(...)` — server-side filtering, pagination, `total_count`; forces `verified_only = true` for non-moderators (`20260825141753`).
- `get_edition_full(p_edition_id)` — full edition + work + tags + links; returns empty for unverified rows unless caller is `moderator`/`admin` (`20260825141753`).
- `search_playwrights`, `search_translators`, `search_tags` — prefix/approved autocomplete RPCs.
- `search_duplicates`, `search_editions_for_linking` — restricted to `authenticated` (revoked from `PUBLIC`/`anon`).
- `get_user_role()` — returns caller's `user_role_enum` (0-argument RPC used by `useUserRole`).
- `approve_pending_submission(submission_id)` — moderator/admin only; strict field whitelist (`v_allowed_fields` including `alternative_titles` routed to `works`), honors `existing_work_id`, splits comma/Persian-comma arrays (`20261125000000`).
- `reject_pending_submission(submission_id, reason)` — moderator/admin only.
- `resolve_flag(flag_id, resolution)` — moderator/admin only (`20260824212103` + `20261125000000` fix).

### Triggers
- `handle_new_user` — invited users (`invited_at IS NOT NULL`) auto-receive `moderator` role in `user_roles`.
- Farsi normalization and `updated_at` triggers on `works`, `farsi_editions`, and `taxonomy`.

## 5. React Query Cache Keys

- `['search_editions', debouncedSearchTerm, searchScope, debouncedFilters, page]`
- `['duplicate_detection', normalizedTitle]`
- `['other_editions', workId, editionId]`
- `['pending_submissions']`
- `['user_role', userId]`

Write mutations (`EditModal`, `ModerationView`, `SubmitView`) invalidate `['search_editions']` and `['other_editions']` as appropriate so views stay fresh without manual reloads.

## 6. Deployment & Operational Notes

- **Migrations:** All 7 migrations (through `20261205120000_sprint2_discovery_filters_and_people.sql`) are applied and synced on remote Supabase (`fznjnpbomymaufuskeyt`).
- **Auth config:** Supabase Site URL `https://farsiplays.netlify.app`, redirect includes `/reset-password`; first-login `ProfileSetupGate` in `App.jsx` requires `display_name` + password.

## 7. Next Priorities (see `ROADMAP.md`)

1. **Completed — Sprint 1:** `duration_minutes`, `cast_age_groups`, `unofficial`/`online` statuses, local DramaOnline `.mrc` CLI (`scripts/mrc-enrich.mjs`), and first batch of 6 enriched editions applied.
2. **Completed — Sprint 2:** Gender-specific cast filters (`cast_women`, `cast_men`, `cast_nonspecific`), quick monologue toggle, duration & age-group filters, work-grouped editions view (`WorkGroupCard`), and Playwright/Translator directory & profile pages (`/people`, `/playwright/:name`, `/translator/:name`).
3. **Sprint 3:** Server-side rate limiting, open contributor signup with email verification, unverified badges for Phase 2/3, 3-flag auto-hide, and Phase 2 (`productions` table + staged unpublished plays).
4. **Sprint 4:** Phase 3 (unproduced scripts with mandatory synopsis + sample excerpt upload + privacy-preserving study/staging request relay across all phases).

## 8. Quick Commands

```bash
pnpm install        # install dependencies
pnpm run dev        # local Vite dev server
pnpm run lint       # oxlint (0 warnings, 0 errors)
pnpm run typecheck  # tsc --noEmit
pnpm run test       # vitest run
pnpm run build      # production bundle
```
