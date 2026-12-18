import { useState, useEffect, useCallback, type SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useDebouncedValue } from './useDebouncedValue';
import { normalizeFarsi } from '../utils/textUtils';
import type {
  Edition,
  EditionTag,
  ExternalReference,
  Production,
  SearchFilters,
  SearchScope,
} from '../types';

export const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 20;

export const SORT_OPTIONS = [
  { value: 'newest', label: 'جدیدترین چاپ' },
  { value: 'oldest', label: 'قدیمی‌ترین چاپ' },
  { value: 'written_year_desc', label: 'جدیدترین نگارش' },
  { value: 'written_year_asc', label: 'قدیمی‌ترین نگارش' },
  { value: 'title_asc', label: 'عنوان (الف تا ی)' },
  { value: 'title_desc', label: 'عنوان (ی تا الف)' },
  { value: 'pages_desc', label: 'بیشترین صفحه' },
  { value: 'pages_asc', label: 'کمترین صفحه' },
  { value: 'created_desc', label: 'تازه‌ترین ثبت' },
  { value: 'created_asc', label: 'قدیمی‌ترین ثبت' },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]['value'];
export type CatalogViewMode = 'editions' | 'books' | 'productions';
const DEFAULT_SORT: SortOption = 'newest';

const parsePageSize = (raw: string | null): number => {
  const parsed = parseInt(raw || '', 10);
  return (PAGE_SIZE_OPTIONS as readonly number[]).includes(parsed) ? parsed : DEFAULT_PAGE_SIZE;
};

const parseSortBy = (raw: string | null): SortOption => {
  const valid = SORT_OPTIONS.some((o) => o.value === raw);
  return valid ? (raw as SortOption) : DEFAULT_SORT;
};

export const defaultFilters: SearchFilters = {
  playwrights: [],
  translators: [],
  publishers: [],
  sourceType: 'all',
  sourceLanguage: 'all',
  relayTranslationOnly: false,
  translatedFromLanguage: 'all',
  yearMin: '',
  yearMax: '',
  writtenYearMin: '',
  writtenYearMax: '',
  writtenYearCalendar: 'gregorian',
  pageCountMin: '',
  pageCountMax: '',
  status: 'all',
  tags: [],
  castMin: '',
  castMax: '',
  castWomenMin: '',
  castWomenMax: '',
  castMenMin: '',
  castMenMax: '',
  castNonspecificMin: '',
  castNonspecificMax: '',
  monologueOnly: false,
  durationMin: '',
  durationMax: '',
  ageGroups: [],
  verifiedOnly: false,
  hasSynopsis: false,
  inCollection: false,
  hasLinks: false,
  multipleEditionsOnly: false,
  hasProductions: false,
  director: '',
  city: '',
  festival: '',
};

export interface SearchQueryParams {
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  page: number;
  pageSize: number;
  sortBy: SortOption;
  groupByWork?: boolean;
}

interface SearchEditionRpcRow {
  edition_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar?: 'solar' | 'gregorian' | null;
  page_count: number | null;
  page_range?: string | null;
  position_in_book?: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes?: number | null;
  cast_age_groups?: string[] | null;
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa: string[] | null;
  translator_latin?: string[] | null;
  translated_from_language?: string | null;
  is_verified: boolean;
  is_auto_hidden?: boolean;
  flag_count: number;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  book_is_collection?: boolean;
  book_play_count?: number;
  work_edition_count: number;
  matched_edition_count?: number;
  work_id: string;
  work_playwright_fa: string[] | null;
  work_playwright_latin?: string[] | null;
  work_original_title: string | null;
  work_title_en?: string | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
  edition_tags: EditionTag[] | null;
  external_references: ExternalReference[] | null;
  productions?: Production[] | null;
  script_sample_path?: string | null;
  script_sample_page_count?: number | null;
  script_sample_note?: string | null;
  allow_contact_requests?: boolean;
  created_at?: string | null;
  total_count: number;
}

interface SearchResultsResponse {
  results: Edition[];
  totalCount: number;
}

