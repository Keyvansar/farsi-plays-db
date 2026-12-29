# Farsi Plays Database — Project State (2026-12-29)

> Purpose: seed document for a fresh AI chat session or developer onboarding. Contains everything needed to continue work without prior context.

---

## 1. Overview

- **Project:** بانک اطلاعات نمایشنامه‌های فارسی / Farsi Plays Database
- **Mission:** open-source, research-oriented catalog of Persian-language published plays (Phase 1), staged unpublished plays & productions (Phase 2), unproduced scripts showcase with privacy-preserving contact relay (Phase 3), books/anthologies, unified multi-role creator profiles, publishers, curated lists, lending & ownership tracking, and personal reading libraries
- **Live:** https://farsiplays.netlify.app
- **Repo:** https://github.com/Keyvansar/farsi-plays-db
- **Version:** 0.1.0
- **UI:** Persian, RTL (`dir="rtl"` on root `<html>`), light/dark theme synced via `tokens.dtcg.json` and `src/index.css`. Supported browser floor declared via `browserslist` in `package.json`: `Chrome >= 120`, `Edge >= 120`, `Safari >= 16.4`, `iOS >= 16.4`, `Firefox >= 120`. Bilingual README.

## 2. Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19 + Vite 8 (vendor chunk splitting + lazy route & modal bundles + dynamic Netlify `_headers` CSP plugin) |
| Styling | Tailwind CSS 4 + OKLCH semantic tokens (`tokens.dtcg.json` <-> `src/index.css`) + metric-harmonized `IBM Plex Sans` (Latin) & `Vazirmatn` Variable (Arabic/Persian) |
| Data Fetching / Cache | TanStack React Query 5 (`staleTime: 30s`, `retry: 1`, centralized invalidation in `cacheInvalidation.ts`) |
| Forms / Validation | React Hook Form 7 + Zod 4 (loaded lazily on Submit & Edit flows) |
| Routing | React Router DOM 7 (lazy route bundles + safe internal redirect helper `src/utils/authRedirect.ts`) |
| Backend / DB | Supabase (PostgreSQL + Auth + RLS + private Storage `script-samples` + Edge Functions `upload-script-sample`, `get-script-sample-url`, `notify-contact-request`, `admin-user-ops`, & `submit-guest-intake` + PL/pgSQL RPCs, governed by `supabase/migrations/` and indexed in `docs/canonical-rpcs.md`) |
| Types / Linting | TypeScript (`strict: true`, `allowJs: false`, 100% `.ts`/`.tsx` under `src/`) + Oxlint (`0 warnings, 0 errors`) |
| Testing | Vitest 4 + React Testing Library + jsdom + Playwright (`axe-core` WCAG 2.2 AA on public & authenticated routes + focus-trap tests) + Deno Edge Function tests + PostgreSQL RLS authorization matrix + SQL migration invariant verifier |
| Package Manager & Hosting | Bun (`bun.lock`) / npm scripts + Netlify (`netlify.toml` + Vite-generated `dist/_headers` CSP including `media-src` & optional `VITE_GUIDE_AUDIO_BASE_URL` origin pinning) |

## 3. Repository Structure

