import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, BookOpen, ChevronDown, Layers, Library, Search, SlidersHorizontal, Theater, X } from 'lucide-react';
import { toast } from 'sonner';
import { PAGE_SIZE_OPTIONS, useSearch } from '../../hooks/useSearch';
import { useSearchBooks } from '../../hooks/useSearchBooks';
import { useSearchProductions } from '../../hooks/useSearchProductions';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAccountOverview, useLibraryEntryMap } from '../../hooks/useUserAccount';
import { createSavedSearch } from '../account/accountActions';
import { getEditionFull } from '../submit/submitActions';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { encodePlaceholderTiers } from '../../utils/responsivePlaceholders';
import { invalidateAccountQueries, invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import FilterSidebar from './FilterSidebar';
import SearchResults from './SearchResults';
import { LazyBookDetailModal, LazyPlayDetailModal } from './detailModalLoaders';
import Pagination from './Pagination';
import SortControl from '../ui/SortControl';
import ExportMenu from './ExportMenu';
import Modal from '../ui/Modal';
import type { Book, Edition, SearchScope, Work } from '../../types';
import type { SortOption } from '../../hooks/useSearch';

const CompareEditionsModal = lazy(() => import('./CompareEditionsModal'));
const EditModal = lazy(() => import('./EditModal'));
const OwnerStagedPlayEditModal = lazy(() => import('./OwnerStagedPlayEditModal'));
const OwnerUnproducedPlayEditModal = lazy(() => import('./OwnerUnproducedPlayEditModal'));
const EditSuggestModal = lazy(() => import('./EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('./DeleteConfirmModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));
const BookLibraryEntryModal = lazy(() => import('../account/BookLibraryEntryModal'));

interface SearchViewProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
}

const VIEW_MODES = [
  { id: 'editions' as const, label: 'نمایشنامه‌ها', Icon: BookOpen },
  { id: 'books' as const, label: 'کتاب‌ها', Icon: Library },
  { id: 'productions' as const, label: 'اجراها', Icon: Theater },
];