const parseOptionalInt = (value: string): number | null => {
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export async function fetchSearchResults(params: SearchQueryParams): Promise<SearchResultsResponse> {
  if (!supabase) {
    throw new Error('Supabase client is not initialized');
  }

  const writtenYearMinVal = parseOptionalInt(params.filters.writtenYearMin);
  const writtenYearMaxVal = parseOptionalInt(params.filters.writtenYearMax);
  const pageCountMinVal = parseOptionalInt(params.filters.pageCountMin);
  const pageCountMaxVal = parseOptionalInt(params.filters.pageCountMax);
  const rpcArgs: Record<string, unknown> = {
    search_term: normalizeFarsi(params.searchTerm),
    search_scope: params.searchScope,
    playwrights: params.filters.playwrights,
    translators: params.filters.translators,
    source_type: params.filters.sourceType,
    year_min: parseOptionalInt(params.filters.yearMin),
    year_max: parseOptionalInt(params.filters.yearMax),
    status: params.filters.status,
    tags: params.filters.tags,
    cast_min: parseOptionalInt(params.filters.castMin),
    cast_max: parseOptionalInt(params.filters.castMax),
    cast_women_min: parseOptionalInt(params.filters.castWomenMin),
    cast_women_max: parseOptionalInt(params.filters.castWomenMax),
    cast_men_min: parseOptionalInt(params.filters.castMenMin),
    cast_men_max: parseOptionalInt(params.filters.castMenMax),
    cast_nonspecific_min: parseOptionalInt(params.filters.castNonspecificMin),
    cast_nonspecific_max: parseOptionalInt(params.filters.castNonspecificMax),
    monologue_only: params.filters.monologueOnly,
    duration_min: parseOptionalInt(params.filters.durationMin),
    duration_max: parseOptionalInt(params.filters.durationMax),
    age_groups: params.filters.ageGroups,
    verified_only: params.filters.verifiedOnly,
    has_synopsis: params.filters.hasSynopsis,
    in_collection: params.filters.inCollection,
    has_links: params.filters.hasLinks,
    page_number: params.page,
    page_size: params.pageSize,
    sort_by: params.sortBy,
    group_by_work: Boolean(params.groupByWork),
  };
  if (writtenYearMinVal !== null || writtenYearMaxVal !== null) {
    rpcArgs.written_year_min = writtenYearMinVal;
    rpcArgs.written_year_max = writtenYearMaxVal;
    rpcArgs.written_year_calendar = params.filters.writtenYearCalendar === 'solar' ? 'solar' : 'gregorian';
  }
  if (params.filters.publishers.length > 0) {
    rpcArgs.publishers = params.filters.publishers;
  }
  if (params.filters.sourceLanguage && params.filters.sourceLanguage !== 'all') {
    rpcArgs.source_language = params.filters.sourceLanguage;
  }
  if (params.filters.relayTranslationOnly) {
    rpcArgs.relay_translation_only = true;
    if (params.filters.translatedFromLanguage && params.filters.translatedFromLanguage !== 'all') {
      rpcArgs.translated_from_language_filter = params.filters.translatedFromLanguage;
    }
  }
  if (pageCountMinVal !== null) {
    rpcArgs.page_count_min = pageCountMinVal;
  }
  if (pageCountMaxVal !== null) {
    rpcArgs.page_count_max = pageCountMaxVal;
  }
  if (params.filters.multipleEditionsOnly) {
    rpcArgs.multiple_editions_only = true;
  }
  if (params.filters.hasProductions) {
    rpcArgs.has_productions = true;
  }

  const { data, error } = await supabase.rpc('search_editions', rpcArgs);

  if (error) throw error;

  const rows = (data || []) as SearchEditionRpcRow[];
  const results: Edition[] = rows.map((row) => ({
    id: row.edition_id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    publisher: row.publisher,
    publication_status: row.publication_status,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian,
    original_year: row.original_year,
    original_year_calendar: row.original_year_calendar ?? null,
    page_count: row.page_count,
    page_range: row.page_range ?? null,
    position_in_book: row.position_in_book ?? null,
    isbn: row.isbn,
    synopsis: row.synopsis,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes ?? null,
    cast_age_groups: row.cast_age_groups || [],
    is_in_collection: row.is_in_collection,
    collection_title: row.collection_title,
    translator_fa: row.translator_fa || [],
    translator_latin: row.translator_latin || [],
    translated_from_language: row.translated_from_language ?? null,
    is_verified: row.is_verified,
    is_auto_hidden: row.is_auto_hidden ?? false,
    flag_count: row.flag_count,
    book_id: row.book_id ?? null,
    book_title_fa: row.book_title_fa ?? null,
    book_total_page_count: row.book_total_page_count ?? null,
    book_is_collection: row.book_is_collection ?? row.is_in_collection,
    book_play_count: row.book_play_count ?? 0,
    work_edition_count: row.work_edition_count,
    matched_edition_count: row.matched_edition_count ?? row.work_edition_count,
    works: {
      id: row.work_id,
      playwright_fa: row.work_playwright_fa || [],
      playwright_latin: row.work_playwright_latin || [],
      original_title: row.work_original_title,
      title_en: row.work_title_en ?? null,
      source_language: row.work_source_language,
      alternative_titles: row.work_alternative_titles || [],
    },
    edition_tags: row.edition_tags || [],
    external_references: row.external_references || [],
    productions: Array.isArray(row.productions) ? row.productions : [],
    script_sample_path: row.script_sample_path ?? null,
    script_sample_page_count: row.script_sample_page_count ?? null,
    script_sample_note: row.script_sample_note ?? null,
    allow_contact_requests: row.allow_contact_requests ?? true,
    created_at: row.created_at ?? undefined,
  }));

  return {
    results,
    totalCount: rows[0]?.total_count || 0,
  };
}

function parseInitialSearchState(searchParams: URLSearchParams) {
  const rawSourceType = searchParams.get('src') || 'all';
  const sourceType: SearchFilters['sourceType'] =
    rawSourceType === 'fa' || rawSourceType === 'translated' ? rawSourceType : 'all';

  const rawView = searchParams.get('view');
  const viewMode: CatalogViewMode =
    rawView === 'books' ? 'books' : rawView === 'productions' ? 'productions' : 'editions';

  const rawRelayLang = searchParams.get('tlang') || 'all';
  const relayTranslationOnly =
    searchParams.get('relay') === '1' || (rawRelayLang !== 'all' && rawRelayLang !== '');
  const translatedFromLanguage = relayTranslationOnly ? rawRelayLang : 'all';

  return {
    viewMode,
    groupByWork: searchParams.get('grouped') !== '0',
    searchTerm: searchParams.get('q') || '',
    searchScope: (searchParams.get('scope') || 'all') as SearchScope | string,
    page: Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1),
    pageSize: parsePageSize(searchParams.get('size')),
    sortBy: parseSortBy(searchParams.get('sort')),
    filters: {
      playwrights: searchParams.get('pw')?.split('|').filter(Boolean) || [],
      translators: searchParams.get('tr')?.split('|').filter(Boolean) || [],
      publishers: searchParams.get('pub')?.split('|').filter(Boolean) || [],
      tags: searchParams.get('tags')?.split('|').filter(Boolean) || [],
      sourceType,
      sourceLanguage: searchParams.get('lang') || 'all',
      relayTranslationOnly,
      translatedFromLanguage,
      yearMin: searchParams.get('ymin') || '',
      yearMax: searchParams.get('ymax') || '',
      writtenYearMin: searchParams.get('wymin') || '',
      writtenYearMax: searchParams.get('wymax') || '',
      writtenYearCalendar: searchParams.get('wycal') === 'solar' ? 'solar' : 'gregorian',
      pageCountMin: searchParams.get('pmin') || '',
      pageCountMax: searchParams.get('pmax') || '',
      status: searchParams.get('status') || 'all',
      castMin: searchParams.get('cmin') || '',
      castMax: searchParams.get('cmax') || '',
      castWomenMin: searchParams.get('cwmin') || '',
      castWomenMax: searchParams.get('cwmax') || '',
      castMenMin: searchParams.get('cmmin') || '',
      castMenMax: searchParams.get('cmmax') || '',
      castNonspecificMin: searchParams.get('cnmin') || '',
      castNonspecificMax: searchParams.get('cnmax') || '',
      monologueOnly: searchParams.get('mono') === '1',
      durationMin: searchParams.get('dmin') || '',
      durationMax: searchParams.get('dmax') || '',
      ageGroups: searchParams.get('ages')?.split('|').filter(Boolean) || [],
      verifiedOnly: searchParams.get('ver') === '1',
      hasSynopsis: searchParams.get('syn') === '1',
      inCollection: searchParams.get('col') === '1',
      hasLinks: searchParams.get('lnk') === '1',
      multipleEditionsOnly: searchParams.get('multi') === '1',
      hasProductions: searchParams.get('prod') === '1',
      director: searchParams.get('dir') || '',
      city: searchParams.get('city') || '',
      festival: searchParams.get('fest') || '',
    } as SearchFilters,
  };
}

