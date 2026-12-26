import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import LibraryLendingSection from './LibraryLendingSection';
import type { PersonContactRequest, UserLibraryEntry } from '../../types';

const fetchMyContactRequestsMock = vi.fn();
const updateEditionLendingStatusMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('./accountActions', async () => {
  const actual = await vi.importActual<typeof import('./accountActions')>('./accountActions');
  return {
    ...actual,
    fetchMyContactRequests: () => fetchMyContactRequestsMock(),
    updateEditionLendingStatus: (...args: unknown[]) => updateEditionLendingStatusMock(...args),
  };
});

const SAMPLE_ENTRIES: UserLibraryEntry[] = [
  {
    id: 'entry-lent',
    edition_id: 'ed-1',
    reading_status: 'read',
    is_owned: true,
    lending_status: 'lent',
    lending_terms: 'امانت دو هفته‌ای در تهران',
    borrower_note: 'نزد سارا برای تمرین',
    personal_note: null,
    started_at: null,
    finished_at: '2026-10-01',
    created_at: '2026-09-01T10:00:00Z',
    updated_at: '2026-11-10T10:00:00Z',
    title_fa: 'مرگ یزدگرد',
    publisher: 'روشنگران',
    publication_year_solar: 1380,
    publication_year_gregorian: 2001,
    publication_status: 'published',
    translator_fa: null,
    page_count: 96,
    cast_total: 6,
    duration_minutes: 90,
    playwright_fa: ['بهرام بیضایی'],
    original_title: null,
    source_language: 'fa',
    list_ids: [],
    tag_ids: [],
  },
  {
    id: 'entry-avail',
    edition_id: 'ed-2',
    reading_status: 'read',
    is_owned: true,
    lending_status: 'available',
    lending_terms: 'تحویل در تهران',
    borrower_note: null,
    personal_note: null,
    started_at: null,
    finished_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    title_fa: 'در انتظار گودو',
    publisher: 'چشمه',
    publication_year_solar: 1390,
    publication_year_gregorian: 2011,
    publication_status: 'published',
    translator_fa: ['علی‌اکبر علیزاد'],
    page_count: 130,
    cast_total: 5,
    duration_minutes: 110,
    playwright_fa: ['ساموئل بکت'],
    original_title: 'En attendant Godot',
    source_language: 'fr',
    list_ids: [],
    tag_ids: [],
  },
  {
    id: 'entry-priv',
    edition_id: 'ed-3',
    reading_status: 'want_to_read',
    is_owned: true,
    lending_status: 'private',
    lending_terms: null,
    borrower_note: null,
    personal_note: null,
    started_at: null,
    finished_at: null,
    created_at: '2026-10-01T10:00:00Z',
    updated_at: '2026-12-05T10:00:00Z',
    title_fa: 'آرش',
    publisher: 'روشنگران',
    publication_year_solar: 1378,
    publication_year_gregorian: 1999,
    publication_status: 'published',
    translator_fa: null,
    page_count: 64,
    cast_total: 4,
    duration_minutes: 60,
    playwright_fa: ['بهرام بیضایی'],
    original_title: null,
    source_language: 'fa',
    list_ids: [],
    tag_ids: [],
  },
];

const INCOMING_REQUESTS: PersonContactRequest[] = [
  {
    id: 'req-responded',
    person_name: 'صاحب نسخه',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-1',
    edition_title: 'مرگ یزدگرد',
    requester_name: 'سارا رضایی',
    requester_group: 'گروه تئاتر باران',
    requester_contact: 'sara@example.com',
    message: 'برای تمرین گروه می‌خواستیم.',
    status: 'responded',
    response_message: 'حتماً، هماهنگ می‌کنیم.',
    shared_contact: 'owner@example.com',
    responded_at: '2026-11-10T09:00:00Z',
    created_at: '2026-11-09T09:00:00Z',
  },
  {
    id: 'req-pending',
    person_name: 'صاحب نسخه',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-2',
    edition_title: 'در انتظار گودو',
    requester_name: 'امیرحسین مرادی',
    requester_group: 'دانشجوی تئاتر',
    requester_contact: null,
    message: 'سلام، برای پایان‌نامه به این چاپ نیاز دارم.',
    status: 'pending',
    response_message: null,
    shared_contact: null,
    responded_at: null,
    created_at: '2026-12-20T09:00:00Z',
  },
];

