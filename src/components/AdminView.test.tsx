import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import AdminView from './AdminView';

const rpcMock = vi.fn();
const functionsInvokeMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();

const mockFetchCuratedLists = vi.fn();
const mockUpdateCuratedList = vi.fn();
const mockDeleteCuratedList = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
    info: vi.fn(),
  },
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    functions: {
      invoke: (...args: unknown[]) => functionsInvokeMock(...args),
    },
  },
}));

vi.mock('../utils/curatedLists', async () => {
  const actual = await vi.importActual<typeof import('../utils/curatedLists')>('../utils/curatedLists');
  return {
    ...actual,
    fetchCuratedLists: (...args: unknown[]) => mockFetchCuratedLists(...args),
    updateCuratedList: (...args: unknown[]) => mockUpdateCuratedList(...args),
    deleteCuratedList: (...args: unknown[]) => mockDeleteCuratedList(...args),
  };
});

const adminUser = {
  id: 'admin-1',
  email: 'admin@example.com',
} as unknown as SupabaseUser;

const sampleQuality = {
  success: true,
  totals: {
    works: 120,
    editions: 150,
    books: 80,
    productions: 25,
    users: 42,
    users_last_7d: 3,
    users_unverified: 1,
    moderators: 3,
    admins: 1,
  },
  queue: {
    pending_submissions: 7,
    oldest_pending_at: '2026-12-01T10:00:00Z',
    pending_older_than_7d: 2,
    open_flags: 1,
    auto_hidden_editions: 1,
    pending_claims: 1,
  },
  gaps: {
    editions_missing_pub_year: 14,
    editions_missing_publisher: 6,
    editions_missing_page_count: 20,
    editions_missing_synopsis: 35,
    editions_unverified: 10,
    works_missing_original_title: 5,
    books_missing_isbn: 18,
    books_suspicious_isbn: 2,
    books_missing_publisher: 4,
  },
  duplicates: [
    {
      kind: 'book_isbn',
      match_key: '9789640000001',
      label: 'مرگ یزدگرد',
      item_count: 2,
      items: [
        { id: 'b-1', title: 'مرگ یزدگرد', subtitle: 'روشنگران', href: '/book/b-1' },
        { id: 'b-2', title: 'مرگ یزدگرد', subtitle: 'نشر نی', href: '/book/b-2' },
      ],
    },
  ],
  sample_issues: [
    {
      issue_type: 'suspicious_isbn',
      record_id: 'b-9',
      title: 'شب‌های سفید',
      detail: '12345',
      href: '/book/b-9',
    },
  ],
};

const sampleUsers = {
  success: true,
  total: 2,
  counts: {
    total: 2,
    admin: 1,
    moderator: 0,
    contributor: 1,
    suspended: 0,
    unverified: 1,
    recent_7d: 3,
    recent_24h: 1,
  },
  users: [
    {
      user_id: 'admin-1',
      email: 'admin@example.com',
      display_name: 'کیوان',
      role: 'admin',
      role_granted_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
      last_sign_in_at: '2026-12-18T10:00:00Z',
      email_confirmed_at: '2026-01-01T00:05:00Z',
      is_email_confirmed: true,
      invited_at: null,
      city: 'تهران',
      submissions_total: 10,
      submissions_pending: 0,
      edits_total: 22,
      approved_claims: 0,
      is_suspended: false,
      suspended_at: null,
      suspended_reason: null,
      suspended_expires_at: null,
    },
    {
      user_id: 'user-2',
      email: 'sara@example.com',
      display_name: 'سارا رضایی',
      role: 'contributor',
      role_granted_at: null,
      created_at: '2026-10-01T00:00:00Z',
      last_sign_in_at: null,
      email_confirmed_at: null,
      is_email_confirmed: false,
      invited_at: null,
      city: 'اصفهان',
      submissions_total: 6,
      submissions_pending: 1,
      edits_total: 4,
      approved_claims: 1,
      is_suspended: false,
      suspended_at: null,
      suspended_reason: null,
      suspended_expires_at: null,
    },
  ],
};

