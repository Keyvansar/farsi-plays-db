import { supabase } from '../../lib/supabase';
import { isAccountMigrationMissingError } from '../account/accountActions';
import { normalizeFarsi } from '../../utils/textUtils';
import { callJsonSearchRpc } from '../../utils/searchRpc';
import type {
  Edition,
  PersonProfile,
  SortOption,
  UnifiedPersonProfile,
} from '../../types';
import type { SearchEditionRpcRow } from '../../types/database';

export async function fetchPersonEditions(
  role: 'playwright' | 'translator',
  personName: string,
  sortBy: SortOption = 'newest'
): Promise<{ results: Edition[]; totalCount: number }> {
  if (!supabase || !personName) return { results: [], totalCount: 0 };
  const targetName = normalizeFarsi(personName) || personName.trim();
  if (!targetName) return { results: [], totalCount: 0 };

  const PAGE_SIZE = 100;
  const MAX_PAGES = 100;
  const seenIds = new Set<string>();
  const allRows: SearchEditionRpcRow[] = [];
  let reportedTotalCount = 0;

  const client = supabase;
  for (let pageNumber = 1; pageNumber <= MAX_PAGES; pageNumber++) {
    const rpcArgs = {
      search_term: '',
      search_scope: 'all',
      playwrights: role === 'playwright' ? [targetName] : [],
      translators: role === 'translator' ? [targetName] : [],
      page_number: pageNumber,
      page_size: PAGE_SIZE,
      sort_by: sortBy,
    };
    const { data, error } = await callJsonSearchRpc(
      'search_editions_json',
      () => client.rpc('search_editions_json', { p_filters: rpcArgs }),
      () => client.rpc('search_editions', rpcArgs)
    );

    if (error) throw error;

    const batch = data || [];
    if (pageNumber === 1 && batch[0]?.total_count) {
      reportedTotalCount = Number(batch[0].total_count);
    }

    for (const row of batch) {
      if (!seenIds.has(row.edition_id)) {
        seenIds.add(row.edition_id);
        allRows.push(row);
      }
    }

    if (batch.length < PAGE_SIZE) break;
    if (reportedTotalCount > 0 && allRows.length >= reportedTotalCount) break;
  }

  const results: Edition[] = allRows.map((row) => ({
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
    is_verified: row.is_verified,
    flag_count: row.flag_count,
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
  }));

  return {
    results,
    totalCount: Math.max(reportedTotalCount, results.length),
  };
}

export async function fetchUnifiedPersonProfile(
  personName: string
): Promise<UnifiedPersonProfile | null> {
  if (!supabase || !personName) return null;
  const { data, error } = await supabase.rpc('get_person_unified_profile', {
    p_person_name: personName,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return null;
    }
    throw error;
  }

  const res = data as UnifiedPersonProfile | null;
  if (!res?.success) return null;
  return {
    ...res,
    roles: Array.isArray(res.roles) ? res.roles : [],
    latin_names: Array.isArray(res.latin_names) ? res.latin_names : [],
    directed_productions: Array.isArray(res.directed_productions) ? res.directed_productions : [],
  };
}

export async function fetchLegacyPersonBioProfile(
  personName: string
): Promise<PersonProfile | null> {
  if (!supabase || !personName) return null;
  const norm = normalizeFarsi(personName);
  const { data, error } = await supabase
    .from('person_profiles')
    .select(
      'id, person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, aliases, awards, social_links, wikipedia_url, website_url, updated_at'
    )
    .eq('person_name_norm', norm);

  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }

  const rows: PersonProfile[] = [...data];
  const priority: Record<string, number> = { unified: 1, playwright: 2, translator: 3, director: 4 };
  rows.sort((a, b) => (priority[a.role] ?? 5) - (priority[b.role] ?? 5));

  const primary = rows[0];
  return {
    ...primary,
    bio: rows.find((r) => r.bio)?.bio ?? null,
    birth_year: rows.find((r) => r.birth_year)?.birth_year ?? null,
    death_year: rows.find((r) => r.death_year)?.death_year ?? null,
    nationality: rows.find((r) => r.nationality)?.nationality ?? null,
    latin_name: rows.find((r) => r.latin_name)?.latin_name ?? null,
    wikipedia_url: rows.find((r) => r.wikipedia_url)?.wikipedia_url ?? null,
    website_url: rows.find((r) => r.website_url)?.website_url ?? null,
  };
}
