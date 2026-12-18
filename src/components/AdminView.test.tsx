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

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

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
    rpcMock.mockImplementation((fnName: string) => {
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
      return Promise.resolve({ data: null, error: null });
    });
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
});
