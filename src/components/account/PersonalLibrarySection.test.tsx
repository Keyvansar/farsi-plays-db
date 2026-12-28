import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PersonalLibrarySection from './PersonalLibrarySection';
import { buildExportLookup, buildPersonalLibraryCsv } from '../../utils/libraryExport';
import type { MyLibraryResponse } from '../../types';

const fetchMyLibraryMock = vi.fn();
const upsertLibraryEntryMock = vi.fn();
const upsertBookLibraryEntryMock = vi.fn();
const createReadingListMock = vi.fn();
const deleteReadingListMock = vi.fn();
const createPersonalTagMock = vi.fn();
const deletePersonalTagMock = vi.fn();
const upsertReadingGoalMock = vi.fn();
const upsertUserProfileMock = vi.fn();
const fetchMyContactRequestsMock = vi.fn();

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
    fetchMyLibrary: () => fetchMyLibraryMock(),
    fetchMyContactRequests: () => fetchMyContactRequestsMock(),
    upsertLibraryEntry: (...args: unknown[]) => upsertLibraryEntryMock(...args),
    upsertBookLibraryEntry: (...args: unknown[]) => upsertBookLibraryEntryMock(...args),
    createReadingList: (...args: unknown[]) => createReadingListMock(...args),
    deleteReadingList: (...args: unknown[]) => deleteReadingListMock(...args),
    createPersonalTag: (...args: unknown[]) => createPersonalTagMock(...args),
    deletePersonalTag: (...args: unknown[]) => deletePersonalTagMock(...args),
    upsertReadingGoal: (...args: unknown[]) => upsertReadingGoalMock(...args),
    upsertUserProfile: (...args: unknown[]) => upsertUserProfileMock(...args),
  };
});

