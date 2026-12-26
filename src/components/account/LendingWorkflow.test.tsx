import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import LibraryEntryModal from './LibraryEntryModal';
import ContactRequestsSection from './ContactRequestsSection';
import type { PersonContactRequest, UserLibraryEntry } from '../../types';

const mockUpsertLibraryEntry = vi.fn();
const mockUpdateEditionLendingStatus = vi.fn();
const mockFetchMyContactRequests = vi.fn();

vi.mock('./accountActions', () => ({
  upsertLibraryEntry: (...args: unknown[]) => mockUpsertLibraryEntry(...args),
  updateEditionLendingStatus: (...args: unknown[]) => mockUpdateEditionLendingStatus(...args),
  createReadingList: vi.fn(),
  createPersonalTag: vi.fn(),
  fetchMyContactRequests: (...args: unknown[]) => mockFetchMyContactRequests(...args),
  respondPersonContactRequest: vi.fn(),
  isAccountMigrationMissingError: () => false,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const OWNED_ENTRY: UserLibraryEntry = {
  id: 'le-1',
  edition_id: 'ed-1',
  reading_status: 'read',
  is_owned: true,
  lending_status: 'private',
  lending_terms: null,
  borrower_note: null,
  personal_note: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  title_fa: 'هملت',
  publisher: 'نیلا',
  publication_year_solar: 1390,
  publication_year_gregorian: null,
  publication_status: 'published',
  translator_fa: null,
  page_count: 140,
  cast_total: null,
  duration_minutes: null,
  playwright_fa: ['ویلیام شکسپیر'],
  original_title: 'Hamlet',
  source_language: 'en',
  list_ids: [],
  tag_ids: [],
};

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Lending UI workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows lending controls when owned and calls updateEditionLendingStatus on save', async () => {
    mockUpsertLibraryEntry.mockResolvedValue({ removed: false, edition_id: 'ed-1' });
    mockUpdateEditionLendingStatus.mockResolvedValue({
      edition_id: 'ed-1',
      lending_status: 'available',
      lending_terms: 'فقط تهران',
      borrower_note: null,
    });

    const onClose = vi.fn();
    renderWithQuery(
      <LibraryEntryModal
        userId="u-1"
        editionId="ed-1"
        editionTitle="هملت"
        initialEntry={OWNED_ENTRY}
        lists={[]}
        onClose={onClose}
      />
    );

    expect(screen.getByText('اشتراک‌گذاری و امانت نسخه')).toBeInTheDocument();
    expect(screen.getAllByRole('radiogroup').length).toBeGreaterThanOrEqual(1);
    const availableRadio = screen.getByRole('radio', { name: 'موجود برای امانت' });
    fireEvent.click(availableRadio);
    expect(availableRadio).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(availableRadio, { key: 'ArrowLeft' });
    expect(screen.getByRole('radio', { name: 'امانت‌داده‌شده' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    expect(screen.getByLabelText(/یادداشت خصوصی امانت‌گیرنده/)).toBeInTheDocument();
    fireEvent.click(availableRadio);
    expect(
      screen.getByText(/نام نمایشی و شهر شما فقط به اعضای واردشده نمایش داده می‌شود/)
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/شرایط امانت/), {
      target: { value: 'فقط تهران' },
    });
    expect(screen.getByText('۹ / ۳۰۰')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ذخیره در کتابخانه' }));

    await waitFor(() => {
      expect(mockUpsertLibraryEntry).toHaveBeenCalledTimes(1);
      expect(mockUpdateEditionLendingStatus).toHaveBeenCalledWith({
        editionId: 'ed-1',
        lendingStatus: 'available',
        lendingTerms: 'فقط تهران',
        borrowerNote: null,
        updateLendingTerms: true,
        updateBorrowerNote: false,
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('preserves lending status and terms when ownership is unchecked and rechecked', () => {
    renderWithQuery(
      <LibraryEntryModal
        userId="u-1"
        editionId="ed-1"
        editionTitle="هملت"
        initialEntry={OWNED_ENTRY}
        lists={[]}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('radio', { name: 'موجود برای امانت' }));
    fireEvent.change(screen.getByLabelText(/شرایط امانت/), {
      target: { value: 'تحویل در انقلاب' },
    });

    const ownedCheckbox = screen.getByRole('checkbox', { name: /این کتاب \/ نسخه را دارم/ });
    fireEvent.click(ownedCheckbox);
    expect(screen.queryByText('اشتراک‌گذاری و امانت نسخه')).not.toBeInTheDocument();

    fireEvent.click(ownedCheckbox);
    expect(screen.getByRole('radio', { name: 'موجود برای امانت' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    expect(screen.getByLabelText(/شرایط امانت/)).toHaveValue('تحویل در انقلاب');
  });

  it('surfaces an explicit partial-save error when lending status update fails', async () => {
    mockUpsertLibraryEntry.mockResolvedValue({ removed: false, edition_id: 'ed-1' });
    mockUpdateEditionLendingStatus.mockRejectedValue(new Error('network down'));

    const onClose = vi.fn();
    renderWithQuery(
      <LibraryEntryModal
        userId="u-1"
        editionId="ed-1"
        editionTitle="هملت"
        initialEntry={OWNED_ENTRY}
        lists={[]}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('radio', { name: 'موجود برای امانت' }));
    fireEvent.click(screen.getByRole('button', { name: 'ذخیره در کتابخانه' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('تغییرات کتابخانه ذخیره شد، اما وضعیت امانت به‌روزرسانی نشد')
      );
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renders incoming and outgoing borrow_copy requests safely inside ContactRequestsSection', async () => {
    const incomingBorrow: PersonContactRequest = {
      id: 'cr-in-1',
      person_name: 'سارا کریمی',
      person_role: 'holder',
      edition_id: 'ed-99',
      edition_title: 'مرگ یزدگرد',
      subject_type: 'borrow_copy',
      requester_name: 'نیما حسینی',
      requester_group: 'تئاتر دانشگاه تهران',
      requester_contact: 'nima@example.com',
      message: 'سلام، برای پژوهش پایان نامه نیاز به امانت دارم.',
      status: 'pending',
      response_message: null,
      shared_contact: null,
      created_at: '2026-12-20T09:00:00Z',
      responded_at: null,
    };

    const outgoingBorrow: PersonContactRequest = {
      ...incomingBorrow,
      id: 'cr-out-1',
      person_name: 'آرش ناصری',
      edition_id: 'ed-42',
      edition_title: 'شب هزارویکم',
      status: 'responded',
      response_message: 'شنبه در تئاتر شهر تحویل می‌دهم.',
      shared_contact: 'arash@example.com',
    };

    const respondedIncomingBorrow: PersonContactRequest = {
      ...incomingBorrow,
      id: 'cr-in-2',
      requester_name: 'مریم کاظمی',
      edition_id: 'ed-77',
      edition_title: 'سفر سبز در سبز',
      status: 'responded',
      response_message: 'فردا تحویل می‌دهم.',
    };

    mockFetchMyContactRequests.mockResolvedValue({
      incoming: [incomingBorrow, respondedIncomingBorrow],
      outgoing: [outgoingBorrow],
    });
    mockUpdateEditionLendingStatus.mockResolvedValue({
      edition_id: 'ed-77',
      lending_status: 'lent',
      lending_terms: null,
      borrower_note: null,
    });

    renderWithQuery(<ContactRequestsSection userId="u-1" />);

    expect(await screen.findByText('نیما حسینی')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'مرگ یزدگرد' })).toHaveAttribute('href', '/play/ed-99');
    expect(screen.getByRole('button', { name: 'پاسخ به درخواست امانت' })).toBeInTheDocument();

    const markLentBtn = screen.getByRole('button', { name: 'علامت به‌عنوان امانت‌داده‌شده' });
    fireEvent.click(markLentBtn);
    await waitFor(() => {
      expect(mockUpdateEditionLendingStatus).toHaveBeenCalledWith({
        editionId: 'ed-77',
        lendingStatus: 'lent',
      });
    });
    expect(await screen.findByText('ثبت شد: امانت‌داده‌شده')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /درخواست‌های ارسالی من/ }));

    const playLink = await screen.findByRole('link', { name: 'شب هزارویکم' });
    expect(playLink).toHaveAttribute('href', '/play/ed-42');
    expect(screen.getByText(/دارندهٔ نسخه: آرش ناصری/)).toBeInTheDocument();
    expect(screen.getByText('شنبه در تئاتر شهر تحویل می‌دهم.')).toBeInTheDocument();
  });

  it('shows quarantined legacy_lending_note privately and lets owner promote it to lending_terms', async () => {
    mockUpsertLibraryEntry.mockResolvedValue({ removed: false, edition_id: 'ed-1' });
    mockUpdateEditionLendingStatus.mockResolvedValue({
      edition_id: 'ed-1',
      lending_status: 'available',
      lending_terms: 'امانت فقط در تهران',
      borrower_note: null,
    });

    const onClose = vi.fn();
    renderWithQuery(
      <LibraryEntryModal
        userId="u-1"
        editionId="ed-1"
        editionTitle="هملت"
        initialEntry={{
          ...OWNED_ENTRY,
          lending_status: 'available',
          lending_terms: null,
          legacy_lending_note: 'امانت فقط در تهران',
        }}
        lists={[]}
        onClose={onClose}
      />
    );

    expect(screen.getByText('یادداشت قدیمی امانت (محرمانه تا بررسی شما)')).toBeInTheDocument();
    expect(screen.getByText('امانت فقط در تهران')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'انتقال به شرایط امانت' }));

    expect(screen.queryByText('یادداشت قدیمی امانت (محرمانه تا بررسی شما)')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/شرایط امانت/)).toHaveValue('امانت فقط در تهران');

    fireEvent.click(screen.getByRole('button', { name: 'ذخیره در کتابخانه' }));

    await waitFor(() => {
      expect(mockUpdateEditionLendingStatus).toHaveBeenCalledWith({
        editionId: 'ed-1',
        lendingStatus: 'available',
        lendingTerms: 'امانت فقط در تهران',
        borrowerNote: null,
        updateLendingTerms: true,
        updateBorrowerNote: false,
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('lets owner dismiss a quarantined legacy_lending_note without publishing it', async () => {
    mockUpsertLibraryEntry.mockResolvedValue({ removed: false, edition_id: 'ed-1' });
    mockUpdateEditionLendingStatus.mockResolvedValue({
      edition_id: 'ed-1',
      lending_status: 'available',
      lending_terms: null,
      borrower_note: null,
    });

    const onClose = vi.fn();
    renderWithQuery(
      <LibraryEntryModal
        userId="u-1"
        editionId="ed-1"
        editionTitle="هملت"
        initialEntry={{
          ...OWNED_ENTRY,
          lending_status: 'available',
          lending_terms: null,
          legacy_lending_note: 'نزد سارا رضایی، شماره ۰۹۱۲...',
        }}
        lists={[]}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'حذف یادداشت قدیمی' }));

    expect(screen.queryByText('یادداشت قدیمی امانت (محرمانه تا بررسی شما)')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/شرایط امانت/)).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'ذخیره در کتابخانه' }));

    await waitFor(() => {
      expect(mockUpdateEditionLendingStatus).toHaveBeenCalledWith({
        editionId: 'ed-1',
        lendingStatus: 'available',
        lendingTerms: null,
        borrowerNote: null,
        updateLendingTerms: true,
        updateBorrowerNote: false,
      });
      expect(onClose).toHaveBeenCalled();
    });
  });
});
