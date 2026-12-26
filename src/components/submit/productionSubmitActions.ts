import { standardizePersianSpelling } from '../../utils/textUtils';
import { submitPendingSubmission } from '../../utils/submissionIntake';
import type { ProductionItemFormData, StagedPlayFormData } from '../../schemas/stagedPlaySchema';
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

export const buildProductionPayload = (item: ProductionItemFormData, index = 0) => ({
  director_fa: splitAndNormalizeCommaList(item.director_fa),
  cast_fa: splitAndNormalizeCommaList(item.cast_fa),
  crew: (item.crew || [])
    .map((member) => ({
      role: standardizePersianSpelling(member.role),
      name: standardizePersianSpelling(member.name),
    }))
    .filter((member) => Boolean(member.name))
    .slice(0, 50),
  venue: normalizeOptionalText(item.venue),
  city: normalizeOptionalText(item.city),
  year_solar: parseNullableInt(item.year_solar),
  year_gregorian: parseNullableInt(item.year_gregorian),
  theater_group: normalizeOptionalText(item.theater_group),
  festival: normalizeOptionalText(item.festival),
  source_url: isSafeHttpUrl(item.source_url) ? item.source_url.trim() : null,
  notes: normalizeOptionalText(item.notes),
  is_premiere: item.is_premiere ?? index === 0,
});

export const buildStagedPlayPayload = (formData: StagedPlayFormData) => {
  const sourceLanguage = formData.source_language || 'fa';
  const { original_year: resolvedOriginalYear, original_year_calendar: resolvedOriginalCalendar } =
    resolveOriginalYear(formData.original_year, formData.original_year_calendar, sourceLanguage);

  const play = {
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
    cast_age_groups: [] as string[],
    synopsis: normalizeOptionalText(formData.synopsis),
    tags: (formData.tags || []).map((t) => standardizePersianSpelling(t)).filter(Boolean),
    submitter_name: normalizeOptionalText(formData.submitter_name),
  };

  const productions = (formData.productions || []).map((item, idx) =>
    buildProductionPayload({ ...item, is_premiere: idx === 0 }, idx)
  );

  return { play, productions };
};

export const createStagedPlayDirect = async (formData: StagedPlayFormData) => {
  const client = requireSupabase();
  const { play, productions } = buildStagedPlayPayload(formData);
  const { data, error } = await client.rpc('create_staged_play', {
    p_play: play,
    p_productions: productions,
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    edition_id?: string;
    is_verified?: boolean;
    error?: string;
  } | null;
  if (!result?.success || !result.edition_id) {
    throw new Error(result?.error || 'خطا در ثبت نمایشنامهٔ اجراشده');
  }
  return result;
};

export const queueStagedPlay = async (
  formData: StagedPlayFormData,
  user?: { id?: string } | null
): Promise<void> => {
  const client = requireSupabase();
  const { play, productions } = buildStagedPlayPayload(formData);
  await submitPendingSubmission(client, {
    action_type: 'new_submission',
    submitted_by: user?.id || null,
    payload: {
      submission_kind: 'staged_play',
      title_fa: play.title_fa,
      playwright_fa: play.playwright_fa,
      play,
      productions,
      submitter_name: play.submitter_name,
      submitter_email: formData.submitter_email?.trim() || null,
    },
  });
};

export const addStagedProduction = async (
  editionId: string,
  item: ProductionItemFormData
) => {
  const client = requireSupabase();
  const payload = buildProductionPayload({ ...item, is_premiere: false }, 1);
  const { data, error } = await client.rpc('add_staged_production', {
    p_edition_id: editionId,
    p_production: payload,
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    production_id?: string;
    is_verified?: boolean;
    error?: string;
  } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در ثبت اجرای جدید');
  }
  return result;
};

export const updateStagedProduction = async (
  productionId: string,
  item: ProductionItemFormData
) => {
  const client = requireSupabase();
  const payload = buildProductionPayload(item, item.is_premiere ? 0 : 1);
  const { data, error } = await client.rpc('update_production_direct', {
    p_production_id: productionId,
    p_production: payload,
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    production_id?: string;
    edition_id?: string;
    error?: string;
  } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در ویرایش اطلاعات اجرا');
  }
  return result;
};

export const deleteStagedProduction = async (productionId: string) => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_production_direct', {
    p_production_id: productionId,
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    edition_id?: string;
    error?: string;
  } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در حذف اجرا');
  }
  return result;
};

export const reportEditionFlag = async (
  editionId: string,
  flagType: string,
  description: string
) => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('report_edition_flag', {
    p_edition_id: editionId,
    p_flag_type: flagType,
    p_description: normalizeOptionalText(description),
  });
  if (error) throw error;
  const result = data as {
    success?: boolean;
    already_flagged?: boolean;
    distinct_flag_count?: number;
    auto_hidden?: boolean;
    error?: string;
  } | null;
  if (!result?.success) {
    throw new Error(result?.error || 'خطا در ثبت گزارش');
  }
  return result;
};