const sampleLibrary: MyLibraryResponse = {
  success: true,
  lists: [
    {
      id: 'list-1',
      name: 'مونولوگ‌های تمرین',
      description: 'برای تمرین ترم پاییز',
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
      item_count: 2,
      play_count: 1,
      book_count: 1,
    },
  ],
  tags: [
    {
      id: 'tag-1',
      name: 'کمدی سیاه',
      color: 'accent',
      item_count: 2,
      play_count: 1,
      book_count: 1,
    },
    {
      id: 'tag-2',
      name: 'کلاسیک',
      color: 'success',
      item_count: 1,
      play_count: 1,
      book_count: 0,
    },
  ],
  goals: [{ solar_year: 1405, target_plays: 12, target_pages: 1200 }],
  preferences: {
    auto_fill_reading_dates: true,
    show_reading_stats_publicly: false,
  },
  entries: [
    {
      id: 'entry-1',
      edition_id: 'ed-1',
      reading_status: 'reading',
      is_owned: true,
      personal_note: 'پرده دوم عالی است',
      started_at: '2026-12-01',
      finished_at: null,
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-02T10:00:00Z',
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
      list_ids: ['list-1'],
      tag_ids: ['tag-1'],
    },
    {
      id: 'entry-2',
      edition_id: 'ed-2',
      reading_status: 'want_to_read',
      is_owned: false,
      personal_note: null,
      started_at: null,
      finished_at: null,
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
      title_fa: 'باغ آلبالو',
      publisher: 'بیدگل',
      publication_year_solar: 1395,
      publication_year_gregorian: 2016,
      publication_status: 'published',
      translator_fa: ['ناهید کاشی‌چی'],
      page_count: 112,
      cast_total: 12,
      duration_minutes: 120,
      playwright_fa: ['آنتون چخوف'],
      original_title: 'Вишнёвый сад',
      source_language: 'ru',
      list_ids: [],
      tag_ids: ['tag-2'],
    },
    {
      id: 'entry-3',
      edition_id: 'ed-3',
      reading_status: 'read',
      is_owned: true,
      personal_note: null,
      started_at: '2026-11-25',
      finished_at: '2026-12-01',
      created_at: '2026-11-25T10:00:00Z',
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
  ],
  book_entries: [
    {
      id: 'bentry-1',
      book_id: 'book-1',
      reading_status: 'want_to_read',
      is_owned: true,
      personal_note: 'قفسه بالا',
      started_at: null,
      finished_at: null,
      created_at: '2026-12-02T09:00:00Z',
      updated_at: '2026-12-02T09:00:00Z',
      title_fa: 'مجموعه آثار پینتر',
      publisher: 'نیلا',
      isbn: '978-964-8573-00-0',
      publication_year_solar: 1398,
      publication_year_gregorian: 2019,
      publication_status: 'published',
      total_page_count: 340,
      is_collection: true,
      play_count: 3,
      playwrights_fa: ['هارولد پینتر'],
      translators_fa: ['رضا دادویی'],
      list_ids: ['list-1'],
      tag_ids: ['tag-1'],
    },
  ],
};

function renderLibrary() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PersonalLibrarySection userId="user-1" />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PersonalLibrarySection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMyLibraryMock.mockResolvedValue(sampleLibrary);
    upsertLibraryEntryMock.mockResolvedValue({ removed: false, edition_id: 'ed-1' });
    upsertBookLibraryEntryMock.mockResolvedValue({ removed: false, book_id: 'book-1' });
    createPersonalTagMock.mockResolvedValue({
      id: 'tag-3',
      name: 'برای کارگاه',
      color: 'warning',
      item_count: 0,
      play_count: 0,
      book_count: 0,
    });
    upsertReadingGoalMock.mockResolvedValue({ solar_year: 1405, target_plays: 24, target_pages: null });
    upsertUserProfileMock.mockResolvedValue({ user_id: 'user-1', show_reading_stats_publicly: true });
    fetchMyContactRequestsMock.mockResolvedValue({ success: true, incoming: [], outgoing: [] });
  });

  it('renders plays and books, and filters by shelf status and owned mark', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();

    // Filter by "دارم" shelf -> owned plays & books
    await user.click(screen.getByRole('tab', { name: /دارم/ }));
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();
    expect(screen.queryByText('باغ آلبالو')).not.toBeInTheDocument();

    // Filter by "می‌خواهم بخوانم" shelf -> باغ آلبالو and مجموعه آثار پینتر
    await user.click(screen.getByRole('tab', { name: /می‌خواهم بخوانم/ }));
    expect(screen.queryByText('مرگ یزدگرد')).not.toBeInTheDocument();
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();
  });

  it('filters by item type (plays vs books)', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مجموعه آثار پینتر')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /کتاب‌ها/ }));
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();
    expect(screen.queryByText('مرگ یزدگرد')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /نمایشنامه‌ها/ }));
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.queryByText('مجموعه آثار پینتر')).not.toBeInTheDocument();
  });

  it('filters by personal category, personal tag, and search term', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    // Click category filter chip (with count)
    await user.click(screen.getByRole('button', { name: /مونولوگ‌های تمرین \(۲\)/ }));
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();
    expect(screen.queryByText('باغ آلبالو')).not.toBeInTheDocument();

    // Reset category filter and filter by personal tag
    await user.click(screen.getByRole('button', { name: /همهٔ فهرست‌ها/ }));
    await user.click(screen.getByRole('button', { name: /#کلاسیک \(۱\)/ }));
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();
    expect(screen.queryByText('مرگ یزدگرد')).not.toBeInTheDocument();
    expect(screen.queryByText('مجموعه آثار پینتر')).not.toBeInTheDocument();

    // Reset tag filter and search by tag name
    await user.click(screen.getByRole('button', { name: /همهٔ برچسب‌ها/ }));
    const searchInput = screen.getByPlaceholderText(/جست‌وجو در عنوان، نویسنده/);
    await user.type(searchInput, 'کمدی سیاه');
    await waitFor(() => {
      expect(screen.queryByText('باغ آلبالو')).not.toBeInTheDocument();
    });
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('مجموعه آثار پینتر')).toBeInTheDocument();
  });

  it('creates a new personal tag via inline form', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /برچسب جدید/ }));
    const tagInput = screen.getByPlaceholderText(/نام برچسب/);
    await user.type(tagInput, 'برای کارگاه');
    await user.click(screen.getByRole('radio', { name: 'رنگ کهربایی' }));
    await user.click(screen.getByRole('button', { name: 'ایجاد برچسب' }));

    await waitFor(() => {
      expect(createPersonalTagMock).toHaveBeenCalledWith('برای کارگاه', 'warning');
    });
  });

  it('calls upsertLibraryEntry when toggling owned status inline while preserving tags', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    const toggleButtons = screen.getAllByRole('button', { name: /دارم/ });
    const entryOwnedBtn = toggleButtons.find((b) => b.getAttribute('role') !== 'tab');
    expect(entryOwnedBtn).toBeTruthy();
    await user.click(entryOwnedBtn!);

    await waitFor(() => {
      expect(upsertLibraryEntryMock).toHaveBeenCalledWith(
        expect.objectContaining({
          editionId: 'ed-1',
          isOwned: false,
          listIds: ['list-1'],
          tagIds: ['tag-1'],
        })
      );
    });
  });

  it('calls upsertBookLibraryEntry when changing a book status inline', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مجموعه آثار پینتر')).toBeInTheDocument();

    const bookStatusSelect = screen.getByLabelText('تغییر وضعیت خوانش مجموعه آثار پینتر');
    await user.selectOptions(bookStatusSelect, 'reading');

    await waitFor(() => {
      expect(upsertBookLibraryEntryMock).toHaveBeenCalledWith(
        expect.objectContaining({
          bookId: 'book-1',
          readingStatus: 'reading',
          isOwned: true,
          listIds: ['list-1'],
          tagIds: ['tag-1'],
          updateDates: true,
          startedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        })
      );
    });
  });

  it('auto-fills finishedAt when switching quick reading status to read', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    const statusSelect = screen.getByLabelText('تغییر وضعیت خوانش مرگ یزدگرد');
    await user.selectOptions(statusSelect, 'read');

    await waitFor(() => {
      expect(upsertLibraryEntryMock).toHaveBeenCalledWith(
        expect.objectContaining({
          editionId: 'ed-1',
          readingStatus: 'read',
          updateDates: true,
          startedAt: '2026-12-01',
          finishedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          tagIds: ['tag-1'],
        })
      );
    });
  });

  it('opens the reading analytics & reports tab and supports goal editing and privacy toggle', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('در انتظار گودو')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /آمار و گزارش‌ها/ }));

    expect(screen.getByText(/دفترچهٔ زمانی مطالعه/)).toBeInTheDocument();
    expect(screen.getByText('ساموئل بکت')).toBeInTheDocument();
    expect(screen.getByText('چشمه')).toBeInTheDocument();
    expect(screen.getByText('در انتظار گودو')).toBeInTheDocument();

    const privacySwitch = screen.getByRole('switch');
    expect(privacySwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(privacySwitch);

    await waitFor(() => {
      expect(upsertUserProfileMock).toHaveBeenCalledWith({
        user_id: 'user-1',
        show_reading_stats_publicly: true,
      });
    });
  });

  it('includes personal categories and personal tags in CSV export', () => {
    const lookup = buildExportLookup(sampleLibrary.lists, sampleLibrary.tags);
    const csv = buildPersonalLibraryCsv(sampleLibrary.entries, true, lookup);
    expect(csv).toContain('دسته‌بندی‌های شخصی');
    expect(csv).toContain('برچسب‌های شخصی');
    expect(csv).toContain('مونولوگ‌های تمرین');
    expect(csv).toContain('#کمدی سیاه');
  });

  it('opens the dedicated lending dashboard tab and shows owned physical copies', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /امانت‌ها/ }));

    expect(screen.getByRole('heading', { name: /نسخه‌های امانت‌داده‌شده/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /مدیریت وضعیت امانت نسخه‌های شخصی/ })).toBeInTheDocument();
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('در انتظار گودو')).toBeInTheDocument();
  });

  it('applies 44px mobile touch targets and dark-mode surface elevation tokens to library controls', async () => {
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    const listTab = screen.getByRole('tab', { name: /فهرست کتابخانه/ });
    expect(listTab.className).toContain('min-h-[44px]');
    expect(listTab.className).toContain('dark:bg-elevated');

    const newTagBtn = screen.getByRole('button', { name: /برچسب جدید/ });
    expect(newTagBtn.className).toContain('min-h-[44px]');
    expect(newTagBtn.className).toContain('dark:bg-elevated');

    const searchInput = screen.getByPlaceholderText(/جست‌وجو در عنوان، نویسنده/);
    expect(searchInput.className).toContain('dark:bg-canvas/65');

    const statusSelect = screen.getByLabelText('تغییر وضعیت خوانش مرگ یزدگرد');
    expect(statusSelect.className).toContain('min-h-[44px]');
    expect(statusSelect.className).toContain('dark:bg-canvas/65');
  });
});
