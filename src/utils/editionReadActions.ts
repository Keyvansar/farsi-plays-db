import { supabase } from '../lib/supabase';
import type { Edition, EditionTag, ExternalReference, Production } from '../types';

interface GetEditionFullRpcRow {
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
  can_edit_play?: boolean;
  flag_count: number;
  script_sample_path?: string | null;
  script_sample_page_count?: number | null;
  script_sample_note?: string | null;
  allow_contact_requests?: boolean;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  book_is_collection?: boolean;
  book_play_count?: number;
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
  productions?: Production[] | null;
  created_at?: string | null;
}

/**
 * Fetch full edition data (with works, tags, references, productions) by id.
 * Kept in a dedicated read-only module so read views and detail modals do not
 * pull the full submission/mutation barrel into their dependency graph.
 */
export const getEditionFull = async (editionId: string): Promise<Edition | null> => {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const createdAtPromise: Promise<string | null> =
    typeof supabase.from === 'function'
      ? Promise.resolve(
          supabase
            .from('farsi_editions')
            .select('created_at')
            .eq('id', editionId)
            .maybeSingle(),
        )
          .then((res) => (res?.data as { created_at?: string | null } | null)?.created_at ?? null)
          .catch(() => null)
      : Promise.resolve(null);

  const [{ data, error }, createdAtFallback] = await Promise.all([
    supabase.rpc('get_edition_full', {
      p_edition_id: editionId,
    }),
    createdAtPromise,
  ]);

  if (error) throw error;
  const rows = (data || []) as GetEditionFullRpcRow[];
  if (rows.length === 0) return null;

  const row = rows[0];
  const createdAt = row.created_at ?? createdAtFallback ?? undefined;

  return {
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
    can_edit_play: Boolean(row.can_edit_play),
    flag_count: row.flag_count,
    script_sample_path: row.script_sample_path ?? null,
    script_sample_page_count: row.script_sample_page_count ?? null,
    script_sample_note: row.script_sample_note ?? null,
    allow_contact_requests: row.allow_contact_requests ?? true,
    book_id: row.book_id ?? null,
    book_title_fa: row.book_title_fa ?? null,
    book_total_page_count: row.book_total_page_count ?? null,
    book_is_collection: row.book_is_collection ?? row.is_in_collection,
    book_play_count: row.book_play_count ?? 0,
    work_edition_count: row.work_edition_count,
    created_at: createdAt,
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
};
