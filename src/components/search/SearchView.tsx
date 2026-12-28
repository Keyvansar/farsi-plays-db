import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Feather, ScrollText } from 'lucide-react';
import { toast } from 'sonner';
import { useSearch, type CatalogViewMode, type SortOption } from '../../hooks/useSearch';
import { useSearchBooks } from '../../hooks/useSearchBooks';
import { useSearchProductions } from '../../hooks/useSearchProductions';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAccountOverview, useLibraryEntryMap } from '../../hooks/useUserAccount';
import { createSavedSearch } from '../account/accountActions';
import { getEditionFull } from '../../utils/editionReadActions';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  invalidateAccountQueries,
  invalidateCatalogQueries,
  invalidateModerationQueries,
} from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import FilterSidebar from './FilterSidebar';
import SearchResults from './SearchResults';
import { MobileFiltersAccordion, SearchBarForm } from './SearchBarAndFilters';
import {
  SearchCatalogControls,
  SearchResultsFooter,
} from './SearchCatalogControls';
import { countActiveFiltersForView } from './searchFilterCounts';
import SearchModalsHost from './SearchModalsHost';
import type { Book, Edition, Work } from '../../types';

interface SearchViewProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
}

export default function SearchView({ user, canModerate = false }: SearchViewProps) {
  const {
    viewMode,
    setViewMode,
    groupByWork,
    setGroupByWork,
    searchTerm,
    setSearchTerm,
    searchScope,
    setSearchScope,
    filters,
    setFilters,
    results,
    totalCount,
    loading,
    fetching,
    error,
    page,
    setPage,
    pageSize,
    setPageSize,
    sortBy,
    setSortBy,
    totalPages,
    activeCount,
    fetchResults,
    prefetchPage,
    defaultFilters,
  } = useSearch();

  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const isUnproducedShowcase = viewMode === 'editions' && filters.status === 'unproduced';

  usePageMeta({
    title:
      viewMode === 'books'
        ? 'کتاب‌ها و مجموعه‌ها'
        : viewMode === 'productions'
          ? 'اجراهای صحنه‌ای'
          : isUnproducedShowcase
            ? 'ویترین نمایشنامه‌های اجرانشده'
            : 'فهرست آثار و نمایشنامه‌ها',
    description: isUnproducedShowcase
      ? 'مرور نمایشنامه‌های تألیفی چاپ‌نشده و اجرانشده با خلاصه، مشخصات بازیگران، نمونهٔ متن PDF و امکان تماس امن با نویسنده.'
      : 'جست‌وجو و فیلتر پیشرفته در کاتالوگ نمایشنامه‌های فارسی، کتاب‌ها، ترجمه‌ها و اجراهای صحنه‌ای.',
  });

  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [selectedBook, setSelectedBook] = useState<{ id: string; initialBook: Book | null } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ work: Work; currentEditionId: string } | null>(null);
  const [editModalTarget, setEditModalTarget] = useState<Edition | null>(null);
  const [ownerEditTarget, setOwnerEditTarget] = useState<Edition | null>(null);
  const [editTarget, setEditTarget] = useState<Edition | null>(null);
  const [editMode, setEditMode] = useState<'suggest' | 'flag'>('suggest');
  const [editInitialField, setEditInitialField] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<Edition | null>(null);
  const [libraryTarget, setLibraryTarget] = useState<Edition | null>(null);
  const [bookLibraryTarget, setBookLibraryTarget] = useState<Book | null>(null);
  const [saveSearchOpen, setSaveSearchOpen] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState('');
  const [savingSearch, setSavingSearch] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const viewTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const appliedPrefsRef = useRef<string | null>(null);

  const {
    entryMap: libraryEntryMap,
    bookEntryMap: bookLibraryEntryMap,
    lists: libraryLists,
    tags: libraryTags,
    preferences: libraryPreferences,
  } = useLibraryEntryMap(user?.id);
  const accountOverviewQuery = useAccountOverview(user?.id);

  useEffect(() => {
    const handleCustomFocus = () => {
      const input = searchInputRef.current;
      if (!input) return;
      if (typeof input.scrollIntoView === 'function') {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      input.focus();
      input.select();
    };

    window.addEventListener('catalog:focus-search', handleCustomFocus);
    return () => {
      window.removeEventListener('catalog:focus-search', handleCustomFocus);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('focus') !== 'search') return;
    const input = searchInputRef.current;
    if (input) {
      if (typeof input.scrollIntoView === 'function') {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      input.focus();
    }
    params.delete('focus');
    const nextSearch = params.toString();
    navigate(nextSearch ? `${location.pathname}?${nextSearch}` : location.pathname, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const userProfilePrefs = accountOverviewQuery.data?.profile;
  useEffect(() => {
    if (!user?.id || !userProfilePrefs) return;
    if (appliedPrefsRef.current === user.id) return;
    appliedPrefsRef.current = user.id;
    if (location.search && location.search !== '?') return;

    if (userProfilePrefs.default_view_mode && userProfilePrefs.default_view_mode !== 'editions') {
      setViewMode(userProfilePrefs.default_view_mode);
    }
    if (userProfilePrefs.default_group_by_work === false) {
      setGroupByWork(false);
    }
    if (userProfilePrefs.default_page_size && userProfilePrefs.default_page_size !== 20) {
      setPageSize(userProfilePrefs.default_page_size);
    }
  }, [
    user?.id,
    userProfilePrefs,
    location.search,
    setViewMode,
    setGroupByWork,
    setPageSize,
  ]);

  const handleSaveCurrentSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    const cleanName = saveSearchName.trim();
    if (!cleanName) {
      toast.error('لطفاً نامی برای این جست‌وجو وارد کنید.');
      return;
    }

    setSavingSearch(true);
    try {
      const qs = location.search.replace(/^\?/, '');
      const summaryJson: Record<string, unknown> = {
        query: searchTerm.trim() || undefined,
        scope: searchScope !== 'all' ? searchScope : undefined,
        playwrights: filters.playwrights.length ? filters.playwrights : undefined,
        translators: filters.translators.length ? filters.translators : undefined,
        publishers: filters.publishers.length ? filters.publishers : undefined,
        tags: filters.tags.length ? filters.tags : undefined,
        status: filters.status !== 'all' ? filters.status : undefined,
        sourceType: filters.sourceType !== 'all' ? filters.sourceType : undefined,
        monologueOnly: filters.monologueOnly || undefined,
        castMin: filters.castMin || undefined,
        castMax: filters.castMax || undefined,
      };
      await createSavedSearch({
        userId: user.id,
        name: cleanName,
        viewMode,
        queryString: qs,
        filtersJson: summaryJson,
      });
      invalidateAccountQueries(queryClient);
      toast.success('جست‌وجو در حساب کاربری شما ذخیره شد.');
      setSaveSearchOpen(false);
      setSaveSearchName('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ جست‌وجو'));
    } finally {
      setSavingSearch(false);
    }
  };

  const {
    books,
    totalCount: booksTotalCount,
    loading: booksLoading,
    fetching: booksFetching,
    error: booksError,
    totalPages: booksTotalPages,
    refetch: refetchBooks,
    prefetchPage: prefetchBooksPage,
  } = useSearchBooks({
    searchTerm,
    searchScope,
    filters,
    page,
    pageSize,
    sortBy,
    enabled: viewMode === 'books',
  });

  const {
    productions,
    totalCount: productionsTotalCount,
    loading: productionsLoading,
    fetching: productionsFetching,
    error: productionsError,
    totalPages: productionsTotalPages,
    refetch: refetchProductions,
    prefetchPage: prefetchProductionsPage,
  } = useSearchProductions({
    searchTerm,
    filters,
    page,
    pageSize,
    sortBy,
    enabled: viewMode === 'productions',
  });

  const handleOpenPlayFromBook = useCallback(async (editionId: string) => {
    try {
      const fullEdition = await getEditionFull(editionId);
      if (fullEdition) {
        setSelectedEdition(fullEdition);
      } else {
        toast.error('اطلاعات نمایشنامه یافت نشد.');
      }
    } catch (err) {
      console.error('Error loading play from book card:', err);
      toast.error('خطا در بارگذاری نمایشنامه.');
    }
  }, []);

  const isBooksView = viewMode === 'books';
  const isProductionsView = viewMode === 'productions';
  const activeLoading = isBooksView
    ? booksLoading
    : isProductionsView
      ? productionsLoading
      : loading;
  const activeFetching = isBooksView
    ? (booksFetching ?? booksLoading)
    : isProductionsView
      ? (productionsFetching ?? productionsLoading)
      : (fetching ?? loading);
  const activeError = isBooksView
    ? booksError
    : isProductionsView
      ? productionsError
      : error;
  const activeTotalCount = isBooksView
    ? booksTotalCount
    : isProductionsView
      ? productionsTotalCount
      : totalCount;
  const activeTotalPages = isBooksView
    ? booksTotalPages
    : isProductionsView
      ? productionsTotalPages
      : totalPages;
  const activeRefetch = isBooksView
    ? refetchBooks
    : isProductionsView
      ? refetchProductions
      : fetchResults;
  const activePrefetchPage = isBooksView
    ? prefetchBooksPage
    : isProductionsView
      ? prefetchProductionsPage
      : prefetchPage;

  const isEmptyResults =
    !activeLoading &&
    !activeFetching &&
    !activeError &&
    (isBooksView
      ? books.length === 0
      : isProductionsView
        ? productions.length === 0
        : results.length === 0);

  const { suggestions } = useSearchSuggestions({
    searchTerm,
    searchScope,
    enabled: isEmptyResults && Boolean(searchTerm.trim()),
    maxResults: 5,
  });

  const displayActiveCount = countActiveFiltersForView(filters, viewMode, activeCount);
  const hasActiveSearchOrFilter = displayActiveCount > 0 || Boolean(searchTerm.trim());

  const handleDataMutated = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
  };

  const handleSelectPerson = (_role: string, name: string) => {
    setSelectedEdition(null);
    navigate(`/person/${encodeURIComponent(name)}`);
  };

  const handleResetAll = useCallback(() => {
    setSearchTerm('');
    setSearchScope('all');
    setFilters(defaultFilters);
  }, [setSearchTerm, setSearchScope, setFilters, defaultFilters]);

  const handleBookClick = useCallback((book: Book) => {
    setSelectedBook({ id: book.id, initialBook: book });
  }, []);

  const handleCompareWork = useCallback((work: Work, currentEditionId: string) => {
    setCompareTarget({ work, currentEditionId });
  }, []);

  const handleSelectSuggestion = useCallback(
    (text: string) => {
      setSearchTerm(text);
      setPage(1);
    },
    [setSearchTerm, setPage]
  );

  const handleOpenLibrary = useCallback((ed: Edition) => {
    setLibraryTarget(ed);
  }, []);

  const handleOpenBookLibrary = useCallback((b: Book) => {
    setBookLibraryTarget(b);
  }, []);

  const handleOpenEditModal = useCallback(
    async (edition: Edition) => {
      try {
        const full = await getEditionFull(edition.id);
        const resolved = full || edition;
        if (canModerate) {
          setEditModalTarget(resolved);
        } else if (resolved.can_edit_play) {
          setOwnerEditTarget(resolved);
        } else {
          setSelectedEdition(resolved);
        }
      } catch {
        if (canModerate) {
          setEditModalTarget(edition);
        } else if (edition.can_edit_play) {
          setOwnerEditTarget(edition);
        } else {
          setSelectedEdition(edition);
        }
      }
    },
    [canModerate]
  );

  return (
    <div className="flex gap-6 items-start">
      <aside className="w-72 shrink-0 hidden lg:block" aria-label="فیلترهای جست‌وجو">
        <FilterSidebar
          filters={filters}
          setFilters={setFilters}
          onClearAll={() => setFilters(defaultFilters)}
          activeCount={displayActiveCount}
          canModerate={canModerate}
          viewMode={viewMode}
        />
      </aside>

      <main className="flex-1 min-w-0">
        <h1 className="sr-only">جست‌وجو و مرور کاتالوگ نمایشنامه‌های فارسی</h1>

        <SearchBarForm
          isProductionsView={isProductionsView}
          searchScope={searchScope}
          onSearchScopeChange={setSearchScope}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
          searchInputRef={searchInputRef}
          onSubmit={activeRefetch}
        />

        <MobileFiltersAccordion
          open={mobileFiltersOpen}
          onToggle={() => setMobileFiltersOpen((prev) => !prev)}
          filters={filters}
          setFilters={setFilters}
          onClearAll={() => setFilters(defaultFilters)}
          activeCount={displayActiveCount}
          canModerate={canModerate}
          viewMode={viewMode}
        />

        <SearchCatalogControls
          viewMode={viewMode}
          onChangeViewMode={(nextMode: CatalogViewMode) => {
            setViewMode(nextMode);
            setPage(1);
          }}
          viewTabRefs={viewTabRefs}
          groupByWork={groupByWork}
          onToggleGroupByWork={() => setGroupByWork(!groupByWork)}
          sortBy={sortBy}
          onChangeSort={(nextSort: SortOption) => {
            setSortBy(nextSort);
            setPage(1);
          }}
          searchTerm={searchTerm}
          searchScope={searchScope}
          filters={filters}
          onChangeStatus={(nextStatus) =>
            setFilters((prev) => ({ ...prev, status: nextStatus }))
          }
          activeTotalCount={activeTotalCount}
          activeLoading={activeLoading}
          hasActiveSearchOrFilter={hasActiveSearchOrFilter}
          canSaveSearch={Boolean(user?.id)}
          onRequestSaveSearch={() => {
            const defaultLabel = searchTerm.trim()
              ? `جست‌وجوی «${searchTerm.trim()}»`
              : displayActiveCount > 0
                ? `فیلترهای منتخب (${formatPersianNumber(displayActiveCount)})`
                : 'جست‌وجوی ذخیره‌شده';
            setSaveSearchName(defaultLabel);
            setSaveSearchOpen(true);
          }}
        />

        <div
          id="catalog-results-panel"
          role="tabpanel"
          aria-labelledby={`catalog-tab-${viewMode}`}
        >
          <h2 className="sr-only">نتایج فهرست</h2>

          {isUnproducedShowcase && (
            <section
              aria-label="دربارهٔ ویترین نمایشنامه‌های اجرانشده"
              data-testid="unproduced-showcase-banner"
              className="mb-4 rounded-xl border border-accent/25 dark:border-accent/45 bg-accent-soft/45 dark:bg-accent-soft/80 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <ScrollText className="w-4 h-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>ویترین نمایشنامه‌های اجرانشده</span>
                </div>
                <p className="text-xs sm:text-[13px] text-ink-muted leading-relaxed">
                  متن‌های تألیفیِ چاپ‌نشده و آمادهٔ اجرا — با خلاصه، تفکیک بازیگران، نمونهٔ متن PDF و امکان ارسال درخواست امن به نویسنده.
                </p>
              </div>
              <Link
                to="/submit?kind=unproduced"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg bg-surface dark:bg-elevated border border-border hover:border-accent text-xs font-semibold text-ink hover:text-accent transition-colors duration-150 shrink-0 w-full sm:w-auto"
              >
                <Feather className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>ثبت نمایشنامهٔ اجرانشده</span>
              </Link>
            </section>
          )}

          <SearchResults
            results={results}
            books={books}
            productions={productions}
            loading={activeLoading}
            isRefreshing={!activeLoading && activeFetching}
            error={activeError}
            onRetry={activeRefetch}
            onResetFilters={handleResetAll}
            hasActiveFilters={hasActiveSearchOrFilter}
            activeStatus={filters.status}
            hasSearchQuery={Boolean(searchTerm.trim())}
            viewMode={viewMode}
            groupByWork={groupByWork}
            canModerate={canModerate}
            onCardClick={setSelectedEdition}
            onEditProduction={handleOpenEditModal}
            onBookClick={handleBookClick}
            onOpenPlayFromBook={handleOpenPlayFromBook}
            onCompareWork={handleCompareWork}
            suggestions={suggestions}
            onSelectSuggestion={handleSelectSuggestion}
            libraryEntryMap={user?.id ? libraryEntryMap : undefined}
            onOpenLibrary={user?.id ? handleOpenLibrary : undefined}
            bookLibraryEntryMap={user?.id ? bookLibraryEntryMap : undefined}
            onOpenBookLibrary={user?.id ? handleOpenBookLibrary : undefined}
            transitionKey={`${viewMode}:${page}:${sortBy}:${groupByWork ? 'g' : 'f'}`}
          />

          <SearchResultsFooter
            page={page}
            pageSize={pageSize}
            totalPages={activeTotalPages}
            totalCount={activeTotalCount}
            loading={activeLoading}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
            onPrefetchPage={activePrefetchPage}
          />
        </div>
      </main>

      <SearchModalsHost
        user={user}
        canModerate={canModerate}
        selectedEdition={selectedEdition}
        setSelectedEdition={setSelectedEdition}
        selectedBook={selectedBook}
        setSelectedBook={setSelectedBook}
        compareTarget={compareTarget}
        setCompareTarget={setCompareTarget}
        editModalTarget={editModalTarget}
        setEditModalTarget={setEditModalTarget}
        ownerEditTarget={ownerEditTarget}
        setOwnerEditTarget={setOwnerEditTarget}
        editTarget={editTarget}
        setEditTarget={setEditTarget}
        editMode={editMode}
        setEditMode={setEditMode}
        editInitialField={editInitialField}
        setEditInitialField={setEditInitialField}
        deleteTarget={deleteTarget}
        setDeleteTarget={setDeleteTarget}
        libraryTarget={libraryTarget}
        setLibraryTarget={setLibraryTarget}
        bookLibraryTarget={bookLibraryTarget}
        setBookLibraryTarget={setBookLibraryTarget}
        libraryEntryMap={libraryEntryMap}
        bookLibraryEntryMap={bookLibraryEntryMap}
        libraryLists={libraryLists}
        libraryTags={libraryTags}
        libraryPreferences={libraryPreferences}
        onOpenEditModal={handleOpenEditModal}
        onSelectPerson={handleSelectPerson}
        onOpenLibrary={handleOpenLibrary}
        onOpenBookLibrary={handleOpenBookLibrary}
        onDataMutated={handleDataMutated}
        saveSearchOpen={saveSearchOpen}
        setSaveSearchOpen={setSaveSearchOpen}
        saveSearchName={saveSearchName}
        setSaveSearchName={setSaveSearchName}
        savingSearch={savingSearch}
        onSaveSearchSubmit={handleSaveCurrentSearch}
      />
    </div>
  );
}
