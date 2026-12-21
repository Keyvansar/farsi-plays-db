import type { QueryClient } from '@tanstack/react-query';

const CATALOG_QUERY_KEYS = [
  'search_editions',
  'search_productions',
  'edition_full',
  'other_editions',
  'search_books',
  'book_detail',
  'work_editions_preview',
  'compare_work_editions',
  'people_directory',
  'person_profile',
  'publishers_directory',
  'publisher_editions',
  'publisher_profile',
  'catalog_stats',
  'play_page',
  'play_other_editions',
  'edit_history',
  'search_suggestions',
  'duplicate_detection',
  'my_contributions',
] as const;

export function invalidateCatalogQueries(queryClient: QueryClient): void {
  for (const key of CATALOG_QUERY_KEYS) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function invalidateModerationQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: ['pending_submissions'] });
  queryClient.invalidateQueries({ queryKey: ['flagged_editions'] });
  queryClient.invalidateQueries({ queryKey: ['person_claims_moderation'] });
  queryClient.invalidateQueries({ queryKey: ['my_contributions'] });
}

const ACCOUNT_QUERY_KEYS = [
  'account_overview',
  'my_library',
  'my_saved_searches',
  'my_edit_history',
  'my_contact_requests',
  'person_contact_status',
  'person_claims_moderation',
  'public_reading_profile',
  'edition_holders',
] as const;

export function invalidateAccountQueries(queryClient: QueryClient): void {
  for (const key of ACCOUNT_QUERY_KEYS) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
}

