import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';

export interface SearchSuggestion {
  suggestion: string;
  category: 'title' | 'author' | 'translator' | 'director' | 'publisher' | string;
  score: number;
}

export const SUGGESTION_CATEGORY_LABELS: Record<string, string> = {
  title: 'نمایشنامه',
  author: 'نویسنده',
  translator: 'مترجم',
  director: 'کارگردان',
  publisher: 'ناشر',
};

async function fetchSearchSuggestions(
  searchTerm: string,
  searchScope: string,
  maxResults: number
): Promise<SearchSuggestion[]> {
  if (!supabase || typeof supabase.rpc !== 'function') return [];
  const normalized = normalizeFarsi(searchTerm);
  if (normalized.length < 2) return [];

  const { data, error } = await supabase.rpc('suggest_search_terms', {
    search_term: normalized,
    search_scope: searchScope || 'all',
    max_results: maxResults,
  });

  if (error || !Array.isArray(data)) return [];
  return (data as SearchSuggestion[]).filter((item) => Boolean(item?.suggestion));
}

export function useSearchSuggestions({
  searchTerm,
  searchScope = 'all',
  enabled = false,
  maxResults = 5,
}: {
  searchTerm: string;
  searchScope?: string;
  enabled: boolean;
  maxResults?: number;
}) {
  const normalized = normalizeFarsi(searchTerm);
  const shouldFetch = enabled && normalized.length >= 2 && Boolean(supabase);

  const { data: suggestions = [], isFetching } = useQuery<SearchSuggestion[]>({
    queryKey: ['search_suggestions', normalized, searchScope, maxResults],
    queryFn: () => fetchSearchSuggestions(normalized, searchScope, maxResults),
    enabled: shouldFetch,
    staleTime: 5 * 60 * 1000,
  });

  return {
    suggestions: shouldFetch ? suggestions : [],
    isLoadingSuggestions: shouldFetch && isFetching,
  };
}
