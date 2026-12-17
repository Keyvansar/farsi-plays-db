import { isValidHttpUrl, normalizeFarsi } from '../../utils/textUtils';
import { requireSupabase } from './accountActionHelpers';
import type {
  AccountOverviewResponse,
  MyEditHistoryItem,
  ThemePreference,
  UserAccountProfile,
  UserSavedSearch,
} from '../../types';

export async function fetchAccountOverview(): Promise<AccountOverviewResponse> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_account_overview');
  if (error) throw error;
  const res = data as (AccountOverviewResponse & { error?: string }) | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت اطلاعات حساب کاربری');
  }
  return res;
}

export interface UpsertProfileInput {
  user_id: string;
  display_name?: string | null;
  theater_roles?: string[];
  city?: string | null;
  bio?: string | null;
  website_url?: string | null;
  social_url?: string | null;
  theme_preference?: ThemePreference;
  default_view_mode?: 'editions' | 'books' | 'productions';
  default_group_by_work?: boolean;
  default_page_size?: 20 | 50 | 100;
  accept_contact_requests?: boolean;
  contact_guidance?: string | null;
  auto_fill_reading_dates?: boolean;
  show_reading_stats_publicly?: boolean;
}

export async function upsertUserProfile(input: UpsertProfileInput): Promise<UserAccountProfile> {
  const client = requireSupabase();
  const website = input.website_url?.trim() || null;
  const social = input.social_url?.trim() || null;

  if (website && !isValidHttpUrl(website)) {
    throw new Error('آدرس وب‌سایت باید با http:// یا https:// شروع شود.');
  }
  if (social && !isValidHttpUrl(social)) {
    throw new Error('آدرس شبکهٔ اجتماعی باید با http:// یا https:// شروع شود.');
  }

  const payload: Record<string, unknown> = {
    user_id: input.user_id,
    updated_at: new Date().toISOString(),
  };

  if (input.display_name !== undefined) {
    payload.display_name = normalizeFarsi(input.display_name) || null;
  }
  if (input.theater_roles !== undefined) {
    payload.theater_roles = input.theater_roles.filter(Boolean);
  }
  if (input.city !== undefined) {
    payload.city = normalizeFarsi(input.city) || null;
  }
  if (input.bio !== undefined) {
    payload.bio = normalizeFarsi(input.bio) || null;
  }
  if (input.website_url !== undefined) {
    payload.website_url = website;
  }
  if (input.social_url !== undefined) {
    payload.social_url = social;
  }
  if (input.theme_preference !== undefined) {
    payload.theme_preference = input.theme_preference;
  }
  if (input.default_view_mode !== undefined) {
    payload.default_view_mode = input.default_view_mode;
  }
  if (input.default_group_by_work !== undefined) {
    payload.default_group_by_work = Boolean(input.default_group_by_work);
  }
  if (input.default_page_size !== undefined) {
    payload.default_page_size = input.default_page_size;
  }
  if (input.accept_contact_requests !== undefined) {
    payload.accept_contact_requests = Boolean(input.accept_contact_requests);
  }
  if (input.contact_guidance !== undefined) {
    payload.contact_guidance = normalizeFarsi(input.contact_guidance) || null;
  }
  if (input.auto_fill_reading_dates !== undefined) {
    payload.auto_fill_reading_dates = Boolean(input.auto_fill_reading_dates);
  }
  if (input.show_reading_stats_publicly !== undefined) {
    payload.show_reading_stats_publicly = Boolean(input.show_reading_stats_publicly);
  }

  const { data, error } = await client
    .from('user_profiles')
    .upsert(payload, { onConflict: 'user_id' })
    .select('*')
    .single();

  if (error) throw error;
  return data as UserAccountProfile;
}

// ===== SAVED SEARCHES =====

export async function fetchMySavedSearches(): Promise<UserSavedSearch[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_saved_searches')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as UserSavedSearch[];
}

export async function createSavedSearch(input: {
  userId: string;
  name: string;
  viewMode: 'editions' | 'books' | 'productions';
  queryString: string;
  filtersJson: Record<string, unknown>;
}): Promise<UserSavedSearch> {
  const client = requireSupabase();
  const cleanName = normalizeFarsi(input.name);
  if (!cleanName) throw new Error('نام جست‌وجو الزامی است.');

  const { data, error } = await client
    .from('user_saved_searches')
    .insert({
      user_id: input.userId,
      name: cleanName,
      view_mode: input.viewMode,
      query_string: input.queryString,
      filters_json: input.filtersJson,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as UserSavedSearch;
}

export async function deleteSavedSearch(searchId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('user_saved_searches').delete().eq('id', searchId);
  if (error) throw error;
}

// ===== PERSONAL EDIT HISTORY =====

export async function fetchMyEditHistory(limit = 40, offset = 0): Promise<{
  total: number;
  items: MyEditHistoryItem[];
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_edit_history', {
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  const res = data as {
    success?: boolean;
    total?: number;
    items?: MyEditHistoryItem[];
    error?: string;
  } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت تاریخچهٔ ویرایش‌ها');
  }
  return {
    total: Number(res.total || 0),
    items: Array.isArray(res.items) ? res.items : [],
  };
}