export function useSearch(options?: { enabled?: boolean }) {
  const queryEnabled = options?.enabled ?? true;
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUrlQuery = searchParams.toString();

  const [syncedQuery, setSyncedQuery] = useState<string>(currentUrlQuery);
  const [searchState, setSearchState] = useState(() => parseInitialSearchState(searchParams));

  // Sync state when URL changes externally (e.g., browser Back/Forward or filter links)
  if (currentUrlQuery !== syncedQuery) {
    setSyncedQuery(currentUrlQuery);
    setSearchState(parseInitialSearchState(searchParams));
  }

  const { viewMode, groupByWork, searchTerm, searchScope, filters, page, pageSize, sortBy } = searchState;

  const setViewMode = useCallback((next: SetStateAction<CatalogViewMode>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.viewMode) : next;
      if (nextVal === prev.viewMode) return prev;
      return { ...prev, viewMode: nextVal, page: 1 };
    });
  }, []);

  const setGroupByWork = useCallback((next: SetStateAction<boolean>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.groupByWork) : next;
      if (nextVal === prev.groupByWork) return prev;
      return { ...prev, groupByWork: nextVal, page: 1 };
    });
  }, []);

  const setSearchTerm = useCallback((next: SetStateAction<string>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.searchTerm) : next;
      if (nextVal === prev.searchTerm) return prev;
      return { ...prev, searchTerm: nextVal, page: 1 };
    });
  }, []);

  const setSearchScope = useCallback((next: SetStateAction<SearchScope | string>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.searchScope) : next;
      if (nextVal === prev.searchScope) return prev;
      return { ...prev, searchScope: nextVal, page: 1 };
    });
  }, []);

  const setFilters = useCallback((next: SetStateAction<SearchFilters>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.filters) : next;
      if (nextVal === prev.filters) return prev;
      return { ...prev, filters: nextVal, page: 1 };
    });
  }, []);

  const setPage = useCallback((next: SetStateAction<number>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.page) : next;
      if (nextVal === prev.page) return prev;
      return { ...prev, page: nextVal };
    });
  }, []);

  const setPageSize = useCallback((next: SetStateAction<number>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.pageSize) : next;
      if (nextVal === prev.pageSize) return prev;
      return { ...prev, pageSize: nextVal, page: 1 };
    });
  }, []);

  const setSortBy = useCallback((next: SetStateAction<SortOption>) => {
    setSearchState((prev) => {
      const nextVal = typeof next === 'function' ? next(prev.sortBy) : next;
      if (nextVal === prev.sortBy) return prev;
      return { ...prev, sortBy: nextVal, page: 1 };
    });
  }, []);

  // ===== SYNC STATE TO URL =====
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();

      if (viewMode === 'books') params.set('view', 'books');
      if (viewMode === 'productions') params.set('view', 'productions');
      if (!groupByWork) params.set('grouped', '0');
      if (searchTerm) params.set('q', searchTerm);
      if (searchScope !== 'all') params.set('scope', searchScope);
      if (page > 1) params.set('page', String(page));
      if (pageSize !== DEFAULT_PAGE_SIZE) params.set('size', String(pageSize));
      if (sortBy !== DEFAULT_SORT) params.set('sort', sortBy);

      if (filters.playwrights.length > 0) params.set('pw', filters.playwrights.join('|'));
      if (filters.translators.length > 0) params.set('tr', filters.translators.join('|'));
      if (filters.publishers.length > 0) params.set('pub', filters.publishers.join('|'));
      if (filters.tags.length > 0) params.set('tags', filters.tags.join('|'));
      if (filters.sourceType !== 'all') params.set('src', filters.sourceType);
      if (filters.sourceLanguage && filters.sourceLanguage !== 'all') params.set('lang', filters.sourceLanguage);
      if (filters.relayTranslationOnly) {
        params.set('relay', '1');
        if (filters.translatedFromLanguage && filters.translatedFromLanguage !== 'all') {
          params.set('tlang', filters.translatedFromLanguage);
        }
      }
      if (filters.yearMin) params.set('ymin', filters.yearMin);
      if (filters.yearMax) params.set('ymax', filters.yearMax);
      if (filters.writtenYearMin) params.set('wymin', filters.writtenYearMin);
      if (filters.writtenYearMax) params.set('wymax', filters.writtenYearMax);
      if (filters.writtenYearCalendar === 'solar' && (filters.writtenYearMin || filters.writtenYearMax)) {
        params.set('wycal', 'solar');
      }
      if (filters.pageCountMin) params.set('pmin', filters.pageCountMin);
      if (filters.pageCountMax) params.set('pmax', filters.pageCountMax);
      if (filters.status !== 'all') params.set('status', filters.status);
      if (filters.castMin) params.set('cmin', filters.castMin);
      if (filters.castMax) params.set('cmax', filters.castMax);
      if (filters.castWomenMin) params.set('cwmin', filters.castWomenMin);
      if (filters.castWomenMax) params.set('cwmax', filters.castWomenMax);
      if (filters.castMenMin) params.set('cmmin', filters.castMenMin);
      if (filters.castMenMax) params.set('cmmax', filters.castMenMax);
      if (filters.castNonspecificMin) params.set('cnmin', filters.castNonspecificMin);
      if (filters.castNonspecificMax) params.set('cnmax', filters.castNonspecificMax);
      if (filters.monologueOnly) params.set('mono', '1');
      if (filters.durationMin) params.set('dmin', filters.durationMin);
      if (filters.durationMax) params.set('dmax', filters.durationMax);
      if (filters.ageGroups.length > 0) params.set('ages', filters.ageGroups.join('|'));
      if (filters.verifiedOnly) params.set('ver', '1');
      if (filters.hasSynopsis) params.set('syn', '1');
      if (filters.inCollection) params.set('col', '1');
      if (filters.hasLinks) params.set('lnk', '1');
      if (filters.multipleEditionsOnly) params.set('multi', '1');
      if (filters.hasProductions) params.set('prod', '1');
      if (filters.director) params.set('dir', filters.director);
      if (filters.city) params.set('city', filters.city);
      if (filters.festival) params.set('fest', filters.festival);

      const nextQuery = params.toString();
      if (nextQuery !== currentUrlQuery) {
        setSyncedQuery(nextQuery);
        setSearchParams(params, { replace: true });
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [viewMode, groupByWork, searchTerm, searchScope, filters, page, pageSize, sortBy, currentUrlQuery, setSearchParams]);

  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const debouncedFilters = useDebouncedValue(filters, 300);

  const { data, isPending, isFetching, isPlaceholderData, isError } = useQuery({
    queryKey: ['search_editions', debouncedSearchTerm, searchScope, debouncedFilters, page, pageSize, sortBy, groupByWork],
    queryFn: () =>
      fetchSearchResults({
        searchTerm: debouncedSearchTerm,
        searchScope,
        filters: debouncedFilters,
        page,
        pageSize,
        sortBy,
        groupByWork,
      }),
    enabled: queryEnabled && viewMode === 'editions' && Boolean(supabase),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const results = data?.results || [];
  const totalCount = data?.totalCount || 0;
  const loading = isPending && isFetching;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const fetchResults = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['search_editions'] });
  }, [queryClient]);

  const prefetchPage = useCallback(
    (targetPage: number) => {
      if (!queryEnabled || viewMode !== 'editions' || !supabase) return;
      if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
      void queryClient.prefetchQuery({
        queryKey: [
          'search_editions',
          debouncedSearchTerm,
          searchScope,
          debouncedFilters,
          targetPage,
          pageSize,
          sortBy,
          groupByWork,
        ],
        queryFn: () =>
          fetchSearchResults({
            searchTerm: debouncedSearchTerm,
            searchScope,
            filters: debouncedFilters,
            page: targetPage,
            pageSize,
            sortBy,
            groupByWork,
          }),
        staleTime: 30 * 1000,
      });
    },
    [
      queryEnabled,
      viewMode,
      totalPages,
      page,
      queryClient,
      debouncedSearchTerm,
      searchScope,
      debouncedFilters,
      pageSize,
      sortBy,
      groupByWork,
    ]
  );

  const activeCount = Object.entries(filters).filter(([key, val]) => {
    if (key === 'writtenYearCalendar') return false;
    if (key === 'translatedFromLanguage' && !filters.relayTranslationOnly) return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val !== '' && val !== 'all';
    return false;
  }).length;

  return {
    viewMode,
    setViewMode,
    groupByWork,
    setGroupByWork,
    searchTerm,
    setSearchTerm,
    searchScope,
    setSearchScope,
    filters,
    setFilters,
    results,
    totalCount,
    loading,
    fetching: isFetching,
    isPlaceholderData,
    error: isError,
    page,
    setPage,
    pageSize,
    setPageSize,
    sortBy,
    setSortBy,
    totalPages,
    activeCount,
    fetchResults,
    prefetchPage,
    defaultFilters,
  };
}
