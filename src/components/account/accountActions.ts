import { supabase } from '../../lib/supabase';
import { isValidHttpUrl, normalizeFarsi } from '../../utils/textUtils';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  AccountOverviewResponse,
  ContactRequestStatus,
  ContactSubjectType,
  EditionContactStatus,
  MyEditHistoryItem,
  MyLibraryResponse,
  PersonContactRequest,
  PersonContactStatus,
  PersonProfileClaim,
  PersonRole,
  PersonalTagColor,
  PublicReadingProfileResponse,
  ReadingStatus,
  ThemePreference,
  UserAccountProfile,
  UserPersonalTag,
  UserReadingGoal,
  UserReadingList,
  UserSavedSearch,
} from '../../types';

const requireSupabase = () => {
  if (!supabase) {
    throw new Error('اتصال به پایگاه داده برقرار نیست.');
  }
  return supabase;
};

/**
 * Detects whether an error is caused by the account-hub SQL migration
 * not yet being pushed to the connected remote Supabase database.
 */
export function isAccountMigrationMissingError(err: unknown): boolean {
  const msg = extractErrorMessage(err, '').toLowerCase();
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  return (
    code === 'PGRST202' ||
    code === '42P01' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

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

// ===== PERSONAL LIBRARY & READING LISTS =====

export async function fetchMyLibrary(): Promise<MyLibraryResponse> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_library');
  if (error) throw error;
  const res = data as (MyLibraryResponse & { error?: string }) | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت کتابخانهٔ شخصی');
  }
  return {
    success: true,
    lists: Array.isArray(res.lists) ? res.lists : [],
    tags: Array.isArray(res.tags) ? res.tags : [],
    entries: Array.isArray(res.entries)
      ? res.entries.map((e) => ({ ...e, tag_ids: Array.isArray(e.tag_ids) ? e.tag_ids : [] }))
      : [],
    book_entries: Array.isArray(res.book_entries)
      ? res.book_entries.map((b) => ({
          ...b,
          list_ids: Array.isArray(b.list_ids) ? b.list_ids : [],
          tag_ids: Array.isArray(b.tag_ids) ? b.tag_ids : [],
          playwrights_fa: Array.isArray(b.playwrights_fa) ? b.playwrights_fa : [],
          translators_fa: Array.isArray(b.translators_fa) ? b.translators_fa : [],
        }))
      : [],
    goals: Array.isArray(res.goals) ? res.goals : [],
    preferences: {
      auto_fill_reading_dates: res.preferences?.auto_fill_reading_dates ?? true,
      show_reading_stats_publicly: res.preferences?.show_reading_stats_publicly ?? false,
    },
  };
}

export interface UpsertLibraryEntryInput {
  editionId: string;
  readingStatus: ReadingStatus | null;
  isOwned: boolean;
  personalNote?: string | null;
  listIds?: string[] | null;
  tagIds?: string[] | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  updateDates?: boolean;
}

export async function upsertLibraryEntry(input: UpsertLibraryEntryInput): Promise<{
  removed: boolean;
  edition_id: string;
}> {
  const client = requireSupabase();
  const basePayload = {
    p_edition_id: input.editionId,
    p_reading_status: input.readingStatus,
    p_is_owned: input.isOwned,
    p_personal_note: input.personalNote ? normalizeFarsi(input.personalNote) : null,
    p_list_ids: input.listIds === undefined ? null : input.listIds,
  };

  const datesPayload = {
    ...basePayload,
    p_started_at: input.startedAt ?? null,
    p_finished_at: input.finishedAt ?? null,
    p_update_dates: Boolean(input.updateDates),
  };

  let { data, error } = await client.rpc('upsert_library_entry', {
    ...datesPayload,
    p_tag_ids: input.tagIds === undefined ? null : input.tagIds,
  });

  if (error && isAccountMigrationMissingError(error)) {
    if (Array.isArray(input.tagIds) && input.tagIds.length > 0) {
      throw new Error(
        'ذخیرهٔ برچسب‌های شخصی نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216050000) است.'
      );
    }
    const fallbackDates = await client.rpc('upsert_library_entry', datesPayload);
    data = fallbackDates.data;
    error = fallbackDates.error;

    if (error && isAccountMigrationMissingError(error)) {
      if (input.updateDates && (input.startedAt || input.finishedAt)) {
        throw new Error(
          'ثبت تاریخ مطالعه نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216040000) است.'
        );
      }
      const fallbackBase = await client.rpc('upsert_library_entry', basePayload);
      data = fallbackBase.data;
      error = fallbackBase.error;
    }
  }

  if (error) throw error;
  const res = data as { success?: boolean; removed?: boolean; edition_id?: string; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ذخیرهٔ تغییرات کتابخانه');
  }
  return {
    removed: Boolean(res.removed),
    edition_id: res.edition_id || input.editionId,
  };
}

