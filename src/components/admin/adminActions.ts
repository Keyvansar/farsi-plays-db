import { supabase } from '../../lib/supabase';
import type { UserRole } from '../../types';

export type AssignableRole = Exclude<UserRole, 'guest'>;

export const ROLE_LABELS_FA: Record<string, string> = {
  admin: 'مدیر',
  moderator: 'ناظر',
  contributor: 'مشارکت‌کننده',
  guest: 'مهمان',
};

export const ROLE_TEXT_CLASSES: Record<string, string> = {
  admin: 'text-danger font-semibold',
  moderator: 'text-success font-semibold',
  contributor: 'text-ink-muted font-medium',
  guest: 'text-ink-muted font-medium',
};

export const ASSIGNABLE_ROLES: AssignableRole[] = ['contributor', 'moderator', 'admin'];

export type AdminUserSortKey = 'default' | 'newest' | 'last_sign_in' | 'activity';

export interface AdminUserRow {
  user_id: string;
  email: string;
  display_name: string;
  role: AssignableRole;
  role_granted_at: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at?: string | null;
  is_email_confirmed?: boolean;
  invited_at?: string | null;
  city: string;
  submissions_total: number;
  submissions_pending: number;
  edits_total: number;
  approved_claims: number;
  is_suspended?: boolean;
  suspended_at?: string | null;
  suspended_reason?: string | null;
  suspended_expires_at?: string | null;
}

export interface AdminUsersResponse {
  success: boolean;
  total: number;
  counts: {
    total: number;
    admin: number;
    moderator: number;
    contributor: number;
    suspended?: number;
    unverified?: number;
    recent_7d?: number;
    recent_24h?: number;
  };
  users: AdminUserRow[];
}

export type AdminUserGrowthRange = '7d' | '30d' | '90d' | '1y' | 'all';
export type AdminUserGrowthGranularity = 'day' | 'week' | 'month';

export interface AdminUserGrowthPoint {
  bucket_date: string;
  signups: number;
  confirmed: number;
  unverified: number;
  cumulative_total: number;
}

export interface AdminUserGrowthSummary {
  total_users: number;
  confirmed_users: number;
  unverified_users: number;
  confirmation_rate: number;
  signups_in_range: number;
  signups_prev_range: number | null;
  signups_24h: number;
  signups_7d: number;
  signups_30d: number;
  active_30d: number;
  avg_per_bucket: number;
  peak_bucket_date: string | null;
  peak_bucket_count: number;
}

export interface AdminUserGrowthResponse {
  success: boolean;
  range: AdminUserGrowthRange;
  granularity: AdminUserGrowthGranularity;
  summary: AdminUserGrowthSummary;
  series: AdminUserGrowthPoint[];
}