const sampleSettings = {
  success: true,
  settings: [
    {
      key: 'guest_submissions_enabled',
      value: true,
      description: 'امکان ثبت اثر و پیشنهاد ویرایش توسط مهمانان',
      is_public: true,
      updated_at: '2026-12-23T08:00:00Z',
      updated_by: 'admin-1',
    },
    {
      key: 'contact_relay_paused',
      value: false,
      description: 'توقف موقت ارتباط امن',
      is_public: false,
      updated_at: '2026-12-23T08:00:00Z',
      updated_by: 'admin-1',
    },
    {
      key: 'auto_hide_flag_threshold',
      value: 3,
      description: 'آستانه مخفی‌سازی خودکار',
      is_public: false,
      updated_at: '2026-12-23T08:00:00Z',
      updated_by: 'admin-1',
    },
    {
      key: 'site_banner',
      value: {
        enabled: false,
        tone: 'info',
        message: '',
        link_label: '',
        link_url: '',
        expires_at: null,
      },
      description: 'نوار اعلان سراسری',
      is_public: true,
      updated_at: '2026-12-23T08:00:00Z',
      updated_by: 'admin-1',
    },
  ],
};

const sampleOperationsHealth = {
  success: true,
  delivery_counts: {
    pending: 1,
    sending: 1,
    sent_24h: 14,
    failed: 1,
  },
  failed_notifications: [
    {
      id: 'req-fail-1',
      person_name: 'بهرام بیضایی',
      subject_type: 'read_script',
      status: 'failed',
      attempts: 2,
      last_error: 'resend_http_502',
      created_at: '2026-12-23T07:00:00Z',
      updated_at: '2026-12-23T07:05:00Z',
    },
  ],
  auto_hidden_editions: [
    {
      id: 'ed-hidden-1',
      work_id: 'w-1',
      title_fa: 'نمایشنامهٔ مخفی‌شده',
      publication_status: 'unproduced',
      flag_count: 3,
      auto_hidden_at: '2026-12-22T14:00:00Z',
      submitter_name: 'مشارکت‌کننده',
      href: '/edition/ed-hidden-1',
    },
  ],
  top_flagged_editions: [
    {
      id: 'ed-hidden-1',
      title_fa: 'نمایشنامهٔ مخفی‌شده',
      is_auto_hidden: true,
      open_flags: 3,
      distinct_reporters: 3,
      href: '/edition/ed-hidden-1',
    },
  ],
};

const sampleAudit = {
  success: true,
  total: 1,
  entries: [
    {
      event_id: 'admin-1',
      source: 'admin',
      action_code: 'role_changed',
      actor_id: 'admin-1',
      actor_name: 'کیوان',
      actor_email: 'admin@example.com',
      target_type: 'user',
      target_id: 'user-2',
      target_label: 'sara@example.com',
      target_href: null,
      notes: 'همکار فعال',
      details: {
        old_role: 'contributor',
        new_role: 'moderator',
        target_email: 'sara@example.com',
      },
      event_at: '2026-12-18T12:00:00Z',
    },
  ],
};

const sampleUserGrowth = {
  success: true,
  range: '30d' as const,
  granularity: 'day' as const,
  summary: {
    total_users: 42,
    confirmed_users: 38,
    unverified_users: 4,
    confirmation_rate: 90.5,
    signups_24h: 2,
    signups_7d: 6,
    signups_30d: 14,
    active_30d: 29,
    signups_in_range: 14,
    signups_prev_range: 10,
    avg_per_bucket: 0.5,
    peak_bucket_date: '2026-12-20',
    peak_bucket_count: 4,
  },
  series: [
    { bucket_date: '2026-12-18', signups: 2, confirmed: 2, unverified: 0, cumulative_total: 36 },
    { bucket_date: '2026-12-19', signups: 2, confirmed: 1, unverified: 1, cumulative_total: 38 },
    { bucket_date: '2026-12-20', signups: 4, confirmed: 3, unverified: 1, cumulative_total: 42 },
  ],
};