```text
src/
├── App.tsx                         # Auth state, lazy routes, role-gated /moderate, /person/:name, /reader/:userId, ProfileSetupGate
├── main.tsx                        # QueryClientProvider setup
├── index.css                       # Semantic design tokens, Tailwind CSS 4, IBM Plex Sans + Vazirmatn
├── vite-env.d.ts                   # Vite import.meta.env type declarations
├── types/index.ts                  # Shared domain, book, edition, moderation, account, person, & filter TypeScript interfaces
├── constants/editionConstants.ts   # Canonical status, language, ref-type, age-group, flag, taxonomy category, theater role, & contact labels
├── lib/supabase.ts                 # Typed Supabase client with PGRST303 ("JWT issued at future") clock-skew resilient fetch wrapper
├── schemas/
│   ├── editionSchema.ts            # Shared Zod schema (Submit + Edit single source of truth)
│   ├── stagedPlaySchema.ts         # Phase 2 Zod schema for staged unpublished plays & productions
│   └── unproducedPlaySchema.ts     # Phase 3 Zod schema for unproduced plays (min 40-char synopsis + contact relay toggle)
├── utils/
│   ├── bilingual.ts                # Persian numerals, written-year formatting, RTL arrow mirroring
│   ├── cacheInvalidation.ts        # Centralized React Query invalidation helpers (catalog, edition, book, account, moderation)
│   ├── catalogExport.ts            # Public capped CSV (BOM + formula neutralization) & JSON research exporter
│   ├── formErrorUtils.ts           # Deterministic RHF error summary builder
│   ├── jalaliDate.ts               # Jalali (Solar Hijri) date conversion & reading date formatting
│   ├── textUtils.ts                # normalizeFarsi, parseNamesToArray, joinNamesFromArray, sanitizeUrl
│   └── theme.ts                    # Theme toggle & persistence
├── hooks/
│   ├── useSearch.ts                # URL-synced play search/filters + optional groupByWork (?grouped=1) + search_editions_json RPC
│   ├── useSearchBooks.ts           # URL-synced book search/filters + fetchBooksPage + search_books_json RPC
│   ├── useSearchProductions.ts     # URL-synced staged unpublished plays search + fetchProductions + search_productions_json RPC
│   ├── useSearchSuggestions.ts     # Fuzzy "Did you mean?" suggestions RPC
│   ├── useDuplicateDetection.ts    # Duplicate title search + merge/edition mode state
│   ├── usePageMeta.ts              # Dynamic document title & meta description per route
│   ├── useSubmitDraft.ts           # Debounced localStorage draft persistence (strips PII, storage-safe)
│   ├── useCastTotal.ts             # Shared cast auto-calculation (men + women + nonspecific)
│   ├── useDebouncedValue.ts        # Generic debounce hook
│   ├── usePersonSuggestions.ts     # Playwright/translator datalist autocomplete + resolve_person_latin_names lookup
│   └── useUserRole.ts              # React Query get_user_role RPC hook ({ role, canModerate, isAdmin })
└── components/
    ├── home/HomePage.tsx           # Card-catalog search landing (/), recent/sample queries, random play, live totals
    ├── about/AboutView.tsx         # Mission, 3 phases, cited sources, privacy/security summary, citation template, AI transparency (/about)
    ├── guide/GuideView.tsx         # Interactive 5-chapter live-catalog & Persian audio-narrated guide (/guide) + stages/
    ├── lists/                      # CuratedListsView, CuratedListDetailView (/lists, /lists/:slug)
    ├── layout/
    │   ├── AppHeader.tsx / AppFooter.tsx / SiteAnnouncementBanner.tsx / ProfileSetupGate.tsx
    ├── LoginForm.tsx               # Login, password recovery, & open email-verified contributor signup
    ├── SubmitView.tsx              # Single play, collection book, staged play, & unproduced script submission (supports URL prefill)
    ├── ModerationView.tsx          # Pending queue (incl. person_profile_edit), flagged/unverified, person_claims, & taxonomy tabs
    ├── AdminView.tsx               # Admin Console (/admin) + admin/ (users/roles/invites, data quality, record merge, settings, audit log)
    ├── moderation/
    │   ├── SubmissionPayloadDetails.tsx / FlaggedEditionsTab.tsx / PersonClaimsTab.tsx
    │   ├── taxonomyActions.ts      # Standardized taxonomy catalog & moderator curation/merge RPC wrappers
    │   └── TaxonomyModerationTab.tsx # Moderator/admin tag approval, recategorization, atomic merge, & deletion UI
    ├── AccountView.tsx             # Account Hub: Profile, Personal Library (plays & books), Analytics, Personal Tags, Contributions, Contact Inbox
    ├── account/
    │   ├── accountActions.ts       # Barrel over accountActionHelpers, profileAndActivityActions, libraryActions, & contactAndClaimsActions
    │   ├── BaseLibraryEntryModal.tsx / LibraryEntryModal.tsx / BookLibraryEntryModal.tsx
    │   ├── PersonalLibrarySection.tsx / LibraryCreateForms.tsx / LibraryTaxonomyFilters.tsx / LibraryItemRow.tsx
    │   ├── LibraryReadingDatesFields.tsx / PersonalTagsManager.tsx / ReadingAnalyticsSection.tsx
    │   ├── PublicReaderProfileView.tsx   # Public reading profile (/reader/:userId)
    │   ├── LibraryPageView.tsx           # Dedicated personal library route (/library)
    │   ├── MyContributionsSection.tsx # Contributor tracking of submitted plays/productions/unproduced scripts & pending suggestions
    │   └── ContactRequestsSection.tsx / ContactAuthorModal.tsx # Privacy-preserving read/stage/borrow request inbox & modal
    ├── ResetPasswordView.tsx       # /reset-password route (Supabase recovery token)
    ├── people/
    │   ├── PeopleDirectoryView.tsx # Unified people directory (/people) with role filtering
    │   ├── PersonProfileView.tsx / PersonProfileHeader.tsx / DirectedProductionCard.tsx / personProfileQueries.ts
    │   ├── personActions.ts        # Creator profile update, member bio suggestion, atomic rename/merge, & direct edition linking RPCs
    │   ├── PersonProfileEditModal.tsx / PersonMergeRenameModal.tsx / LinkWorkToPersonModal.tsx
    ├── publishers/                 # PublishersDirectoryView, PublisherProfileView (/publishers, /publishers/:name)
    ├── stats/StatsView.tsx         # Catalog statistics dashboard (/stats via get_catalog_stats RPC)
    ├── ui/
    │   ├── Modal.tsx               # Focus trap, Escape (nested-safe), aria-modal, backdrop click
    │   ├── ErrorBoundary.tsx       # Class error boundary wrapping each route
    │   ├── FieldError.tsx / FormErrorSummary.tsx / SortControl.tsx / AutocompleteSelect.tsx / InviteModal.tsx
    ├── search/
    │   ├── SearchView.tsx          # 3-tab catalog (?view=plays|books|productions), work grouping toggle, ExportMenu, lazy modals
    │   ├── QuickSearchModal.tsx    # Global quick-search modal across plays, creators, and publishers
    │   ├── ExportMenu.tsx          # Public CSV/JSON research export dropdown (1,000-row cap)
    │   ├── FilterSidebar.tsx       # RPC-backed autocomplete + 4-state phase/director/city/festival/tag & scalar filters
    │   ├── SearchResults.tsx / PlayCard.tsx / BookCard.tsx / ProductionCard.tsx / SearchSkeleton.tsx / Pagination.tsx
    │   ├── PlayDetailBody.tsx / playDetailHelpers.ts / PlayDetailModal.tsx / PlayPageView.tsx
    │   ├── ProductionsSection.tsx                  # Chronological stage production history & inline add-revival form
    │   ├── BookDetailBody.tsx / BookDetailModal.tsx / BookPageView.tsx
    │   ├── CompareEditionsModal.tsx                # Side-by-side edition comparison
    │   ├── EditModal.tsx / editModalDiff.ts / EditModalDiffPreview.tsx / EditModalAdvancedSections.tsx
    │   ├── OwnerPlayMetadataFields.tsx / OwnerStagedPlayEditModal.tsx / OwnerUnproducedPlayEditModal.tsx
    │   ├── BookEditModal.tsx / BookEditSuggestModal.tsx / EditSuggestModal.tsx / EditHistorySection.tsx / DeleteConfirmModal.tsx
    └── submit/
        ├── submitActions.ts        # Barrel over submitPayloads, directEditionActions, phasePlayActions, & moderationSubmitActions
        ├── StagedPlaySubmitForm.tsx / UnproducedPlaySubmitForm.tsx / ScriptSampleUploader.tsx
        ├── ProductionCrewEditor.tsx / CollectionSubmitForm.tsx / PlayItemsEditor.tsx / playDraftHelpers.ts
        ├── RequiredFields.tsx / OptionalFields.tsx / TagsSection.tsx / ExternalLinksSection.tsx / DuplicateWarning.tsx
```

