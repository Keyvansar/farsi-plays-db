import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CompareEditionsModal from './CompareEditionsModal';
import type { ComparisonEditionRow } from '../../utils/workEditions';
import type { Work } from '../../types';

const mockFetchWorkEditionsForComparison = vi.fn();

vi.mock('../../utils/workEditions', () => ({
  fetchWorkEditionsForComparison: (...args: unknown[]) =>
    mockFetchWorkEditionsForComparison(...args),
}));

vi.mock('../../utils/editionReadActions', () => ({
  getEditionFull: vi.fn(),
}));

const sampleWork: Work = {
  id: 'work-hamlet',
  original_title: 'هملت',
  title_en: 'Hamlet',
  playwright_fa: ['ویلیام شکسپیر'],
  source_language: 'en',
  alternative_titles: [],
};

const makeEdition = (overrides: Partial<ComparisonEditionRow>): ComparisonEditionRow => ({
  id: 'ed-1',
  work_id: 'work-hamlet',
  title_fa: 'هملت',
  translator_fa: ['به‌آذین'],
  publisher: 'نشر نی',
  publication_year_solar: 1398,
  publication_status: 'published',
  page_count: 180,
  page_range: null,
  isbn: '978-600-000-001',
  is_in_collection: false,
  collection_title: null,
  cast_men: 10,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 12,
  duration_minutes: 150,
  cast_age_groups: [],
  synopsis: 'تراژدی شاهزادهٔ دانمارک.',
  is_verified: true,
  books: null,
  edition_tags: [],
  ...overrides,
});

function renderModal(currentEditionId: string | null = 'ed-1') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <CompareEditionsModal
        work={sampleWork}
        currentEditionId={currentEditionId}
        onClose={vi.fn()}
        onOpenFullEdition={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe('CompareEditionsModal', () => {
  beforeEach(() => {
    mockFetchWorkEditionsForComparison.mockReset();
  });

  it('defaults to 2 side-by-side editions for works with >2 editions and caps active columns at 3', async () => {
    const fourEditions: ComparisonEditionRow[] = [
      makeEdition({ id: 'ed-1', title_fa: 'هملت (ترجمه اول)', translator_fa: ['به‌آذین'], publisher: 'نشر نی', publication_year_solar: 1398 }),
      makeEdition({ id: 'ed-2', title_fa: 'هملت (چاپ جدید ب‌آذین)', translator_fa: ['به‌آذین'], publisher: 'نشر ثالث', publication_year_solar: 1399 }),
      makeEdition({ id: 'ed-3', title_fa: 'هملت (ترجمه دوم)', translator_fa: ['مصطفی رحیمی'], publisher: 'نشر مرکز', publication_year_solar: 1395 }),
      makeEdition({ id: 'ed-4', title_fa: 'هملت (ترجمه سوم)', translator_fa: ['علاءالدین پازارگادی'], publisher: 'سروش', publication_year_solar: 1388 }),
    ];

    mockFetchWorkEditionsForComparison.mockResolvedValue(fourEditions);

    renderModal('ed-1');

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    // Picker is displayed for >2 editions
    const picker = screen.getByRole('group', { name: 'انتخاب نسخه‌های قابل مقایسه' });
    expect(picker).toBeInTheDocument();

    // Default pair prefers current edition (ed-1) + a different translator (ed-3)
    expect(screen.getByRole('heading', { name: 'هملت (ترجمه اول)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'هملت (ترجمه دوم)' })).toBeInTheDocument();

    // Add a 3rd edition via picker -> 3 columns active
    const chip4 = screen.getByRole('button', { name: /علاءالدین پازارگادی/ });
    fireEvent.click(chip4);
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'هملت (ترجمه سوم)' })).toBeInTheDocument();

    // Clicking a 4th edition replaces the oldest non-current slot (ed-3), keeping max 3 columns and retaining current (ed-1)
    const chip2 = screen.getByRole('button', { name: /نشر ثالث/ });
    fireEvent.click(chip2);
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'هملت (ترجمه اول)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'هملت (چاپ جدید ب‌آذین)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'هملت (ترجمه سوم)' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'هملت (ترجمه دوم)' })).not.toBeInTheDocument();
  });

  it('hides identical rows when «فقط تفاوت‌ها» is toggled on', async () => {
    const twoEditions: ComparisonEditionRow[] = [
      makeEdition({
        id: 'ed-1',
        translator_fa: ['به‌آذین'],
        publisher: 'نشر بیدگل',
        publication_year_solar: 1400,
        publication_status: 'published',
        page_count: 160,
        isbn: '978-600-111-111',
      }),
      makeEdition({
        id: 'ed-2',
        translator_fa: ['مصطفی رحیمی'],
        publisher: 'نشر بیدگل',
        publication_year_solar: 1397,
        publication_status: 'published',
        page_count: 160,
        isbn: '978-600-222-222',
      }),
    ];

    mockFetchWorkEditionsForComparison.mockResolvedValue(twoEditions);

    renderModal('ed-1');

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    // Initially identical publisher & pages rows are visible
    expect(screen.getAllByText('ناشر:')).toHaveLength(2);
    expect(screen.getAllByText('سال چاپ اول:')).toHaveLength(2);

    const diffToggle = screen.getByRole('button', { name: 'فقط تفاوت‌ها' });
    fireEvent.click(diffToggle);
    expect(diffToggle).toHaveAttribute('aria-pressed', 'true');

    // Publisher (identical) is hidden, while publication year (different) remains visible
    expect(screen.queryByText('ناشر:')).not.toBeInTheDocument();
    expect(screen.getAllByText('سال چاپ اول:')).toHaveLength(2);
  });

  it('renders current indicator, age groups, and tags cleanly without rounded-full pills', async () => {
    const editions: ComparisonEditionRow[] = [
      makeEdition({
        id: 'ed-1',
        cast_age_groups: ['adult', 'young_adult'],
        edition_tags: [
          { taxonomy: { id: 't-1', label_fa: 'تراژدی' } },
          { taxonomy: { id: 't-2', label_fa: 'کلاسیک' } },
        ],
      }),
      makeEdition({
        id: 'ed-2',
        translator_fa: ['مصطفی رحیمی'],
      }),
    ];

    mockFetchWorkEditionsForComparison.mockResolvedValue(editions);

    const { container } = renderModal('ed-1');

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });

    expect(screen.getByText('انتخاب‌شده')).toBeInTheDocument();
    expect(screen.getByText('تراژدی · کلاسیک')).toBeInTheDocument();
    expect(container.querySelector('.rounded-full')).toBeNull();
  });
});

