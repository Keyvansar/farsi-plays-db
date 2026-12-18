import { supabase } from '../../lib/supabase';
import { canonicalizePublisher, normalizeFarsi } from '../../utils/textUtils';
import type { EditionFormData, EditionFormInput } from '../../schemas/editionSchema';
import type {
  DuplicateMatch,
  Edition,
  EditionSubmissionPayload,
  EditionTag,
  ExternalReference,
  LockedFieldsMap,
  Production,
  UserRole,
} from '../../types';
import {
  isSafeHttpUrl,
  normalizeOptionalLatin,
  normalizeOptionalText,
  parseNullableInt,
  requireSupabase,
  resolveOriginalYear,
  splitAndNormalizeCommaList,
  splitAndNormalizeLatinList,
} from './submitHelpers';

// Fields that can be suggested for edit when completing a duplicate (non-moderators)
const SUGGESTABLE_FIELDS = [
  'title_fa',
  'translated_from_language',
  'translator_fa',
  'translator_latin',
  'publication_status',
  'publisher',
  'collection_title',
  'publication_year_solar',
  'publication_year_gregorian',
  'original_year',
  'original_year_calendar',
  'isbn',
  'page_count',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
  'cast_age_groups',
  'synopsis',
  'original_title',
  'title_en',
  'playwright_latin',
  'alternative_titles',
] as const;

type SuggestableField = (typeof SUGGESTABLE_FIELDS)[number];

/**
 * Get the current user's role from the database.
 */
export const getUserRole = async (user?: { id?: string } | null): Promise<UserRole | null> => {
  if (!user || !supabase) return null;
  const { data } = await supabase.rpc('get_user_role');
  return (data as UserRole | null) ?? null;
};

/**
 * Convert form data to database payload format.
 */
export const buildPayload = (
  formData: Partial<EditionFormData | EditionFormInput>
): EditionSubmissionPayload => {
  const sourceLanguage = formData.source_language || 'fa';
  const isInCollection = Boolean(formData.is_in_collection);
  const { original_year: resolvedOriginalYear, original_year_calendar: resolvedOriginalCalendar } =
    resolveOriginalYear(formData.original_year, formData.original_year_calendar, sourceLanguage);

  const rawTranslatedFrom = (formData.translated_from_language || '').trim().toLowerCase();
  const translatedFromLanguage =
    sourceLanguage !== 'fa' &&
    rawTranslatedFrom &&
    rawTranslatedFrom !== 'fa' &&
    rawTranslatedFrom !== sourceLanguage.toLowerCase()
      ? rawTranslatedFrom
      : null;

  return {
    title_fa: normalizeFarsi(formData.title_fa),
    playwright_fa: splitAndNormalizeCommaList(formData.playwright_fa),
    playwright_latin: splitAndNormalizeLatinList(formData.playwright_latin),
    source_language: sourceLanguage,
    translated_from_language: translatedFromLanguage,
    translator_fa:
      sourceLanguage !== 'fa' ? splitAndNormalizeCommaList(formData.translator_fa) : [],
    translator_latin:
      sourceLanguage !== 'fa' ? splitAndNormalizeLatinList(formData.translator_latin) : [],
    publication_status: formData.publication_status || 'published',
    publisher: canonicalizePublisher(formData.publisher) || null,
    is_in_collection: isInCollection,
    collection_title: isInCollection ? normalizeOptionalText(formData.collection_title) : null,
    original_title: normalizeOptionalText(formData.original_title),
    title_en: normalizeOptionalLatin(formData.title_en),
    alternative_titles: splitAndNormalizeCommaList(formData.alternative_titles),
    publication_year_solar: parseNullableInt(formData.publication_year_solar),
    publication_year_gregorian: parseNullableInt(formData.publication_year_gregorian),
    original_year: resolvedOriginalYear,
    original_year_calendar: resolvedOriginalCalendar,
    isbn: normalizeOptionalText(formData.isbn),
    page_count: parseNullableInt(formData.page_count),
    cast_men: parseNullableInt(formData.cast_men),
    cast_women: parseNullableInt(formData.cast_women),
    cast_nonspecific: parseNullableInt(formData.cast_nonspecific),
    cast_total: formData.cast_unknown ? null : parseNullableInt(formData.cast_total),
    duration_minutes: parseNullableInt(formData.duration_minutes),
    cast_age_groups: (formData.cast_age_groups || []).filter(Boolean),
    synopsis: normalizeOptionalText(formData.synopsis),
    tags: (formData.tags || []).map((t) => normalizeFarsi(t)).filter(Boolean),
    external_references: (formData.external_references || [])
      .filter((r): r is { url: string; ref_type?: string; title?: string } => Boolean(r && r.url))
      .map((r) => ({
        url: r.url.trim(),
        ref_type: r.ref_type || 'other',
        title: normalizeFarsi(r.title) || undefined,
      })),
    submitter_name: normalizeOptionalText(formData.submitter_name),
    submitter_email: formData.submitter_email?.trim() || null,
  };
};

