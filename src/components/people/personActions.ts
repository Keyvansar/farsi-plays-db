import { supabase } from '../../lib/supabase';
import { normalizeFarsi, standardizePersianSpelling } from '../../utils/textUtils';
import type { PersonSocialLink } from '../../types';

export interface PersonProfilePayload {
  bio: string | null;
  birth_year: string | null;
  death_year: string | null;
  nationality: string | null;
  latin_name: string | null;
  wikipedia_url: string | null;
  website_url: string | null;
  aliases: string[];
  awards: string | null;
  social_links: PersonSocialLink[];
}

export interface RenameMergePersonResult {
  success: boolean;
  error?: string;
  source_person_name?: string;
  target_person_name?: string;
  works_updated?: number;
  editions_updated?: number;
  productions_updated?: number;
}

export interface LinkEditionToPersonResult {
  success: boolean;
  error?: string;
  edition_id?: string;
  work_id?: string;
  role?: 'playwright' | 'translator';
  person_name?: string;
  title_fa?: string;
}

export interface LinkableEditionCandidate {
  edition_id: string;
  title_fa: string;
  translator_fa: string[];
  publisher: string | null;
  publication_year_solar: number | null;
  work_id: string;
  work_original_title: string | null;
  work_title_en: string | null;
  work_playwright_fa: string[];
  work_playwright_latin: string[];
  work_source_language: string | null;
}

export interface PeopleDirectoryCandidate {
  person_name: string;
  latin_names: string[];
  roles: string[];
  work_count: number;
  edition_count: number;
  production_count: number;
}

const HTTP_URL_RE = /^https?:\/\/.+/i;

export function isValidHttpUrl(url: string | null | undefined): boolean {
  if (!url || !url.trim()) return true;
  return HTTP_URL_RE.test(url.trim());
}

export function sanitizeAliases(aliases: string[], canonicalName: string): string[] {
  const canonicalNorm = normalizeFarsi(canonicalName);
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of aliases) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 120) continue;
    const norm = normalizeFarsi(trimmed);
    if (!norm || norm === canonicalNorm || seen.has(norm)) continue;
    seen.add(norm);
    cleaned.push(trimmed);
    if (cleaned.length >= 20) break;
  }

  return cleaned;
}

export function sanitizeSocialLinks(links: PersonSocialLink[]): {
  links: PersonSocialLink[];
  invalidUrl: string | null;
} {
  const cleaned: PersonSocialLink[] = [];
  const seenUrls = new Set<string>();

  for (const item of links) {
    const url = (item.url || '').trim();
    const label = (item.label || '').trim();
    if (!url && !label) continue;
    if (!url || !HTTP_URL_RE.test(url) || url.length > 500) {
      return { links: [], invalidUrl: url || label };
    }
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    cleaned.push({
      label: (standardizePersianSpelling(label) || 'پیوند').slice(0, 60),
      url,
    });
    if (cleaned.length >= 8) break;
  }

  return { links: cleaned, invalidUrl: null };
}

