import { supabase } from '../lib/supabase';
import { normalizeFarsi } from './textUtils';
import { callJsonSearchRpc } from './searchRpc';
import type { Work } from '../types';

export interface ComparisonEditionRow {
  id: string;
  work_id: string;
  title_fa: string;
  translator_fa: string[] | null;
  translator_latin?: string[] | null;
  translated_from_language?: string | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian?: number | null;
  publication_status: string;
  page_count: number | null;
  page_range: string | null;
  isbn: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  synopsis: string | null;
  is_verified: boolean;
  books?: {
    id: string;
    title_fa: string;
    total_page_count: number | null;
  } | null;
  edition_tags?: Array<{
    taxonomy_id?: string;
    taxonomy?: {
      id?: string;
      label_fa?: string | null;
    } | null;
  }> | null;
}

interface ComparisonRpcRow {
  id: string;
  work_id: string;
  title_fa: string;
  translator_fa: string[] | null;
  translator_latin?: string[] | null;
  translated_from_language?: string | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian?: number | null;
  publication_status: string;
  page_count: number | null;
  page_range: string | null;
  isbn: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  synopsis: string | null;
  is_verified: boolean;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  edition_tags?: ComparisonEditionRow['edition_tags'];
}

interface SearchFallbackRow {
  edition_id: string;
  work_id: string;
  title_fa: string;
  translator_fa?: string[] | null;
  translator_latin?: string[] | null;
  translated_from_language?: string | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian?: number | null;
  publication_status: string;
  page_count: number | null;
  page_range?: string | null;
  isbn: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes?: number | null;
  cast_age_groups?: string[] | null;
  synopsis: string | null;
  is_verified: boolean;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  edition_tags?: ComparisonEditionRow['edition_tags'];
  total_count?: number;
}

export interface WorkLookupHints {
  work?: Partial<Work> | null;
  titleHint?: string | null;
}

function mapRpcRow(row: ComparisonRpcRow): ComparisonEditionRow {
  return {
    id: row.id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    translator_fa: row.translator_fa || [],
    translator_latin: row.translator_latin || [],
    translated_from_language: row.translated_from_language ?? null,
    publisher: row.publisher,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian ?? null,
    publication_status: row.publication_status,
    page_count: row.page_count,
    page_range: row.page_range ?? null,
    isbn: row.isbn,
    is_in_collection: Boolean(row.is_in_collection),
    collection_title: row.collection_title,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes ?? null,
    cast_age_groups: row.cast_age_groups || [],
    synopsis: row.synopsis,
    is_verified: Boolean(row.is_verified),
    books: row.book_id
      ? {
          id: row.book_id,
          title_fa: row.book_title_fa || '',
          total_page_count: row.book_total_page_count ?? null,
        }
      : null,
    edition_tags: Array.isArray(row.edition_tags) ? row.edition_tags : [],
  };
}

function mapSearchFallbackRow(row: SearchFallbackRow): ComparisonEditionRow {
  return {
    id: row.edition_id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    translator_fa: row.translator_fa || [],
    translator_latin: row.translator_latin || [],
    translated_from_language: row.translated_from_language ?? null,
    publisher: row.publisher,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian ?? null,
    publication_status: row.publication_status,
    page_count: row.page_count,
    page_range: row.page_range ?? null,
    isbn: row.isbn,
    is_in_collection: Boolean(row.is_in_collection),
    collection_title: row.collection_title,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes ?? null,
    cast_age_groups: row.cast_age_groups || [],
    synopsis: row.synopsis,
    is_verified: Boolean(row.is_verified),
    books: row.book_id
      ? {
          id: row.book_id,
          title_fa: row.book_title_fa || '',
          total_page_count: row.book_total_page_count ?? null,
        }
      : null,
    edition_tags: Array.isArray(row.edition_tags) ? row.edition_tags : [],
  };
}

function sortComparisonRows(rows: ComparisonEditionRow[]): ComparisonEditionRow[] {
  return [...rows].sort((a, b) => {
    const ya = a.publication_year_solar ?? -Infinity;
    const yb = b.publication_year_solar ?? -Infinity;
    if (yb !== ya) return yb - ya;
    const cmp = (a.title_fa || '').localeCompare(b.title_fa || '', 'fa');
    if (cmp !== 0) return cmp;
    return a.id.localeCompare(b.id);
  });
}

