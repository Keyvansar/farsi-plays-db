import { supabase } from '../../lib/supabase';
import { normalizeFarsi } from '../../utils/textUtils';
import type { TaxonomyCategory } from '../../constants/editionConstants';

export interface ApprovedTaxonomyTag {
  id: string;
  label_fa: string;
  category: TaxonomyCategory;
  edition_count: number;
}

export interface ModerationTaxonomyTag extends ApprovedTaxonomyTag {
  is_approved: boolean;
  created_at: string | null;
}

export interface TaxonomyMutationResult {
  success: boolean;
  error?: string;
  id?: string;
  label_fa?: string;
  category?: TaxonomyCategory;
  is_approved?: boolean;
  moved_editions?: number;
  detached_editions?: number;
  target_id?: string;
  target_label_fa?: string;
}

const VALID_CATEGORIES = new Set<TaxonomyCategory>([
  'genre',
  'form',
  'theme',
  'period',
  'audience',
  'user_tag',
]);

export function sanitizeTaxonomyCategory(value: unknown): TaxonomyCategory {
  if (typeof value === 'string' && VALID_CATEGORIES.has(value as TaxonomyCategory)) {
    return value as TaxonomyCategory;
  }
  return 'user_tag';
}

export function isTaxonomyMigrationMissingError(error: unknown): boolean {
  if (!error) return false;
  const raw =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : '';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    /list_approved_taxonomy_tags|list_taxonomy_for_moderation|upsert_taxonomy_tag|merge_taxonomy_tags|delete_taxonomy_tag/i.test(
      raw
    ) && /could not find|does not exist|schema cache/i.test(raw)
  );
}

export async function fetchApprovedTaxonomyTags(): Promise<ApprovedTaxonomyTag[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_approved_taxonomy_tags');
  if (error) {
    // Graceful fallback to legacy search_tags if migration 20261217020000 is not yet pushed
    if (isTaxonomyMigrationMissingError(error)) {
      const legacy = await supabase.rpc('search_tags', { search_term: '', limit_val: 100 });
      if (legacy.error || !Array.isArray(legacy.data)) return [];
      return legacy.data.map((row: { id: string; label_fa: string }) => ({
        id: String(row.id),
        label_fa: String(row.label_fa),
        category: 'user_tag' as TaxonomyCategory,
        edition_count: 0,
      }));
    }
    throw error;
  }
  if (!Array.isArray(data)) return [];
  return data.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    label_fa: String(row.label_fa ?? ''),
    category: sanitizeTaxonomyCategory(row.category),
    edition_count: Number(row.edition_count ?? 0),
  }));
}

export async function fetchTaxonomyForModeration(params?: {
  search?: string;
  category?: string;
  approvedFilter?: 'all' | 'approved' | 'pending';
}): Promise<ModerationTaxonomyTag[]> {
  if (!supabase) {
    throw new Error('اتصال به پایگاه داده برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('list_taxonomy_for_moderation', {
    p_search: params?.search?.trim() || '',
    p_category: params?.category || 'all',
    p_approved_filter: params?.approvedFilter || 'all',
  });
  if (error) throw error;
  if (!Array.isArray(data)) return [];
  return data.map((row: Record<string, unknown>) => ({
    id: String(row.id),
    label_fa: String(row.label_fa ?? ''),
    category: sanitizeTaxonomyCategory(row.category),
    is_approved: Boolean(row.is_approved),
    edition_count: Number(row.edition_count ?? 0),
    created_at: row.created_at ? String(row.created_at) : null,
  }));
}

export async function upsertTaxonomyTag(input: {
  id?: string | null;
  label_fa: string;
  category: TaxonomyCategory;
  is_approved?: boolean;
}): Promise<TaxonomyMutationResult> {
  if (!supabase) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }
  const cleanLabel = normalizeFarsi(input.label_fa).trim();
  if (!cleanLabel || cleanLabel.length > 80) {
    return { success: false, error: 'عنوان برچسب باید بین ۱ تا ۸۰ نویسه باشد.' };
  }
  const { data, error } = await supabase.rpc('upsert_taxonomy_tag', {
    p_id: input.id || null,
    p_label_fa: cleanLabel,
    p_category: sanitizeTaxonomyCategory(input.category),
    p_is_approved: input.is_approved ?? true,
  });
  if (error) {
    return { success: false, error: error.message || 'خطا در ذخیرهٔ برچسب.' };
  }
  const payload = (data || {}) as TaxonomyMutationResult;
  if (!payload.success) {
    return { success: false, error: payload.error || 'ذخیرهٔ برچسب ناموفق بود.' };
  }
  return payload;
}

export async function mergeTaxonomyTags(
  sourceId: string,
  targetId: string
): Promise<TaxonomyMutationResult> {
  if (!supabase) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }
  if (!sourceId || !targetId || sourceId === targetId) {
    return { success: false, error: 'برچسب مبدأ و مقصد باید متفاوت باشند.' };
  }
  const { data, error } = await supabase.rpc('merge_taxonomy_tags', {
    p_source_id: sourceId,
    p_target_id: targetId,
  });
  if (error) {
    return { success: false, error: error.message || 'خطا در ادغام برچسب‌ها.' };
  }
  const payload = (data || {}) as TaxonomyMutationResult;
  if (!payload.success) {
    return { success: false, error: payload.error || 'ادغام برچسب‌ها ناموفق بود.' };
  }
  return payload;
}

export async function deleteTaxonomyTag(tagId: string): Promise<TaxonomyMutationResult> {
  if (!supabase) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }
  if (!tagId) {
    return { success: false, error: 'شناسهٔ برچسب نامعتبر است.' };
  }
  const { data, error } = await supabase.rpc('delete_taxonomy_tag', {
    p_tag_id: tagId,
  });
  if (error) {
    return { success: false, error: error.message || 'خطا در حذف برچسب.' };
  }
  const payload = (data || {}) as TaxonomyMutationResult;
  if (!payload.success) {
    return { success: false, error: payload.error || 'حذف برچسب ناموفق بود.' };
  }
  return payload;
}