/**
 * Attach tags and external links to an edition.
 */
export const attachTagsAndLinks = async (
  editionId: string,
  p: EditionSubmissionPayload
): Promise<void> => {
  const client = requireSupabase();

  for (const label of p.tags) {
    let { data: tax, error: taxLookupErr } = await client
      .from('taxonomy')
      .select('id')
      .eq('label_fa', label)
      .maybeSingle();
    if (taxLookupErr) throw taxLookupErr;

    if (!tax) {
      const { data: newTax, error: newTaxErr } = await client
        .from('taxonomy')
        .insert({ label_fa: label, category: 'user_tag', is_approved: true })
        .select('id')
        .single();
      if (newTaxErr) throw newTaxErr;
      tax = newTax;
    }

    if (tax) {
      const { error: tagErr } = await client.from('edition_tags').upsert({
        farsi_edition_id: editionId,
        taxonomy_id: tax.id,
      });
      if (tagErr) throw tagErr;
    }
  }

  const safeRefs = p.external_references.filter((r) => isSafeHttpUrl(r.url));
  if (safeRefs.length > 0) {
    const { error: refErr } = await client.from('external_references').insert(
      safeRefs.map((r) => ({
        farsi_edition_id: editionId,
        url: r.url.trim(),
        ref_type: r.ref_type || 'other',
        title: r.title?.trim() || null,
      }))
    );
    if (refErr) throw refErr;
  }
};

/**
 * Direct insert: atomically create new work + new edition + tags + links (moderators/admins).
 */
export const insertDirectly = async (p: EditionSubmissionPayload): Promise<string> => {
  const client = requireSupabase();
  const safePayload = {
    ...p,
    external_references: p.external_references.filter((r) => isSafeHttpUrl(r.url)),
  };

  const { data, error } = await client.rpc('create_edition_direct', {
    p_payload: safePayload,
  });
  if (error) throw error;

  const result = data as { success?: boolean; edition_id?: string; error?: string } | null;
  if (!result?.success || !result.edition_id) {
    throw new Error(result?.error || 'خطا در ثبت مستقیم اثر');
  }
  return result.edition_id;
};

/**
 * Atomically insert a new edition under an existing work (new edition mode).
 */
export const insertNewEdition = async (
  p: EditionSubmissionPayload,
  existingWorkId: string
): Promise<string> => {
  const client = requireSupabase();
  const safePayload = {
    ...p,
    existing_work_id: existingWorkId,
    external_references: p.external_references.filter((r) => isSafeHttpUrl(r.url)),
  };

  const { data, error } = await client.rpc('create_edition_direct', {
    p_payload: safePayload,
  });
  if (error) throw error;

  const result = data as { success?: boolean; edition_id?: string; error?: string } | null;
  if (!result?.success || !result.edition_id) {
    throw new Error(result?.error || 'خطا در ثبت نسخهٔ جدید');
  }
  return result.edition_id;
};