export interface UpsertBookLibraryEntryInput {
  bookId: string;
  readingStatus: ReadingStatus | null;
  isOwned: boolean;
  personalNote?: string | null;
  listIds?: string[] | null;
  tagIds?: string[] | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  updateDates?: boolean;
}

export async function upsertBookLibraryEntry(input: UpsertBookLibraryEntryInput): Promise<{
  removed: boolean;
  book_id: string;
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('upsert_book_library_entry', {
    p_book_id: input.bookId,
    p_reading_status: input.readingStatus,
    p_is_owned: input.isOwned,
    p_personal_note: input.personalNote ? normalizeFarsi(input.personalNote) : null,
    p_list_ids: input.listIds === undefined ? null : input.listIds,
    p_started_at: input.startedAt ?? null,
    p_finished_at: input.finishedAt ?? null,
    p_update_dates: Boolean(input.updateDates),
    p_tag_ids: input.tagIds === undefined ? null : input.tagIds,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'افزودن کتاب به کتابخانهٔ شخصی نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216050000) است.'
      );
    }
    throw error;
  }

  const res = data as { success?: boolean; removed?: boolean; book_id?: string; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ذخیرهٔ کتاب در کتابخانهٔ شخصی');
  }
  return {
    removed: Boolean(res.removed),
    book_id: res.book_id || input.bookId,
  };
}

export async function createPersonalTag(
  name: string,
  color: PersonalTagColor = 'accent'
): Promise<UserPersonalTag> {
  const client = requireSupabase();
  const cleanName = normalizeFarsi(name).replace(/^#+/, '').trim();
  if (!cleanName) throw new Error('نام برچسب الزامی است.');

  const { data, error } = await client.rpc('create_personal_tag', {
    p_name: cleanName,
    p_color: color,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'ساخت برچسب شخصی نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216050000) است.'
      );
    }
    throw error;
  }
  const res = data as { success?: boolean; tag?: UserPersonalTag; error?: string } | null;
  if (!res?.success || !res.tag) {
    throw new Error(res?.error || 'خطا در ساخت برچسب شخصی');
  }
  return res.tag;
}

export async function updatePersonalTag(
  tagId: string,
  name: string,
  color: PersonalTagColor = 'accent'
): Promise<void> {
  const client = requireSupabase();
  const cleanName = normalizeFarsi(name).replace(/^#+/, '').trim();
  if (!cleanName) throw new Error('نام برچسب الزامی است.');

  const { data, error } = await client.rpc('update_personal_tag', {
    p_tag_id: tagId,
    p_name: cleanName,
    p_color: color,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'ویرایش برچسب شخصی نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216050000) است.'
      );
    }
    throw error;
  }
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ویرایش برچسب شخصی');
  }
}

export async function deletePersonalTag(tagId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_personal_tag', {
    p_tag_id: tagId,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'حذف برچسب شخصی نیازمند اعمال آخرین مایگریشن پایگاه داده (20261216050000) است.'
      );
    }
    throw error;
  }
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در حذف برچسب شخصی');
  }
}

export async function upsertReadingGoal(input: {
  solarYear: number;
  targetPlays: number;
  targetPages?: number | null;
}): Promise<UserReadingGoal> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('upsert_reading_goal', {
    p_solar_year: input.solarYear,
    p_target_plays: input.targetPlays,
    p_target_pages: input.targetPages ?? null,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error('ذخیرهٔ هدف مطالعه نیازمند اعمال آخرین مایگریشن پایگاه داده است.');
    }
    throw error;
  }
  const res = data as {
    success?: boolean;
    solar_year?: number;
    target_plays?: number;
    target_pages?: number | null;
    error?: string;
  } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ذخیرهٔ هدف مطالعهٔ سالانه');
  }
  return {
    solar_year: res.solar_year ?? input.solarYear,
    target_plays: res.target_plays ?? input.targetPlays,
    target_pages: res.target_pages ?? null,
  };
}

