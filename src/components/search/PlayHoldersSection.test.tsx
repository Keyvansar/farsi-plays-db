import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlayHoldersSection from './PlayHoldersSection';
import type { Edition, EditionHolder } from '../../types';

const mockFetchEditionHolders = vi.fn();
const mockSubmitBorrowRequest = vi.fn();

vi.mock('../account/accountActions', () => ({
  fetchEditionHolders: (...args: unknown[]) => mockFetchEditionHolders(...args),
  submitBorrowRequest: (...args: unknown[]) => mockSubmitBorrowRequest(...args),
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
    lending_note: 'تحویل در محدودهٔ انقلاب، امانت دو هفته‌ای',
    is_self: false,
    updated_at: '2026-12-20T10:00:00Z',
  },
  {
    holder_ref_id: 'ref-lent-2',
    display_name: 'علی مرادی',
    city: 'شیراز',
    lending_status: 'lent',
    lending_note: null,
    is_self: false,
    updated_at: '2026-12-19T10:00:00Z',
  },
  {
    holder_ref_id: 'ref-self-3',
    display_name: 'نسخه من',
    city: 'اصفهان',
    lending_status: 'available',
    lending_note: null,
    is_self: true,
    updated_at: '2026-12-18T10:00:00Z',
  },
];

function renderWithProviders(
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PlayHoldersSection edition={BASE_EDITION} user={user} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PlayHoldersSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when no opt-in holders exist', async () => {
    mockFetchEditionHolders.mockResolvedValue([]);
    const { container } = renderWithProviders(null);
    await waitFor(() => expect(mockFetchEditionHolders).toHaveBeenCalledWith('ed-1'));
    expect(container.firstChild).toBeNull();
  });

  it('shows login link for guests and disables button for lent copies', async () => {
    mockFetchEditionHolders.mockResolvedValue(SAMPLE_HOLDERS);
    renderWithProviders(null);

    expect(await screen.findByText('نسخه‌های در دسترس برای امانت')).toBeInTheDocument();
    expect(screen.getByText('سارا کریمی')).toBeInTheDocument();
    expect(screen.getByText('تهران')).toBeInTheDocument();
    expect(screen.getByText('تحویل در محدودهٔ انقلاب، امانت دو هفته‌ای')).toBeInTheDocument();
    expect(screen.getByText('فعلاً امانت داده شده')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'مدیریت در کتابخانه' })).toHaveAttribute('href', '/library');
    expect(screen.getByRole('link', { name: 'ورود برای درخواست امانت' })).toHaveAttribute('href', '/login');
  });

  it('prompts unconfirmed users to confirm email before borrowing', async () => {
    mockFetchEditionHolders.mockResolvedValue([SAMPLE_HOLDERS[0]]);
    renderWithProviders({ id: 'u-1', email: 'u@example.com', email_confirmed_at: null });

    expect(await screen.findByText('نیازمند تأیید ایمیل')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'درخواست امانت' })).not.toBeInTheDocument();
  });

  it('opens BorrowRequestModal and submits with opaque holder_ref_id', async () => {
    mockFetchEditionHolders.mockResolvedValue([SAMPLE_HOLDERS[0]]);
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