export default function SearchView({ user, canModerate = false }: SearchViewProps) {
  const {
    viewMode, setViewMode,
    groupByWork, setGroupByWork,
    searchTerm, setSearchTerm,
    searchScope, setSearchScope,
    filters, setFilters,
    results, totalCount, loading, fetching, error,
    page, setPage, pageSize, setPageSize, sortBy, setSortBy, totalPages,
    activeCount,
    fetchResults,
    prefetchPage,
    defaultFilters,
  } = useSearch();

  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  usePageMeta({
    title:
      viewMode === 'books'
        ? 'کتاب‌ها و مجموعه‌ها'
        : viewMode === 'productions'
          ? 'اجراهای صحنه‌ای'
          : 'فهرست آثار و نمایشنامه‌ها',
    description:
      'جست‌وجو و فیلتر پیشرفته در کاتالوگ نمایشنامه‌های فارسی، کتاب‌ها، ترجمه‌ها و اجراهای صحنه‌ای.',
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

  // Focus & scroll search input if navigated with ?focus=search param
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

  // Apply user's default catalog preferences once when landing on `/` with no query params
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

  const booksActiveCount = [
    filters.playwrights.length > 0,
    filters.translators.length > 0,
    (filters.publishers?.length ?? 0) > 0,
    filters.sourceType !== 'all',
    Boolean(filters.sourceLanguage && filters.sourceLanguage !== 'all'),
    Boolean(filters.relayTranslationOnly),
    Boolean(filters.relayTranslationOnly && filters.translatedFromLanguage && filters.translatedFromLanguage !== 'all'),
    Boolean(filters.yearMin),
    Boolean(filters.yearMax),
    Boolean(filters.writtenYearMin),
    Boolean(filters.writtenYearMax),
    Boolean(filters.pageCountMin),
    Boolean(filters.pageCountMax),
    filters.status !== 'all',
    filters.inCollection,
    filters.verifiedOnly,
  ].filter(Boolean).length;

  const productionsActiveCount = [
    filters.playwrights.length > 0,
    Boolean(filters.director),
    Boolean(filters.city),
    Boolean(filters.festival),
    filters.sourceType !== 'all',
    Boolean(filters.sourceLanguage && filters.sourceLanguage !== 'all'),
    Boolean(filters.relayTranslationOnly),
    Boolean(filters.relayTranslationOnly && filters.translatedFromLanguage && filters.translatedFromLanguage !== 'all'),
    Boolean(filters.yearMin),
    Boolean(filters.yearMax),
    Boolean(filters.writtenYearMin),
    Boolean(filters.writtenYearMax),
    Boolean(filters.castMin),
    Boolean(filters.castMax),
    Boolean(filters.durationMin),
    Boolean(filters.durationMax),
    filters.monologueOnly,
    filters.verifiedOnly,
  ].filter(Boolean).length;

  const displayActiveCount = isBooksView
    ? booksActiveCount
    : isProductionsView
      ? productionsActiveCount
      : activeCount;

  const handleDataMutated = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
  };

  const handleSelectPerson = (_role: string, name: string) => {
    setSelectedEdition(null);
    navigate(`/person/${encodeURIComponent(name)}`);
  };

  const handleViewTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % VIEW_MODES.length
        : (idx - 1 + VIEW_MODES.length) % VIEW_MODES.length;
    setViewMode(VIEW_MODES[nextIdx].id);
    setPage(1);
    viewTabRefs.current[nextIdx]?.focus();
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
      {/* Persistent Desktop Filter Sidebar (Large / Extra-Large breakpoints) */}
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

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <h1 className="sr-only">جست‌وجو و مرور کاتالوگ نمایشنامه‌های فارسی</h1>
        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            activeRefetch();
          }}
          className="surface-card p-2.5 sm:p-4 rounded-xl flex flex-row items-center gap-2 sm:gap-3 mb-3 sm:mb-5"
        >
          {!isProductionsView && (
            <div className="w-[106px] sm:w-36 shrink-0">
              <label htmlFor="search-scope" className="sr-only">محدودهٔ جست‌وجو</label>
              <select
                id="search-scope"
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value as SearchScope)}
                className="w-full min-h-[44px] ps-2.5 sm:ps-3 py-2 border border-border-strong rounded-xl text-xs sm:text-sm bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              >
                <option value="all">همه فیلدها</option>
                <option value="title">عنوان</option>
                <option value="author">نویسنده</option>
                <option value="translator">مترجم</option>
                <option value="publisher">ناشر</option>
                <option value="synopsis">خلاصه</option>
              </select>
            </div>
          )}
          <div className="flex-1 min-w-0 flex items-center gap-1 p-1 border border-border-strong rounded-xl bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors duration-150">
            <label htmlFor="catalog-search-input" className="sr-only">جست‌وجو در نمایشنامه‌ها</label>
            <input
              ref={searchInputRef}
              id="catalog-search-input"
              type="text"
              dir="rtl"
              placeholder={
                isProductionsView
                  ? 'جست‌وجوی عنوان، نویسنده، کارگردان، سالن، شهر یا جشنواره…'
                  : searchScope === 'title'
                    ? 'جست‌وجوی عنوان نمایشنامه…'
                    : searchScope === 'author'
                      ? 'جست‌وجوی نام نویسنده…'
                      : searchScope === 'translator'
                        ? 'جست‌وجوی نام مترجم…'
                        : searchScope === 'publisher'
                          ? 'جست‌وجوی نام ناشر…'
                          : searchScope === 'synopsis'
                            ? 'جست‌وجو در خلاصهٔ داستان…'
                            : 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…'
              }
              data-placeholder-tiers={
                isProductionsView
                  ? encodePlaceholderTiers([
                      'جست‌وجوی عنوان، نویسنده، کارگردان…',
                      'جست‌وجوی عنوان یا کارگردان…',
                      'جست‌وجو در اجراها…',
                    ])
                  : searchScope === 'all'
                    ? encodePlaceholderTiers([
                        'جست‌وجوی عنوان، نویسنده، مترجم یا ناشر…',
                        'جست‌وجوی عنوان، نویسنده، مترجم…',
                        'جست‌وجوی عنوان یا نویسنده…',
                        'جست‌وجو در نمایشنامه‌ها…',
                      ])
                    : undefined
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 min-w-0 h-9 ps-3 pe-1 bg-transparent text-sm text-ink text-start placeholder:text-ink-muted focus:outline-none focus-visible:outline-none"
            />
            {searchTerm && (
              <>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="پاک کردن عبارت جست‌وجو"
                  title="پاک کردن"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <span className="h-4 w-px bg-border shrink-0" aria-hidden="true" />
              </>
            )}
            <button
              type="submit"
              aria-label="انجام جست‌وجو"
              title="جست‌وجو"
              className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 cursor-pointer ${
                searchTerm
                  ? 'bg-accent hover:bg-accent-hover text-accent-fg'
                  : 'text-ink-muted hover:text-accent hover:bg-accent-soft'
              }`}
            >
              <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Mobile / Tablet Collapsible Filters */}
        <div className="lg:hidden mb-3">
          <div className="surface-card rounded-xl overflow-hidden">
            <button
              type="button"
              aria-expanded={mobileFiltersOpen}
              aria-controls="mobile-filters-panel"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              className="w-full min-h-[42px] px-3.5 py-2 cursor-pointer font-semibold text-sm text-ink flex items-center justify-between hover:bg-subtle/60 transition-colors duration-150"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>فیلترها</span>
                {displayActiveCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-accent-soft text-accent tabular-nums">
                    {formatPersianNumber(displayActiveCount)}
                  </span>
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${
                  mobileFiltersOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
            <div
              id="mobile-filters-panel"
              data-open={mobileFiltersOpen ? 'true' : 'false'}
              aria-hidden={!mobileFiltersOpen}
              inert={!mobileFiltersOpen}
              className="collapsible-panel"
            >
              <div className="collapsible-panel-inner">
                <div className="collapsible-panel-body p-4 border-t border-border">
                  <FilterSidebar
                    filters={filters}
                    setFilters={setFilters}
                    onClearAll={() => setFilters(defaultFilters)}
                    activeCount={displayActiveCount}
                    canModerate={canModerate}
                    viewMode={viewMode}
                    embedded
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Row 1: View Mode Tabs + Result Count & Contextual Search Actions */}
        {(() => {
          const hasActiveSearchOrFilter = displayActiveCount > 0 || Boolean(searchTerm.trim());
          const countLabel = activeLoading
            ? hasActiveSearchOrFilter
              ? 'در حال جست‌وجو…'
              : 'در حال بارگذاری…'
            : isBooksView
              ? hasActiveSearchOrFilter
                ? `${formatPersianNumber(activeTotalCount)} کتاب یافت شد`
                : `${formatPersianNumber(activeTotalCount)} کتاب`
              : isProductionsView
                ? hasActiveSearchOrFilter
                  ? `${formatPersianNumber(activeTotalCount)} اثر اجراشدهٔ چاپ‌نشده یافت شد`
                  : `${formatPersianNumber(activeTotalCount)} اثر اجراشدهٔ چاپ‌نشده`
                : groupByWork
                  ? hasActiveSearchOrFilter
                    ? `${formatPersianNumber(activeTotalCount)} اثر مستقل یافت شد`
                    : `${formatPersianNumber(activeTotalCount)} اثر مستقل`
                  : hasActiveSearchOrFilter
                    ? `${formatPersianNumber(activeTotalCount)} نسخه یافت شد`
                    : `${formatPersianNumber(activeTotalCount)} نسخه`;

          return (
            <>
              <div className="pb-2.5 sm:pb-3 border-b border-border flex items-center justify-between gap-2.5 sm:gap-3 flex-wrap">
                <div
                  role="tablist"
                  aria-label="نحوهٔ نمایش نتایج"
                  className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex bg-surface border border-border p-1 rounded-xl gap-1"
                >
                  {VIEW_MODES.map(({ id, label, Icon }, idx) => {
                    const active = viewMode === id;
                    return (
                      <button
                        key={id}
                        id={`catalog-tab-${id}`}
                        ref={(el) => { viewTabRefs.current[idx] = el; }}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-controls="catalog-results-panel"
                        tabIndex={active ? 0 : -1}
                        onClick={() => {
                          setViewMode(id);
                          setPage(1);
                        }}
                        onKeyDown={(e) => handleViewTabKeyDown(e, idx)}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'bg-accent text-accent-fg'
                            : 'text-ink-muted hover:text-ink hover:bg-subtle'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <p className="text-xs sm:text-sm font-medium text-ink-muted tabular-nums whitespace-nowrap" role="status" aria-live="polite">
                    {countLabel}
                  </p>
                  {hasActiveSearchOrFilter && (
                    <>
                      <ExportMenu
                        viewMode={viewMode}
                        groupByWork={groupByWork}
                        searchTerm={searchTerm}
                        searchScope={searchScope}
                        filters={filters}
                        sortBy={sortBy}
                        totalCount={activeTotalCount}
                        disabled={activeLoading}
                      />
                      {user?.id && (
                        <button
                          type="button"
                          onClick={() => {
                            const defaultLabel = searchTerm.trim()
                              ? `جست‌وجوی «${searchTerm.trim()}»`
                              : displayActiveCount > 0
                                ? `فیلترهای منتخب (${formatPersianNumber(displayActiveCount)})`
                                : 'جست‌وجوی ذخیره‌شده';
                            setSaveSearchName(defaultLabel);
                            setSaveSearchOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>ذخیرهٔ جست‌وجو</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Row 2: Grouping Toggle (start) + Sort Control (end) */}
              <div className="pt-2.5 sm:pt-3 mb-3 sm:mb-4 flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
                {viewMode === 'editions' ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={groupByWork}
                    aria-label="تجمیع همهٔ نسخه‌ها"
                    onClick={() => setGroupByWork(!groupByWork)}
                    title={
                      groupByWork
                        ? 'در حالت روشن، ترجمه‌ها و چاپ‌های هر نمایشنامه در یک کارت ادغام می‌شوند؛ برای دیدن جداگانهٔ همهٔ نسخه‌ها خاموش کنید'
                        : 'همهٔ ترجمه‌ها و چاپ‌ها جداگانه نمایش داده می‌شوند؛ برای تجمیع نسخه‌های هر نمایشنامه روشن کنید'
                    }
                    className={`inline-flex items-center gap-1.5 sm:gap-2 min-h-[40px] sm:min-h-[36px] ps-2.5 sm:ps-3 pe-2 sm:pe-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      groupByWork
                        ? 'bg-accent-soft border-accent/35 text-accent'
                        : 'bg-surface border-border text-ink-muted hover:text-ink hover:border-border-strong'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="sm:hidden" aria-hidden="true">تجمیع نسخه‌ها</span>
                    <span className="hidden sm:inline" aria-hidden="true">تجمیع همهٔ نسخه‌ها</span>
                    <span
                      dir="ltr"
                      aria-hidden="true"
                      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 ${
                        groupByWork ? 'bg-accent' : 'bg-border-strong'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 rounded-full bg-surface shadow-xs transition-transform duration-150 ${
                          groupByWork ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                ) : (
                  <span aria-hidden="true" />
                )}

                <SortControl
                  id="sort-by-select"
                  value={sortBy}
                  viewMode={viewMode}
                  onChange={(nextSort: SortOption) => {
                    setSortBy(nextSort);
                    setPage(1);
                  }}
                />
              </div>

              {/* Results */}
              <div
                id="catalog-results-panel"
                role="tabpanel"
                aria-labelledby={`catalog-tab-${viewMode}`}
              >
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

                {/* Bottom Footer: Page Size Selector + Pagination */}
                {!activeLoading && activeTotalCount > 0 && (activeTotalPages > 1 || activeTotalCount > PAGE_SIZE_OPTIONS[0]) && (
                  <div className="mt-6 pt-4 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-xs text-ink-muted">
                      <label htmlFor="page-size-select" className="whitespace-nowrap">
                        نمایش در صفحه:
                      </label>
                      <select
                        id="page-size-select"
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="min-h-[36px] px-2.5 py-1 border border-border rounded-lg text-xs font-semibold bg-surface text-ink tabular-nums focus:border-accent cursor-pointer"
                      >
                        {PAGE_SIZE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {formatPersianNumber(opt)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {activeTotalPages > 1 && (
                      <Pagination
                        page={page}
                        totalPages={activeTotalPages}
                        onPageChange={setPage}
                        onPrefetchPage={activePrefetchPage}
                        className="pt-0"
                      />
                    )}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </main>

      {/* ===== MODALS ===== */}
      <Suspense fallback={null}>
        {selectedEdition && (
          <LazyPlayDetailModal
            edition={selectedEdition}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedEdition(null)}
            onEdit={handleOpenEditModal}
            onOwnerEdit={(ed: Edition) => setOwnerEditTarget(ed)}
            onSuggest={(ed: Edition, fieldKey?: string) => {
              setEditTarget(ed);
              setEditInitialField(fieldKey || '');
              setEditMode('suggest');
            }}
            onFlag={(ed: Edition) => {
              setEditTarget(ed);
              setEditInitialField('');
              setEditMode('flag');
            }}
            onDelete={(ed: Edition) => setDeleteTarget(ed)}
            onSwitchEdition={(ed: Edition) => setSelectedEdition(ed)}
            onProductionAdded={async (editionId?: string) => {
              handleDataMutated();
              if (!editionId) return;
              const refreshed = await getEditionFull(editionId);
              if (refreshed) setSelectedEdition(refreshed);
            }}
            onSelectPerson={handleSelectPerson}
            onSelectBook={(bookId: string) => {
              setSelectedEdition(null);
              setSelectedBook({ id: bookId, initialBook: null });
            }}
            libraryEntry={user?.id ? libraryEntryMap.get(selectedEdition.id) || null : null}
            onOpenLibrary={user?.id ? handleOpenLibrary : undefined}
          />
        )}

        {selectedBook && (
          <LazyBookDetailModal
            bookId={selectedBook.id}
            initialBook={selectedBook.initialBook}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedBook(null)}
            onOpenPlay={(fullEdition: Edition) => {
              setSelectedBook(null);
              setSelectedEdition(fullEdition);
            }}
            libraryEntry={user?.id ? bookLibraryEntryMap.get(selectedBook.id) || null : null}
            onOpenLibrary={user?.id ? handleOpenBookLibrary : undefined}
          />
        )}

        {compareTarget && (
          <CompareEditionsModal
            work={compareTarget.work}
            currentEditionId={compareTarget.currentEditionId}
            onClose={() => setCompareTarget(null)}
            onOpenFullEdition={(fullEdition: Edition) => {
              setCompareTarget(null);
              setSelectedEdition(fullEdition);
            }}
          />
        )}

        {editModalTarget && (
          <EditModal
            edition={editModalTarget}
            user={user}
            canModerate={canModerate}
            onClose={() => setEditModalTarget(null)}
            onSubmitted={() => { setEditModalTarget(null); handleDataMutated(); }}
          />
        )}

        {ownerEditTarget &&
          (ownerEditTarget.publication_status === 'unproduced' ? (
            <OwnerUnproducedPlayEditModal
              edition={ownerEditTarget}
              userId={user?.id}
              onClose={() => setOwnerEditTarget(null)}
              onSaved={() => { setOwnerEditTarget(null); handleDataMutated(); }}
            />
          ) : (
            <OwnerStagedPlayEditModal
              edition={ownerEditTarget}
              onClose={() => setOwnerEditTarget(null)}
              onSaved={() => { setOwnerEditTarget(null); handleDataMutated(); }}
            />
          ))}

        {editTarget && (
          <EditSuggestModal
            edition={editTarget}
            user={user}
            mode={editMode}
            initialField={editMode === 'suggest' ? editInitialField : ''}
            onClose={() => {
              setEditTarget(null);
              setEditInitialField('');
            }}
            onSubmitted={() => {
              setEditTarget(null);
              setEditInitialField('');
              handleDataMutated();
            }}
          />
        )}

        {deleteTarget && (
          <DeleteConfirmModal
            edition={deleteTarget}
            user={user}
            onClose={() => setDeleteTarget(null)}
            onSubmitted={() => { setDeleteTarget(null); handleDataMutated(); }}
          />
        )}

        {libraryTarget && user?.id && (
          <LibraryEntryModal
            userId={user.id}
            editionId={libraryTarget.id}
            editionTitle={libraryTarget.title_fa}
            initialEntry={libraryEntryMap.get(libraryTarget.id) || null}
            lists={libraryLists}
            tags={libraryTags}
            autoFillDates={libraryPreferences.auto_fill_reading_dates}
            onClose={() => setLibraryTarget(null)}
          />
        )}

        {bookLibraryTarget && user?.id && (
          <BookLibraryEntryModal
            userId={user.id}
            bookId={bookLibraryTarget.id}
            bookTitle={bookLibraryTarget.title_fa}
            initialEntry={bookLibraryEntryMap.get(bookLibraryTarget.id) || null}
            lists={libraryLists}
            tags={libraryTags}
            autoFillDates={libraryPreferences.auto_fill_reading_dates}
            onClose={() => setBookLibraryTarget(null)}
          />
        )}
      </Suspense>

      {saveSearchOpen && (
        <Modal
          onClose={() => setSaveSearchOpen(false)}
          title="ذخیرهٔ این جست‌وجو"
          subtitle="جست‌وجوی فعلی با تمام فیلترهای انتخاب‌شده در حساب کاربری شما ذخیره می‌شود."
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveCurrentSearch} className="p-6 space-y-4">
            <div>
              <label htmlFor="save-search-name-input" className="block text-xs font-semibold text-ink mb-1.5">
                عنوان دلخواه برای این جست‌وجو
              </label>
              <input
                id="save-search-name-input"
                type="text"
                required
                maxLength={120}
                value={saveSearchName}
                onChange={(e) => setSaveSearchName(e.target.value)}
                placeholder="مثلاً مونولوگ‌های زن بالای ۳۰ دقیقه"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setSaveSearchOpen(false)}
                disabled={savingSearch}
                className="min-h-[38px] px-4 py-1.5 rounded-xl border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={savingSearch}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                {savingSearch ? 'در حال ذخیره…' : 'ذخیرهٔ جست‌وجو'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
