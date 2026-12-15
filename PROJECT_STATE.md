# Farsi Plays Database — Project State (2026-12-14)

> Purpose: seed document for a fresh AI chat session or developer onboarding. Contains everything needed to continue work without prior context.

---

## 1. Overview

- **Project:** بانک اطلاعات نمایشنامه‌های فارسی / Farsi Plays Database
- **Mission:** open-source, research-oriented catalog of Persian-language plays, books/anthologies, playwrights, translators, and publishers
- **Live:** https://farsiplays.netlify.app
- **Repo:** https://github.com/Keyvansar/farsi-plays-db
- **Version:** 0.1.0
- **UI:** Persian, RTL (`dir="rtl"` on root `<html>`), light/dark theme synced via `tokens.dtcg.json` and `src/index.css`. Bilingual README.

## 2. Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19 + Vite 8 (vendor chunk splitting + lazy route & modal bundles) |
| Styling | Tailwind CSS 4 + metric-harmonized `IBM Plex Sans` (Latin) & `Vazirmatn` Variable (Arabic/Persian) |
| Data Fetching / Cache | TanStack React Query 5 (`staleTime: 30s`, `retry: 1`, centralized invalidation in `cacheInvalidation.ts`) |
| Forms / Validation | React Hook Form 7 + Zod 4 (loaded lazily only on Submit & Edit flows) |
| Routing | React Router DOM 7 (lazy route bundles) |
| Backend / DB | Supabase (PostgreSQL + Auth + RLS + PL/pgSQL RPCs, schema governed by `supabase/migrations/`) |
| Types / Linting | TypeScript 7 (`strict: true`, `allowJs: false`, 100% `.ts`/`.tsx` under `src/`) + Oxlint (`0 warnings, 0 errors`) |
| Testing | Vitest 4 + React Testing Library + jsdom + SQL migration invariant verifier |
| Package Manager & Hosting | pnpm (`pnpm-lock.yaml`) + Netlify (`netlify.toml` with CSP & security headers) |

## 3. Repository Structure

