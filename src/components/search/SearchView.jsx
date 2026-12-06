import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Layers, Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearch } from '../../hooks/useSearch';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import FilterSidebar from './FilterSidebar';
import SearchResults from './SearchResults';
import PlayDetailModal from './PlayDetailModal';
import EditModal from './EditModal';
import EditSuggestModal from './EditSuggestModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import Pagination from './Pagination';

const VIEW_MODES = [
  { id: 'editions', label: 'فهرست نسخه‌ها', Icon: BookOpen },
  { id: 'works', label: 'گروه‌بندی بر اساس اثر', Icon: Layers },
];

export default function SearchView({ user, canModerate = false }) {
  const {
    searchTerm, setSearchTerm,
    searchScope, setSearchScope,
    filters, setFilters,
    results, totalCount, loading, error,
    page, setPage, totalPages,
    activeCount,
    fetchResults,
    defaultFilters,
  } = useSearch();

  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState('editions');
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [editModalTarget, setEditModalTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editMode, setEditMode] = useState('edit');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const viewTabRefs = useRef([]);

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
          activeCount={activeCount}
          canModerate={canModerate}
        />
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchResults();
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
              {activeCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-accent-soft text-accent tabular-nums">
                  {formatPersianNumber(activeCount)}
                </span>
              )}
            </summary>
            <div className="p-4 border-t border-border">
              <FilterSidebar
                filters={filters}
                setFilters={setFilters}
                onClearAll={() => setFilters(defaultFilters)}
                activeCount={activeCount}
                canModerate={canModerate}
                embedded
              />
            </div>
          </details>
        </div>

        {/* Results Count + Roving-Tabindex View Mode Switcher */}
        <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
          <p className="text-sm text-ink-muted tabular-nums" role="status" aria-live="polite">
            {loading ? 'در حال جست‌وجو…' : `${formatPersianNumber(totalCount)} نسخه یافت شد`}
          </p>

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
                  onClick={() => setViewMode(id)}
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
          loading={loading}
          error={error}
          onRetry={fetchResults}
          onResetFilters={handleResetAll}
          hasActiveFilters={activeCount > 0 || Boolean(searchTerm.trim())}
          viewMode={viewMode}
          onCardClick={setSelectedEdition}
          onSelectPerson={handleSelectPerson}
        />

        {/* Pagination */}
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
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
        />
      )}

      {editModalTarget && (
        <EditModal
          edition={editModalTarget}
          user={user}
          onClose={() => setEditModalTarget(null)}
          onSubmitted={() => { setEditModalTarget(null); fetchResults(); }}
        />
      )}

      {editTarget && (
        <EditSuggestModal
          edition={editTarget}
          user={user}
          mode={editMode}
          onClose={() => setEditTarget(null)}
          onSubmitted={() => { setEditTarget(null); fetchResults(); }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          edition={deleteTarget}
          user={user}
          onClose={() => setDeleteTarget(null)}
          onSubmitted={() => { setDeleteTarget(null); fetchResults(); }}
        />
      )}
    </div>
  );
}
