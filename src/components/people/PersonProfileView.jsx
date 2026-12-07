import React, { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { getEditionFull } from '../submit/submitActions';
import SearchResults from '../search/SearchResults';
import PlayDetailModal from '../search/PlayDetailModal';
import BookDetailModal from '../search/BookDetailModal';
import CompareEditionsModal from '../search/CompareEditionsModal';
import EditModal from '../search/EditModal';
import EditSuggestModal from '../search/EditSuggestModal';
import DeleteConfirmModal from '../search/DeleteConfirmModal';
import SortControl from '../ui/SortControl';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';

async function fetchPersonEditions(role, personName, sortBy = 'newest') {
  if (!supabase || !personName) return { results: [], totalCount: 0 };

  const { data, error } = await supabase.rpc('search_editions', {
    search_term: '',
    search_scope: 'all',
    playwrights: role === 'playwright' ? [personName] : [],
    translators: role === 'translator' ? [personName] : [],
    page_number: 1,
    page_size: 200,
    sort_by: sortBy,
  });

  if (error) throw error;

  const rows = data || [];
  const results = rows.map((row) => ({
    id: row.edition_id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    publisher: row.publisher,
    publication_status: row.publication_status,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian,
    original_year: row.original_year,
    original_year_calendar: row.original_year_calendar ?? null,
    page_count: row.page_count,
    page_range: row.page_range ?? null,
    position_in_book: row.position_in_book ?? null,
    isbn: row.isbn,
    synopsis: row.synopsis,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes ?? null,
    cast_age_groups: row.cast_age_groups || [],
    is_in_collection: row.is_in_collection,
    collection_title: row.collection_title,
    translator_fa: row.translator_fa || [],
    is_verified: row.is_verified,
    flag_count: row.flag_count,
    book_id: row.book_id ?? null,
    book_title_fa: row.book_title_fa ?? null,
    book_total_page_count: row.book_total_page_count ?? null,
    book_is_collection: row.book_is_collection ?? row.is_in_collection,
    book_play_count: row.book_play_count ?? 0,
    work_edition_count: row.work_edition_count,
    works: {
      id: row.work_id,
      playwright_fa: row.work_playwright_fa || [],
      playwright_latin: row.work_playwright_latin || [],
      original_title: row.work_original_title,
      title_en: row.work_title_en ?? null,
      source_language: row.work_source_language,
      alternative_titles: row.work_alternative_titles || [],
    },
    edition_tags: row.edition_tags || [],
    external_references: row.external_references || [],
  }));

  return {
    results,
    totalCount: rows[0]?.total_count || results.length,
  };
}

export default function PersonProfileView({ role = 'playwright', user, canModerate = false }) {
  const { name } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const personName = name || '';
  const isTranslator = role === 'translator';

  const [sortBy, setSortBy] = useState('newest');
  const [filterText, setFilterText] = useState('');
  const [filterPublisher, setFilterPublisher] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMonologue, setFilterMonologue] = useState(false);
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [selectedBook, setSelectedBook] = useState(null);
  const [compareTarget, setCompareTarget] = useState(null);
  const [editModalTarget, setEditModalTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editMode, setEditMode] = useState('edit');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setSortBy('newest');
    setFilterText('');
    setFilterPublisher('');
    setFilterStatus('all');
    setFilterMonologue(false);
    setSelectedEdition(null);
    setSelectedBook(null);
    setCompareTarget(null);
  }, [isTranslator, personName]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['person_profile', role, personName, sortBy],
    queryFn: () => fetchPersonEditions(role, personName, sortBy),
    enabled: Boolean(personName),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const results = useMemo(() => data?.results || [], [data]);
  const totalCount = data?.totalCount || 0;
  const distinctWorksCount = useMemo(
    () => new Set(results.map((r) => r.work_id).filter(Boolean)).size,
    [results]
  );

  const publisherOptions = useMemo(() => {
    const set = new Set();
    for (const ed of results) {
      if (ed.publisher) set.add(ed.publisher);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'fa'));
  }, [results]);

  const hasActiveFilters = Boolean(
    filterText.trim() || filterPublisher || filterStatus !== 'all' || filterMonologue
  );

  const filteredAndSortedResults = useMemo(() => {
    const q = normalizeFarsi(filterText.trim()).toLowerCase();
    return results.filter((ed) => {
      if (filterPublisher && ed.publisher !== filterPublisher) return false;
      if (filterStatus !== 'all' && ed.publication_status !== filterStatus) return false;
      if (filterMonologue && ed.cast_total !== 1) return false;
      if (q) {
        const hay = normalizeFarsi(
          [
            ed.title_fa,
            ed.publisher,
            ed.collection_title,
            ...(ed.translator_fa || []),
            ...(ed.works?.playwright_fa || []),
            ed.works?.original_title,
            ed.works?.title_en,
          ]
            .filter(Boolean)
            .join(' ')
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [results, filterText, filterPublisher, filterStatus, filterMonologue]);
  const latinNames = useMemo(() => {
    if (isTranslator) return [];
    const set = new Set();
    for (const ed of results) {
      const pws = ed.works?.playwright_fa || [];
      const lats = ed.works?.playwright_latin || [];
      const idx = pws.indexOf(personName);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (pws.length === 1 && lats[0]) set.add(lats[0]);
    }
    return [...set];
  }, [results, isTranslator, personName]);

  const refreshProfile = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
  };

  const handleOpenPlayById = async (editionId) => {
    try {
      const fullEdition = await getEditionFull(editionId);
      if (fullEdition) {
        setSelectedEdition(fullEdition);
      } else {
        toast.error('اطلاعات نمایشنامه یافت نشد.');
      }
    } catch (err) {
      console.error('Error loading edition from person profile:', err);
      toast.error('خطا در بارگذاری نمایشنامه.');
    }
  };

  const handleSelectPerson = (targetRole, targetName) => {
    setSelectedEdition(null);
    navigate(`/${targetRole}/${encodeURIComponent(targetName)}`);
  };

  const advancedSearchUrl = isTranslator
    ? `/?tr=${encodeURIComponent(personName)}`
    : `/?pw=${encodeURIComponent(personName)}`;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Link to="/" className="hover:text-accent">صفحه اصلی</Link>
        <span>/</span>
        <Link
          to={isTranslator ? '/people?tab=translator' : '/people'}
          className="hover:text-accent"
        >
          {isTranslator ? 'مترجمان' : 'نمایشنامه‌نویسان'}
        </Link>
        <span>/</span>
        <span className="text-ink font-semibold">{personName}</span>
      </div>

      {/* Profile Header */}
      <div className="bg-surface rounded-xl shadow-sm border border-border p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent border border-indigo-100 mb-2">
              {isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-ink">{personName}</h2>
            {latinNames.length > 0 && (
              <p className="text-sm text-ink-muted mt-1" dir="ltr">
                {latinNames.join(', ')}
              </p>
            )}
            {!isLoading && (
              <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-ink-muted">
                <span className="px-3 py-1 bg-accent-soft text-accent rounded-lg font-semibold">
                  {distinctWorksCount} اثر متمایز
                </span>
                <span className="px-3 py-1 bg-subtle text-ink rounded-lg font-semibold">
                  {totalCount} نسخه / ترجمه ثبت‌شده
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={advancedSearchUrl}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-accent-soft text-accent hover:bg-accent-soft border border-border transition-colors"
            >
              فیلتر پیشرفته روی این آثار
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-danger-soft text-danger border border-border rounded-xl text-sm">
          خطا در بارگذاری آثار. لطفاً دوباره تلاش کنید.
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="surface-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="فیلتر در عنوان، ناشر یا مترجم…"
              aria-label="فیلتر متنی در آثار"
              className="w-full min-h-[36px] ps-9 pe-8 py-1.5 border border-border rounded-lg bg-surface text-sm text-ink placeholder:text-ink-muted focus:border-accent"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                aria-label="پاک کردن جست‌وجو"
                className="absolute top-1/2 -translate-y-1/2 end-2 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {publisherOptions.length > 1 && (
            <select
              value={filterPublisher}
              onChange={(e) => setFilterPublisher(e.target.value)}
              aria-label="فیلتر بر اساس ناشر"
              className="min-h-[36px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
            >
              <option value="">همهٔ ناشران</option>
              {publisherOptions.map((pub) => (
                <option key={pub} value={pub}>{pub}</option>
              ))}
            </select>
          )}

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="فیلتر بر اساس وضعیت انتشار"
            className="min-h-[36px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            {PUBLICATION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 border border-border rounded-lg bg-surface text-xs font-medium text-ink cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filterMonologue}
              onChange={(e) => setFilterMonologue(e.target.checked)}
              className="rounded accent-accent"
            />
            <span>مونولوگ</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setFilterText('');
                setFilterPublisher('');
                setFilterStatus('all');
                setFilterMonologue(false);
              }}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-danger bg-danger-soft hover:opacity-90 transition-opacity cursor-pointer"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border/60">
          <p className="text-xs text-ink-muted tabular-nums">
            {isLoading
              ? 'در حال بارگذاری آثار…'
              : hasActiveFilters
                ? `نمایش ${formatPersianNumber(filteredAndSortedResults.length)} از ${formatPersianNumber(results.length)} اثر`
                : `نمایش ${formatPersianNumber(results.length)} اثر`}
          </p>

          <SortControl value={sortBy} onChange={setSortBy} />
        </div>
      </div>

      {/* Results */}
      <SearchResults
        results={filteredAndSortedResults}
        loading={isLoading}
        viewMode="editions"
        onCardClick={setSelectedEdition}
        onOpenPlayFromBook={handleOpenPlayById}
        onCompareWork={(work, currentEditionId) => setCompareTarget({ work, currentEditionId })}
        onSelectPerson={handleSelectPerson}
      />

      {/* Modals */}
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
          onSubmitted={() => { setEditModalTarget(null); refreshProfile(); }}
        />
      )}

      {editTarget && (
        <EditSuggestModal
          edition={editTarget}
          user={user}
          mode={editMode}
          onClose={() => setEditTarget(null)}
          onSubmitted={() => { setEditTarget(null); refreshProfile(); }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          edition={deleteTarget}
          user={user}
          onClose={() => setDeleteTarget(null)}
          onSubmitted={() => { setDeleteTarget(null); refreshProfile(); }}
        />
      )}
    </div>
  );
}