export async function deleteReadingGoal(solarYear: number): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_reading_goal', {
    p_solar_year: solarYear,
  });
  if (error) throw error;
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در حذف هدف مطالعه');
  }
}

export async function fetchPublicReadingProfile(params: {
  userId?: string | null;
  personName?: string | null;
}): Promise<PublicReadingProfileResponse> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_public_reading_profile', {
    p_user_id: params.userId || null,
    p_person_name: params.personName || null,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return { success: true, is_public: false, found: false };
    }
    throw error;
  }
  const res = data as PublicReadingProfileResponse | null;
  if (!res) {
    return { success: true, is_public: false, found: false };
  }
  return {
    ...res,
    goals: Array.isArray(res.goals) ? res.goals : [],
    entries: Array.isArray(res.entries) ? res.entries : [],
  };
}

export async function createReadingList(
  userId: string,
  name: string,
  description?: string
): Promise<UserReadingList> {
  const client = requireSupabase();
  const cleanName = normalizeFarsi(name);
  if (!cleanName) throw new Error('نام فهرست الزامی است.');
  const { data, error } = await client
    .from('user_reading_lists')
    .insert({
      user_id: userId,
      name: cleanName,
      description: normalizeFarsi(description) || null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return { ...(data as Omit<UserReadingList, 'item_count'>), item_count: 0 };
}

export async function updateReadingList(
  listId: string,
  name: string,
  description?: string
): Promise<void> {
  const client = requireSupabase();
  const cleanName = normalizeFarsi(name);
  if (!cleanName) throw new Error('نام فهرست الزامی است.');
  const { error } = await client
    .from('user_reading_lists')
    .update({
      name: cleanName,
      description: normalizeFarsi(description) || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', listId);
  if (error) throw error;
}

export async function deleteReadingList(listId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('user_reading_lists').delete().eq('id', listId);
  if (error) throw error;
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

// ===== PERSON PROFILE CLAIMS =====

export async function submitPersonClaim(input: {
  personName: string;
  role: PersonRole;
  verificationNote: string;
  verificationUrl?: string;
}): Promise<string> {
  const client = requireSupabase();
  const url = input.verificationUrl?.trim() || null;
  if (url && !isValidHttpUrl(url)) {
    throw new Error('لینک مرجع باید با http:// یا https:// شروع شود.');
  }

  const { data, error } = await client.rpc('submit_person_claim', {
    p_person_name: normalizeFarsi(input.personName),
    p_role: input.role,
    p_verification_note: normalizeFarsi(input.verificationNote),
    p_verification_url: url,
  });
  if (error) throw error;
  const res = data as { success?: boolean; claim_id?: string; error?: string } | null;
  if (!res?.success || !res.claim_id) {
    throw new Error(res?.error || 'خطا در ثبت درخواست اتصال');
  }
  return res.claim_id;
}

export async function fetchPersonClaimsForModeration(): Promise<PersonProfileClaim[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_person_claims_for_moderation');
  if (error) throw error;
  const res = data as { success?: boolean; claims?: PersonProfileClaim[]; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت درخواست‌های اتصال');
  }
  return Array.isArray(res.claims) ? res.claims : [];
}

export async function reviewPersonClaim(input: {
  claimId: string;
  decision: 'approved' | 'rejected';
  reviewNotes?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('review_person_claim', {
    p_claim_id: input.claimId,
    p_decision: input.decision,
    p_review_notes: normalizeFarsi(input.reviewNotes) || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ثبت نتیجهٔ بررسی');
  }
}

export async function deletePersonClaim(claimId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_my_person_claim', {
    p_claim_id: claimId,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      const { error: directErr, count } = await client
        .from('person_profile_claims')
        .delete({ count: 'exact' })
        .eq('id', claimId);
      if (directErr) {
        throw new Error(
          'حذف اتصال حساب نیازمند اعمال آخرین مایگریشن پایگاه داده است.'
        );
      }
      if (count === 0) {
        throw new Error(
          'امکان حذف این اتصال در نسخهٔ فعلی پایگاه داده وجود ندارد؛ لطفاً آخرین مایگریشن را اعمال کنید.'
        );
      }
      return;
    }
    throw error;
  }

  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در حذف اتصال حساب');
  }
}

// ===== PRIVACY-PRESERVING CONTACT REQUESTS =====

export async function fetchPersonContactStatus(
  personName: string,
  role?: PersonRole | null
): Promise<PersonContactStatus> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_person_contact_status', {
    p_person_name: personName,
    p_role: role || 'playwright',
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return { is_claimed: false, accepts_contact: false, contact_guidance: null, is_self: false };
    }
    throw error;
  }
  const res = data as PersonContactStatus | null;
  return {
    is_claimed: Boolean(res?.is_claimed),
    accepts_contact: Boolean(res?.accepts_contact),
    contact_guidance: res?.contact_guidance || null,
    is_self: Boolean(res?.is_self),
    claimed_role: res?.claimed_role ?? null,
  };
}

export async function fetchEditionContactStatus(
  editionId: string
): Promise<EditionContactStatus> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_edition_contact_status', {
    p_edition_id: editionId,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return {
        can_contact: false,
        source: null,
        person_name: null,
        person_role: 'playwright',
        contact_guidance: null,
        is_self: false,
      };
    }
    throw error;
  }
  const res = data as EditionContactStatus | null;
  return {
    can_contact: Boolean(res?.can_contact),
    source:
      res?.source === 'claimed_person' || res?.source === 'unproduced_owner'
        ? res.source
        : null,
    person_name: res?.person_name || null,
    person_role: res?.person_role || 'playwright',
    contact_guidance: res?.contact_guidance || null,
    is_self: Boolean(res?.is_self),
  };
}