export interface AdminSettingItem {
  key: string;
  value: unknown;
  is_public: boolean;
  description: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

export interface AdminSettingsResponse {
  success: boolean;
  settings: AdminSettingItem[];
}

export interface AdminFailedNotificationItem {
  id: string;
  person_name: string | null;
  subject_type: string;
  status: 'pending' | 'sending' | 'failed';
  attempts: number;
  last_error: string | null;
  updated_at: string;
  created_at: string;
}

export interface AdminAutoHiddenEditionItem {
  id: string;
  title_fa: string;
  publication_status: string;
  flag_count: number;
  auto_hidden_at: string | null;
  submitter_name: string;
  href: string;
}

export interface AdminTopFlaggedEditionItem {
  id: string;
  title_fa: string;
  publication_status: string;
  is_auto_hidden: boolean;
  open_flags: number;
  distinct_reporters: number;
  latest_flag_at: string;
  href: string;
}

export interface AdminOperationsHealthResponse {
  success: boolean;
  delivery_counts: {
    pending: number;
    sending: number;
    failed: number;
    sent_24h: number;
  };
  failed_notifications: AdminFailedNotificationItem[];
  auto_hidden_editions: AdminAutoHiddenEditionItem[];
  top_flagged_editions: AdminTopFlaggedEditionItem[];
}

export interface AdminDuplicateItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface AdminDuplicateGroup {
  kind: 'book_isbn' | 'edition_title';
  match_key: string;
  label: string;
  item_count: number;
  items: AdminDuplicateItem[];
}

export interface AdminSampleIssueItem {
  issue_type:
    | 'suspicious_isbn'
    | 'missing_pub_year'
    | 'missing_original_title'
    | 'missing_book_publisher';
  record_id: string;
  title: string;
  detail: string;
  href: string;
}

export interface AdminDataQualitySummary {
  success: boolean;
  totals: {
    works: number;
    editions: number;
    books: number;
    productions: number;
    users: number;
    users_last_7d?: number;
    users_unverified?: number;
    moderators: number;
    admins: number;
  };
  queue: {
    pending_submissions: number;
    oldest_pending_at: string | null;
    pending_older_than_7d: number;
    open_flags: number;
    auto_hidden_editions: number;
    pending_claims: number;
  };
  gaps: {
    editions_missing_pub_year: number;
    editions_missing_publisher: number;
    editions_missing_page_count: number;
    editions_missing_synopsis: number;
    editions_unverified: number;
    works_missing_original_title: number;
    books_missing_isbn: number;
    books_suspicious_isbn: number;
    books_missing_publisher: number;
  };
  duplicates: AdminDuplicateGroup[];
  sample_issues: AdminSampleIssueItem[];
}

export type AuditLogSource = 'all' | 'admin' | 'submission' | 'claim' | 'flag' | 'edit';

export interface AdminAuditLogEntry {
  event_id: string;
  source: Exclude<AuditLogSource, 'all'>;
  action_code: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string;
  target_type: string;
  target_id: string | null;
  target_label: string;
  target_href: string | null;
  notes: string | null;
  details: Record<string, unknown>;
  event_at: string;
}

export interface AdminAuditLogResponse {
  success: boolean;
  total: number;
  entries: AdminAuditLogEntry[];
}

export type MergeEntityKind = 'edition' | 'book' | 'person' | 'publisher';
export type MergeFieldChoice = 'target' | 'source';
export type MergeFieldChoiceMap = Record<string, MergeFieldChoice>;

export interface MergeCandidateItem {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  related_count: number;
  is_verified: boolean;
  href: string;
}

export interface MergeRecordDetails {
  success: boolean;
  kind: Exclude<MergeEntityKind, 'person'>;
  id: string;
  fields: Record<string, unknown>;
}

export interface MergeResult {
  success: boolean;
  source_title?: string;
  target_title?: string;
  productions_moved?: number;
  editions_moved?: number;
  deleted_orphan_work?: boolean;
  works_updated?: number;
  editions_updated?: number;
  books_updated?: number;
  productions_updated?: number;
  error?: string;
}

export function isAdminMigrationMissingError(error: unknown): boolean {
  if (!error) return false;
  const raw =
    typeof error === 'string'
      ? error
      : typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  const code =
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  if (code === 'PGRST202' || code === '42883') return true;
  return /admin_list_users|admin_set_user_role|admin_get_data_quality_summary|admin_list_audit_log|admin_audit_log|admin_search_merge_candidates|admin_merge_editions|admin_merge_books|admin_merge_person|admin_merge_publishers|admin_get_merge_record_details|schema cache/i.test(
    raw
  );
}

/** Restrict dynamic internal hrefs to safe single-slash app routes. */
export function getSafeInternalHref(href?: string | null): string | null {
  if (!href || typeof href !== 'string') return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

export async function fetchAdminDataQualitySummary(): Promise<AdminDataQualitySummary> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_get_data_quality_summary');
  if (error) throw error;
  return data as AdminDataQualitySummary;
}

function sortAdminUsersFallback(users: AdminUserRow[], sort: AdminUserSortKey): AdminUserRow[] {
  if (sort === 'default') return users;
  const copy = [...users];
  if (sort === 'newest') {
    copy.sort((a, b) => Date.parse(b.created_at || '') - Date.parse(a.created_at || ''));
  } else if (sort === 'last_sign_in') {
    copy.sort(
      (a, b) =>
        (b.last_sign_in_at ? Date.parse(b.last_sign_in_at) : 0) -
        (a.last_sign_in_at ? Date.parse(a.last_sign_in_at) : 0),
    );
  } else if (sort === 'activity') {
    copy.sort(
      (a, b) => b.submissions_total + b.edits_total - (a.submissions_total + a.edits_total),
    );
  }
  return copy;
}

export async function fetchAdminUsers(params: {
  search?: string;
  role?: string;
  sort?: AdminUserSortKey;
  limit?: number;
  offset?: number;
}): Promise<AdminUsersResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const sort: AdminUserSortKey = params.sort || 'default';
  const baseArgs = {
    p_search: params.search?.trim() || null,
    p_role: params.role && params.role !== 'all' ? params.role : null,
    p_limit: params.limit ?? 100,
    p_offset: params.offset ?? 0,
  };
  const { data, error } = await supabase.rpc('admin_list_users', {
    ...baseArgs,
    p_sort: sort,
  });
  if (error) {
    const errCode = (error as { code?: string }).code;
    const errMsg = String((error as { message?: string }).message || '');
    const isSignatureMismatch =
      errCode === 'PGRST202' || errCode === '42883' || errMsg.includes('p_sort');
    if (isSignatureMismatch) {
      const legacy = await supabase.rpc('admin_list_users', baseArgs);
      if (!legacy.error) {
        const res = legacy.data as AdminUsersResponse;
        return {
          ...res,
          users: sortAdminUsersFallback(res.users || [], sort),
        };
      }
    }
    throw error;
  }
  return data as AdminUsersResponse;
}