function renderAdmin(initialEntry = '/admin') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={queryClient}>
        <AdminView user={adminUser} />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('AdminView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockImplementation((fnName: string, params?: Record<string, unknown>) => {
      if (fnName === 'admin_get_data_quality_summary') {
        return Promise.resolve({ data: sampleQuality, error: null });
      }
      if (fnName === 'admin_list_users') {
        return Promise.resolve({ data: sampleUsers, error: null });
      }
      if (fnName === 'admin_get_user_growth_stats') {
        const range = (params as { p_range?: string } | undefined)?.p_range || '30d';
        const granularity =
          range === '90d' ? 'week' : range === '1y' || range === 'all' ? 'month' : 'day';
        return Promise.resolve({
          data: {
            ...sampleUserGrowth,
            range,
            granularity,
          },
          error: null,
        });
      }
      if (fnName === 'admin_list_audit_log') {
        return Promise.resolve({ data: sampleAudit, error: null });
      }
      if (fnName === 'admin_set_user_role') {
        return Promise.resolve({
          data: { success: true, changed: true, old_role: 'contributor', new_role: 'moderator' },
          error: null,
        });
      }
      if (fnName === 'admin_search_merge_candidates') {
        const args = (params || {}) as { p_kind?: string };
        if (args.p_kind === 'person') {
          return Promise.resolve({
            data: {
              success: true,
              items: [
                { id: 'ب. بیضایی', title: 'ب. بیضایی', subtitle: 'نویسنده', meta: '', related_count: 2, is_verified: false, href: '/person/ب. بیضایی' },
                { id: 'بهرام بیضایی', title: 'بهرام بیضایی', subtitle: 'نویسنده / کارگردان', meta: '', related_count: 14, is_verified: false, href: '/person/بهرام بیضایی' },
              ],
            },
            error: null,
          });
        }
        if (args.p_kind === 'publisher') {
          return Promise.resolve({
            data: {
              success: true,
              items: [
                { id: 'انتشارات نی', title: 'انتشارات نی', subtitle: 'تهران', meta: '', related_count: 3, is_verified: false, href: '/publishers/انتشارات نی' },
                { id: 'نشر نی', title: 'نشر نی', subtitle: 'تهران', meta: '', related_count: 25, is_verified: false, href: '/publishers/نشر نی' },
              ],
            },
            error: null,
          });
        }
        return Promise.resolve({ data: { success: true, items: [] }, error: null });
      }
      if (fnName === 'admin_get_merge_record_details') {
        const args = (params || {}) as { p_kind?: string; p_id?: string };
        if (args.p_kind === 'book') {
          if (args.p_id === 'b-2') {
            return Promise.resolve({
              data: {
                success: true,
                kind: 'book',
                id: 'b-2',
                fields: { title_fa: 'مرگ یزدگرد', publisher: 'نشر نی', publication_year_solar: 1380 },
              },
              error: null,
            });
          }
          return Promise.resolve({
            data: {
              success: true,
              kind: 'book',
              id: 'b-1',
              fields: { title_fa: 'مرگ یزدگرد', publisher: 'روشنگران', publication_year_solar: 1378 },
            },
            error: null,
          });
        }
        if (args.p_kind === 'publisher') {
          if (args.p_id === 'انتشارات نی') {
            return Promise.resolve({
              data: {
                success: true,
                kind: 'publisher',
                id: 'انتشارات نی',
                fields: { publisher_name: 'انتشارات نی', city: 'تهران', founded_year: '۱۳۶۳' },
              },
              error: null,
            });
          }
          return Promise.resolve({
            data: {
              success: true,
              kind: 'publisher',
              id: 'نشر نی',
              fields: { publisher_name: 'نشر نی', city: 'تهران', founded_year: '' },
            },
            error: null,
          });
        }
        return Promise.resolve({ data: { success: true, kind: args.p_kind, id: args.p_id, fields: {} }, error: null });
      }
      if (fnName === 'admin_merge_books') {
        return Promise.resolve({
          data: { success: true, source_title: 'مرگ یزدگرد', target_title: 'مرگ یزدگرد', editions_moved: 1 },
          error: null,
        });
      }
      if (fnName === 'admin_merge_publishers') {
        return Promise.resolve({
          data: { success: true, source_title: 'انتشارات نی', target_title: 'نشر نی', editions_updated: 2, books_updated: 1 },
          error: null,
        });
      }
      if (fnName === 'admin_merge_person') {
        return Promise.resolve({
          data: { success: true, works_updated: 2, editions_updated: 1, productions_updated: 0 },
          error: null,
        });
      }
      if (fnName === 'admin_set_user_suspension') {
        return Promise.resolve({
          data: { success: true, suspended: Boolean((params as { p_suspend?: boolean })?.p_suspend) },
          error: null,
        });
      }
      if (fnName === 'admin_get_settings') {
        return Promise.resolve({ data: sampleSettings, error: null });
      }
      if (fnName === 'admin_update_setting') {
        return Promise.resolve({
          data: { success: true, key: (params as { p_key?: string })?.p_key },
          error: null,
        });
      }
      if (fnName === 'admin_list_operations_health') {
        return Promise.resolve({ data: sampleOperationsHealth, error: null });
      }
      if (fnName === 'admin_restore_auto_hidden_edition') {
        return Promise.resolve({
          data: { success: true, edition_id: 'ed-hidden-1', dismissed_flags: 3 },
          error: null,
        });
      }
      if (fnName === 'admin_retry_contact_notification') {
        return Promise.resolve({
          data: { success: true, request_id: 'req-fail-1' },
          error: null,
        });
      }
      return Promise.resolve({ data: null, error: null });
    });

    functionsInvokeMock.mockImplementation((fnName: string, options?: { body?: Record<string, unknown> }) => {
      if (fnName === 'admin-user-ops') {
        const action = options?.body?.action;
        if (action === 'revoke_sessions') {
          return Promise.resolve({ data: { ok: true, revoked: true }, error: null });
        }
        if (action === 'invite_moderator') {
          return Promise.resolve({
            data: {
              ok: true,
              user_id: 'new-mod-1',
              email: options?.body?.email,
              role: options?.body?.role || 'moderator',
            },
            error: null,
          });
        }
      }
      if (fnName === 'notify-contact-request') {
        return Promise.resolve({ data: { ok: true, notified: true }, error: null });
      }
      return Promise.resolve({ data: { ok: true }, error: null });
    });

    mockFetchCuratedLists.mockResolvedValue({
      lists: [
        {
          id: 'list-1',
          slug: 'classic-iran',
          title: 'آثار کلاسیک ایرانی',
          subtitle: 'برگزیدهٔ نمایشنامه‌های ماندگار',
          description: null,
          category: 'period',
          list_type: 'editorial',
          owner_type: 'editorial',
          filter_params: {},
          is_published: true,
          is_featured: false,
          display_order: 10,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          item_count: 8,
          is_fallback: false,
        },
      ],
      isFallback: false,
    });
    mockUpdateCuratedList.mockResolvedValue({});
    mockDeleteCuratedList.mockResolvedValue(undefined);
  });

  it('renders data quality summary, aging alert, sample issue, and duplicates', async () => {
    renderAdmin();

    expect(await screen.findByText('مدیریت سیستم')).toBeInTheDocument();
    expect(await screen.findByText('موارد نیازمند توجه در صف بررسی')).toBeInTheDocument();
    expect(screen.getByText('شب‌های سفید')).toBeInTheDocument();
    expect(screen.getAllByText('مرگ یزدگرد').length).toBeGreaterThanOrEqual(1);
  });

  it('blocks self-demotion and updates another user role via RPC', async () => {
    const user = userEvent.setup();
    renderAdmin();

    const usersTab = await screen.findByRole('tab', { name: /کاربران و نقش‌ها/ });
    await user.click(usersTab);

    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();

    const roleButtons = screen.getAllByRole('button', { name: /تغییر نقش/ });
    // First user is current admin: verify self-demotion radio is disabled
    await user.click(roleButtons[0]);
    expect(
      screen.getByRole('radio', { name: /مشارکت‌کننده/ })
    ).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'انصراف' }));

    // Second user is contributor: promote to moderator with reason
    await user.click(roleButtons[1]);
    await user.click(screen.getByRole('radio', { name: /ناظر/ }));
    await user.type(screen.getByLabelText(/دلیل تغییر/), 'همکار فعال');
    await user.click(screen.getByRole('button', { name: 'ذخیره نقش جدید' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_set_user_role', {
        p_target_user_id: 'user-2',
        p_new_role: 'moderator',
        p_reason: 'همکار فعال',
      });
    });
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'نقش «سارا رضایی» به «ناظر» تغییر یافت.'
    );
  });

  it('renders audit log entries and expands details', async () => {
    const user = userEvent.setup();
    renderAdmin();

    const auditTab = await screen.findByRole('tab', { name: /تاریخچهٔ تغییرات/ });
    await user.click(auditTab);

    expect(
      await screen.findByText(/تغییر نقش از «مشارکت‌کننده» به «ناظر»/)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'جزئیات' }));
    expect(screen.getByText(/"role_changed"/)).toBeInTheDocument();
  });

  it('shows clear migration guidance when admin RPCs are missing', async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function public.admin_get_data_quality_summary' },
    });

    renderAdmin();

    expect(
      await screen.findByText('مهاجرت دیتابیس صفحهٔ مدیریت هنوز اجرا نشده است')
    ).toBeInTheDocument();
    expect(
      screen.getByText('supabase/migrations/20261218030000_admin_console_rpcs.sql')
    ).toBeInTheDocument();
  });

  it('starts a book merge from a duplicate group, lets admin pick field values, and calls admin_merge_books', async () => {
    const user = userEvent.setup();
    renderAdmin();

    const mergeGroupBtn = await screen.findByRole('button', { name: /ادغام این گروه/ });
    await user.click(mergeGroupBtn);

    expect(await screen.findByText('انتخاب مقدار صحیح برای هر فیلد')).toBeInTheDocument();
    // Pick source publisher ('نشر نی') while keeping target year (1378)
    const publisherGroup = await screen.findByRole('radiogroup', { name: 'انتخاب مقدار برای ناشر' });
    const sourcePublisherBtn = publisherGroup.querySelectorAll('button[role="radio"]')[0] as HTMLElement;
    await user.click(sourcePublisherBtn);

    await user.type(screen.getByLabelText(/دلیل ادغام/), 'شابک تکراری');
    await user.click(screen.getByRole('button', { name: /بررسی و ادغام/ }));

    expect(await screen.findByText('تأیید نهایی ادغام')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تأیید و ادغام' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_merge_books', {
        p_source_book_id: 'b-2',
        p_target_book_id: 'b-1',
        p_reason: 'شابک تکراری',
        p_field_choices: {
          publisher: 'source',
          publication_year_solar: 'target',
        },
      });
    });
    expect(toastSuccessMock).toHaveBeenCalled();
  });

  it('merges duplicate publishers with field choices via admin_merge_publishers', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /ادغام تکراری‌ها/ }));
    await user.click(screen.getByRole('button', { name: 'ناشران' }));

    const sourceOptions = await screen.findAllByRole('button', { name: /انتشارات نی/ });
    await user.click(sourceOptions[0]);

    const targetOptions = await screen.findAllByRole('button', { name: /^نشر نی/ });
    await user.click(targetOptions[0]);

    // founded_year is empty on target so it auto-selects 'source'
    expect(await screen.findByText('انتخاب مقدار صحیح برای هر فیلد')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /بررسی و ادغام/ }));
    await user.click(await screen.findByRole('button', { name: 'تأیید و ادغام' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_merge_publishers', {
        p_source_name: 'انتشارات نی',
        p_target_name: 'نشر نی',
        p_field_choices: { founded_year: 'source' },
        p_reason: null,
      });
    });
    expect(toastSuccessMock).toHaveBeenCalled();
  });

  it('manages curated lists (renders list and toggles publish state)', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /فهرست‌های برگزیده/ }));
    expect(await screen.findByText('آثار کلاسیک ایرانی')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /پیش‌نویس کردن/ }));
    await waitFor(() => {
      expect(mockUpdateCuratedList).toHaveBeenCalledWith('list-1', { is_published: false });
    });
    expect(toastSuccessMock).toHaveBeenCalled();
  });

  it('merges duplicate people with alias preservation via admin_merge_person', async () => {
    const user = userEvent.setup();
    renderAdmin();

    const mergeTab = await screen.findByRole('tab', { name: /ادغام تکراری‌ها/ });
    await user.click(mergeTab);

    await user.click(screen.getByRole('button', { name: 'پدیدآورندگان' }));

    const sourceOptions = await screen.findAllByRole('button', { name: /ب\. بیضایی/ });
    await user.click(sourceOptions[0]);

    const targetOptions = await screen.findAllByRole('button', { name: /بهرام بیضایی/ });
    await user.click(targetOptions[0]);

    await user.click(screen.getByRole('button', { name: /بررسی و ادغام/ }));
    await user.click(await screen.findByRole('button', { name: 'تأیید و ادغام' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_merge_person', {
        p_source_name: 'ب. بیضایی',
        p_target_name: 'بهرام بیضایی',
        p_keep_source_as_alias: true,
        p_reason: null,
      });
    });
    expect(toastSuccessMock).toHaveBeenCalled();
  });

  it('suspends a non-admin user via RPC and revokes active sessions via Edge Function', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /کاربران و نقش‌ها/ }));
    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();

    // Only non-admin users have a suspend button
    const suspendButtons = screen.getAllByRole('button', { name: /^تعلیق$/ });
    expect(suspendButtons).toHaveLength(1);
    await user.click(suspendButtons[0]);

    await user.click(screen.getByRole('radio', { name: /دائمی/ }));
    await user.type(screen.getByLabelText(/دلیل \(ثبت در تاریخچهٔ مدیریت\)/), 'گزارش‌های نادرست مکرر');
    await user.click(screen.getByRole('button', { name: 'تأیید تعلیق حساب' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_set_user_suspension', {
        p_target_user_id: 'user-2',
        p_suspend: true,
        p_reason: 'گزارش‌های نادرست مکرر',
        p_expires_at: null,
      });
    });
    expect(functionsInvokeMock).toHaveBeenCalledWith('admin-user-ops', {
      body: { action: 'revoke_sessions', target_user_id: 'user-2', ban_duration: '876000h' },
    });
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'حساب «سارا رضایی» معلق شد و نشست‌های فعال آن لغو گردید.'
    );
  });

  it('invites a new moderator directly by email via admin-user-ops Edge Function', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /کاربران و نقش‌ها/ }));
    await user.click(await screen.findByRole('button', { name: /دعوت ناظر جدید/ }));

    await user.type(screen.getByLabelText(/نشانی ایمیل/), 'newmod@example.com');
    await user.type(screen.getByLabelText(/نام نمایشی/), 'مریم کریمی');
    await user.type(screen.getByLabelText(/یادداشت داخلی/), 'تیم بررسی معاصر');
    await user.click(screen.getByRole('button', { name: 'ارسال دعوت‌نامه' }));

    await waitFor(() => {
      expect(functionsInvokeMock).toHaveBeenCalledWith('admin-user-ops', {
        body: {
          action: 'invite_moderator',
          email: 'newmod@example.com',
          display_name: 'مریم کریمی',
          role: 'moderator',
          reason: 'تیم بررسی معاصر',
        },
      });
    });
    expect(toastSuccessMock).toHaveBeenCalledWith(
      'دعوت‌نامه با نقش «ناظر» به newmod@example.com ارسال شد.'
    );
  });

  it('toggles guest submissions and saves site-wide banner in Settings tab', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /تنظیمات و ساختار/ }));

    const guestSwitch = await screen.findByRole('switch', { name: 'ثبت اثر توسط کاربران مهمان' });
    expect(guestSwitch).toHaveAttribute('aria-checked', 'true');
    await user.click(guestSwitch);

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_update_setting', {
        p_key: 'guest_submissions_enabled',
        p_value: false,
        p_reason: null,
      });
    });

    await user.click(screen.getByRole('checkbox', { name: /نمایش نوار اعلان برای همهٔ بازدیدکنندگان/ }));
    await user.type(screen.getByLabelText(/متن پیام/), 'نسخهٔ جدید راهنمای تعاملی منتشر شد.');
    await user.click(screen.getByRole('button', { name: 'ذخیرهٔ اعلان سراسری' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_update_setting', {
        p_key: 'site_banner',
        p_value: {
          enabled: true,
          tone: 'info',
          message: 'نسخهٔ جدید راهنمای تعاملی منتشر شد.',
          link_label: '',
          link_url: '',
          expires_at: null,
        },
        p_reason: null,
      });
    });
  });

  it('retries failed contact notifications and restores auto-hidden editions in Operations tab', async () => {
    const user = userEvent.setup();
    renderAdmin();

    await user.click(await screen.findByRole('tab', { name: /عملیات و اعلان‌ها/ }));

    expect(await screen.findByText(/resend_http_502/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /تلاش مجدد ارسال/ }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_retry_contact_notification', {
        p_request_id: 'req-fail-1',
      });
    });
    expect(functionsInvokeMock).toHaveBeenCalledWith('notify-contact-request', {
      body: { request_id: 'req-fail-1' },
    });

    await user.click(screen.getByRole('button', { name: /بازگردانی به نمایش عمومی/ }));
    await user.type(screen.getByLabelText(/دلیل بازگردانی/), 'اطلاعات معتبر است');
    await user.click(screen.getByRole('button', { name: 'تأیید بازگردانی' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_restore_auto_hidden_edition', {
        p_edition_id: 'ed-hidden-1',
        p_dismiss_flags: true,
        p_reason: 'اطلاعات معتبر است',
      });
    });
  });

  it('shows recent sign-up counts, email confirmation status, unverified filter, and server-side sort', async () => {
    const user = userEvent.setup();
    renderAdmin();

    // Header shows weekly sign-ups shortcut button and jumps directly to Users tab sorted by newest
    const weeklySignupsBtn = await screen.findByRole('button', { name: /\+\s*۳ این هفته|\+۳ این هفته/ });
    await user.click(weeklySignupsBtn);

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_list_users', {
        p_search: null,
        p_role: null,
        p_limit: 50,
        p_offset: 0,
        p_sort: 'newest',
      });
    });

    // Email verification indicators render for confirmed and unconfirmed users
    expect(await screen.findByText('ایمیل تأییدشده')).toBeInTheDocument();
    expect(screen.getByText('در انتظار تأیید ایمیل')).toBeInTheDocument();
    expect(screen.getByText(/۳ کاربر/)).toBeInTheDocument();

    // Filter by unverified accounts
    await user.click(screen.getByRole('button', { name: /تأییدنشده/ }));
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_list_users', {
        p_search: null,
        p_role: 'unverified',
        p_limit: 50,
        p_offset: 0,
        p_sort: 'newest',
      });
    });

    // Change server-side sort order
    await user.selectOptions(screen.getByLabelText('مرتب‌سازی فهرست کاربران'), 'last_sign_in');
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_list_users', {
        p_search: null,
        p_role: 'unverified',
        p_limit: 50,
        p_offset: 0,
        p_sort: 'last_sign_in',
      });
    });
  });

  it('honors ?tab=users&sort=newest deep link and falls back cleanly if remote RPC lacks p_sort', async () => {
    let listCallCount = 0;
    const baseImpl = rpcMock.getMockImplementation();
    rpcMock.mockImplementation((fnName: string, params?: Record<string, unknown>) => {
      if (fnName === 'admin_list_users') {
        listCallCount += 1;
        if (listCallCount === 1 && params && 'p_sort' in params) {
          return Promise.resolve({
            data: null,
            error: {
              code: 'PGRST202',
              message: 'Could not find the function public.admin_list_users(p_limit, p_offset, p_role, p_search, p_sort)',
            },
          });
        }
        return Promise.resolve({ data: sampleUsers, error: null });
      }
      return baseImpl ? baseImpl(fnName, params) : Promise.resolve({ data: null, error: null });
    });

    renderAdmin('/admin?tab=users&sort=newest');

    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();
    expect(screen.getByLabelText('مرتب‌سازی فهرست کاربران')).toHaveValue('newest');
    expect(rpcMock).toHaveBeenCalledWith('admin_list_users', {
      p_search: null,
      p_role: null,
      p_limit: 50,
      p_offset: 0,
    });
  });

  it('renders user growth summary metrics, switches timeframes, toggles compact chart, and shows dual charts on Users tab', async () => {
    const user = userEvent.setup();
    renderAdmin();

    // Growth section loads lazily on the default Overview tab
    expect(await screen.findByText('روند رشد و عضویت کاربران')).toBeInTheDocument();
    expect(await screen.findByText('عضویت در این بازه')).toBeInTheDocument();
    expect(screen.getByText('نرخ تأیید ایمیل')).toBeInTheDocument();
    expect(screen.getByText('کاربران فعال (۳۰ روز)')).toBeInTheDocument();
    expect(screen.getByText('+۴۰٪ نسبت به دورهٔ قبل')).toBeInTheDocument();
    expect(screen.getByText('عضویت‌های جدید در طول زمان')).toBeInTheDocument();

    // Switch timeframe to 90 days
    await user.click(screen.getByRole('button', { name: '۹۰ روز' }));
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('admin_get_user_growth_stats', { p_range: '90d' });
    });
    expect(await screen.findByText(/نمایش هفتگی/)).toBeInTheDocument();

    // Switch compact chart mode to cumulative growth
    await user.click(screen.getByRole('button', { name: 'رشد تجمعی کل کاربران' }));
    expect(await screen.findByText(/کل اعضا تا امروز/)).toBeInTheDocument();

    // Jump to Users tab where both charts render simultaneously
    await user.click(screen.getByRole('button', { name: /فهرست کاربران/ }));
    expect(await screen.findByText('عضویت‌های جدید در طول زمان')).toBeInTheDocument();
    expect(screen.getByText('رشد تجمعی کل کاربران')).toBeInTheDocument();
    expect(await screen.findByText('سارا رضایی')).toBeInTheDocument();
  });

  it('shows inline migration notice when user growth RPC is missing without blocking the rest of AdminView', async () => {
    const baseImpl = rpcMock.getMockImplementation();
    rpcMock.mockImplementation((fnName: string, params?: Record<string, unknown>) => {
      if (fnName === 'admin_get_user_growth_stats') {
        return Promise.resolve({
          data: null,
          error: {
            code: 'PGRST202',
            message: 'Could not find the function public.admin_get_user_growth_stats(p_range)',
          },
        });
      }
      return baseImpl ? baseImpl(fnName, params) : Promise.resolve({ data: null, error: null });
    });

    renderAdmin();

    expect(
      await screen.findByText('مهاجرت آمار رشد کاربران هنوز روی پایگاه داده اجرا نشده است')
    ).toBeInTheDocument();
    expect(
      screen.getByText('supabase/migrations/20270101020000_admin_user_growth_stats_rpc.sql')
    ).toBeInTheDocument();
    // Rest of the Admin overview remains usable
    expect(await screen.findByText('موارد نیازمند توجه در صف بررسی')).toBeInTheDocument();
  });
});