export async function submitPersonContactRequest(input: {
  personName: string;
  personRole: PersonRole;
  subjectType: ContactSubjectType;
  message: string;
  requesterName: string;
  requesterGroup?: string;
  requesterContact?: string;
  editionId?: string | null;
}): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_person_contact_request', {
    p_person_name: input.personName,
    p_person_role: input.personRole,
    p_subject_type: input.subjectType,
    p_message: normalizeFarsi(input.message),
    p_requester_name: normalizeFarsi(input.requesterName),
    p_requester_group: normalizeFarsi(input.requesterGroup) || null,
    p_requester_contact: input.requesterContact?.trim() || null,
    p_edition_id: input.editionId || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; request_id?: string; error?: string } | null;
  if (!res?.success || !res.request_id) {
    throw new Error(res?.error || 'خطا در ارسال درخواست تماس');
  }

  // Best-effort email notification relay via Supabase Edge Function (non-blocking)
  if (typeof client.functions?.invoke === 'function') {
    void client.functions
      .invoke('notify-contact-request', {
        body: { request_id: res.request_id },
      })
      .catch(() => {
        // In-app contact request is already persisted; email notification is best-effort
      });
  }

  return res.request_id;
}

export async function fetchMyContactRequests(): Promise<{
  incoming: PersonContactRequest[];
  outgoing: PersonContactRequest[];
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_contact_requests');
  if (error) throw error;
  const res = data as {
    success?: boolean;
    incoming?: PersonContactRequest[];
    outgoing?: PersonContactRequest[];
    error?: string;
  } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت درخواست‌های تماس');
  }
  return {
    incoming: Array.isArray(res.incoming) ? res.incoming : [],
    outgoing: Array.isArray(res.outgoing) ? res.outgoing : [],
  };
}

export async function respondPersonContactRequest(input: {
  requestId: string;
  status: Extract<ContactRequestStatus, 'responded' | 'declined'>;
  responseMessage?: string;
  sharedContact?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('respond_person_contact_request', {
    p_request_id: input.requestId,
    p_status: input.status,
    p_response_message: normalizeFarsi(input.responseMessage) || null,
    p_shared_contact: input.sharedContact?.trim() || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ثبت پاسخ درخواست تماس');
  }
}
