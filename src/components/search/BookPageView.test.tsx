import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Book } from '../../types';

const mockGetBookDetail = vi.fn();

vi.mock('../../hooks/useSearchBooks', () => ({
  getBookDetail: (id: string) => mockGetBookDetail(id),
}));

vi.mock('../../hooks/useUserAccount', () => ({
  useLibraryEntryMap: () => ({
    bookEntryMap: new Map(),
    lists: [],
    tags: [],
    preferences: { auto_fill_reading_dates: true },
  }),
}));

vi.mock('../../utils/editionReadActions', () => ({
  getEditionFull: vi.fn(),
}));

import BookPageView from './BookPageView';

const sampleBook: Book = {
  id: 'book-1',
  title_fa: 'سه نمایشنامهٔ کوتاه',
  publisher: 'نشر قطره',
  publication_year_solar: 1398,
  publication_year_gregorian: null,
  publication_status: 'published',
  total_page_count: 140,
  isbn: '978-600-119-000-1',
  is_collection: true,
  play_count: 2,
  playwrights_fa: ['بهرام بیضایی'],
  translators_fa: [],
  created_at: '2025-01-01T00:00:00Z',
  plays: [
    {
      edition_id: 'ed-1',
      work_id: 'work-1',
      title_fa: 'نمایشنامهٔ اول',
      original_title: null,
      title_en: null,
      source_language: 'fa',
      position_in_book: 1,
      playwright_fa: ['بهرام بیضایی'],
      translator_fa: [],
      page_count: 60,
      page_range: '۱-۶۰',
      cast_total: 3,
      is_verified: true,
    },
    {
      edition_id: 'ed-2',
      work_id: 'work-2',
      title_fa: 'نمایشنامهٔ دوم',
      original_title: null,
      title_en: null,
      source_language: 'fa',
      position_in_book: 2,
      playwright_fa: ['بهرام بیضایی'],
      translator_fa: [],
      page_count: 80,
      page_range: '۶۱-۱۴۰',
      cast_total: 2,
      is_verified: true,
    },
  ],
  external_references: [],
};

describe('BookPageView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetBookDetail.mockResolvedValue(sampleBook);
  });

  it('renders books breadcrumb, zero-pill collection kicker, and table of contents', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/book/book-1']}>
          <Routes>
            <Route path="/book/:id" element={<BookPageView user={null} />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'سه نمایشنامهٔ کوتاه' })
    ).toBeInTheDocument();

    const booksCrumb = screen.getByRole('link', { name: 'کتاب‌ها' });
    expect(booksCrumb).toHaveAttribute('href', '/works?view=books');

    const kicker = screen.getByText(/مجموعه · ۲ نمایشنامه/).closest('span');
    expect(kicker?.className).not.toContain('rounded-full');

    expect(screen.getByRole('link', { name: /نمایشنامهٔ اول/ })).toHaveAttribute('href', '/play/ed-1');
    expect(screen.getByRole('link', { name: /نمایشنامهٔ دوم/ })).toHaveAttribute('href', '/play/ed-2');
    expect(screen.getByRole('link', { name: 'افزودن به کتابخانه' })).toHaveAttribute('href', '/login');
  });
});
