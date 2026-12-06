import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type {
  Edition,
  EditionTag,
  ExternalReference,
  SearchFilters,
  SearchScope,
} from '../types';

const ITEMS_PER_PAGE = 20;

export const defaultFilters: SearchFilters = {
  playwrights: [],
  translators: [],
  sourceType: 'all',
  yearMin: '',
  yearMax: '',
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
};

interface SearchQueryParams {
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  page: number;
}

interface SearchEditionRpcRow {
  edition_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  page_count: number | null;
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
  is_verified: boolean;
  flag_count: number;
  work_edition_count: number;
  work_id: string;
  work_playwright_fa: string[] | null;
  work_playwright_latin?: string[] | null;
  work_original_title: string | null;
  work_title_en?: string | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
  edition_tags: EditionTag[] | null;
  external_references: ExternalReference[] | null;
  total_count: number;
}

interface SearchResultsResponse {
  results: Edition[];
  totalCount: number;
}

function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const parseOptionalInt = (value: string): number | null => {
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

async function fetchSearchResults(params: SearchQueryParams): Promise<SearchResultsResponse> {
  if (!supabase) {
    throw new Error('Supabase client is not initialized');
  }

  const { data, error } = await supabase.rpc('search_editions', {
    search_term: params.searchTerm.trim(),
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
    page_size: ITEMS_PER_PAGE,
  });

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
    page_count: row.page_count,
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
    is_verified: row.is_verified,
    flag_count: row.flag_count,
    work_edition_count: row.work_edition_count,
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
  }));

  return {
    results,
    totalCount: rows[0]?.total_count || 0,
  };
}

export function useSearch() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searchScope, setSearchScope] = useState<SearchScope | string>('all');
  const [filters, setFilters] = useState<SearchFilters>(defaultFilters);
  const [page, setPage] = useState<number>(1);
  const [initialized, setInitialized] = useState<boolean>(false);
  const isInitialized = useRef<boolean>(false);

  // ===== INITIALIZE FROM URL PARAMS =====
  useEffect(() => {
    if (isInitialized.current) return;

    const urlSearch = searchParams.get('q') || '';
    const urlScope = searchParams.get('scope') || 'all';
    const urlPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const rawSourceType = searchParams.get('src') || 'all';
    const sourceType: SearchFilters['sourceType'] =
      rawSourceType === 'fa' || rawSourceType === 'translated' ? rawSourceType : 'all';

    const urlFilters: SearchFilters = {
      playwrights: searchParams.get('pw')?.split('|').filter(Boolean) || [],
      translators: searchParams.get('tr')?.split('|').filter(Boolean) || [],
      tags: searchParams.get('tags')?.split('|').filter(Boolean) || [],
      sourceType,
      yearMin: searchParams.get('ymin') || '',
      yearMax: searchParams.get('ymax') || '',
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
    };

    setSearchTerm(urlSearch);
    setSearchScope(urlScope);
    setPage(urlPage);
    setFilters(urlFilters);
    setInitialized(true);
    isInitialized.current = true;
  }, [searchParams]);

  // ===== SYNC STATE TO URL =====
  useEffect(() => {
    if (!initialized) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams();

      if (searchTerm) params.set('q', searchTerm);
      if (searchScope !== 'all') params.set('scope', searchScope);
      if (page > 1) params.set('page', String(page));

      if (filters.playwrights.length > 0) params.set('pw', filters.playwrights.join('|'));
      if (filters.translators.length > 0) params.set('tr', filters.translators.join('|'));
      if (filters.tags.length > 0) params.set('tags', filters.tags.join('|'));
      if (filters.sourceType !== 'all') params.set('src', filters.sourceType);
      if (filters.yearMin) params.set('ymin', filters.yearMin);
      if (filters.yearMax) params.set('ymax', filters.yearMax);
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

      setSearchParams(params, { replace: true });
    }, 400);

    return () => clearTimeout(timer);
  }, [searchTerm, searchScope, filters, page, initialized, setSearchParams]);

  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const debouncedFilters = useDebouncedValue(filters, 300);

  const { data, isFetching, isError } = useQuery({
    queryKey: ['search_editions', debouncedSearchTerm, searchScope, debouncedFilters, page],
    queryFn: () =>
      fetchSearchResults({
        searchTerm: debouncedSearchTerm,
        searchScope,
        filters: debouncedFilters,
        page,
      }),
    enabled: initialized && Boolean(supabase),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const results = data?.results || [];
  const totalCount = data?.totalCount || 0;
  const loading = isFetching;

  useEffect(() => {
    if (!initialized) return;
    setPage(1);
  }, [searchTerm, searchScope, filters, initialized]);

  const fetchResults = () => {
    queryClient.invalidateQueries({ queryKey: ['search_editions'] });
  };

  const activeCount = Object.entries(filters).filter(([, val]) => {
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') return val !== '' && val !== 'all';
    return false;
  }).length;

  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));

  return {
    searchTerm,
    setSearchTerm,
    searchScope,
    setSearchScope,
    filters,
    setFilters,
    results,
    totalCount,
    loading,
    error: isError,
    page,
    setPage,
    totalPages,
    activeCount,
    fetchResults,
    defaultFilters,
  };
}