async function fetchViaSearchFallback(
  workId: string,
  hints?: WorkLookupHints
): Promise<ComparisonEditionRow[] | null> {
  if (!supabase || typeof supabase.rpc !== 'function') return null;
  const playwrights = (hints?.work?.playwright_fa || [])
    .map((p) => normalizeFarsi(p))
    .filter(Boolean);
  const titleQuery = normalizeFarsi(
    hints?.work?.original_title || hints?.work?.title_en || hints?.titleHint || ''
  );

  // Try searching by playwright first (most reliable across differing Persian titles),
  // then fall back to title search if no playwright is known.
  const searchConfigs: Array<{ playwrights: string[]; search_term: string; search_scope: string }> = [];
  if (playwrights.length > 0) {
    searchConfigs.push({
      playwrights: [playwrights[0]],
      search_term: '',
      search_scope: 'all',
    });
  }
  if (titleQuery) {
    searchConfigs.push({
      playwrights: [],
      search_term: titleQuery,
      search_scope: 'title',
    });
  }

  for (const cfg of searchConfigs) {
    const matched = new Map<string, ComparisonEditionRow>();
    const PAGE_SIZE = 100;
    const MAX_PAGES = 20;

    const client = supabase;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const searchArgs = {
        search_term: cfg.search_term,
        search_scope: cfg.search_scope,
        playwrights: cfg.playwrights,
        page_number: page,
        page_size: PAGE_SIZE,
        sort_by: 'newest',
        group_by_work: false,
      };
      const { data, error } = await callJsonSearchRpc(
        'search_editions_json',
        () => client.rpc('search_editions_json', { p_filters: searchArgs }),
        () => client.rpc('search_editions', searchArgs)
      );
      if (error || !Array.isArray(data)) break;

      const rows = data;
      for (const r of rows) {
        if (r.work_id === workId && !matched.has(r.edition_id)) {
          matched.set(r.edition_id, mapSearchFallbackRow(r));
        }
      }

      const totalCount = rows[0]?.total_count ?? rows.length;
      if (rows.length < PAGE_SIZE || page * PAGE_SIZE >= totalCount) break;
    }

    if (matched.size > 0) {
      return sortComparisonRows(Array.from(matched.values()));
    }
  }

  return null;
}

/**
 * Fetches all visible editions belonging to a work for side-by-side comparison
 * or version listing. Uses the SECURITY DEFINER RPC first (immune to direct
 * table column-grant/RLS issues), with resilient fallbacks for environments
 * where the latest migration has not yet been pushed.
 */
export async function fetchWorkEditionsForComparison(
  workId: string | undefined | null,
  hints?: WorkLookupHints
): Promise<ComparisonEditionRow[]> {
  if (!supabase || !workId) return [];

  let rpcError: unknown = null;
  let directError: unknown = null;

  // 1. Primary path: SECURITY DEFINER RPC
  if (typeof supabase.rpc === 'function') {
    const res = await supabase.rpc(
      'get_work_editions_for_comparison',
      { p_work_id: workId }
    );
    rpcError = res.error;
    if (!res.error && Array.isArray(res.data)) {
      return res.data.map(mapRpcRow);
    }
  }

  // 2. Direct table query with joins (works once RLS helpers are active)
  if (typeof supabase.from === 'function') {
    const res = await supabase
      .from('farsi_editions')
      .select(`
        id,
        work_id,
        title_fa,
        translator_fa,
        publisher,
        publication_year_solar,
        publication_status,
        page_count,
        page_range,
        isbn,
        is_in_collection,
        collection_title,
        cast_men,
        cast_women,
        cast_nonspecific,
        cast_total,
        duration_minutes,
        cast_age_groups,
        synopsis,
        is_verified,
        books (
          id,
          title_fa,
          total_page_count
        ),
        edition_tags (
          taxonomy (
            label_fa
          )
        )
      `)
      .eq('work_id', workId)
      .order('publication_year_solar', { ascending: false, nullsFirst: false });

    directError = res.error;
    if (!res.error && Array.isArray(res.data)) {
      return res.data as unknown as ComparisonEditionRow[];
    }
  }

  // 3. Fallback via SECURITY DEFINER search_editions RPC (works even if direct
  //    table RLS policies haven't been migrated yet)
  const searchFallback = await fetchViaSearchFallback(workId, hints);
  if (searchFallback && searchFallback.length > 0) {
    return searchFallback;
  }

  throw directError || rpcError || new Error('Unable to load work editions');
}
