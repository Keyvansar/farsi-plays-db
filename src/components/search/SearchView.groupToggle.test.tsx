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

describe('SearchView plays tab & group-by-work switch', () => {
  const setGroupByWork = vi.fn();

  beforeEach(() => {
    setGroupByWork.mockReset();
    mockUseSearch.mockReturnValue({
      viewMode: 'editions',
      setViewMode: vi.fn(),
      groupByWork: true,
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

  it('labels the primary plays tab as نمایشنامه‌ها without فهرست', () => {
    renderSearchView();

    const playsTab = screen.getByRole('tab', { name: 'نمایشنامه‌ها' });
    expect(playsTab).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'فهرست نمایشنامه‌ها' })).not.toBeInTheDocument();
  });

  it('renders تجمیع همهٔ نسخه‌ها switch ON by default and turns it OFF on click', () => {
    renderSearchView();

    const groupSwitch = screen.getByRole('switch', { name: 'تجمیع همهٔ نسخه‌ها' });
    expect(groupSwitch).toBeInTheDocument();
    expect(groupSwitch).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(groupSwitch);
    expect(setGroupByWork).toHaveBeenCalledWith(false);
  });

  it('reflects OFF state when groupByWork is false and turns it ON on click', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      groupByWork: false,
    });
    renderSearchView();

    const groupSwitch = screen.getByRole('switch', { name: 'تجمیع همهٔ نسخه‌ها' });
    expect(groupSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('۱۲ نسخه')).toBeInTheDocument();

    fireEvent.click(groupSwitch);
    expect(setGroupByWork).toHaveBeenCalledWith(true);
  });

  it('hides the grouping switch outside the editions tab', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      viewMode: 'books',
    });
    renderSearchView();

    expect(screen.queryByRole('switch', { name: 'تجمیع همهٔ نسخه‌ها' })).not.toBeInTheDocument();
  });

  it('renders the view mode tablist above the sort and grouping toolbar line', () => {
    renderSearchView();

    const viewTabs = screen.getByRole('tablist', { name: 'نحوهٔ نمایش نتایج' });
    const groupSwitch = screen.getByRole('switch', { name: 'تجمیع همهٔ نسخه‌ها' });

    expect(
      Boolean(viewTabs.compareDocumentPosition(groupSwitch) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
  });

  it('omits Export button and "یافت شد" wording when no search or filter is active', () => {
    renderSearchView();

    expect(screen.getByText('۱۲ اثر مستقل')).toBeInTheDocument();
    expect(screen.queryByText(/یافت شد/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /خروجی/ })).not.toBeInTheDocument();
  });

  it('shows Export button and "یافت شد" wording when a search term or filter is active', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      searchTerm: 'بکت',
      totalCount: 5,
    });
    renderSearchView();

    expect(screen.getByText('۵ اثر مستقل یافت شد')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /خروجی/ })).toBeInTheDocument();
  });

  it('places the page-size selector below the search results list', () => {
    mockUseSearch.mockReturnValue({
      ...mockUseSearch(),
      totalCount: 45,
      totalPages: 3,
    });
    renderSearchView();

    const resultsList = screen.getByTestId('search-results');
    const pageSizeSelect = screen.getByLabelText('نمایش در صفحه:');
    expect(
      Boolean(resultsList.compareDocumentPosition(pageSizeSelect) & Node.DOCUMENT_POSITION_FOLLOWING)
    ).toBe(true);
  });
});