/**
 * Queue a new edition as pending submission (non-moderators).
 */
export const queueNewEdition = async (
  p: EditionSubmissionPayload,
  existingWorkId: string,
  user?: { id?: string } | null
): Promise<void> => {
  const client = requireSupabase();

  const { error } = await client.from('pending_submissions').insert({
    action_type: 'new_submission',
    submitted_by: user?.id || null,
    payload: {
      ...p,
      existing_work_id: existingWorkId,
    },
  });
  if (error) throw error;
};

/**
 * Atomically update an existing edition via update_edition_direct RPC
 * (moderators completing a duplicate record).
 */
export const updateExisting = async (
  p: EditionSubmissionPayload,
  selectedMergeTarget: DuplicateMatch
): Promise<string> => {
  const client = requireSupabase();
  const ed = selectedMergeTarget;

  const workUpdates: Record<string, unknown> = {
    playwright_fa: p.playwright_fa,
    playwright_latin: p.playwright_latin,
    original_title: p.original_title,
    title_en: p.title_en,
    source_language: p.source_language,
    alternative_titles: p.alternative_titles,
  };

  const editionUpdates: Record<string, unknown> = {
    title_fa: p.title_fa,
    translated_from_language: p.translated_from_language ?? null,
    translator_fa: p.translator_fa,
    translator_latin: p.translator_latin ?? [],
    publication_status: p.publication_status,
    publisher: p.publisher,
    is_in_collection: p.is_in_collection,
    collection_title: p.collection_title,
    publication_year_solar: p.publication_year_solar,
    publication_year_gregorian: p.publication_year_gregorian,
    original_year: p.original_year,
    original_year_calendar: p.original_year_calendar ?? null,
    isbn: p.isbn,
    page_count: p.page_count,
    cast_men: p.cast_men,
    cast_women: p.cast_women,
    cast_nonspecific: p.cast_nonspecific,
    cast_total: p.cast_total,
    duration_minutes: p.duration_minutes,
    cast_age_groups: p.cast_age_groups,
    synopsis: p.synopsis,
  };

  const existingTagLabels = new Set(
    (ed.edition_tags || []).map((et) => et.taxonomy?.label_fa).filter(Boolean)
  );
  const addedTags = (p.tags || []).filter((label) => !existingTagLabels.has(label));

  const existingRefs = (ed.external_references || [])
    .filter((r) => isSafeHttpUrl(r.url))
    .map((r) => ({
      url: r.url.trim(),
      ref_type: r.ref_type || 'other',
      title: r.title?.trim() || null,
    }));
  const existingUrlSet = new Set(existingRefs.map((r) => r.url));
  const newRefs = (p.external_references || [])
    .filter((r) => isSafeHttpUrl(r.url) && !existingUrlSet.has(r.url.trim()))
    .map((r) => ({
      url: r.url.trim(),
      ref_type: r.ref_type || 'other',
      title: r.title?.trim() || null,
    }));

  const updateRefs = newRefs.length > 0;
  const mergedRefs = updateRefs ? [...existingRefs, ...newRefs] : [];

  const historyEntries: Array<{ field_name: string; old_value: string; new_value: string }> = [
    {
      field_name: 'complete_record',
      old_value: ed.title_fa || '',
      new_value: 'تکمیل اثر از فرم ثبت',
    },
  ];

  const { data, error } = await client.rpc('update_edition_direct', {
    p_edition_id: ed.id,
    p_work_updates: workUpdates,
    p_edition_updates: editionUpdates,
    p_added_tags: addedTags,
    p_removed_tags: [],
    p_update_refs: updateRefs,
    p_refs: mergedRefs,
    p_history: historyEntries,
  });

  if (error) throw error;
  const result = data as { success?: boolean; error?: string } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در تکمیل اثر موجود');
  }

  return ed.id;
};

