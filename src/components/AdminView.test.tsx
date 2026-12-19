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
  counts: { total: 2, admin: 1, moderator: 0, contributor: 1 },
  users: [
    {
      user_id: 'admin-1',
      email: 'admin@example.com',
      display_name: 'کیوان',
      role: 'admin',
      role_granted_at: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
      last_sign_in_at: '2026-12-18T10:00:00Z',
      city: 'تهران',
      submissions_total: 10,
      submissions_pending: 0,
      edits_total: 22,
      approved_claims: 0,
    },
    {
      user_id: 'user-2',
      email: 'sara@example.com',
      display_name: 'سارا رضایی',
      role: 'contributor',
      role_granted_at: null,
      created_at: '2026-10-01T00:00:00Z',
      last_sign_in_at: '2026-12-17T10:00:00Z',
      city: 'اصفهان',
      submissions_total: 6,
      submissions_pending: 1,
      edits_total: 4,
      approved_claims: 1,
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

function renderAdmin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter>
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
      return Promise.resolve({ data: null, error: null });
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
});