```text
src/
├── App.tsx                         # Auth state, lazy routes, role-gated /moderate, ProfileSetupGate
├── main.tsx                        # QueryClientProvider setup
├── index.css                       # Semantic design tokens, Tailwind CSS 4, IBM Plex Sans + Vazirmatn
├── vite-env.d.ts                   # Vite import.meta.env type declarations
├── types/index.ts                  # Shared domain, book, edition, moderation, & filter TypeScript interfaces
├── constants/editionConstants.ts   # Canonical status, language, ref-type, age-group, flag, & role labels
├── lib/supabase.ts                 # Typed Supabase client (import.meta.env)
├── schemas/
│   ├── editionSchema.ts            # Shared Zod schema (Submit + Edit single source of truth)
│   └── stagedPlaySchema.ts         # Phase 2 Zod schema for staged unpublished plays & productions
├── utils/
│   ├── bilingual.ts                # Persian numerals, written-year formatting, RTL arrow mirroring
│   ├── cacheInvalidation.ts        # Centralized React Query invalidation helpers
│   ├── catalogExport.ts            # Public capped CSV (BOM + formula neutralization) & JSON research exporter
│   ├── formErrorUtils.ts           # Deterministic RHF error summary builder
│   ├── textUtils.ts                # normalizeFarsi, parseNamesToArray, joinNamesFromArray, sanitizeUrl
│   └── theme.ts                    # Theme toggle & persistence
├── hooks/
│   ├── useSearch.ts                # URL-synced play search/filters + optional groupByWork (?grouped=1) + search_editions RPC
│   ├── useSearchBooks.ts           # URL-synced book search/filters + fetchBooksPage + search_books RPC
│   ├── useSearchProductions.ts     # URL-synced staged unpublished plays search + fetchProductions + search_productions RPC
│   ├── useSearchSuggestions.ts     # Fuzzy "Did you mean?" suggestions RPC
│   ├── useDuplicateDetection.ts    # Duplicate title search + merge/edition mode state
│   ├── usePageMeta.ts              # Dynamic document title & meta description per route
│   ├── useSubmitDraft.ts           # Debounced localStorage draft persistence (strips PII, storage-safe)
│   ├── useCastTotal.ts             # Shared cast auto-calculation (men + women + nonspecific)
│   ├── useDebouncedValue.ts        # Generic debounce hook
│   ├── usePersonSuggestions.ts     # Playwright/translator datalist autocomplete + resolve_person_latin_names lookup
│   └── useUserRole.ts              # React Query get_user_role RPC hook ({ role, canModerate, isAdmin })
└── components/
    ├── LoginForm.tsx               # Login, password recovery, & open email-verified contributor signup
    ├── SubmitView.tsx              # Single play, collection book, & staged unpublished play submission
    ├── ModerationView.tsx          # Pending queue + flagged/unverified staged plays review tab
    ├── AccountView.tsx             # Profile display, display name + password update, MyContributionsSection
    ├── account/MyContributionsSection.tsx # Contributor tracking of submitted plays/productions & pending suggestions
    ├── ResetPasswordView.tsx       # /reset-password route (Supabase recovery token)
    ├── people/                     # PeopleDirectoryView, PersonProfileView (/people, /playwright/:name, /translator/:name)
    ├── publishers/                 # PublishersDirectoryView, PublisherProfileView (/publishers, /publisher/:name)
    ├── stats/StatsView.tsx         # Catalog statistics dashboard (/stats via get_catalog_stats RPC)
    ├── ui/
    │   ├── Modal.tsx               # Focus trap, Escape (nested-safe), aria-modal, backdrop click
    │   ├── ErrorBoundary.tsx       # Class error boundary wrapping each route
    │   ├── FieldError.tsx          # role="alert" error text, aria-describedby wiring
    │   ├── FormErrorSummary.tsx    # Accessible RHF validation error summary banner
    │   ├── SortControl.tsx         # Reusable sort selector (plays/books/productions)
    │   └── AutocompleteSelect.tsx  # Debounced multi-select autocomplete
    ├── search/
    │   ├── SearchView.tsx          # 3-tab catalog (?view=plays|books|productions), work grouping toggle, ExportMenu, lazy modals
    │   ├── ExportMenu.tsx          # Public CSV/JSON research export dropdown (1,000-row cap)
    │   ├── FilterSidebar.tsx       # RPC-backed autocomplete + phase/director/city/festival & scalar filters
    │   ├── SearchResults.tsx / PlayCard.tsx / BookCard.tsx / ProductionCard.tsx / SearchSkeleton.tsx / Pagination.tsx
    │   ├── PlayDetailModal.tsx / PlayPageView.tsx  # Play details, edition switcher, ProductionsSection, edit history
    │   ├── ProductionsSection.tsx                  # Chronological stage production history & inline add-revival form
    │   ├── BookDetailModal.tsx / BookPageView.tsx  # Book details, plays list, moderator editing & extraction
    │   ├── CompareEditionsModal.tsx                # Side-by-side edition comparison
    │   ├── EditModal.tsx           # Moderators: transactional direct edit (update_edition_direct RPC)
    │   ├── OwnerStagedPlayEditModal.tsx # Verified contributors: edit own unverified staged_unpublished play metadata
    │   ├── BookEditModal.tsx       # Moderators: book edit & play extraction
    │   ├── BookEditSuggestModal.tsx # Users/guests: book-level edit suggestions (submission_kind: 'book_edit')
    │   ├── EditSuggestModal.tsx    # mode: 'suggest' | 'flag' (expanded play fields + report_edition_flag RPC)
    │   ├── EditHistorySection.tsx  # Audit trail renderer
    │   └── DeleteConfirmModal.tsx  # Structured delete_suggestion proposals
    └── submit/
        ├── submitActions.ts        # Payload builders, transactional direct writes, staged plays/productions, flags
        ├── StagedPlaySubmitForm.tsx / ProductionCrewEditor.tsx / CollectionSubmitForm.tsx / PlayItemsEditor.tsx / playDraftHelpers.ts
        ├── RequiredFields.tsx / OptionalFields.tsx / TagsSection.tsx / ExternalLinksSection.tsx / DuplicateWarning.tsx
```

Root & DB files: `README.md`, `ROADMAP.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE` (MIT), `tokens.dtcg.json`, `docs/ui-spec.md`, `.env.example`, `.prettierrc`, `.oxlintrc.json`, `netlify.toml`, `tsconfig.json`, `vite.config.js`, `.github/workflows/ci.yml` (lint, typecheck, migration invariants, test, build), `scripts/check-migration-invariants.mjs`, `scripts/mrc-enrich.mjs`, `scripts/mrcParser.mjs`, and `supabase/migrations/` (single source of truth; `supabase_schema.sql` is a historical `2026-12-05` snapshot).