export function isRpcMissingError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42883' ||
    err.code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export async function savePersonProfileUnified(
  personName: string,
  payload: PersonProfilePayload,
  client = supabase
): Promise<{ success: boolean; error?: string }> {
  const cleanAliases = sanitizeAliases(payload.aliases, personName);
  const { links: cleanLinks, invalidUrl } = sanitizeSocialLinks(payload.social_links);
  if (invalidUrl) {
    return { success: false, error: 'همهٔ پیوندهای جانبی باید با http:// یا https:// شروع شوند.' };
  }
  if (!isValidHttpUrl(payload.wikipedia_url)) {
    return { success: false, error: 'نشانی ویکی‌پدیا باید با http:// یا https:// شروع شود.' };
  }
  if (!isValidHttpUrl(payload.website_url)) {
    return { success: false, error: 'نشانی وب‌سایت باید با http:// یا https:// شروع شود.' };
  }

  if (!client) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }

  const cleanBio = standardizePersianSpelling(payload.bio) || null;
  const cleanNationality = standardizePersianSpelling(payload.nationality) || null;
  const cleanAwards = standardizePersianSpelling(payload.awards) || null;

  const { data, error } = await client.rpc('upsert_person_profile_unified', {
    p_person_name: personName,
    p_bio: cleanBio,
    p_birth_year: payload.birth_year?.trim() || null,
    p_death_year: payload.death_year?.trim() || null,
    p_nationality: cleanNationality,
    p_latin_name: payload.latin_name?.trim() || null,
    p_wikipedia_url: payload.wikipedia_url?.trim() || null,
    p_website_url: payload.website_url?.trim() || null,
    p_aliases: cleanAliases,
    p_awards: cleanAwards,
    p_social_links: cleanLinks,
  });

  if (error) {
    // Graceful fallback if the 20261217010000 migration has not been pushed yet
    if (isRpcMissingError(error)) {
      const legacyRes = await client.rpc('upsert_person_profile_unified', {
        p_person_name: personName,
        p_bio: cleanBio,
        p_birth_year: payload.birth_year?.trim() || null,
        p_death_year: payload.death_year?.trim() || null,
        p_nationality: cleanNationality,
        p_latin_name: payload.latin_name?.trim() || null,
        p_wikipedia_url: payload.wikipedia_url?.trim() || null,
        p_website_url: payload.website_url?.trim() || null,
      });
      if (legacyRes.error) {
        return { success: false, error: legacyRes.error.message || 'خطا در ذخیرهٔ مشخصات.' };
      }
      const legacyPayload = legacyRes.data as { success?: boolean; error?: string } | null;
      if (legacyPayload && legacyPayload.success === false) {
        return { success: false, error: legacyPayload.error || 'خطا در ذخیرهٔ مشخصات.' };
      }
      return { success: true };
    }
    return { success: false, error: error.message || 'خطا در ذخیرهٔ مشخصات پدیدآورنده.' };
  }

  const res = data as { success?: boolean; error?: string } | null;
  if (res && res.success === false) {
    return { success: false, error: res.error || 'ذخیرهٔ مشخصات با خطا مواجه شد.' };
  }
  return { success: true };
}

export async function submitPersonProfileSuggestion(
  personName: string,
  payload: PersonProfilePayload,
  note: string,
  client = supabase
): Promise<{ success: boolean; error?: string }> {
  const cleanAliases = sanitizeAliases(payload.aliases, personName);
  const { links: cleanLinks, invalidUrl } = sanitizeSocialLinks(payload.social_links);
  if (invalidUrl) {
    return { success: false, error: 'همهٔ پیوندهای جانبی باید با http:// یا https:// شروع شوند.' };
  }
  if (!isValidHttpUrl(payload.wikipedia_url)) {
    return { success: false, error: 'نشانی ویکی‌پدیا باید با http:// یا https:// شروع شود.' };
  }
  if (!isValidHttpUrl(payload.website_url)) {
    return { success: false, error: 'نشانی وب‌سایت باید با http:// یا https:// شروع شود.' };
  }

  if (!client) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }

  const { data, error } = await client.rpc('submit_person_profile_suggestion', {
    p_person_name: personName,
    p_proposed: {
      bio: standardizePersianSpelling(payload.bio) || null,
      birth_year: payload.birth_year?.trim() || null,
      death_year: payload.death_year?.trim() || null,
      nationality: standardizePersianSpelling(payload.nationality) || null,
      latin_name: payload.latin_name?.trim() || null,
      wikipedia_url: payload.wikipedia_url?.trim() || null,
      website_url: payload.website_url?.trim() || null,
      aliases: cleanAliases,
      awards: standardizePersianSpelling(payload.awards) || null,
      social_links: cleanLinks,
    },
    p_note: standardizePersianSpelling(note) || null,
  });

  if (error) {
    if (isRpcMissingError(error)) {
      return {
        success: false,
        error: 'امکان ارسال پیشنهاد ویرایش پدیدآورنده پس از اعمال مهاجرت جدید پایگاه داده فعال می‌شود.',
      };
    }
    return { success: false, error: error.message || 'خطا در ثبت پیشنهاد ویرایش.' };
  }

  const res = data as { success?: boolean; error?: string } | null;
  if (res && res.success === false) {
    return { success: false, error: res.error || 'ثبت پیشنهاد ویرایش با خطا مواجه شد.' };
  }
  return { success: true };
}