Root, docs, scripts & DB files: `README.md`, `ROADMAP.md`, `HANDOFF.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE` (MIT), `tokens.dtcg.json`, `docs/{ui-spec,canonical-rpcs,data-import-pipeline,pre-launch-checklist,backup-restore-drill-runbook,github-history-purge-runbook,stage3-catalog-expansion-plan}.md`, `.env.example`, `.prettierrc`, `.oxlintrc.json`, `netlify.toml`, `tsconfig.json`, `vite.config.js`, `.github/workflows/ci.yml` (`lint-and-build`, `edge-functions`, `db-authorization`, `secret-scan`), `scripts/check-migration-invariants.mjs`, `scripts/check-unused-deps-and-exports.mjs`, `scripts/generate-canonical-rpc-index.mjs`, `scripts/benchmark-search-rpcs.mjs`, `scripts/verify-backup-restore.mjs`, `scripts/sync-script-samples-backup.mjs`, `scripts/lib/restoreTargetGuard.mjs`, `scripts/imports/*`, `scripts/mrc-enrich.mjs`, `supabase/functions/{_shared,upload-script-sample,get-script-sample-url,notify-contact-request,admin-user-ops,submit-guest-intake}/`, `tests/db/rls-authorization.test.mjs`, and `supabase/migrations/` (single source of truth).

