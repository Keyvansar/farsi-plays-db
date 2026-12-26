import { standardizePersianSpelling } from '../../utils/textUtils';
import { submitPendingSubmission } from '../../utils/submissionIntake';
import type { UnproducedPlayFormData } from '../../schemas/unproducedPlaySchema';
import type { MyContributionsResponse } from '../../types';
import {
  normalizeOptionalLatin,
  normalizeOptionalText,
  parseNullableInt,
  requireSupabase,
  resolveOriginalYear,
  splitAndNormalizeCommaList,
  splitAndNormalizeLatinList,
} from './submitHelpers';

export interface OwnerStagedPlayUpdateInput {
  title_fa: string;
  playwright_fa: string;
  playwright_latin?: string;
  source_language: string;
  translator_fa?: string;
  translator_latin?: string;
  original_title?: string;
  title_en?: string;
  alternative_titles?: string;
  original_year?: string;
  original_year_calendar?: 'solar' | 'gregorian' | 'bce';
  cast_men?: string;
  cast_women?: string;
  cast_nonspecific?: string;
  cast_total?: string;
  cast_unknown?: boolean;
  duration_minutes?: string;
  synopsis?: string;
  tags?: string[];
}

export interface OwnerUnproducedPlayUpdateInput extends OwnerStagedPlayUpdateInput {
  cast_age_groups?: string[];
  script_sample_path?: string | null;
  script_sample_page_count?: string;
  script_sample_note?: string;
  allow_contact_requests?: boolean;
}

function buildOwnerCommonPlayFields(formData: OwnerStagedPlayUpdateInput) {
  const sourceLanguage = formData.source_language || 'fa';
  const { original_year: resolvedOriginalYear, original_year_calendar: resolvedOriginalCalendar } =
    resolveOriginalYear(formData.original_year, formData.original_year_calendar, sourceLanguage);

  return {
    title_fa: standardizePersianSpelling(formData.title_fa),
    playwright_fa: splitAndNormalizeCommaList(formData.playwright_fa),
    playwright_latin: splitAndNormalizeLatinList(formData.playwright_latin),
    source_language: sourceLanguage,
    translator_fa: sourceLanguage !== 'fa' ? splitAndNormalizeCommaList(formData.translator_fa) : [],
    translator_latin:
      sourceLanguage !== 'fa' ? splitAndNormalizeLatinList(formData.translator_latin) : [],
    original_title: normalizeOptionalText(formData.original_title),
    title_en: normalizeOptionalLatin(formData.title_en),
    alternative_titles: splitAndNormalizeCommaList(formData.alternative_titles),
    original_year: resolvedOriginalYear,
    original_year_calendar: resolvedOriginalCalendar,
    cast_men: parseNullableInt(formData.cast_men),
    cast_women: parseNullableInt(formData.cast_women),
    cast_nonspecific: parseNullableInt(formData.cast_nonspecific),
    cast_total: formData.cast_unknown ? null : parseNullableInt(formData.cast_total),
    duration_minutes: parseNullableInt(formData.duration_minutes),
    synopsis: normalizeOptionalText(formData.synopsis),
    tags: (formData.tags || []).map((t) => standardizePersianSpelling(t)).filter(Boolean),
  };
}

export const updateStagedPlayByOwner = async (
  editionId: string,
  formData: OwnerStagedPlayUpdateInput
) => {
  const client = requireSupabase();
  const payload = buildOwnerCommonPlayFields(formData);

  const { data, error } = await client.rpc('update_staged_play_by_owner', {
    p_edition_id: editionId,
    p_play: payload,
  });
  if (error) throw error;
  const result = data as { success?: boolean; edition_id?: string; error?: string } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در ویرایش مشخصات نمایشنامه');
  }
  return result;
};

export const fetchMyContributions = async (): Promise<MyContributionsResponse> => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_contributions');
  if (error) throw error;
  const result = data as (MyContributionsResponse & { error?: string }) | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در دریافت فهرست مشارکت‌ها');
  }
  return {
    success: true,
    submissions: Array.isArray(result.submissions) ? result.submissions : [],
    staged_editions: Array.isArray(result.staged_editions) ? result.staged_editions : [],
  };
};

// ===== PHASE 3: UNPRODUCED SCRIPTS SHOWCASE =====

export const buildUnproducedPlayPayload = (
  formData: UnproducedPlayFormData,
  scriptSamplePath?: string | null
) => {
  const cleanSamplePath = scriptSamplePath?.trim() || null;

  return {
    ...buildOwnerCommonPlayFields(formData),
    cast_age_groups: (formData.cast_age_groups || []).filter(Boolean),
    script_sample_path: cleanSamplePath,
    script_sample_page_count: cleanSamplePath
      ? parseNullableInt(formData.script_sample_page_count)
      : null,
    script_sample_note: cleanSamplePath ? normalizeOptionalText(formData.script_sample_note) : null,
    allow_contact_requests: formData.allow_contact_requests ?? true,
    submitter_name: normalizeOptionalText(formData.submitter_name),
  };
};

export const createUnproducedPlayDirect = async (
  formData: UnproducedPlayFormData,
  scriptSamplePath?: string | null
) => {
  const client = requireSupabase();
  const play = buildUnproducedPlayPayload(formData, scriptSamplePath);
  const { data, error } = await client.rpc('create_unproduced_play', {
    p_play: play,
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    edition_id?: string;
    work_id?: string;
    is_verified?: boolean;
    error?: string;
  } | null;
  if (!result?.success || !result.edition_id) {
    throw new Error(result?.error || 'خطا در ثبت نمایشنامهٔ اجرانشده');
  }
  return result;
};

export const queueUnproducedPlay = async (
  formData: UnproducedPlayFormData,
  user?: { id?: string } | null
): Promise<void> => {
  const client = requireSupabase();
  const play = buildUnproducedPlayPayload(formData, null);
  await submitPendingSubmission(client, {
    action_type: 'new_submission',
    submitted_by: user?.id || null,
    payload: {
      submission_kind: 'unproduced_play',
      title_fa: play.title_fa,
      playwright_fa: play.playwright_fa,
      play,
      submitter_name: play.submitter_name,
      submitter_email: formData.submitter_email?.trim() || null,
    },
  });
};

export const updateUnproducedPlayByOwner = async (
  editionId: string,
  formData: OwnerUnproducedPlayUpdateInput
) => {
  const client = requireSupabase();
  const cleanSamplePath = formData.script_sample_path?.trim() || null;

  const payload = {
    ...buildOwnerCommonPlayFields(formData),
    cast_age_groups: (formData.cast_age_groups || []).filter(Boolean),
    script_sample_path: cleanSamplePath,
    script_sample_page_count: cleanSamplePath
      ? parseNullableInt(formData.script_sample_page_count)
      : null,
    script_sample_note: cleanSamplePath ? normalizeOptionalText(formData.script_sample_note) : null,
    allow_contact_requests: formData.allow_contact_requests ?? true,
  };

  const { data, error } = await client.rpc('update_unproduced_play_by_owner', {
    p_edition_id: editionId,
    p_play: payload,
  });
  if (error) throw error;
  const result = data as { success?: boolean; edition_id?: string; error?: string } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در ویرایش مشخصات نمایشنامهٔ اجرانشده');
  }
  return result;
};