export function isUserGrowthMigrationMissingError(error: unknown): boolean {
  if (!error) return false;
  const raw =
    typeof error === 'string'
      ? error
      : typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  const code =
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    raw.includes('admin_get_user_growth_stats')
  );
}

export async function fetchAdminUserGrowthStats(
  range: AdminUserGrowthRange = '30d',
): Promise<AdminUserGrowthResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_get_user_growth_stats', {
    p_range: range,
  });
  if (error) throw error;
  return data as AdminUserGrowthResponse;
}

export async function setAdminUserRole(params: {
  targetUserId: string;
  newRole: AssignableRole;
  reason?: string;
}): Promise<{ success: boolean; changed?: boolean; old_role?: string; new_role?: string; error?: string }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_set_user_role', {
    p_target_user_id: params.targetUserId,
    p_new_role: params.newRole,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const result = (data || {}) as {
    success?: boolean;
    changed?: boolean;
    old_role?: string;
    new_role?: string;
    error?: string;
  };
  if (!result.success) {
    throw new Error(result.error || 'تغییر نقش انجام نشد.');
  }
  return {
    success: true,
    changed: result.changed,
    old_role: result.old_role,
    new_role: result.new_role,
  };
}

export async function fetchAdminAuditLog(params: {
  source?: AuditLogSource;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<AdminAuditLogResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_list_audit_log', {
    p_source: params.source && params.source !== 'all' ? params.source : 'all',
    p_search: params.search?.trim() || null,
    p_limit: params.limit ?? 80,
    p_offset: params.offset ?? 0,
  });
  if (error) throw error;
  return data as AdminAuditLogResponse;
}

export async function searchAdminMergeCandidates(
  kind: MergeEntityKind,
  query: string,
  limit = 20
): Promise<MergeCandidateItem[]> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_search_merge_candidates', {
    p_kind: kind,
    p_query: query.trim() || null,
    p_limit: limit,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; items?: MergeCandidateItem[]; error?: string };
  if (result.success === false) {
    throw new Error(result.error || 'جست‌وجوی رکوردها ناموفق بود.');
  }
  return result.items || [];
}

