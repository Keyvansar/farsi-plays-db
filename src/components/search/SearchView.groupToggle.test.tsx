import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SearchView from './SearchView';

const mockUseSearch = vi.fn();

vi.mock('../../hooks/useSearch', () => ({
  PAGE_SIZE_OPTIONS: [20, 50, 100],
  useSearch: () => mockUseSearch(),
}));

vi.mock('../../hooks/useSearchBooks', () => ({
  useSearchBooks: () => ({
    books: [],
    totalCount: 0,
    loading: false,
    error: null,
    totalPages: 0,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useSearchProductions', () => ({
  useSearchProductions: () => ({
    productions: [],
    totalCount: 0,
    loading: false,
    error: null,
    totalPages: 0,
    refetch: vi.fn(),
  }),
}));

vi.mock('../../hooks/useSearchSuggestions', () => ({
  useSearchSuggestions: () => ({ suggestions: [] }),
}));

vi.mock('./FilterSidebar', () => ({
  default: () => <div data-testid="filter-sidebar" />,
}));

vi.mock('./SearchResults', () => ({
  default: () => <div data-testid="search-results" />,
}));

const defaultFilters = {
  playwrights: [],
  translators: [],
  publishers: [],
  tags: [],
  castMin: '',
  castMax: '',
  castMenMin: '',
  castWomenMin: '',
  ageGroups: [],
  monologueOnly: false,
  durationMin: '',
  durationMax: '',
  sourceType: 'all',
  yearMin: '',
  yearMax: '',
  writtenYearMin: '',
  writtenYearMax: '',
  status: 'all',
  inCollection: false,
  verifiedOnly: false,
  director: '',
  city: '',
  festival: '',
};

function renderSearchView() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SearchView user={null} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SearchView group-by-work segmented control', () => {
  const setGroupByWork = vi.fn();

  beforeEach(() => {
    setGroupByWork.mockReset();
    mockUseSearch.mockReturnValue({
      viewMode: 'editions',
      setViewMode: vi.fn(),
      groupByWork: false,
      setGroupByWork,
      searchTerm: '',
      setSearchTerm: vi.fn(),
      searchScope: 'all',
      setSearchScope: vi.fn(),
      filters: defaultFilters,
      setFilters: vi.fn(),
      results: [],
      totalCount: 12,
      loading: false,
      error: null,
      page: 1,
      setPage: vi.fn(),
      pageSize: 20,
      setPageSize: vi.fn(),
      sortBy: 'newest',
      setSortBy: vi.fn(),
      totalPages: 1,
      activeCount: 0,
      fetchResults: vi.fn(),
      defaultFilters,
    });
  });

  it('renders a two-part segmented control defaulting to همهٔ نسخه‌ها and switches to تجمیع‌شده on click', () => {
    renderSearchView();

    const group = screen.getByRole('radiogroup', { name: 'نحوهٔ نمایش نسخه‌ها' });
    expect(group).toBeInTheDocument();

    const allBtn = screen.getByRole('radio', { name: 'همهٔ نسخه‌ها' });
    const groupedBtn = screen.getByRole('radio', { name: 'تجمیع‌شده' });

    expect(allBtn).toHaveAttribute('aria-checked', 'true');
    expect(groupedBtn).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(groupedBtn);
    expect(setGroupByWork).toHaveBeenCalledWith(true);
  });

  it('reflects تجمیع‌شده when groupByWork is true and switches back to همهٔ نسخه‌ها', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      groupByWork: true,
    });
    renderSearchView();

    const allBtn = screen.getByRole('radio', { name: 'همهٔ نسخه‌ها' });
    const groupedBtn = screen.getByRole('radio', { name: 'تجمیع‌شده' });

    expect(allBtn).toHaveAttribute('aria-checked', 'false');
    expect(groupedBtn).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(allBtn);
    expect(setGroupByWork).toHaveBeenCalledWith(false);
  });

  it('hides the segmented control outside the editions tab', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      viewMode: 'books',
    });
    renderSearchView();

    expect(screen.queryByRole('radiogroup', { name: 'نحوهٔ نمایش نسخه‌ها' })).not.toBeInTheDocument();
  });

  it('renders the view mode tablist above the sort and grouping toolbar line', () => {
    renderSearchView();

    const viewTabs = screen.getByRole('tablist', { name: 'نحوهٔ نمایش نتایج' });
    const groupToggle = screen.getByRole('radiogroup', { name: 'نحوهٔ نمایش نسخه‌ها' });

    expect(
      Boolean(viewTabs.compareDocumentPosition(groupToggle) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
  });
});
