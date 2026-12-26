import { supabase } from '../lib/supabase';
import type { Edition } from '../types';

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
          .then((res) => res?.data?.created_at ?? null)
          .catch(() => null)
      : Promise.resolve(null);

  const [{ data, error }, createdAtFallback] = await Promise.all([
    supabase.rpc('get_edition_full', {
      p_edition_id: editionId,
    }),
    createdAtPromise,
  ]);

  if (error) throw error;
  const rows = data || [];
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