const OUTGOING_REQUESTS: PersonContactRequest[] = [
  {
    id: 'out-1',
    person_name: 'کیوان سررشته',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-99',
    edition_title: 'باغ آلبالو',
    requester_name: 'من',
    requester_group: null,
    requester_contact: null,
    message: 'امکان امانت برای یک هفته هست؟',
    status: 'responded',
    response_message: 'بله، در تماس باشید.',
    shared_contact: 'holder@example.com',
    responded_at: '2026-12-19T12:00:00Z',
    created_at: '2026-12-18T12:00:00Z',
  },
];

function renderDashboard(
  entries: UserLibraryEntry[] = SAMPLE_ENTRIES,
  onEditEntry = vi.fn(),
  onSwitchToLibraryList = vi.fn()
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    onEditEntry,
    onSwitchToLibraryList,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <LibraryLendingSection
            userId="user-1"
            entries={entries}
            onEditEntry={onEditEntry}
            onSwitchToLibraryList={onSwitchToLibraryList}
          />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  };
}

describe('LibraryLendingSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    fetchMyContactRequestsMock.mockResolvedValue({
      success: true,
      incoming: INCOMING_REQUESTS,
      outgoing: OUTGOING_REQUESTS,
    });
    updateEditionLendingStatusMock.mockResolvedValue({
      edition_id: 'ed-1',
      lending_status: 'available',
      lending_terms: 'امانت دو هفته‌ای در تهران',
      borrower_note: null,
    });
  });

  it('displays checked-out copy tracker with matched borrower, pending incoming requests, and outgoing requests in the borrowed tab', async () => {
    const user = userEvent.setup();
    renderDashboard();

    const checkedOutSection = screen.getByRole('region', { name: /نسخه‌های امانت‌داده‌شده/ });
    expect(within(checkedOutSection).getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(within(checkedOutSection).getByText('نزد سارا برای تمرین')).toBeInTheDocument();

    // Wait for async contact requests to populate matched borrower & pending panels
    expect(await within(checkedOutSection).findByText('سارا رضایی')).toBeInTheDocument();
    expect(within(checkedOutSection).getByText('گروه تئاتر باران')).toBeInTheDocument();

    const pendingSection = screen.getByRole('region', { name: /درخواست‌های امانتِ در انتظار پاسخ/ });
    expect(within(pendingSection).getByText('امیرحسین مرادی')).toBeInTheDocument();

    // Switch to the dedicated "امانت‌گرفته‌شده" dashboard tab
    await user.click(screen.getByRole('tab', { name: /امانت‌گرفته‌شده/ }));

    const outgoingSection = screen.getByRole('region', { name: /درخواست‌های امانت ارسالی شما/ });
    expect(within(outgoingSection).getByText('باغ آلبالو')).toBeInTheDocument();
    expect(within(outgoingSection).getByText('holder@example.com')).toBeInTheDocument();
  });

  it('marks a checked-out copy as returned in one click (clearing borrower_note) and supports inline private borrower note editing', async () => {
    const user = userEvent.setup();
    renderDashboard();

    const checkedOutSection = screen.getByRole('region', { name: /نسخه‌های امانت‌داده‌شده/ });

    // Edit private borrower note inline
    await user.click(within(checkedOutSection).getByRole('button', { name: /ویرایش یادداشت/ }));
    const noteInput = within(checkedOutSection).getByLabelText(/یادداشت خصوصی امانت‌گیرنده/);
    await user.clear(noteInput);
    await user.type(noteInput, 'بازگشت تا ۱۰ اسفند');
    await user.click(within(checkedOutSection).getByRole('button', { name: 'ذخیرهٔ یادداشت' }));

    await waitFor(() => {
      expect(updateEditionLendingStatusMock).toHaveBeenCalledWith({
        editionId: 'ed-1',
        lendingStatus: 'lent',
        borrowerNote: 'بازگشت تا ۱۰ اسفند',
        updateLendingTerms: false,
        updateBorrowerNote: true,
      });
    });

    // Click one-click "ثبت بازگشت" — must clear private borrowerNote to null while preserving lendingTerms
    await user.click(within(checkedOutSection).getByRole('button', { name: 'ثبت بازگشت' }));
    await waitFor(() => {
      expect(updateEditionLendingStatusMock).toHaveBeenCalledWith({
        editionId: 'ed-1',
        lendingStatus: 'available',
        borrowerNote: null,
        updateLendingTerms: false,
        updateBorrowerNote: true,
      });
    });
  });

  it('allows checking out a physical copy directly from the inventory status dropdown without copying lending_terms into borrower_note', async () => {
    const user = userEvent.setup();
    renderDashboard();

    const statusSelect = screen.getByLabelText('تغییر وضعیت امانت در انتظار گودو');
    await user.selectOptions(statusSelect, 'lent');

    await waitFor(() => {
      expect(updateEditionLendingStatusMock).toHaveBeenCalledWith({
        editionId: 'ed-2',
        lendingStatus: 'lent',
        borrowerNote: null,
        updateLendingTerms: false,
        updateBorrowerNote: false,
      });
    });
  });

  it('supports promoting a responded outgoing request and manually adding, editing, returning, and deleting borrowed copies', async () => {
    const user = userEvent.setup();
    renderDashboard();

    await user.click(screen.getByRole('tab', { name: /امانت‌گرفته‌شده/ }));

    // Wait for outgoing requests to load and promote the responded request
    const outgoingSection = screen.getByRole('region', { name: /درخواست‌های امانت ارسالی شما/ });
    const promoteBtn = await within(outgoingSection).findByRole('button', {
      name: 'ثبت به‌عنوان تحویل‌گرفته‌شده',
    });
    await user.click(promoteBtn);

    const borrowedSection = screen.getByRole('region', { name: /نسخه‌های امانت‌گرفته‌شده/ });
    expect(within(borrowedSection).getByText('باغ آلبالو')).toBeInTheDocument();
    expect(within(borrowedSection).getByText('کیوان سررشته')).toBeInTheDocument();
    expect(
      within(outgoingSection).getByText('در فهرست نسخه‌های امانت‌گرفته‌شده ثبت شده است')
    ).toBeInTheDocument();

    // Manually add a new borrowed copy
    await user.click(within(borrowedSection).getByRole('button', { name: 'ثبت امانت جدید' }));
    await user.type(screen.getByLabelText(/عنوان نمایشنامه/), 'هملت');
    await user.type(screen.getByLabelText(/امانت از/), 'کتابخانهٔ دانشکده هنر');
    await user.type(screen.getByLabelText(/یادداشت \(اختیاری\)/), 'چاپ نشر نی');
    await user.click(screen.getByRole('button', { name: 'ذخیره در فهرست' }));

    expect(within(borrowedSection).getByText('هملت')).toBeInTheDocument();
    expect(within(borrowedSection).getByText('کتابخانهٔ دانشکده هنر')).toBeInTheDocument();

    // Edit the borrowed copy inline
    await user.click(screen.getByRole('button', { name: 'ویرایش امانت هملت' }));
    const noteEditInput = screen.getByLabelText('یادداشت امانت‌گرفته‌شده');
    await user.clear(noteEditInput);
    await user.type(noteEditInput, 'بازگشت پس از اجرا');
    await user.click(screen.getByRole('button', { name: 'ذخیره' }));
    expect(within(borrowedSection).getByText('بازگشت پس از اجرا')).toBeInTheDocument();

    // Mark "باغ آلبالو" as returned and verify it moves to the "بازگردانده‌شده" filter
    const returnButtons = within(borrowedSection).getAllByRole('button', { name: 'ثبت بازگشت' });
    await user.click(returnButtons[0]);

    await user.click(within(borrowedSection).getByRole('button', { name: /بازگردانده‌شده/ }));
    expect(
      within(borrowedSection).getByRole('button', { name: 'بازگرداندن به در دست من' })
    ).toBeInTheDocument();

    // Delete the returned copy and verify persistence updated
    await user.click(
      within(borrowedSection).getByRole('button', {
        name: /حذف .* از فهرست امانت‌گرفته‌شده/,
      })
    );
    expect(
      within(borrowedSection).getByText('موردی مطابق این فیلتر یا عبارت جست‌وجو یافت نشد.')
    ).toBeInTheDocument();
  });

  it('shows clean empty states when no physical copies are owned and links back to library list', async () => {
    const user = userEvent.setup();
    fetchMyContactRequestsMock.mockResolvedValue({ success: true, incoming: [], outgoing: [] });
    const { onSwitchToLibraryList } = renderDashboard([]);

    expect(
      screen.getByText('در حال حاضر هیچ نسخه‌ای امانت داده نشده است')
    ).toBeInTheDocument();
    expect(
      screen.getByText('هنوز هیچ نمایشنامه‌ای را به‌عنوان «دارم» ثبت نکرده‌اید')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'رفتن به فهرست کتابخانه' }));
    expect(onSwitchToLibraryList).toHaveBeenCalledTimes(1);
  });
});