export async function renameOrMergePerson(
  sourceName: string,
  targetName: string,
  keepSourceAsAlias = true,
  client = supabase
): Promise<RenameMergePersonResult> {
  const src = sourceName.trim();
  const dst = targetName.trim();
  if (!src || !dst) {
    return { success: false, error: 'نام مبدأ و مقصد باید وارد شوند.' };
  }
  if (src === dst) {
    return { success: false, error: 'نام مبدأ و مقصد یکسان هستند.' };
  }

  if (!client) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }

  const { data, error } = await client.rpc('rename_or_merge_person', {
    p_source_name: src,
    p_target_name: dst,
    p_keep_source_as_alias: keepSourceAsAlias,
  });

  if (error) {
    if (isRpcMissingError(error)) {
      return {
        success: false,
        error: 'تغییر نام و ادغام پدیدآورندگان پس از اعمال مهاجرت جدید پایگاه داده فعال می‌شود.',
      };
    }
    return { success: false, error: error.message || 'خطا در تغییر نام یا ادغام پدیدآورنده.' };
  }

  const res = data as RenameMergePersonResult | null;
  if (!res || res.success === false) {
    return { success: false, error: res?.error || 'عملیات تغییر نام یا ادغام ناموفق بود.' };
  }
  return res;
}

export async function linkExistingEditionToPerson(
  editionId: string,
  personName: string,
  role: 'playwright' | 'translator',
  personLatin?: string | null,
  client = supabase
): Promise<LinkEditionToPersonResult> {
  if (!client) {
    return { success: false, error: 'اتصال به پایگاه داده برقرار نیست.' };
  }

  const { data, error } = await client.rpc('link_existing_edition_to_person', {
    p_edition_id: editionId,
    p_person_name: personName.trim(),
    p_role: role,
    p_person_latin: personLatin?.trim() || null,
  });

  if (error) {
    if (isRpcMissingError(error)) {
      return {
        success: false,
        error: 'امکان الحاق مستقیم اثر پس از اعمال مهاجرت جدید پایگاه داده فعال می‌شود.',
      };
    }
    return { success: false, error: error.message || 'خطا در الحاق اثر به پدیدآورنده.' };
  }

  const res = data as LinkEditionToPersonResult | null;
  if (!res || res.success === false) {
    return { success: false, error: res?.error || 'الحاق اثر ناموفق بود.' };
  }
  return res;
}

export async function searchEditionsForPersonLinking(
  term: string,
  client = supabase
): Promise<LinkableEditionCandidate[]> {
  const clean = term.trim();
  if (clean.length < 2 || !client) return [];
  const { data, error } = await client.rpc('search_editions_for_linking', {
    search_term: clean,
  });
  if (error || !Array.isArray(data)) return [];
  return data as LinkableEditionCandidate[];
}

export async function searchPeopleForMerge(
  term: string,
  excludeName: string,
  client = supabase
): Promise<PeopleDirectoryCandidate[]> {
  const clean = term.trim();
  if (clean.length < 2 || !client) return [];
  const { data, error } = await client.rpc('list_people_directory', {
    p_role: 'all',
    p_search: clean,
    p_limit: 8,
    p_offset: 0,
  });
  if (error || !Array.isArray(data)) return [];
  const excludeNorm = normalizeFarsi(excludeName);
  return (data as PeopleDirectoryCandidate[]).filter(
    (item) => normalizeFarsi(item.person_name) !== excludeNorm
  );
}