## 4. Database & Security Model (Supabase PostgreSQL)

### Core Tables
- `works` (`playwright_fa[]`, `playwright_latin[]`, `playwright_aliases[]`, `source_language`, `original_title`, `title_en`, `alternative_titles[]`, `written_year`, `written_year_calendar`)
- `books` (`title_fa`, `publisher`, `isbn`, `publication_year_solar`, `publication_year_gregorian`, `total_page_count`, `is_collection`, `publication_status`)
- `farsi_editions` (`work_id` FK, `book_id` FK, `title_fa`, `translator_fa[]`, `translator_latin[]`, `publisher`, `publication_status` incl. `'staged_unpublished'` & `'unproduced'`, years solar/gregorian/original, `original_year_calendar`, `isbn`, `page_count`, `page_range`, `position_in_book`, `cast_*`, `duration_minutes`, `cast_age_groups[]`, `synopsis`, `script_sample_path`, `script_sample_filename`, `script_sample_size_bytes`, `allow_contact_requests`, `is_verified`, `submitted_by`, `is_auto_hidden`, `auto_hidden_at`, `flag_count`, `is_in_collection`, `collection_title`)
- `productions` (`work_id` FK, `farsi_edition_id` FK, `director_fa[]`, `cast_fa[]`, `crew` jsonb `[{role, name}]`, `venue`, `city`, `year_solar`, `year_gregorian`, `theater_group`, `festival`, `source_url` CHECK `^https?://`, `notes`, `is_premiere`, `submitted_by`, `is_verified`, `is_auto_hidden`)
- `taxonomy` (`label_fa`, `category` CHECK IN `('genre', 'form', 'theme', 'period', 'audience', 'user_tag')`, `is_approved`, unique normalized `label_fa` index) & `edition_tags` (M2M)
- `external_references` (`url` CHECK `^https?://`, `ref_type`, `title`)
- `person_profiles` (`person_name`, `role`, `latin_name`, `aliases[]`, `bio_fa`, `birth_year`, `death_year`, `nationality`, `website_url`, `awards` jsonb, `social_links` jsonb, `updated_by`) & `publisher_profiles` (`updated_by`)
- `curated_lists` & `curated_list_items` (editorial reading lists; internal `created_by`/`added_by` UUIDs restricted from direct `anon`/`authenticated` table `SELECT`)
- `user_profiles` (`user_id`, `display_name`, `bio`, `theater_roles[]`, `city`, `website_url`, `social_url`, `show_reading_stats_publicly`, `accept_contact_requests`)
- `user_library_entries`, `user_book_library_entries` (personal shelves, lending terms vs private `borrower_note` / quarantined `legacy_lending_note` / optional `lending_due_at` due date, ratings, notes, Jalali/Gregorian reading start & finish dates)
- `user_notifications` (Realtime-enabled in-app notification inbox with dedupe index, strict owner-only RLS, relative `action_url` CHECK) & `user_notification_preferences` (per-category + `realtime_toasts` toggles, RPC-only writes)
- `user_personal_tags`, `user_library_item_tags`, `user_reading_lists`, `user_reading_goals`, `user_saved_searches`
- `person_profile_claims` (author/translator/director identity verification claims linking `user_id` to `person_profiles`)
- `person_contact_requests` (privacy-preserving read/stage/borrow request relay with `email_notification_status` / `email_notification_attempts` tracking)
- `edition_popularity_metrics` (authenticated view/library counters for representative edition selection)
- `pending_submissions` (`action_type`: `new_submission` | `edit_suggestion` | `flag` | `delete_suggestion`; supports `book_edit`, `staged_play`, `unproduced_play`, `person_profile_edit`; anonymous writes gated strictly via `submit-guest-intake` Edge Function), `edit_history`, `flags`, `user_roles`, `admin_audit_log`, `app_settings`