/**
 * Queue edit suggestions for unlocked fields (non-moderators completing a duplicate).
 */
export const queueCompletionSuggestions = async (
  p: EditionSubmissionPayload,
  selectedMergeTarget: DuplicateMatch,
  lockedFields: LockedFieldsMap,
  user?: { id?: string } | null
): Promise<void> => {
  const client = requireSupabase();
  const ed = selectedMergeTarget;

  const getCurrentValue = (field: SuggestableField): string => {
    const work = ed.works;
    switch (field) {
      case 'title_fa':
        return ed.title_fa || '';
      case 'translated_from_language':
        return ed.translated_from_language || '';
      case 'translator_fa':
        return Array.isArray(ed.translator_fa)
          ? ed.translator_fa.join('، ')
          : ed.translator_fa || '';
      case 'translator_latin':
        return Array.isArray(ed.translator_latin) ? ed.translator_latin.join(', ') : '';
      case 'publication_status':
        return ed.publication_status || '';
      case 'publisher':
        return ed.publisher || '';
      case 'collection_title':
        return ed.collection_title || '';
      case 'publication_year_solar':
        return ed.publication_year_solar?.toString() || '';
      case 'publication_year_gregorian':
        return ed.publication_year_gregorian?.toString() || '';
      case 'original_year':
        return ed.original_year?.toString() || '';
      case 'original_year_calendar':
        return ed.original_year_calendar || '';
      case 'isbn':
        return ed.isbn || '';
      case 'page_count':
        return ed.page_count?.toString() || '';
      case 'cast_men':
        return ed.cast_men?.toString() || '';
      case 'cast_women':
        return ed.cast_women?.toString() || '';
      case 'cast_nonspecific':
        return ed.cast_nonspecific?.toString() || '';
      case 'cast_total':
        return ed.cast_total?.toString() || '';
      case 'duration_minutes':
        return ed.duration_minutes?.toString() || '';
      case 'cast_age_groups':
        return Array.isArray(ed.cast_age_groups) ? ed.cast_age_groups.join('، ') : '';
      case 'synopsis':
        return ed.synopsis || '';
      case 'original_title':
        return work?.original_title || '';
      case 'title_en':
        return work?.title_en || '';
      case 'playwright_latin':
        return Array.isArray(work?.playwright_latin) ? work.playwright_latin.join('، ') : '';
      case 'alternative_titles':
        return Array.isArray(work?.alternative_titles)
          ? work.alternative_titles.join('، ')
          : work?.alternative_titles || '';
      default:
        return '';
    }
  };

  const getNewValue = (field: SuggestableField): string => {
    switch (field) {
      case 'title_fa':
        return p.title_fa;
      case 'translated_from_language':
        return p.translated_from_language || '';
      case 'translator_fa':
        return p.translator_fa.join('، ');
      case 'translator_latin':
        return (p.translator_latin || []).join(', ');
      case 'publication_status':
        return p.publication_status;
      case 'publisher':
        return p.publisher || '';
      case 'collection_title':
        return p.collection_title || '';
      case 'publication_year_solar':
        return p.publication_year_solar?.toString() || '';
      case 'publication_year_gregorian':
        return p.publication_year_gregorian?.toString() || '';
      case 'original_year':
        return p.original_year?.toString() || '';
      case 'original_year_calendar':
        return p.original_year_calendar || '';
      case 'isbn':
        return p.isbn || '';
      case 'page_count':
        return p.page_count?.toString() || '';
      case 'cast_men':
        return p.cast_men?.toString() || '';
      case 'cast_women':
        return p.cast_women?.toString() || '';
      case 'cast_nonspecific':
        return p.cast_nonspecific?.toString() || '';
      case 'cast_total':
        return p.cast_total?.toString() || '';
      case 'duration_minutes':
        return p.duration_minutes?.toString() || '';
      case 'cast_age_groups':
        return p.cast_age_groups.join('، ');
      case 'synopsis':
        return p.synopsis || '';
      case 'original_title':
        return p.original_title || '';
      case 'title_en':
        return p.title_en || '';
      case 'playwright_latin':
        return p.playwright_latin.join('، ');
      case 'alternative_titles':
        return p.alternative_titles.join('، ');
      default:
        return '';
    }
  };

  for (const field of SUGGESTABLE_FIELDS) {
    if (lockedFields[field]) continue;
    const newValue = getNewValue(field);
    if (!newValue) continue;

    const { error: qErr } = await client.from('pending_submissions').insert({
      action_type: 'edit_suggestion',
      edition_id: ed.id,
      field_name: field,
      submitted_by: user?.id || null,
      payload: {
        title_fa: ed.title_fa,
        field_label: field,
        current_value: String(getCurrentValue(field)),
        new_value: String(newValue),
        note: 'تکمیل اثر از فرم ثبت',
      },
    });
    if (qErr) throw qErr;
  }
};

