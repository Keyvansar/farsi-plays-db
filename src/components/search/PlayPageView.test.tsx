import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PlayPageView from './PlayPageView';

const getEditionFullMock = vi.fn();

vi.mock('../../utils/editionReadActions', () => ({
  getEditionFull: (...args: unknown[]) => getEditionFullMock(...args),
}));

vi.mock('../../lib/supabase', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    neq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
  };
  return {
    supabase: {
      from: vi.fn(() => chain),
    },
  };
});

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/play/:id" element={<PlayPageView user={null} canModerate={false} />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PlayPageView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders standalone play details, clickable publisher link, titled external links, and updates document.title', async () => {
    getEditionFullMock.mockResolvedValue({
      id: 'ed-42',
      work_id: 'w-42',
      title_fa: 'مرگ یزدگرد',
      publisher: 'انتشارات روشنگران',
      publication_status: 'published',
      publication_year_solar: 1380,
      publication_year_gregorian: 2001,
      original_year: 1358,
      original_year_calendar: 'solar',
      page_count: 96,
      isbn: null,
      synopsis: 'نمایشنامه‌ای تاریخی از بهرام بیضایی.',
      cast_men: 3,
      cast_women: 2,
      cast_nonspecific: 0,
      cast_total: 5,
      is_in_collection: false,
      collection_title: null,
      translator_fa: [],
      is_verified: true,
      flag_count: 0,
      works: {
        id: 'w-42',
        original_title: 'مرگ یزدگرد',
        playwright_fa: ['بهرام بیضایی'],
        source_language: 'fa',
        alternative_titles: [],
      },
      edition_tags: [],
      external_references: [
        { id: 'r1', url: 'https://roshangaran-pub.ir/yazdgerd', ref_type: 'other', title: 'صفحه در سایت ناشر' },
      ],
    });

    renderAt('/play/ed-42');

    expect(await screen.findByRole('heading', { name: 'مرگ یزدگرد' })).toBeInTheDocument();
    const pubLink = screen.getByRole('link', { name: /انتشارات روشنگران/ });
    expect(pubLink).toHaveAttribute('href', `/publishers/${encodeURIComponent('انتشارات روشنگران')}`);
    expect(screen.getByText('صفحه در سایت ناشر')).toBeInTheDocument();

    await waitFor(() => {
      expect(document.title).toContain('مرگ یزدگرد');
    });
  });

  it('renders a not-found state when the edition does not exist', async () => {
    getEditionFullMock.mockResolvedValue(null);

    renderAt('/play/non-existent');

    expect(await screen.findByRole('heading', { name: 'نمایشنامه یافت نشد' })).toBeInTheDocument();
  });

  it('renders unproduced showcase breadcrumb, written year, cast breakdown, and PDF sample hero fact', async () => {
    getEditionFullMock.mockResolvedValue({
      id: 'ed-unp-1',
      work_id: 'w-unp-1',
      title_fa: 'پنجرهٔ رو به باران',
      publisher: null,
      publication_status: 'unproduced',
      publication_year_solar: null,
      publication_year_gregorian: null,
      original_year: 1403,
      original_year_calendar: 'solar',
      page_count: null,
      isbn: null,
      synopsis: 'نمایشنامه‌ای تألیفی دربارهٔ دو همسایه در شبی بارانی.',
      cast_men: 2,
      cast_women: 2,
      cast_nonspecific: 0,
      cast_total: 4,
      duration_minutes: 75,
      script_sample_path: 'samples/ed-unp-1.pdf',
      script_sample_page_count: 12,
      script_sample_note: 'پردهٔ اول تا پایان صحنهٔ سوم',
      allow_contact_requests: true,
      is_in_collection: false,
      collection_title: null,
      translator_fa: [],
      is_verified: true,
      flag_count: 0,
      works: {
        id: 'w-unp-1',
        original_title: null,
        playwright_fa: ['نگار تهرانی'],
        source_language: 'fa',
        alternative_titles: [],
      },
      edition_tags: [],
      external_references: [],
    });

    renderAt('/play/ed-unp-1');

    expect(await screen.findByRole('heading', { name: 'پنجرهٔ رو به باران' })).toBeInTheDocument();
    const showcaseLink = screen.getByRole('link', { name: 'ویترین آثار اجرانشده' });
    expect(showcaseLink).toHaveAttribute('href', '/works?pub=unproduced');
    expect(screen.getByText('نمایشنامهٔ اجرانشده')).toBeInTheDocument();
    expect(screen.getByText('سال نگارش')).toBeInTheDocument();
    expect(screen.getByText('۴ نفر (۲ زن · ۲ مرد)')).toBeInTheDocument();
    expect(screen.getByText('۷۵ دقیقه')).toBeInTheDocument();
    expect(screen.getByText('نمونهٔ متن')).toBeInTheDocument();
    expect(screen.getByText('PDF (۱۲ صفحه)')).toBeInTheDocument();
  });
});