### Key RPCs & Canonical Index
- **Source of truth:** `docs/canonical-rpcs.md` (auto-generated by `node scripts/generate-canonical-rpc-index.mjs`, currently **176 active public functions / 128 SECURITY DEFINER across 98 migrations**, enforced in CI via `--check`).
- **Search architecture:** `search_editions_json`, `search_books_json`, and `search_productions_json` accept a single `p_filters jsonb` payload and delegate shared filtering to set-returning `public._search_filter_editions(p_mode, p_filters, p_is_mod)` (using index-friendly `UNION` branches over `pg_trgm` GIN indexes and pure `IMMUTABLE` array normalizers). Legacy positional RPC signatures remain as thin wrappers for backwards compatibility.
- **Security model:** `SECURITY DEFINER` RPCs pin `SET search_path TO 'public'`; `anon` and `authenticated` table-level `SELECT` grants exclude internal submitter/editor UUID columns (`submitted_by`, `updated_by`, `created_by`, `added_by`), and all RLS policies calling `public.get_user_role()` wrap it in `(SELECT public.get_user_role())` for PostgreSQL `initPlan` caching.

### Triggers & Indexes
- `handle_new_user` — **fail-closed**: unconditionally assigns `'contributor'` to every new signup or invited account; moderator/admin elevation is performed explicitly after invite creation by `admin-user-ops` (`assignInvitedRole`) or `admin_set_user_role`.
- Bidirectional written-year & calendar sync triggers (`works` <-> `farsi_editions`), Farsi/ZWNJ normalization (`trg_normalize_works`, `trg_normalize_taxonomy`, `normalize_production_fields`), automatic Latin-name linking & profile propagation, publisher canonicalization, and `updated_at` triggers.
- **32 verified required indexes** in `scripts/check-migration-invariants.mjs` plus **15 additional `pg_trgm` GIN indexes** (`20261227050000_optimize_shared_search_rpc_filtering.sql`) covering synopsis, collection titles, ISBNs, translator arrays, playwright arrays/aliases, and alternative titles — verifiable via `scripts/benchmark-search-rpcs.mjs` (`EXPLAIN (ANALYZE, BUFFERS)` + `auto_explain` nested plan verification; `30.29 MB` total across 32 trgm indexes).

## 5. React Query Cache Keys

- `['search_editions', ...]` / `['search_books', ...]` / `['search_productions', ...]`
- `['edition_full', editionId]` / `['book_detail', bookId]` / `['other_editions', workId, editionId]` / `['edit_history', editionId]`
- `['people_directory', ...]` / `['person_profile', ...]` / `['unified_person_profile', ...]` / `['publishers_directory', ...]` / `['publisher_profile', ...]` / `['catalog_stats']`
- `['approved_taxonomy_tags']` / `['taxonomy_moderation']`
- `['duplicate_detection', normalizedTitle]`
- `['pending_submissions']` / `['flagged_editions']` / `['person_claims_moderation']`
- `['my_user_profile', userId]` / `['my_library_entries', userId]` / `['my_personal_tags', userId]` / `['my_reading_analytics', userId]` / `['my_contributions', userId]` / `['my_contact_requests', userId]`
- `['public_user_profile', username]`
- `['user_role', userId]`

Write mutations use `src/utils/cacheInvalidation.ts` (`invalidateCatalogQueries`, `invalidateEditionQueries`, `invalidateBookQueries`, `invalidateAccountQueries`, `invalidateModerationQueries`) to keep all search, profile, detail, library, taxonomy, contributions, and stats caches consistent.

