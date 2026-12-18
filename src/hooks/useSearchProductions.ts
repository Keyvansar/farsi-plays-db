import { useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useDebouncedValue } from './useDebouncedValue';
import { normalizeFarsi } from '../utils/textUtils';
import type { Edition, EditionTag, Production, SearchFilters } from '../types';
import type { SortOption } from './useSearch';

interface SearchProductionRpcRow {
  edition_id: string;
  work_id: string;
  title_fa: string;
  original_title: string | null;
  title_en: string | null;
  source_language: string;
  playwright_fa: string[] | null;
  playwright_latin: string[] | null;
  translator_fa: string[] | null;
  translator_latin?: string[] | null;
  translated_from_language?: string | null;
  publication_status: string;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  is_verified: boolean;
  is_auto_hidden: boolean;
  can_edit_play?: boolean;
  flag_count: number;
  premiere_year_solar: number | null;
  production_count: number;
  productions: Production[] | null;
  edition_tags: EditionTag[] | null;
  total_count: number;
}

interface SearchProductionsParams {
  searchTerm: string;
  filters: SearchFilters;
  page: number;
  pageSize: number;
  sortBy: SortOption;
  enabled: boolean;
}

const parseOptionalInt = (value: string): number | null => {
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export async function fetchProductions(params: Omit<SearchProductionsParams, 'enabled'>): Promise<{
  results: Edition[];
  totalCount: number;
}> {
  if (!supabase) {
    throw new Error('Supabase client is not initialized');
  }

  const writtenYearMinVal = parseOptionalInt(params.filters.writtenYearMin);
  const writtenYearMaxVal = parseOptionalInt(params.filters.writtenYearMax);
  const rpcArgs: Record<string, unknown> = {
    search_term: normalizeFarsi(params.searchTerm),
    city_filter: normalizeFarsi(params.filters.city || ''),
    director_filter: normalizeFarsi(params.filters.director || ''),
    festival_filter: normalizeFarsi(params.filters.festival || ''),
    playwrights: params.filters.playwrights,
    source_type: params.filters.sourceType,
    year_min: parseOptionalInt(params.filters.yearMin),
    year_max: parseOptionalInt(params.filters.yearMax),
    cast_min: parseOptionalInt(params.filters.castMin),
    cast_max: parseOptionalInt(params.filters.castMax),
    monologue_only: params.filters.monologueOnly,
    duration_min: parseOptionalInt(params.filters.durationMin),
    duration_max: parseOptionalInt(params.filters.durationMax),
    age_groups: params.filters.ageGroups,
    verified_only: params.filters.verifiedOnly,
    page_number: params.page,
    page_size: params.pageSize,
    sort_by: params.sortBy,
  };
  if (writtenYearMinVal !== null || writtenYearMaxVal !== null) {
    rpcArgs.written_year_min = writtenYearMinVal;
    rpcArgs.written_year_max = writtenYearMaxVal;
    rpcArgs.written_year_calendar = params.filters.writtenYearCalendar === 'solar' ? 'solar' : 'gregorian';
  }
  if (params.filters.sourceLanguage && params.filters.sourceLanguage !== 'all') {
    rpcArgs.source_language_filter = params.filters.sourceLanguage;
  }
  if (params.filters.relayTranslationOnly) {
    rpcArgs.relay_translation_only = true;
    if (params.filters.translatedFromLanguage && params.filters.translatedFromLanguage !== 'all') {
      rpcArgs.translated_from_language_filter = params.filters.translatedFromLanguage;
    }
  }

  const { data, error } = await supabase.rpc('search_productions', rpcArgs);

  if (error) throw error;

  const rows = (data || []) as SearchProductionRpcRow[];
  const results: Edition[] = rows.map((row) => ({
    id: row.edition_id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    publisher: null,
    publication_status: row.publication_status || 'staged_unpublished',
    publication_year_solar: null,
    publication_year_gregorian: null,
    original_year: row.original_year,
    original_year_calendar: row.original_year_calendar ?? null,
    page_count: null,
    isbn: null,
    synopsis: row.synopsis,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes,
    cast_age_groups: row.cast_age_groups || [],
    is_in_collection: false,
    collection_title: null,
    translator_fa: row.translator_fa || [],
    translator_latin: row.translator_latin || [],
    translated_from_language: row.translated_from_language ?? null,
    is_verified: row.is_verified,
    is_auto_hidden: row.is_auto_hidden ?? false,
    can_edit_play: Boolean(row.can_edit_play),
    flag_count: row.flag_count || 0,
    premiere_year_solar: row.premiere_year_solar ?? null,
    production_count: Number(row.production_count || 0),
    productions: Array.isArray(row.productions) ? row.productions : [],
    works: {
      id: row.work_id,
      playwright_fa: row.playwright_fa || [],
      playwright_latin: row.playwright_latin || [],
      original_title: row.original_title,
      title_en: row.title_en,
      source_language: row.source_language,
      alternative_titles: [],
    },
    edition_tags: Array.isArray(row.edition_tags) ? row.edition_tags : [],
    external_references: [],
  }));

  return {
    results,
    totalCount: Number(rows[0]?.total_count || 0),
  };
}

export function useSearchProductions({
  searchTerm,
  filters,
  page,
  pageSize,
  sortBy,
  enabled,
}: SearchProductionsParams) {
  const queryClient = useQueryClient();
  const debouncedTerm = useDebouncedValue(searchTerm, 300);
  const debouncedFilters = useDebouncedValue(filters, 300);

  const { data, isPending, isFetching, isPlaceholderData, isError, refetch } = useQuery({
    queryKey: ['search_productions', debouncedTerm, debouncedFilters, page, pageSize, sortBy],
    queryFn: () =>
      fetchProductions({
        searchTerm: debouncedTerm,
        filters: debouncedFilters,
        page,
        pageSize,
        sortBy,
      }),
    enabled: enabled && Boolean(supabase),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const results = data?.results || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const prefetchPage = useCallback(
    (targetPage: number) => {
      if (!enabled || !supabase) return;
      if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
      void queryClient.prefetchQuery({
        queryKey: ['search_productions', debouncedTerm, debouncedFilters, targetPage, pageSize, sortBy],
        queryFn: () =>
          fetchProductions({
            searchTerm: debouncedTerm,
            filters: debouncedFilters,
            page: targetPage,
            pageSize,
            sortBy,
          }),
        staleTime: 30 * 1000,
      });
    },
    [enabled, totalPages, page, queryClient, debouncedTerm, debouncedFilters, pageSize, sortBy]
  );

  return {
    productions: results,
    totalCount,
    totalPages,
    loading: isPending && isFetching,
    fetching: isFetching,
    isPlaceholderData,
    error: isError,
    refetch,
    prefetchPage,
  };
}
