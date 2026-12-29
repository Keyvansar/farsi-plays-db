import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Centralized TanStack Query key factories for Farsi Plays Database.
 *
 * Conventions:
 * - Every server-state domain exposes a `.all` root prefix plus typed leaf factories.
 * - Use root prefixes for invalidation (see `src/utils/cacheInvalidation.ts`).
 * - Always call `clearAuthDependentQueries(queryClient)` on sign-in / sign-out / account switch.
 */
export const catalogKeys = {
  searchEditions: ['search_editions'] as const,
  searchProductions: ['search_productions'] as const,
  editionFull: (editionId?: string | null) =>
    editionId ? (['edition_full', editionId] as const) : (['edition_full'] as const),
  otherEditions: (workId?: string | null) =>
    workId ? (['other_editions', workId] as const) : (['other_editions'] as const),
  searchBooks: ['search_books'] as const,
  bookDetail: (bookId?: string | null) =>
    bookId ? (['book_detail', bookId] as const) : (['book_detail'] as const),
  workEditionsPreview: (workId?: string | null) =>
    workId ? (['work_editions_preview', workId] as const) : (['work_editions_preview'] as const),
  compareWorkEditions: (workId?: string | null) =>
    workId ? (['compare_work_editions', workId] as const) : (['compare_work_editions'] as const),
  peopleDirectory: ['people_directory'] as const,
  personProfile: (slugOrName?: string | null) =>
    slugOrName ? (['person_profile', slugOrName] as const) : (['person_profile'] as const),
  publishersDirectory: ['publishers_directory'] as const,
  publisherEditions: ['publisher_editions'] as const,
  publisherProfile: (key?: string | null) =>
    key ? (['publisher_profile', key] as const) : (['publisher_profile'] as const),
  catalogStats: ['catalog_stats'] as const,
  playPage: (editionId?: string | null) =>
    editionId ? (['play_page', editionId] as const) : (['play_page'] as const),
  playOtherEditions: ['play_other_editions'] as const,
  editHistory: ['edit_history'] as const,
  searchSuggestions: ['search_suggestions'] as const,
  duplicateDetection: ['duplicate_detection'] as const,
  myContributions: ['my_contributions'] as const,
} as const;

export const accountKeys = {
  overview: ['account_overview'] as const,
  library: ['my_library'] as const,
  savedSearches: ['my_saved_searches'] as const,
  editHistory: ['my_edit_history'] as const,
  contactRequests: ['my_contact_requests'] as const,
  personContactStatus: ['person_contact_status'] as const,
  publicReadingProfile: ['public_reading_profile'] as const,
  editionHolders: ['edition_holders'] as const,
} as const;

export const moderationKeys = {
  pendingSubmissions: ['pending_submissions'] as const,
  flaggedEditions: ['flagged_editions'] as const,
  personClaims: ['person_claims_moderation'] as const,
  firstPrintReview: ['first_print_review'] as const,
} as const;

export const adminKeys = {
  all: ['admin'] as const,
  dataQuality: ['admin', 'data_quality'] as const,
  users: (search = '', role = 'all') => ['admin', 'users', search, role] as const,
  auditLog: (source = 'all', search = '') => ['admin', 'audit_log', source, search] as const,
} as const;

export const notificationKeys = {
  all: ['notifications'] as const,
  feed: (userId?: string | null, category?: string | null, unreadOnly?: boolean) =>
    ['notifications', 'feed', userId || 'anon', category || 'all', Boolean(unreadOnly)] as const,
  popover: (userId?: string | null) => ['notifications', 'popover', userId || 'anon'] as const,
  preferences: (userId?: string | null) =>
    ['notifications', 'preferences', userId || 'anon'] as const,
} as const;

export const CATALOG_ROOT_KEYS: readonly QueryKey[] = [
  catalogKeys.searchEditions,
  catalogKeys.searchProductions,
  catalogKeys.editionFull(),
  catalogKeys.otherEditions(),
  catalogKeys.searchBooks,
  catalogKeys.bookDetail(),
  catalogKeys.workEditionsPreview(),
  catalogKeys.compareWorkEditions(),
  catalogKeys.peopleDirectory,
  catalogKeys.personProfile(),
  catalogKeys.publishersDirectory,
  catalogKeys.publisherEditions,
  catalogKeys.publisherProfile(),
  catalogKeys.catalogStats,
  catalogKeys.playPage(),
  catalogKeys.playOtherEditions,
  catalogKeys.editHistory,
  catalogKeys.searchSuggestions,
  catalogKeys.duplicateDetection,
  catalogKeys.myContributions,
];

export const ACCOUNT_ROOT_KEYS: readonly QueryKey[] = [
  accountKeys.overview,
  accountKeys.library,
  accountKeys.savedSearches,
  accountKeys.editHistory,
  accountKeys.contactRequests,
  accountKeys.personContactStatus,
  moderationKeys.personClaims,
  accountKeys.publicReadingProfile,
  accountKeys.editionHolders,
];

export const MODERATION_ROOT_KEYS: readonly QueryKey[] = [
  moderationKeys.pendingSubmissions,
  moderationKeys.flaggedEditions,
  moderationKeys.personClaims,
  catalogKeys.myContributions,
];

/**
 * Removes all private, account-bound, moderation, and admin cache entries
 * whenever the authenticated user changes or signs out.
 */
export function clearAuthDependentQueries(queryClient: QueryClient): void {
  for (const queryKey of [
    ...ACCOUNT_ROOT_KEYS,
    ...MODERATION_ROOT_KEYS,
    adminKeys.all,
    notificationKeys.all,
  ]) {
    queryClient.removeQueries({ queryKey });
  }
}

/**
 * Restores a set of captured query snapshots on optimistic mutation error.
 */
export function rollbackQuerySnapshots(
  queryClient: QueryClient,
  snapshots: Array<[QueryKey, unknown]>,
): void {
  for (const [queryKey, data] of snapshots) {
    queryClient.setQueryData(queryKey, data);
  }
}
