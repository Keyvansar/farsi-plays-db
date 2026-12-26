import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlayHoldersSection from './PlayHoldersSection';
import type { Edition, EditionHolder, EditionHoldersResponse } from '../../types';

const mockFetchEditionHolders = vi.fn();
const mockSubmitBorrowRequest = vi.fn();
const mockFetchMyContactRequests = vi.fn();

vi.mock('../account/accountActions', () => ({
  fetchEditionHolders: (...args: unknown[]) => mockFetchEditionHolders(...args),
  submitBorrowRequest: (...args: unknown[]) => mockSubmitBorrowRequest(...args),
  fetchMyContactRequests: (...args: unknown[]) => mockFetchMyContactRequests(...args),
  isAccountMigrationMissingError: () => false,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const BASE_EDITION: Pick<Edition, 'id' | 'title_fa'> = {
  id: 'ed-1',
  title_fa: 'مرگ یزدگرد',
};

const SAMPLE_HOLDERS: EditionHolder[] = [
  {
    holder_ref_id: 'ref-avail-1',
    display_name: 'سارا کریمی',
    city: 'تهران',
    lending_status: 'available',
    lending_terms: 'تحویل در محدودهٔ انقلاب، امانت دو هفته‌ای',
    is_self: false,
    updated_at: '2026-12-20T10:00:00Z',
  },
  {
    holder_ref_id: 'ref-lent-2',
    display_name: 'علی مرادی',
    city: 'شیراز',
    lending_status: 'lent',
    lending_terms: null,
    is_self: false,
    updated_at: '2026-12-19T10:00:00Z',
  },
  {
    holder_ref_id: 'ref-self-3',
    display_name: 'نسخه من',
    city: 'اصفهان',
    lending_status: 'available',
    lending_terms: null,
    is_self: true,
    updated_at: '2026-12-18T10:00:00Z',
  },
];

function makeResponse(holders: EditionHolder[], requiresAuth = false): EditionHoldersResponse {
  return {
    requires_auth: requiresAuth,
    available_count: holders.filter((h) => h.lending_status === 'available').length,
    lent_count: holders.filter((h) => h.lending_status === 'lent').length,
    holders: requiresAuth ? [] : holders,
  };
}

function renderWithProviders(
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null,
  onManageLibrary?: () => void
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PlayHoldersSection edition={BASE_EDITION} user={user} onManageLibrary={onManageLibrary} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PlayHoldersSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyContactRequests.mockResolvedValue({ incoming: [], outgoing: [] });
  });

  it('renders nothing when no opt-in holders exist', async () => {
    mockFetchEditionHolders.mockResolvedValue(makeResponse([]));
    const { container } = renderWithProviders(null);
    await waitFor(() => expect(mockFetchEditionHolders).toHaveBeenCalledWith('ed-1'));
    expect(container.firstChild).toBeNull();
  });

  it('shows aggregate counts and sign-in CTA only for guests without exposing holder names, cities, or terms', async () => {
    mockFetchEditionHolders.mockResolvedValue({
      requires_auth: true,
      available_count: 2,
      lent_count: 1,
      holders: [],
    });
    renderWithProviders(null);

    expect(await screen.findByText('نسخه‌های در دسترس برای امانت')).toBeInTheDocument();
    expect(screen.getByText(/۳ نسخه از این نمایشنامه برای امانت ثبت شده/)).toBeInTheDocument();
    expect(screen.getByText(/۲ نسخه موجود/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ورود برای مشاهدهٔ دارندگان' })).toHaveAttribute(
      'href',
      '/login'
    );
    expect(screen.queryByText('سارا کریمی')).not.toBeInTheDocument();
    expect(screen.queryByText('تهران')).not.toBeInTheDocument();
    expect(screen.queryByText('تحویل در محدودهٔ انقلاب، امانت دو هفته‌ای')).not.toBeInTheDocument();
  });

  it('shows holder names, cities, and public lending_terms (available only) for signed-in users', async () => {
    mockFetchEditionHolders.mockResolvedValue(makeResponse(SAMPLE_HOLDERS));
    renderWithProviders({
      id: 'u-viewer',
      email: 'viewer@example.com',
      email_confirmed_at: '2026-01-01T00:00:00Z',
    });

    expect(await screen.findByText('نسخه‌های در دسترس برای امانت')).toBeInTheDocument();
    expect(screen.getByText('سارا کریمی')).toBeInTheDocument();
    expect(screen.getByText('تهران')).toBeInTheDocument();
    expect(screen.getByText('تحویل در محدودهٔ انقلاب، امانت دو هفته‌ای')).toBeInTheDocument();
    expect(screen.getByText('فعلاً در دست امانت')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'مدیریت در کتابخانه' })).toHaveAttribute('href', '/library');
  });

  it('switches heading when only lent copies exist and invokes inline onManageLibrary callback', async () => {
    mockFetchEditionHolders.mockResolvedValue(
      makeResponse([SAMPLE_HOLDERS[1], { ...SAMPLE_HOLDERS[2], lending_status: 'lent' }])
    );
    const onManage = vi.fn();
    renderWithProviders(
      { id: 'u-self', email: 'me@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' },
      onManage
    );

    expect(await screen.findByText('نسخه‌های ثبت‌شده برای امانت')).toBeInTheDocument();
    const manageBtn = screen.getByRole('button', { name: 'مدیریت وضعیت امانت' });
    fireEvent.click(manageBtn);
    expect(onManage).toHaveBeenCalledTimes(1);
  });

  it('links unconfirmed users to account settings before borrowing', async () => {
    mockFetchEditionHolders.mockResolvedValue(makeResponse([SAMPLE_HOLDERS[0]]));
    renderWithProviders({ id: 'u-1', email: 'u@example.com', email_confirmed_at: null });

    expect(
      await screen.findByRole('link', { name: 'تأیید ایمیل برای درخواست امانت' })
    ).toHaveAttribute('href', '/account?tab=settings');
    expect(screen.queryByRole('button', { name: 'درخواست امانت' })).not.toBeInTheDocument();
  });

  it('shows pending request link when user already sent a borrow_copy request for this edition', async () => {
    mockFetchEditionHolders.mockResolvedValue(makeResponse([SAMPLE_HOLDERS[0]]));
    mockFetchMyContactRequests.mockResolvedValue({
      incoming: [],
      outgoing: [
        {
          id: 'req-pending-1',
          person_name: 'سارا کریمی',
          person_role: 'holder',
          edition_id: 'ed-1',
          edition_title: 'مرگ یزدگرد',
          subject_type: 'borrow_copy',
          requester_name: 'کاربر',
          requester_group: null,
          requester_contact: null,
          message: 'درخواست تست',
          status: 'pending',
          response_message: null,
          shared_contact: null,
          created_at: '2026-12-20T10:00:00Z',
          responded_at: null,
        },
      ],
    });

    renderWithProviders({
      id: 'u-2',
      email: 'reader@example.com',
      email_confirmed_at: '2026-01-01T00:00:00Z',
    });

    expect(await screen.findByRole('link', { name: 'درخواست ارسال شده' })).toHaveAttribute(
      'href',
      '/account?tab=contacts'
    );
    expect(screen.queryByRole('button', { name: 'درخواست امانت' })).not.toBeInTheDocument();
  });

  it('opens BorrowRequestModal and submits with opaque holder_ref_id', async () => {
    mockFetchEditionHolders.mockResolvedValue(makeResponse([SAMPLE_HOLDERS[0]]));
    mockSubmitBorrowRequest.mockResolvedValue('req-borrow-1');

    renderWithProviders({
      id: 'u-2',
      email: 'reader@example.com',
      email_confirmed_at: '2026-01-01T00:00:00Z',
    });

    const borrowBtn = await screen.findByRole('button', { name: 'درخواست امانت' });
    fireEvent.click(borrowBtn);

    expect(await screen.findByText('درخواست امانت از سارا کریمی')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/نام و نام خانوادگی شما/), {
      target: { value: 'مهرداد رضایی' },
    });
    fireEvent.change(screen.getByLabelText(/گروه تئاتری/), {
      target: { value: 'گروه تئاتر دانشجویی' },
    });
    fireEvent.change(screen.getByLabelText(/هدف و مدت زمان پیشنهادی امانت/), {
      target: { value: 'برای تمرین کلاسی در دانشگاه تا دو هفته امانت می‌خواهم.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'ارسال درخواست امانت' }));

    await waitFor(() => {
      expect(mockSubmitBorrowRequest).toHaveBeenCalledWith({
        holderRefId: 'ref-avail-1',
        requesterName: 'مهرداد رضایی',
        requesterGroup: 'گروه تئاتر دانشجویی',
        requesterContact: 'reader@example.com',
        message: 'برای تمرین کلاسی در دانشگاه تا دو هفته امانت می‌خواهم.',
      });
    });
  });
});