/**
 * Link an edition to a different work.
 */
export const linkEditionToWork = async (editionId: string, newWorkId: string): Promise<void> => {
  const client = requireSupabase();
  const { error } = await client
    .from('farsi_editions')
    .update({ work_id: newWorkId })
    .eq('id', editionId);
  if (error) throw error;
};

interface LinkSearchRpcRow {
  edition_id: string;
  title_fa: string;
  translator_fa: string[] | null;
  publisher: string | null;
  publication_year_solar: number | null;
  work_id: string;
  work_original_title: string | null;
  work_title_en?: string | null;
  work_playwright_fa: string[] | null;
  work_playwright_latin?: string[] | null;
  work_source_language: string;
  work_alternative_titles: string[] | null;
}

export interface WorkLinkSearchResult {
  id: string;
  title_fa: string;
  translator_fa: string[];
  publisher: string | null;
  publication_year_solar: number | null;
  works: {
    id: string;
    original_title: string | null;
    title_en: string | null;
    playwright_fa: string[];
    playwright_latin: string[];
    source_language: string;
    alternative_titles: string[];
  };
}

/**
 * Search works by title, original title, alternative titles, or playwright
 * for linking purposes.
 */
export const searchWorksForLinking = async (
  searchTerm: string
): Promise<WorkLinkSearchResult[]> => {
  const normalized = normalizeFarsi(searchTerm);
  if (!normalized) return [];

  const client = requireSupabase();
  const { data, error } = await client.rpc('search_editions_for_linking', {
    search_term: normalized,
  });

  if (error) throw error;

  const rows = (data || []) as LinkSearchRpcRow[];
  return rows.map((row) => ({
    id: row.edition_id,
    title_fa: row.title_fa,
    translator_fa: row.translator_fa || [],
    publisher: row.publisher,
    publication_year_solar: row.publication_year_solar,
    works: {
      id: row.work_id,
      original_title: row.work_original_title,
      title_en: row.work_title_en ?? null,
      playwright_fa: row.work_playwright_fa || [],
      playwright_latin: row.work_playwright_latin || [],
      source_language: row.work_source_language,
      alternative_titles: row.work_alternative_titles || [],
    },
  }));
};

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
 * Used when switching between editions in PlayDetailModal.
 */
export const getEditionFull = async (editionId: string): Promise<Edition | null> => {
  const client = requireSupabase();

  const createdAtPromise: Promise<string | null> =
    typeof client.from === 'function'
      ? Promise.resolve(
          client
            .from('farsi_editions')
            .select('created_at')
            .eq('id', editionId)
            .maybeSingle()
        )
          .then((res) => (res?.data as { created_at?: string | null } | null)?.created_at ?? null)
          .catch(() => null)
      : Promise.resolve(null);

  const [{ data, error }, createdAtFallback] = await Promise.all([
    client.rpc('get_edition_full', {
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