## 4. Database & Security Model (Supabase PostgreSQL)

### Core Tables
- `works` (`playwright_fa[]`, `playwright_latin[]`, `playwright_aliases[]`, `source_language`, `original_title`, `title_en`, `alternative_titles[]`, `written_year`, `written_year_calendar`)
- `books` (`title_fa`, `publisher`, `isbn`, `publication_year_solar`, `publication_year_gregorian`, `total_page_count`, `is_collection`, `publication_status`)
- `farsi_editions` (`work_id` FK, `book_id` FK, `title_fa`, `translator_fa[]`, `translator_latin[]`, `publisher`, `publication_status` incl. `'staged_unpublished'`, years solar/gregorian/original, `original_year_calendar`, `isbn`, `page_count`, `page_range`, `position_in_book`, `cast_*`, `duration_minutes`, `cast_age_groups[]`, `synopsis`, `is_verified`, `submitted_by`, `is_auto_hidden`, `auto_hidden_at`, `flag_count`, `is_in_collection`, `collection_title`)
- `productions` (`work_id` FK, `farsi_edition_id` FK, `director_fa[]`, `cast_fa[]`, `crew` jsonb `[{role, name}]`, `venue`, `city`, `year_solar`, `year_gregorian`, `theater_group`, `festival`, `source_url` CHECK `^https?://`, `notes`, `is_premiere`, `submitted_by`, `is_verified`, `is_auto_hidden`)
- `taxonomy` (`label_fa`, `category`, `is_approved`) & `edition_tags` (M2M)
- `external_references` (`url` CHECK `^https?://`, `ref_type`, `title`)
- `person_profiles` & `publisher_profiles` (bios/metadata for directory & profile pages)
- `pending_submissions` (`action_type`: `new_submission` | `edit_suggestion` | `flag` | `delete_suggestion`; `payload` jsonb; hardened RLS with insert rate limit)
- `edit_history`, `flags` (unique index on `(edition_id, user_id, flag_type) WHERE user_id IS NOT NULL`), `user_roles` (`guest` | `contributor` | `moderator` | `admin`), `contributor_stats`

### Key RPCs (`SECURITY DEFINER` with `SET search_path TO 'public'`) & Permissions
- `search_editions(..., group_by_work boolean DEFAULT false)`, `search_books(...)`, `search_productions(...)` — server-side filtering, optional work-level grouping (`DISTINCT ON (work_id)` + `matched_edition_count`), normalized Farsi/publisher/production trigram search, bounded `page_number`/`page_size`, LIKE wildcard escaping (`escape_like_pattern`), and role-aware Phase 2 visibility gating (publicly visible unverified `staged_unpublished` rows with `submitted_by IS NOT NULL AND is_auto_hidden = false`; Phase 1 unverified & auto-hidden rows stay moderator-only).
- `get_edition_full(p_edition_id)`, `get_book_detail(p_book_id)` — full play/book detail including `external_references.title` and `productions[]`; gated for Phase 1 unverified and auto-hidden rows unless moderator/admin.
- `get_people_directory`, `get_person_profile`, `get_publishers_directory`, `get_publisher_profile`, `get_catalog_stats`, `suggest_search_terms` — public discovery and stats RPCs with bounded pagination and LIKE escaping.
- `search_playwrights`, `search_translators`, `search_tags`, `resolve_person_latin_names` — prefix/approved autocomplete & Latin-name resolution RPCs.
- `search_duplicates` (authenticated) and `search_editions_for_linking` (moderator/admin only).
- `get_user_role()`, `is_email_confirmed()` — role & email-verification checks.
- `create_staged_play`, `add_staged_production`, `update_staged_play_by_owner`, `update_production_direct`, `delete_production_direct`, `report_edition_flag` — Phase 2 contributor & moderator RPCs enforcing `is_email_confirmed()`, per-user rate limits, ownership/role checks, URL validation, crew sanitization, `edit_history` audit logging, and 3-distinct-user auto-hide on unverified staged plays.
- `get_my_contributions()` — authenticated contributor tracking of own pending/approved/rejected submissions and submitted editions/productions.
- `get_flagged_editions`, `moderate_flagged_edition` — moderator/admin queue for auto-hidden, flagged, and unverified staged plays (`verify_restore` | `keep_hidden` | `delete`).
- `create_edition_direct`, `update_edition_direct`, `create_collection_book`, `update_book_direct`, `extract_plays_from_book` — atomic moderator/admin write RPCs with URL validation, tag approval, `cast_total` fallback, and structured `edit_history`.
- `approve_pending_submission(submission_id)` — moderator/admin only; `FOR UPDATE` row lock, strict `v_allowed_fields` whitelist (including `playwright_fa`, `source_language`, `translator_latin`, `tags`, `external_references`), `book_edit` book-level suggestions, `staged_play` delegation to `create_staged_play`, `original_year_calendar` sync, admin-only hard delete, `flag_count` increment, and `edit_history` audit rows.
- `reject_pending_submission(submission_id, reason)`, `resolve_flag(flag_id, resolution)` — moderator/admin only.

