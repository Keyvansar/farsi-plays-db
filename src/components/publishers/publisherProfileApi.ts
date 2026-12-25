import { supabase } from '../../lib/supabase';
import { matchesFarsiSearch, normalizeFarsi, normalizePublisherKey } from '../../utils/textUtils';
import type { Edition, PublisherProfile, SortOption } from '../../types';

export interface PublisherInfoFormState {
  description: string;
  city: string;
  founded_year: string;
  website_url: string;
}

interface PublisherEditionRpcRow {
  id?: string;
  edition_id?: string;
  work_id: string;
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
  translator_fa?: string[] | null;
  translator_latin?: string[] | null;
  is_verified: boolean;
  flag_count: number;
  created_at?: string | null;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  book_is_collection?: boolean | null;
  book_play_count?: number | null;
  work_edition_count?: number;
  work_playwright_fa?: string[] | null;
  work_playwright_latin?: string[] | null;
  work_original_title: string | null;
  work_title_en?: string | null;
  work_source_language: string;
  work_alternative_titles?: string[] | null;
  edition_tags?: Edition['edition_tags'];
  external_references?: Edition['external_references'];
  productions?: Edition['productions'];
  total_count?: number;
}

function mapRpcRow(row: PublisherEditionRpcRow): Edition {
  return {
    id: row.id || row.edition_id || '',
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
    is_verified: row.is_verified,
    flag_count: row.flag_count,
    created_at: row.created_at ?? null,
    book_id: row.book_id ?? null,
    book_title_fa: row.book_title_fa ?? null,
    book_total_page_count: row.book_total_page_count ?? null,
    book_is_collection: row.book_is_collection ?? row.is_in_collection,
    book_play_count: row.book_play_count ?? 0,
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
    productions: Array.isArray(row.productions) ? row.productions : [],
  };
}

export async function fetchPublisherEditions(
  publisherName: string
): Promise<{ results: Edition[]; totalCount: number }> {
  if (!supabase || !publisherName) return { results: [], totalCount: 0 };

  const RPC_PAGE_SIZE = 500;
  const MAX_RPC_PAGES = 40;
  const seenIds = new Set<string>();
  const collected: Edition[] = [];
  let reportedTotalCount = 0;

  // 1. Primary path: paginated get_publisher_editions(p_publisher, p_limit, p_offset)
  const firstRes = await supabase.rpc('get_publisher_editions', {
    p_publisher: publisherName,
    p_limit: RPC_PAGE_SIZE,
    p_offset: 0,
  });

  if (!firstRes.error && Array.isArray(firstRes.data)) {
    const firstRows = firstRes.data as PublisherEditionRpcRow[];
    reportedTotalCount = Number(firstRows[0]?.total_count || firstRows.length);
    for (const row of firstRows) {
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }

    let offset = firstRows.length;
    for (let page = 1; page < MAX_RPC_PAGES; page++) {
      if (collected.length >= reportedTotalCount || firstRows.length < RPC_PAGE_SIZE) break;
      const nextRes = await supabase.rpc('get_publisher_editions', {
        p_publisher: publisherName,
        p_limit: RPC_PAGE_SIZE,
        p_offset: offset,
      });
      if (nextRes.error || !Array.isArray(nextRes.data)) break;
      const batch = nextRes.data as PublisherEditionRpcRow[];
      if (batch.length === 0) break;
      for (const row of batch) {
        const mapped = mapRpcRow(row);
        if (mapped.id && !seenIds.has(mapped.id)) {
          seenIds.add(mapped.id);
          collected.push(mapped);
        }
      }
      offset += batch.length;
      if (batch.length < RPC_PAGE_SIZE) break;
    }

    return {
      results: collected,
      totalCount: Math.max(reportedTotalCount, collected.length),
    };
  }

  // 2. Fallback for environments where the 3-arg p_offset migration has not yet been pushed
  const legacyRes = await supabase.rpc('get_publisher_editions', {
    p_publisher: publisherName,
    p_limit: RPC_PAGE_SIZE,
  });

  if (!legacyRes.error && Array.isArray(legacyRes.data)) {
    const legacyRows = legacyRes.data as PublisherEditionRpcRow[];
    const legacyTotal = Number(legacyRows[0]?.total_count || legacyRows.length);
    if (legacyRows.length >= legacyTotal) {
      const results = legacyRows.map(mapRpcRow);
      return {
        results,
        totalCount: Math.max(legacyTotal, results.length),
      };
    }
    for (const row of legacyRows) {
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }
    reportedTotalCount = legacyTotal;
  }

  const targetKey = normalizePublisherKey(publisherName);
  const SEARCH_PAGE_SIZE = 100;
  const MAX_SEARCH_PAGES = 100;

  for (let pageNumber = 1; pageNumber <= MAX_SEARCH_PAGES; pageNumber++) {
    const { data: fbData, error: fbErr } = await supabase.rpc('search_editions', {
      search_term: publisherName,
      search_scope: 'publisher',
      page_number: pageNumber,
      page_size: SEARCH_PAGE_SIZE,
      sort_by: 'newest',
    });
    if (fbErr) {
      if (collected.length > 0) break;
      throw fbErr;
    }
    const batch = (fbData as PublisherEditionRpcRow[] | null) || [];
    const batchTotal = Number(batch[0]?.total_count || 0);

    for (const row of batch) {
      if (normalizePublisherKey(row.publisher || '') !== targetKey) continue;
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }

    if (batch.length < SEARCH_PAGE_SIZE) break;
    if (batchTotal > 0 && pageNumber * SEARCH_PAGE_SIZE >= batchTotal) break;
  }

  return {
    results: collected,
    totalCount: Math.max(reportedTotalCount, collected.length),
  };
}