export async function fetchAdminMergeRecordDetails(
  kind: Exclude<MergeEntityKind, 'person'>,
  id: string
): Promise<MergeRecordDetails> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_get_merge_record_details', {
    p_kind: kind,
    p_id: id,
  });
  if (error) throw error;
  const res = (data || {}) as MergeRecordDetails & { error?: string };
  if (!res.success) {
    throw new Error(res.error || 'دریافت جزئیات رکورد ناموفق بود.');
  }
  return res;
}

export async function mergeAdminEditions(params: {
  sourceEditionId: string;
  targetEditionId: string;
  reason?: string;
  fieldChoices?: MergeFieldChoiceMap;
}): Promise<MergeResult> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_merge_editions', {
    p_source_edition_id: params.sourceEditionId,
    p_target_edition_id: params.targetEditionId,
    p_reason: params.reason?.trim() || null,
    p_field_choices: params.fieldChoices || {},
  });
  if (error) throw error;
  const res = (data || {}) as MergeResult;
  if (!res.success) {
    throw new Error(res.error || 'ادغام نسخه‌ها انجام نشد.');
  }
  return res;
}

export async function mergeAdminBooks(params: {
  sourceBookId: string;
  targetBookId: string;
  reason?: string;
  fieldChoices?: MergeFieldChoiceMap;
}): Promise<MergeResult> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_merge_books', {
    p_source_book_id: params.sourceBookId,
    p_target_book_id: params.targetBookId,
    p_reason: params.reason?.trim() || null,
    p_field_choices: params.fieldChoices || {},
  });
  if (error) throw error;
  const res = (data || {}) as MergeResult;
  if (!res.success) {
    throw new Error(res.error || 'ادغام کتاب‌ها انجام نشد.');
  }
  return res;
}

export async function mergeAdminPublishers(params: {
  sourceName: string;
  targetName: string;
  fieldChoices?: MergeFieldChoiceMap;
  reason?: string;
}): Promise<MergeResult> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_merge_publishers', {
    p_source_name: params.sourceName.trim(),
    p_target_name: params.targetName.trim(),
    p_field_choices: params.fieldChoices || {},
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const res = (data || {}) as MergeResult;
  if (!res.success) {
    throw new Error(res.error || 'ادغام ناشران انجام نشد.');
  }
  return res;
}

export async function mergeAdminPerson(params: {
  sourceName: string;
  targetName: string;
  keepSourceAsAlias: boolean;
  reason?: string;
}): Promise<MergeResult> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_merge_person', {
    p_source_name: params.sourceName.trim(),
    p_target_name: params.targetName.trim(),
    p_keep_source_as_alias: params.keepSourceAsAlias,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const res = (data || {}) as MergeResult;
  if (!res.success) {
    throw new Error(res.error || 'ادغام پدیدآورنده انجام نشد.');
  }
  return res;
}

export function isAdminControlsMigrationMissingError(error: unknown): boolean {
  if (!error) return false;
  const raw =
    typeof error === 'string'
      ? error
      : typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  const code =
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  if (code === 'PGRST202' || code === '42883') return true;
  return /admin_get_settings|admin_update_setting|admin_set_user_suspension|admin_list_operations_health|admin_restore_auto_hidden_edition|admin_retry_contact_notification|user_suspensions|app_settings/i.test(
    raw
  );
}

async function extractEdgeFunctionError(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object') {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const payload = (await context.clone().json()) as { error?: unknown };
        if (typeof payload?.error === 'string' && payload.error.trim()) {
          return payload.error.trim();
        }
      } catch {
        // Ignore JSON parsing failure on non-JSON response
      }
    }
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  }
  return fallback;
}

