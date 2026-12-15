# HANDOFF — `farsi-plays-db`

> **Repo:** `c:\DEV\DATABASE\farsi-plays-db` · **Branch:** `main` @ `32c57e9` (clean, synced with `origin/main`) · **Live:** `https://farsiplays.netlify.app` · **Supabase:** `fznjnpbomymaufuskeyt`

## 1. Current Goal
Phase 1 (Published Plays, Books, Publishers, People, MARC CLI) and Phase 2 (Staged Unpublished Plays, `productions`, Contributor Signup & Trust/Moderation) are complete and deployed. The next major milestone is **Sprint 4 / Phase 3**: Unproduced Scripts Showcase (script submission + PDF/sample upload in Supabase Storage + privacy-preserving contact/reading-request relay), alongside ongoing catalog data enrichment and SEO/Open Graph previews.

## 2. Completed & Verified
- **Codebase:** 100% TypeScript under `src/` (`"allowJs": false`), strict CSP/security headers in `netlify.toml` + `public/theme-init.js`, CI migration invariant checker (`scripts/check-migration-invariants.mjs`).
- **Catalog & Data:** 52 SQL migrations applied; 20 major Iranian drama publishers imported & canonicalized; 80 multi-play collections split into individual plays (`20261213040000`); `playwright_latin`, `translator_latin`, `original_title`, `title_en`, `written_year`, and performance metadata enriched for canonical plays; `SQLSTATE 27000` year-sync trigger fixed (`3b6d2c2`).
- **Core Features Working:**
  - Three catalog views: Plays (with optional server-side `?grouped=1`), Books & Collections, and Stage Productions (`?view=productions`).
  - Book editing & play extraction (`BookEditModal`, `extract_plays_from_book`), collection auto-splitting on submit (`CollectionSubmitForm`, `create_collection_book`), book edit suggestions (`BookEditSuggestModal`), and `collection_split` flags.
  - Open contributor signup + email confirmation, owner editing for unverified staged plays (`OwnerStagedPlayEditModal`), 3-distinct-user auto-hide moderation (`ModerationView`), `MyContributionsSection` in `AccountView`, and CSV/JSON research export (`ExportMenu`).
  - Space-tolerant trigram fuzzy search + «آیا منظورتان…» suggestions (`normalize_farsi_compact_key`, `suggest_search_terms`).
- **Verified Checks:** `pnpm run lint`, `pnpm run typecheck`, `pnpm run check:migrations`, `pnpm run test` (126 tests per `ROADMAP.md`), and `pnpm run build` all pass on `main`.

## 3. Key Files & Symbols
- **App & Routing:** `src/App.tsx`, `src/main.tsx`, `src/types/index.ts`, `src/constants/editionConstants.ts`
- **Search, Plays, Books & Productions:**
  - `src/components/search/SearchView.tsx`, `PlayCard.tsx`, `BookCard.tsx`, `ProductionCard.tsx`, `FilterSidebar.tsx`, `ExportMenu.tsx`
  - `src/components/search/PlayDetailModal.tsx`, `PlayPageView.tsx`, `BookDetailModal.tsx`, `BookPageView.tsx`, `ProductionsSection.tsx`
  - `src/components/search/EditModal.tsx`, `BookEditModal.tsx`, `OwnerStagedPlayEditModal.tsx`, `EditSuggestModal.tsx`, `BookEditSuggestModal.tsx`
  - `src/hooks/useSearch.ts`, `useSearchBooks.ts`, `useSearchProductions.ts`, `useSearchSuggestions.ts`, `useUserRole.ts`
- **Submit, Moderation & Account:**
  - `src/components/SubmitView.tsx`, `src/components/submit/CollectionSubmitForm.tsx`, `StagedPlaySubmitForm.tsx`, `PlayItemsEditor.tsx`, `playDraftHelpers.ts`, `ProductionCrewEditor.tsx`, `submitActions.ts`
  - `src/components/ModerationView.tsx`, `src/components/AccountView.tsx`, `src/components/account/MyContributionsSection.tsx`
- **DB & Tooling:**
  - `supabase/migrations/` (latest: `20261214110000_enrich_canonical_plays_performance_metadata.sql`)
  - `scripts/check-migration-invariants.mjs`, `scripts/mrc-enrich.mjs`, `scripts/mrcParser.mjs`
  - Reference docs: `PROJECT_STATE.md`, `ROADMAP.md`

## 4. Open Issues / Blockers
- **Supabase MCP `execute_sql`:** Returns `-32600` permission denied in this environment; apply schema/data migrations via `supabase db push --yes` and run read-only live checks against `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` from `.env`.
- **Geo-blocked Iranian book sites:** Direct fetches to `ketab.ir`, `gisoom.com`, `digikala.com`, and `fidibo.com` fail/timeout from this network; reachable catalog sources are `chshmh.com`, `nilabook.com`, `nashreghatreh.com`, `roshangaran-pub.ir`, `meshkipublication.com`, `iranketab.ir`, and `get.taaghche.com`.
- **Remaining optional gaps:** Social link previews (OG/Twitter meta tags) are still client-side only (`usePageMeta`); `person_profiles` bios are only seeded for a subset of playwrights/translators.

## 5. Run / Test Commands
```bash
pnpm run dev                 # Start local Vite dev server
pnpm run lint                # oxlint
pnpm run typecheck           # tsc --noEmit
pnpm run test                # vitest run
pnpm run check:migrations    # Verify SQL migration security/RPC/index invariants
pnpm run build               # Production build
supabase db push --yes       # Push pending migrations to live Supabase
```

## 6. Immediate Next Step
Read `ROADMAP.md` (Section 4: Sprint 4 / Phase 3) and `PROJECT_STATE.md`, confirm with the user whether to start **Phase 3 (Unproduced Scripts Showcase & Privacy-Preserving Contact Relay)** or **SEO/Open Graph Edge Function + `sitemap.xml`**, and draft the schema/UI plan before coding.
