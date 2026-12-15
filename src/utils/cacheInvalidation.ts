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
  queryClient.invalidateQueries({ queryKey: ['my_contributions'] });
}