export async function fetchPublisherProfile(
  publisherName: string
): Promise<PublisherProfile | null> {
  if (!supabase || !publisherName) return null;
  const norm = normalizeFarsi(publisherName);
  const { data, error } = await supabase
    .from('publisher_profiles')
    .select('id, publisher_name, publisher_name_norm, description, city, founded_year, website_url, updated_at')
    .eq('publisher_name_norm', norm)
    .maybeSingle();

  if (error) return null;
  return (data as PublisherProfile | null) || null;
}

export function filterAndSortPublisherEditions(
  results: Edition[],
  filterText: string,
  filterStatus: string,
  sortBy: SortOption
): Edition[] {
  const q = filterText.trim();
  const filtered = results.filter((ed) => {
    if (filterStatus !== 'all' && ed.publication_status !== filterStatus) return false;
    if (q) {
      const hay = [
        ed.title_fa,
        ed.collection_title,
        ...(ed.translator_fa || []),
        ...(ed.works?.playwright_fa || []),
        ed.works?.original_title,
        ed.works?.title_en,
      ]
        .filter(Boolean)
        .join(' ');
      if (!matchesFarsiSearch(hay, q)) return false;
    }
    return true;
  });

  const getWrittenSortKey = (ed: Edition): number | null => {
    if (ed.original_year == null) return null;
    return ed.original_year_calendar === 'solar' ? ed.original_year + 621 : ed.original_year;
  };

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'oldest':
        return (a.publication_year_solar ?? 99999) - (b.publication_year_solar ?? 99999);
      case 'written_year_desc':
        return (getWrittenSortKey(b) ?? -99999) - (getWrittenSortKey(a) ?? -99999);
      case 'written_year_asc':
        return (getWrittenSortKey(a) ?? 99999) - (getWrittenSortKey(b) ?? 99999);
      case 'title_asc':
        return (a.title_fa || '').localeCompare(b.title_fa || '', 'fa');
      case 'title_desc':
        return (b.title_fa || '').localeCompare(a.title_fa || '', 'fa');
      case 'pages_desc':
        return (b.page_count ?? -1) - (a.page_count ?? -1);
      case 'pages_asc':
        return (a.page_count ?? 999999) - (b.page_count ?? 999999);
      case 'cast_asc':
        return (a.cast_total ?? 999999) - (b.cast_total ?? 999999);
      case 'cast_desc':
        return (b.cast_total ?? -1) - (a.cast_total ?? -1);
      case 'created_desc': {
        const tb = b.created_at ? Date.parse(b.created_at) : 0;
        const ta = a.created_at ? Date.parse(a.created_at) : 0;
        return tb - ta;
      }
      case 'created_asc': {
        const ta = a.created_at ? Date.parse(a.created_at) : Number.MAX_SAFE_INTEGER;
        const tb = b.created_at ? Date.parse(b.created_at) : Number.MAX_SAFE_INTEGER;
        return ta - tb;
      }
      case 'newest':
      default:
        return (b.publication_year_solar ?? -1) - (a.publication_year_solar ?? -1);
    }
  });
}
