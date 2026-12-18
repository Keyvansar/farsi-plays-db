import { useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useDebouncedValue } from './useDebouncedValue';
import { normalizeFarsi } from '../utils/textUtils';
import type { Book, BookPlaySummary, ExternalReference, SearchFilters, SearchScope } from '../types';

const BOOKS_PER_PAGE = 20;

interface SearchBooksRpcRow {
  book_id: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  total_page_count: number | null;
  is_collection: boolean;
  publication_status: string;
  play_count: number;
  playwrights_fa: string[] | null;
  translators_fa: string[] | null;
  plays: BookPlaySummary[] | null;
  created_at?: string | null;
  total_count: number;
}

interface GetBookDetailRpcRow {
  book_id: string;
  title_fa: string;
  publisher: string | null;
  isbn: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  total_page_count: number | null;
  is_collection: boolean;
  publication_status: string;
  plays: BookPlaySummary[] | null;
  external_references: ExternalReference[] | null;
  created_at?: string | null;
}

const parseOptionalInt = (value: string): number | null => {
  if (!value) return null;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export async function getBookDetail(bookId: string): Promise<Book | null> {
  if (!supabase) throw new Error('Supabase client is not initialized');

  const createdAtPromise: Promise<string | null> =
    typeof supabase.from === 'function'
      ? Promise.resolve(
          supabase
            .from('books')
            .select('created_at')
            .eq('id', bookId)
            .maybeSingle()
        )
          .then((res) => (res?.data as { created_at?: string | null } | null)?.created_at ?? null)
          .catch(() => null)
      : Promise.resolve(null);

  const [{ data, error }, createdAtFallback] = await Promise.all([
    supabase.rpc('get_book_detail', {
      p_book_id: bookId,
    }),
    createdAtPromise,
  ]);
  if (error) throw error;
  const rows = (data || []) as GetBookDetailRpcRow[];
  if (rows.length === 0) return null;
  const row = rows[0];
  const plays = row.plays || [];
  const playwrights = Array.from(new Set(plays.flatMap((p) => p.playwright_fa || [])));
  const translators = Array.from(new Set(plays.flatMap((p) => p.translator_fa || [])));
  return {
    id: row.book_id,
    title_fa: row.title_fa,
    publisher: row.publisher,
    isbn: row.isbn,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian,
    total_page_count: row.total_page_count,
    is_collection: row.is_collection,
    publication_status: row.publication_status,
    play_count: plays.length,
    playwrights_fa: playwrights,
    translators_fa: translators,
    plays,
    external_references: row.external_references || [],
    created_at: row.created_at ?? createdAtFallback ?? null,
  };
}

export interface SearchBooksParams {
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  page: number;
  pageSize?: number;
  sortBy?: string;
}

export async function fetchBooksPage({
  searchTerm,
  searchScope,
  filters,
  page,
  pageSize = BOOKS_PER_PAGE,
  sortBy = 'newest',
}: SearchBooksParams): Promise<{ books: Book[]; totalCount: number }> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const writtenYearMinVal = parseOptionalInt(filters.writtenYearMin);
  const writtenYearMaxVal = parseOptionalInt(filters.writtenYearMax);
  const pageCountMinVal = parseOptionalInt(filters.pageCountMin);
  const pageCountMaxVal = parseOptionalInt(filters.pageCountMax);
  const rpcArgs: Record<string, unknown> = {
    search_term: normalizeFarsi(searchTerm),
    search_scope: searchScope,
    playwrights: filters.playwrights,
    translators: filters.translators,
    source_type: filters.sourceType,
    year_min: parseOptionalInt(filters.yearMin),
    year_max: parseOptionalInt(filters.yearMax),
    status: filters.status,
    collection_only: filters.inCollection,
    verified_only: filters.verifiedOnly,
    page_number: page,
    page_size: pageSize,
    sort_by: sortBy,
  };
  if (writtenYearMinVal !== null || writtenYearMaxVal !== null) {
    rpcArgs.written_year_min = writtenYearMinVal;
    rpcArgs.written_year_max = writtenYearMaxVal;
    rpcArgs.written_year_calendar = filters.writtenYearCalendar === 'solar' ? 'solar' : 'gregorian';
  }
  if (filters.publishers.length > 0) {
    rpcArgs.publishers = filters.publishers;
  }
  if (filters.sourceLanguage && filters.sourceLanguage !== 'all') {
    rpcArgs.source_language = filters.sourceLanguage;
  }
  if (filters.relayTranslationOnly) {
    rpcArgs.relay_translation_only = true;
    if (filters.translatedFromLanguage && filters.translatedFromLanguage !== 'all') {
      rpcArgs.translated_from_language_filter = filters.translatedFromLanguage;
    }
  }
  if (pageCountMinVal !== null) {
    rpcArgs.page_count_min = pageCountMinVal;
  }
  if (pageCountMaxVal !== null) {
    rpcArgs.page_count_max = pageCountMaxVal;
  }
  const { data: rowsData, error } = await supabase.rpc('search_books', rpcArgs);
  if (error) throw error;
  const rows = (rowsData || []) as SearchBooksRpcRow[];
  const books: Book[] = rows.map((row) => ({
    id: row.book_id,
    title_fa: row.title_fa,
    publisher: row.publisher,
    isbn: row.isbn,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian,
    total_page_count: row.total_page_count,
    is_collection: row.is_collection,
    publication_status: row.publication_status,
    play_count: Number(row.play_count || 0),
    playwrights_fa: row.playwrights_fa || [],
    translators_fa: row.translators_fa || [],
    plays: row.plays || [],
    created_at: row.created_at ?? null,
  }));
  return {
    books,
    totalCount: rows.length > 0 ? Number(rows[0].total_count) : 0,
  };
}