### Triggers & Indexes
- `handle_new_user` — invited users (`invited_at IS NOT NULL`) auto-receive `moderator` role; open self-signups auto-receive `contributor` role in `user_roles`.
- Bidirectional written-year & calendar sync triggers between `works` and `farsi_editions`.
- Farsi/ZWNJ normalization (`normalize_production_fields`, `trg_normalize_works`), automatic Latin-name linking & profile propagation (`lookup_person_latin_name`, `trg_auto_fill_translator_latin`, `trg_sync_person_profile_latin_name`), publisher canonicalization, and `updated_at` triggers.
- Functional B-tree indexes on `normalize_publisher_key(...)`, partial indexes on `farsi_editions(staged_unpublished)` & `productions`, GIN index on `farsi_editions(translator_latin)`, and `pg_trgm` GIN indexes on search keys & compact space-stripped keys (`20261212020000`, `20261212030000`, `20261213010000`, `20261213040000`).

## 5. React Query Cache Keys

- `['search_editions', ...]` / `['search_books', ...]` / `['search_productions', ...]`
- `['edition_full', editionId]` / `['book_detail', bookId]` / `['other_editions', workId, editionId]` / `['edit_history', editionId]`
- `['people_directory', ...]` / `['person_profile', ...]` / `['publishers_directory', ...]` / `['publisher_profile', ...]` / `['catalog_stats']`
- `['duplicate_detection', normalizedTitle]`
- `['pending_submissions']` / `['flagged_editions']`
- `['my_contributions', userId]`
- `['user_role', userId]`

Write mutations use `src/utils/cacheInvalidation.ts` (`invalidateCatalogQueries`, `invalidateEditionQueries`, `invalidateBookQueries`, `invalidateModerationQueries`) to keep all search, profile, detail, contributions, and stats caches consistent.

## 6. Deployment & Operational Notes

- **Migrations:** Managed solely via `supabase/migrations/` (52 migrations through `20261214100000_import_soroush_qoqnoos_akhtaran_now.sql`, covering `search_editions` work grouping, canonical play performance metadata enrichment, and staged web-verified imports for all 20 major Iranian drama publishers). Apply pending migrations to remote Supabase (`fznjnpbomymaufuskeyt`) with `supabase db push`.
- **MARC Enrichment CLI:** `scripts/mrc-enrich.mjs` + `scripts/mrcParser.mjs` support author-surname disambiguation, numeric cast/duration extraction, and non-destructive SQL migration generation (`--out-sql`).
- **Migration Invariants:** `pnpm run check:migrations` validates the latest chronological definition of critical RPCs and required indexes (runs in CI and Vitest).
- **Auth config:** Supabase Site URL `https://farsiplays.netlify.app`, redirect includes `/reset-password` and `/submit`, Email provider **Confirm email** enabled; first-login `ProfileSetupGate` in `App.tsx` requires `display_name` + password.

## 7. Quick Commands

```bash
pnpm install             # install dependencies
pnpm run dev             # local Vite dev server
pnpm run lint            # oxlint (0 warnings, 0 errors)
pnpm run typecheck       # tsc --noEmit
pnpm run check:migrations# verify SQL RPC & index invariants
pnpm run test            # vitest run
pnpm run build           # production bundle
```
