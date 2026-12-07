import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Library, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';
import { PAGE_SIZE_OPTIONS, SORT_OPTIONS, useSearch } from '../../hooks/useSearch';
import { useSearchBooks } from '../../hooks/useSearchBooks';
import { getEditionFull } from '../submit/submitActions';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import FilterSidebar from './FilterSidebar';
import SearchResults from './SearchResults';
import PlayDetailModal from './PlayDetailModal';
import BookDetailModal from './BookDetailModal';
import CompareEditionsModal from './CompareEditionsModal';
import EditModal from './EditModal';
import EditSuggestModal from './EditSuggestModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import Pagination from './Pagination';

const VIEW_MODES = [
  { id: 'editions', label: 'فهرست نمایشنامه‌ها', Icon: BookOpen },
  { id: 'books', label: 'کتاب‌ها', Icon: Library },
];

export default function SearchView({ user, canModerate = false }) {
  const [viewMode, setViewMode] = useState('editions');
  const {
    searchTerm, setSearchTerm,
    searchScope, setSearchScope,
    filters, setFilters,
    results, totalCount, loading, error,
    page, setPage, pageSize, setPageSize, sortBy, setSortBy, totalPages,
    activeCount,
    fetchResults,
    defaultFilters,
  } = useSearch({ enabled: viewMode !== 'books' });

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const [compareTarget, setCompareTarget] = useState(null);
  const [editModalTarget, setEditModalTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editMode, setEditMode] = useState('edit');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const viewTabRefs = useRef([]);

  const {
    books,
    totalCount: booksTotalCount,
    loading: booksLoading,
    error: booksError,
    totalPages: booksTotalPages,
    refetch: refetchBooks,
  } = useSearchBooks({
    searchTerm,
    searchScope,
    filters,
    page,
    pageSize,
    sortBy,
    enabled: viewMode === 'books',
  });

  const handleOpenPlayFromBook = async (editionId) => {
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
  };

  const isBooksView = viewMode === 'books';
  const activeLoading = isBooksView ? booksLoading : loading;
  const activeError = isBooksView ? booksError : error;
  const activeTotalCount = isBooksView ? booksTotalCount : totalCount;
  const activeTotalPages = isBooksView ? booksTotalPages : totalPages;
  const activeRefetch = isBooksView ? refetchBooks : fetchResults;

  const booksActiveCount = [
    filters.playwrights.length > 0,
    filters.translators.length > 0,
    filters.sourceType !== 'all',
    Boolean(filters.yearMin),
    Boolean(filters.yearMax),
    filters.status !== 'all',
    filters.inCollection,
    filters.verifiedOnly,
  ].filter(Boolean).length;
  const displayActiveCount = isBooksView ? booksActiveCount : activeCount;

  const handleDataMutated = () => {
    fetchResults();
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
  };

  const handleSelectPerson = (role, name) => {
    setSelectedEdition(null);
    navigate(`/${role}/${encodeURIComponent(name)}`);
  };

  const handleViewTabKeyDown = (e, idx) => {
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

  const handleResetAll = () => {
    setSearchTerm('');
    setSearchScope('all');
    setFilters(defaultFilters);
  };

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
        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            activeRefetch();
          }}
          className="surface-card p-3 sm:p-4 rounded-xl flex flex-col sm:flex-row gap-3 mb-5"
        >
          <div className="sm:w-36 shrink-0">
            <label htmlFor="search-scope" className="sr-only">محدودهٔ جست‌وجو</label>
            <select
              id="search-scope"
              value={searchScope}
              onChange={(e) => setSearchScope(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2.5 border border-border-strong rounded-lg text-sm bg-surface text-ink focus:border-accent"
            >
              <option value="all">همه فیلدها</option>
              <option value="title">عنوان</option>
              <option value="author">نویسنده</option>
              <option value="translator">مترجم</option>
              <option value="publisher">ناشر</option>
              <option value="synopsis">خلاصه</option>
            </select>
          </div>
          <div className="flex-1 flex items-center gap-1 p-1 border border-border-strong rounded-xl bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors duration-150">
            <label htmlFor="catalog-search-input" className="sr-only">جست‌وجو در نمایشنامه‌ها</label>
            <input
              id="catalog-search-input"
              type="text"
              dir="rtl"
              placeholder="جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…"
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
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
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
        <div className="lg:hidden mb-4">
          <details className="surface-card rounded-xl">
            <summary className="px-4 py-3 cursor-pointer font-semibold text-sm text-ink flex items-center justify-between list-none">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>فیلترها</span>
              </span>
              {displayActiveCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-accent-soft text-accent tabular-nums">
                  {formatPersianNumber(displayActiveCount)}
                </span>
              )}
            </summary>
            <div className="p-4 border-t border-border">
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
          </details>
        </div>

        {/* Results Count + Page Size Selector + Roving-Tabindex View Mode Switcher */}
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <div className="flex items-center gap-3 flex-wrap">
            <p className="text-sm text-ink-muted tabular-nums" role="status" aria-live="polite">
              {activeLoading
                ? 'در حال جست‌وجو…'
                : isBooksView
                  ? `${formatPersianNumber(activeTotalCount)} کتاب یافت شد`
                  : `${formatPersianNumber(activeTotalCount)} نمایشنامه یافت شد`}
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <label htmlFor="sort-by-select" className="whitespace-nowrap">
                مرتب‌سازی:
              </label>
              <select
                id="sort-by-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="min-h-[34px] px-2.5 py-1 border border-border rounded-lg text-xs font-semibold bg-surface text-ink focus:border-accent cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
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
                className="min-h-[34px] px-2.5 py-1 border border-border rounded-lg text-xs font-semibold bg-surface text-ink tabular-nums focus:border-accent cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {formatPersianNumber(opt)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="نحوهٔ نمایش نتایج"
            className="inline-flex bg-surface border border-border p-1 rounded-xl gap-1"
          >
            {VIEW_MODES.map(({ id, label, Icon }, idx) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  ref={(el) => { viewTabRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => {
                    setViewMode(id);
                    setPage(1);
                  }}
                  onKeyDown={(e) => handleViewTabKeyDown(e, idx)}
                  className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Results */}
        <SearchResults
          results={results}
          books={books}
          loading={activeLoading}
          error={activeError}
          onRetry={activeRefetch}
          onResetFilters={handleResetAll}
          hasActiveFilters={displayActiveCount > 0 || Boolean(searchTerm.trim())}
          viewMode={viewMode}
          onCardClick={setSelectedEdition}
          onBookClick={(book) => setSelectedBook({ id: book.id, initialBook: book })}
          onOpenPlayFromBook={handleOpenPlayFromBook}
          onCompareWork={(work, currentEditionId) => setCompareTarget({ work, currentEditionId })}
          onSelectPerson={handleSelectPerson}
        />

        {/* Pagination */}
        <Pagination page={page} totalPages={activeTotalPages} onPageChange={setPage} />
      </main>

      {/* ===== MODALS ===== */}
      {selectedEdition && (
        <PlayDetailModal
          edition={selectedEdition}
          canModerate={canModerate}
          onClose={() => setSelectedEdition(null)}
          onEdit={(ed) => setEditModalTarget(ed)}
          onSuggest={(ed) => { setEditTarget(ed); setEditMode('suggest'); }}
          onFlag={(ed) => { setEditTarget(ed); setEditMode('flag'); }}
          onDelete={(ed) => setDeleteTarget(ed)}
          onSwitchEdition={(ed) => setSelectedEdition(ed)}
          onSelectPerson={handleSelectPerson}
          onSelectBook={(bookId) => {
            setSelectedEdition(null);
            setSelectedBook({ id: bookId, initialBook: null });
          }}
        />
      )}

      {selectedBook && (
        <BookDetailModal
          bookId={selectedBook.id}
          initialBook={selectedBook.initialBook}
          onClose={() => setSelectedBook(null)}
          onOpenPlay={(fullEdition) => {
            setSelectedBook(null);
            setSelectedEdition(fullEdition);
          }}
        />
      )}

      {compareTarget && (
        <CompareEditionsModal
          work={compareTarget.work}
          currentEditionId={compareTarget.currentEditionId}
          onClose={() => setCompareTarget(null)}
          onOpenFullEdition={(fullEdition) => {
            setCompareTarget(null);
            setSelectedEdition(fullEdition);
          }}
        />
      )}

      {editModalTarget && (
        <EditModal
          edition={editModalTarget}
          user={user}
          onClose={() => setEditModalTarget(null)}
          onSubmitted={() => { setEditModalTarget(null); handleDataMutated(); }}
        />
      )}

      {editTarget && (
        <EditSuggestModal
          edition={editTarget}
          user={user}
          mode={editMode}
          onClose={() => setEditTarget(null)}
          onSubmitted={() => { setEditTarget(null); handleDataMutated(); }}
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
    </div>
  );
}
