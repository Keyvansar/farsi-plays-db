import type { QueryClient } from '@tanstack/react-query';

const CATALOG_QUERY_KEYS = [
  'search_editions',
  'other_editions',
  'search_books',
  'book_detail',
  'work_editions_preview',
  'compare_work_editions',
  'people_directory',
  'person_profile',
  'duplicate_detection',
] as const;

export function invalidateCatalogQueries(queryClient: QueryClient): void {
  for (const key of CATALOG_QUERY_KEYS) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function invalidateModerationQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: ['pending_submissions'] });
}
