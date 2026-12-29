import { normalizeFarsi } from '../../utils/textUtils';
import { isAccountMigrationMissingError, requireSupabase } from './accountActionHelpers';
import type {
  EditionHolder,
  EditionHoldersResponse,
  LendingStatus,
  MyLibraryResponse,
  PersonalTagColor,
  PublicReadingProfileResponse,
  ReadingStatus,
  UserPersonalTag,
  UserReadingGoal,
  UserReadingList,
} from '../../types';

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

// ===== OPT-IN LENDING & HOLDERS =====

export async function updateEditionLendingStatus(input: {
  editionId: string;
  lendingStatus: LendingStatus;
  lendingTerms?: string | null;
  borrowerNote?: string | null;
  lendingDueAt?: string | null;
  updateLendingTerms?: boolean;
  updateBorrowerNote?: boolean;
  updateLendingDueAt?: boolean;
}): Promise<{
  edition_id: string;
  lending_status: LendingStatus;
  lending_terms: string | null;
  borrower_note: string | null;
  lending_due_at: string | null;
}> {
  const client = requireSupabase();
  const updateTerms = Boolean(input.updateLendingTerms ?? input.lendingTerms !== undefined);
  const updateBorrower = Boolean(input.updateBorrowerNote ?? input.borrowerNote !== undefined);
  const updateDueAt = Boolean(input.updateLendingDueAt ?? input.lendingDueAt !== undefined);
  const cleanTerms =
    input.lendingStatus === 'private' || !updateTerms
      ? null
      : normalizeFarsi(input.lendingTerms || '') || null;
  const cleanBorrowerNote =
    input.lendingStatus !== 'lent' || !updateBorrower
      ? null
      : normalizeFarsi(input.borrowerNote || '') || null;
  const rawDueAt = typeof input.lendingDueAt === 'string' ? input.lendingDueAt.trim() : '';
  const cleanDueAt =
    input.lendingStatus !== 'lent' || !updateDueAt
      ? null
      : /^\d{4}-\d{2}-\d{2}$/.test(rawDueAt)
        ? rawDueAt
        : null;

  const baseRpcArgs = {
    p_edition_id: input.editionId,
    p_lending_status: input.lendingStatus,
    p_lending_terms: cleanTerms,
    p_borrower_note: cleanBorrowerNote,
    p_update_lending_terms: updateTerms,
    p_update_borrower_note: updateBorrower,
  };

  let { data, error } = await client.rpc(
    'set_edition_lending_status',
    updateDueAt
      ? {
          ...baseRpcArgs,
          p_lending_due_at: cleanDueAt,
          p_update_lending_due_at: true,
        }
      : baseRpcArgs
  );

  // Graceful fallback if the 8-argument migration (20261229010000) is not applied yet on remote DB
  if (error && updateDueAt && isAccountMigrationMissingError(error)) {
    const fallback = await client.rpc('set_edition_lending_status', baseRpcArgs);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'تنظیم وضعیت امانت نیازمند اعمال آخرین مایگریشن پایگاه داده (20261226020000) است.'
      );
    }
    throw error;
  }

  const res = data as {
    success?: boolean;
    edition_id?: string;
    lending_status?: LendingStatus;
    lending_terms?: string | null;
    borrower_note?: string | null;
    lending_due_at?: string | null;
    error?: string;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در به‌روزرسانی وضعیت امانت');
  }

  return {
    edition_id: res.edition_id || input.editionId,
    lending_status: res.lending_status || input.lendingStatus,
    lending_terms: res.lending_terms ?? null,
    borrower_note: res.borrower_note ?? null,
    lending_due_at: res.lending_due_at ?? null,
  };
}

export async function fetchEditionHolders(editionId: string): Promise<EditionHoldersResponse> {
  const empty: EditionHoldersResponse = {
    requires_auth: false,
    available_count: 0,
    lent_count: 0,
    holders: [],
  };
  if (!editionId) return empty;
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_edition_holders', {
    p_edition_id: editionId,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return empty;
    }
    throw error;
  }

  const res = data as {
    success?: boolean;
    requires_auth?: boolean;
    available_count?: number;
    lent_count?: number;
    holders?: EditionHolder[];
  } | null;
  if (!res?.success) {
    return empty;
  }

  const holders = Array.isArray(res.holders) ? res.holders : [];
  const availableCount =
    typeof res.available_count === 'number'
      ? res.available_count
      : holders.filter((h) => h.lending_status === 'available').length;
  const lentCount =
    typeof res.lent_count === 'number'
      ? res.lent_count
      : holders.filter((h) => h.lending_status === 'lent').length;

  return {
    requires_auth: Boolean(res.requires_auth),
    available_count: availableCount,
    lent_count: lentCount,
    holders,
  };
}
