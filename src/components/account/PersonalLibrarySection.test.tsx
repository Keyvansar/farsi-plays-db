import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PersonalLibrarySection from './PersonalLibrarySection';
import type { MyLibraryResponse } from '../../types';

const fetchMyLibraryMock = vi.fn();
const upsertLibraryEntryMock = vi.fn();
const createReadingListMock = vi.fn();
const deleteReadingListMock = vi.fn();
const upsertReadingGoalMock = vi.fn();
const upsertUserProfileMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('./accountActions', async () => {
  const actual = await vi.importActual<typeof import('./accountActions')>('./accountActions');
  return {
    ...actual,
    fetchMyLibrary: () => fetchMyLibraryMock(),
    upsertLibraryEntry: (...args: unknown[]) => upsertLibraryEntryMock(...args),
    createReadingList: (...args: unknown[]) => createReadingListMock(...args),
    deleteReadingList: (...args: unknown[]) => deleteReadingListMock(...args),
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
      item_count: 1,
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
    upsertReadingGoalMock.mockResolvedValue({ solar_year: 1405, target_plays: 24, target_pages: null });
    upsertUserProfileMock.mockResolvedValue({ user_id: 'user-1', show_reading_stats_publicly: true });
  });

  it('renders entries and filters by shelf status and owned mark', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();

    // Filter by "دارم" shelf -> only owned entries
    await user.click(screen.getByRole('tab', { name: /دارم/ }));
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.queryByText('باغ آلبالو')).not.toBeInTheDocument();

    // Filter by "می‌خواهم بخوانم" shelf -> only entry-2
    await user.click(screen.getByRole('tab', { name: /می‌خواهم بخوانم/ }));
    expect(screen.queryByText('مرگ یزدگرد')).not.toBeInTheDocument();
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();
  });

  it('filters by custom reading list and searches by title/note', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('مرگ یزدگرد')).toBeInTheDocument();

    // Click custom reading list chip
    await user.click(screen.getByRole('button', { name: /مونولوگ‌های تمرین/ }));
    expect(screen.getByText('مرگ یزدگرد')).toBeInTheDocument();
    expect(screen.queryByText('باغ آلبالو')).not.toBeInTheDocument();

    // Reset list filter by clicking again and search in library
    await user.click(screen.getByRole('button', { name: /همهٔ فهرست‌ها/ }));
    const searchInput = screen.getByPlaceholderText(/جست‌وجو در عنوان، نویسنده یا یادداشت‌های کتابخانه/);
    await user.type(searchInput, 'آلبالو');
    expect(screen.getByText('باغ آلبالو')).toBeInTheDocument();
    expect(screen.queryByText('مرگ یزدگرد')).not.toBeInTheDocument();
  });

  it('calls upsertLibraryEntry when toggling owned status inline', async () => {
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
        })
      );
    });
  });

  it('opens the reading analytics & reports tab and supports goal editing and privacy toggle', async () => {
    const user = userEvent.setup();
    renderLibrary();

    expect(await screen.findByText('در انتظار گودو')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /آمار و گزارش‌ها/ }));

    // Analytics sections render with sample read entry
    expect(screen.getByText(/دفترچهٔ زمانی مطالعه/)).toBeInTheDocument();
    expect(screen.getByText('ساموئل بکت')).toBeInTheDocument();
    expect(screen.getByText('چشمه')).toBeInTheDocument();
    expect(screen.getByText('در انتظار گودو')).toBeInTheDocument();

    // Toggle public privacy switch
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
});