export function useSearchBooks({
  searchTerm,
  searchScope,
  filters,
  page,
  pageSize = BOOKS_PER_PAGE,
  sortBy = 'newest',
  enabled = true,
}: SearchBooksParams & { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 300);
  const debouncedFilters = useDebouncedValue(filters, 300);

  const buildBooksQueryKey = useCallback(
    (targetPage: number) => [
      'search_books',
      {
        searchTerm: normalizeFarsi(debouncedSearchTerm),
        searchScope,
        playwrights: debouncedFilters.playwrights,
        translators: debouncedFilters.translators,
        publishers: debouncedFilters.publishers,
        sourceType: debouncedFilters.sourceType,
        sourceLanguage: debouncedFilters.sourceLanguage,
        relayTranslationOnly: debouncedFilters.relayTranslationOnly,
        translatedFromLanguage: debouncedFilters.translatedFromLanguage,
        yearMin: debouncedFilters.yearMin,
        yearMax: debouncedFilters.yearMax,
        writtenYearMin: debouncedFilters.writtenYearMin,
        writtenYearMax: debouncedFilters.writtenYearMax,
        writtenYearCalendar: debouncedFilters.writtenYearCalendar,
        pageCountMin: debouncedFilters.pageCountMin,
        pageCountMax: debouncedFilters.pageCountMax,
        status: debouncedFilters.status,
        inCollection: debouncedFilters.inCollection,
        verifiedOnly: debouncedFilters.verifiedOnly,
        page: targetPage,
        pageSize,
        sortBy,
      },
    ],
    [debouncedSearchTerm, searchScope, debouncedFilters, pageSize, sortBy]
  );

  const { data, isPending, isFetching, isPlaceholderData, isError, refetch } = useQuery({
    queryKey: buildBooksQueryKey(page),
    queryFn: () =>
      fetchBooksPage({
        searchTerm: debouncedSearchTerm,
        searchScope,
        filters: debouncedFilters,
        page,
        pageSize,
        sortBy,
      }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const prefetchPage = useCallback(
    (targetPage: number) => {
      if (!enabled || !supabase) return;
      if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
      void queryClient.prefetchQuery({
        queryKey: buildBooksQueryKey(targetPage),
        queryFn: () =>
          fetchBooksPage({
            searchTerm: debouncedSearchTerm,
            searchScope,
            filters: debouncedFilters,
            page: targetPage,
            pageSize,
            sortBy,
          }),
        staleTime: 30 * 1000,
      });
    },
    [
      enabled,
      totalPages,
      page,
      queryClient,
      buildBooksQueryKey,
      debouncedSearchTerm,
      searchScope,
      debouncedFilters,
      pageSize,
      sortBy,
    ]
  );

  return {
    books: data?.books ?? [],
    totalCount,
    loading: isPending && isFetching,
    fetching: isFetching,
    isPlaceholderData,
    error: isError,
    totalPages,
    refetch,
    prefetchPage,
  };
}