export async function setAdminUserSuspension(params: {
  targetUserId: string;
  suspend: boolean;
  reason?: string;
  expiresAt?: string | null;
}): Promise<{ success: boolean; suspended: boolean; sessionsRevoked?: boolean }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_set_user_suspension', {
    p_target_user_id: params.targetUserId,
    p_suspend: params.suspend,
    p_reason: params.reason?.trim() || null,
    p_expires_at: params.expiresAt || null,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; suspended?: boolean; error?: string };
  if (!result.success) {
    throw new Error(result.error || 'به‌روزرسانی وضعیت تعلیق انجام نشد.');
  }

  let sessionsRevoked = false;
  if (typeof supabase.functions?.invoke === 'function') {
    let banDuration = 'none';
    if (params.suspend) {
      if (params.expiresAt) {
        const remainingMs = Date.parse(params.expiresAt) - Date.now();
        const remainingHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
        banDuration = `${Math.min(remainingHours, 876000)}h`;
      } else {
        banDuration = '876000h';
      }
    }
    try {
      const { error: fnErr } = await supabase.functions.invoke('admin-user-ops', {
        body: {
          action: 'revoke_sessions',
          target_user_id: params.targetUserId,
          ban_duration: banDuration,
        },
      });
      if (!fnErr) sessionsRevoked = true;
    } catch {
      // Best-effort Auth ban/session sync; DB suspension is already active
    }
  }

  return {
    success: true,
    suspended: Boolean(result.suspended),
    sessionsRevoked,
  };
}

export async function inviteAdminUser(params: {
  email: string;
  displayName?: string;
  role: 'moderator' | 'contributor';
  reason?: string;
}): Promise<{ ok: boolean; user_id?: string; email?: string; role?: string }> {
  if (!supabase || typeof supabase.functions?.invoke !== 'function') {
    throw new Error('سرویس دعوت کاربر در دسترس نیست.');
  }
  const { data, error } = await supabase.functions.invoke('admin-user-ops', {
    body: {
      action: 'invite_moderator',
      email: params.email.trim(),
      display_name: params.displayName?.trim() || '',
      role: params.role,
      reason: params.reason?.trim() || '',
    },
  });
  if (error) {
    throw new Error(await extractEdgeFunctionError(error, 'ارسال دعوت‌نامه ناموفق بود.'));
  }
  const payload = (data || {}) as { ok?: boolean; user_id?: string; email?: string; role?: string; error?: string };
  if (!payload.ok) {
    throw new Error(payload.error || 'ارسال دعوت‌نامه ناموفق بود.');
  }
  return {
    ok: true,
    user_id: payload.user_id,
    email: payload.email,
    role: payload.role,
  };
}

export async function fetchAdminSettings(): Promise<AdminSettingsResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_get_settings');
  if (error) throw error;
  return data as AdminSettingsResponse;
}

export async function updateAdminSetting(params: {
  key: string;
  value: unknown;
  reason?: string;
}): Promise<{ success: boolean; key?: string; value?: unknown }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_update_setting', {
    p_key: params.key,
    p_value: params.value,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; key?: string; value?: unknown; error?: string };
  if (!result.success) {
    throw new Error(result.error || 'ذخیرهٔ تنظیم انجام نشد.');
  }
  return { success: true, key: result.key, value: result.value };
}

export async function fetchAdminOperationsHealth(limit = 40): Promise<AdminOperationsHealthResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_list_operations_health', {
    p_limit: limit,
  });
  if (error) throw error;
  return data as AdminOperationsHealthResponse;
}

export async function restoreAutoHiddenEdition(params: {
  editionId: string;
  dismissFlags?: boolean;
  reason?: string;
}): Promise<{ success: boolean; dismissed_flags?: number }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_restore_auto_hidden_edition', {
    p_edition_id: params.editionId,
    p_dismiss_flags: params.dismissFlags ?? true,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; dismissed_flags?: number; error?: string };
  if (!result.success) {
    throw new Error(result.error || 'بازگردانی اثر انجام نشد.');
  }
  return { success: true, dismissed_flags: result.dismissed_flags };
}

