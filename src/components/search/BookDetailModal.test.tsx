import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import BookDetailModal, { type BookDetailModalProps } from './BookDetailModal';
import type { Book } from '../../types';

vi.mock('../../hooks/useSearchBooks', () => ({
  getBookDetail: vi.fn(() => Promise.resolve(null)),
}));

vi.mock('../../utils/editionReadActions', () => ({
  getEditionFull: vi.fn(() => Promise.resolve(null)),
}));

function renderBookModal(props: BookDetailModalProps) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BookDetailModal {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const longTitleBook: Book = {
  id: 'book-1',
  title_fa: 'صحنه روشن آثار نمایشی سید علی نصر',
  publisher: 'فرهنگ نشر نو',
  publication_year_solar: 1402,
  publication_year_gregorian: 2023,
  publication_status: 'published',
  isbn: '978-600-490-118-5',
  total_page_count: 1741,
  is_collection: true,
  play_count: 2,
  playwrights_fa: ['سید علی نصر'],
  translators_fa: [],
  created_at: '2026-03-21T10:00:00Z',
  plays: [
    {
      edition_id: 'ed-1',
      work_id: 'w-1',
      title_fa: 'سیروس',
      original_title: null,
      title_en: null,
      source_language: 'fa',
      position_in_book: 1,
      playwright_fa: ['سید علی نصر'],
      translator_fa: [],
      page_count: null,
      page_range: null,
      cast_total: null,
      tags: ['تاریخی'],
      is_verified: true,
    },
    {
      edition_id: 'ed-2',
      work_id: 'w-2',
      title_fa: 'اشتباه لپی',
      original_title: null,
      title_en: null,
      source_language: 'fa',
      position_in_book: 2,
      playwright_fa: ['سید علی نصر'],
      translator_fa: [],
      page_count: null,
      page_range: null,
      cast_total: 4,
      tags: ['کمدی'],
      is_verified: true,
    },
  ],
};

describe('BookDetailModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders full long book title without clamping and places primary actions in unified footer', () => {
    const onOpenLibrary = vi.fn();

    renderBookModal({
      initialBook: longTitleBook,
      canModerate: false,
      onClose: vi.fn(),
      onOpenLibrary,
    });

    const heading = screen.getByRole('heading', { name: 'صحنه روشن آثار نمایشی سید علی نصر' });
    expect(heading).toBeInTheDocument();
    expect(heading.className).not.toContain('line-clamp-2');

    expect(screen.getByRole('button', { name: /افزودن به کتابخانه/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /پیشنهاد/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'گزینه‌های بیشتر' })).toBeInTheDocument();
  });

  it('exposes copy link, standalone page, and report in the mobile overflow menu', async () => {
    renderBookModal({
      initialBook: longTitleBook,
      canModerate: false,
      onClose: vi.fn(),
    });

    await userEvent.click(screen.getByRole('button', { name: 'گزینه‌های بیشتر' }));

    expect(screen.getByRole('menuitem', { name: 'کپی لینک مستقیم کتاب' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'باز کردن صفحهٔ مستقل کتاب' })).toHaveAttribute(
      'href',
      '/book/book-1'
    );
    expect(screen.getByRole('menuitem', { name: 'گزارش خطا / تفکیک مجموعه' })).toBeInTheDocument();
  });

  it('expands a play row with quiet unknown-cast metadata and full-width mobile CTA', async () => {
    renderBookModal({
      initialBook: longTitleBook,
      canModerate: false,
      onClose: vi.fn(),
      onOpenPlay: vi.fn(),
    });

    await userEvent.click(screen.getByRole('button', { name: /سیروس/ }));

    expect(screen.getByText('تعداد بازیگر: نامشخص')).toBeInTheDocument();
    const openPlayBtn = screen.getByRole('button', { name: /مشاهدهٔ کارت اصلی نمایشنامه/ });
    expect(openPlayBtn).toBeInTheDocument();
    expect(openPlayBtn.className).toContain('w-full');
  });
});