## 6. Deployment & Operational Notes

- **Migrations:** Managed solely via `supabase/migrations/` (**98 migrations** through `20261229020000_guard_notification_orphan_users.sql`). Apply pending migrations to remote Supabase with `supabase db push` (always deploy `upload-script-sample` before pushing `20261227030000`).
- **Storage & Edge Functions:**
  - `upload-script-sample`: authenticates uploader (confirmed email or moderator/admin role, non-suspended), enforces 5 MB streaming body cap and `%PDF-1.x`/`%PDF-2.x` + `%%EOF` structural check, and writes to private `script-samples` via `service_role` (direct client Storage `INSERT`/`UPDATE` policies revoked).
  - `get-script-sample-url`: mints short-lived (5-minute) signed URLs for the private `script-samples` bucket (`public = false`).
  - `notify-contact-request`: delivers contact relay emails (requires `RESEND_API_KEY`, `CONTACT_RELAY_FROM_EMAIL`, and `APP_PUBLIC_URL`).
  - `admin-user-ops`: admin-only invite, role elevation, and global session revocation (`sessions_revoked` written to `admin_audit_log`).
  - `submit-guest-intake`: per-IP (IPv4 + IPv6 `/64` prefix grouping) & global throttled anonymous submission/flag intake. Configure a dedicated 32+ byte random `GUEST_RATE_LIMIT_SALT` secret in Supabase Edge Function secrets (falls back to `SUPABASE_SERVICE_ROLE_KEY` with a structured `guest_rate_limit_salt_fallback` warning if unset).
- **Backup, Restore & Benchmarking:** `docs/backup-restore-drill-runbook.md`, `scripts/sync-script-samples-backup.mjs`, and `scripts/verify-backup-restore.mjs` enforce fail-closed restore-target guards (`scripts/lib/restoreTargetGuard.mjs`) blocking live production `fznjnpbomymaufuskeyt`. Run `scripts/benchmark-search-rpcs.mjs --runs 3 --max-median-ms 250 --max-ms 500` on restored/local DBs for `EXPLAIN` + `auto_explain` nested GIN index verification.
- **Retention & Monitoring:** Verify `pg_cron` retention jobs are active on hosted Supabase (`SELECT jobname, schedule, active FROM cron.job;`) and monitor Postgres/Edge `WARNING` logs for salt fallback warnings or `guest_rate_limit` cleanup notices.
- **Migration Invariants:** `npm run check:migrations` validates the latest chronological definition of **99 critical RPCs**, `SQLSTATE 42P13` signature compatibility across all **98 migrations**, RLS/storage/fail-closed invite invariants, and **32 required indexes** (runs in CI and Vitest).
- **Auth & Error Reporting:** Supabase Site URL `https://farsiplays.netlify.app`, PKCE flow, redirect includes `/reset-password` and `/submit`; `src/lib/supabase.ts` exports shared `isJwtFutureSkewPayload` & `isJwtExpiredPayload` classifiers used by both fetch retry and `useUserRole`; `src/utils/errorReporting.ts` scrubs sensitive OAuth/recovery query params and URL fragments before displaying or copying error reports.
- **Manual Accessibility Sign-Off:** Alongside automated Playwright `axe-core` WCAG 2.2 AA audits (10 public + 4 authenticated routes × 2 themes), run periodic manual checks at **200% browser zoom** and with a **Persian-capable screen reader** (NVDA / VoiceOver) on key workflows.

## 7. Quick Commands

```bash
bun install                                      # install dependencies (canonical bun.lock)
npm run dev                                      # local Vite dev server
npm run lint                                     # oxlint (0 warnings, 0 errors)
npm run typecheck                                # tsc --noEmit (app + e2e)
npm run check:migrations                         # verify SQL RPC, signature, RLS & index invariants
npm run check:unused                             # check unused deps/exports & boundary rules
node scripts/generate-canonical-rpc-index.mjs --check # verify docs/canonical-rpcs.md sync
npm run test                                     # vitest run (101 files / 601 tests)
npm run build                                    # production bundle + dist/_headers CSP
```