export async function retryContactNotification(requestId: string): Promise<{
  success: boolean;
  dispatched: boolean;
  reason?: string;
}> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_retry_contact_notification', {
    p_request_id: requestId,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; error?: string };
  if (!result.success) {
    throw new Error(result.error || 'بازنشانی اعلان ناموفق بود.');
  }

  let dispatched = false;
  let reason: string | undefined;
  if (typeof supabase.functions?.invoke === 'function') {
    try {
      const { data: fnData, error: fnErr } = await supabase.functions.invoke('notify-contact-request', {
        body: { request_id: requestId },
      });
      if (!fnErr && fnData && typeof fnData === 'object') {
        const parsed = fnData as { notified?: boolean; reason?: string };
        dispatched = Boolean(parsed.notified);
        reason = parsed.reason;
      }
    } catch {
      // Queue reset succeeded even if immediate Edge dispatch failed
    }
  }

  return { success: true, dispatched, reason };
}

export type AdminFeedbackStatus = 'new' | 'reviewing' | 'planned' | 'done' | 'declined';
export type AdminFeedbackCategory = 'feature_request' | 'bug_report' | 'general_idea';

export interface AdminSiteFeedbackItem {
  id: string;
  category: AdminFeedbackCategory;
  title: string;
  description: string;
  page_path: string | null;
  status: AdminFeedbackStatus;
  user_id: string | null;
  submitter_name: string;
  submitter_email: string;
  guest_contact: string | null;
  admin_reply: string | null;
  internal_notes: string | null;
  reviewed_by: string | null;
  reviewer_name: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminSiteFeedbackCounts {
  total: number;
  new: number;
  reviewing: number;
  planned: number;
  done: number;
  declined: number;
}

export interface AdminSiteFeedbackResponse {
  success: boolean;
  total: number;
  counts: AdminSiteFeedbackCounts;
  items: AdminSiteFeedbackItem[];
}

export function isFeedbackMigrationMissingError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: string; message?: string };
  const msg = String(errObj.message || '');
  return (
    errObj.code === '42883' ||
    errObj.code === 'PGRST202' ||
    msg.includes('admin_list_site_feedback') ||
    msg.includes('site_feedback')
  );
}

export async function fetchAdminSiteFeedback(params: {
  status?: 'all' | AdminFeedbackStatus;
  category?: 'all' | AdminFeedbackCategory;
  search?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<AdminSiteFeedbackResponse> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_list_site_feedback', {
    p_status: params.status || 'all',
    p_category: params.category || 'all',
    p_search: params.search?.trim() || null,
    p_limit: params.limit ?? 50,
    p_offset: params.offset ?? 0,
  });
  if (error) throw error;
  return data as AdminSiteFeedbackResponse;
}

export async function updateAdminSiteFeedback(params: {
  id: string;
  status: AdminFeedbackStatus;
  adminReply?: string | null;
  internalNotes?: string | null;
}): Promise<{ success: boolean; status: AdminFeedbackStatus; notified_user: boolean }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_update_site_feedback', {
    p_id: params.id,
    p_status: params.status,
    p_admin_reply: params.adminReply?.trim() || null,
    p_internal_notes: params.internalNotes?.trim() || null,
  });
  if (error) throw error;
  const result = (data || {}) as {
    success?: boolean;
    status?: AdminFeedbackStatus;
    notified_user?: boolean;
    error?: string;
  };
  if (!result.success) {
    throw new Error(result.error || 'ذخیرهٔ وضعیت بازخورد انجام نشد.');
  }
  return {
    success: true,
    status: result.status || params.status,
    notified_user: Boolean(result.notified_user),
  };
}

export async function deleteAdminSiteFeedback(params: {
  id: string;
  reason?: string | null;
}): Promise<{ success: boolean }> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('admin_delete_site_feedback', {
    p_id: params.id,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
  const result = (data || {}) as { success?: boolean; error?: string };
  if (!result.success) {
    throw new Error(result.error || 'حذف بازخورد انجام نشد.');
  }
  return { success: true };
}
