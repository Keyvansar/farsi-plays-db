import React, { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ExternalLink,
  EyeOff,
  Link2,
  ListChecks,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { defaultFilters, fetchSearchResults } from '../../hooks/useSearch';
import { fetchProductions } from '../../hooks/useSearchProductions';
import { useLibraryEntryMap } from '../../hooks/useUserAccount';
import {
  addCuratedListItem,
  buildCatalogUrlFromListFilters,
  buildSearchQueryFromListParams,
  deleteCuratedList,
  fetchCuratedListDetail,
  getCuratedListCategoryLabel,
  removeCuratedListItem,
  summarizeListFilterParams,
  swapCuratedListItemPositions,
  updateCuratedListItemNote,
  type CuratedList,
  type CuratedListItem,
} from '../../utils/curatedLists';
import { formatPersianNumber } from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import { getEditionFull } from '../submit/submitActions';
import PlayCard from '../search/PlayCard';
import ProductionCard from '../search/ProductionCard';
import Pagination from '../search/Pagination';
import CuratedListEditorModal from './CuratedListEditorModal';
import type { Edition, Work } from '../../types';

const PlayDetailModal = lazy(() => import('../search/PlayDetailModal'));
const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));

interface CuratedListDetailViewProps {
  user: SupabaseUser | null;
  canModerate: boolean;
}

const PAGE_SIZE = 20;

export default function CuratedListDetailView({ user, canModerate }: CuratedListDetailViewProps) {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);

  // Interactive modals for plays inside the list
  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ work: Work; currentEditionId: string } | null>(null);
  const [editModalTarget, setEditModalTarget] = useState<Edition | null>(null);
  const [suggestTarget, setSuggestTarget] = useState<Edition | null>(null);
  const [suggestMode, setSuggestMode] = useState<'suggest' | 'flag'>('suggest');
  const [suggestInitialField, setSuggestInitialField] = useState('');
  const [deletePlayTarget, setDeletePlayTarget] = useState<Edition | null>(null);
  const [libraryTarget, setLibraryTarget] = useState<Edition | null>(null);

  // Moderator list management states
  const [listEditorOpen, setListEditorOpen] = useState(false);
  const [deletingList, setDeletingList] = useState(false);
  const [addSearchTerm, setAddSearchTerm] = useState('');
  const debouncedAddSearch = useDebouncedValue(addSearchTerm, 300);
  const [addingEditionId, setAddingEditionId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const {
    entryMap: libraryEntryMap,
    lists: libraryLists,
    tags: libraryTags,
    preferences: libraryPreferences,
  } = useLibraryEntryMap(user?.id);

  const detailQuery = useQuery({
    queryKey: ['curated_list_detail', slug],
    queryFn: () => fetchCuratedListDetail(slug),
    enabled: Boolean(slug),
    staleTime: 60 * 1000,
  });

  const list = detailQuery.data?.list || null;
  const editorialItems = useMemo(() => detailQuery.data?.items || [], [detailQuery.data?.items]);
  const isDynamic = list?.list_type === 'dynamic';

  usePageMeta({
    title: list ? list.title : 'فهرست موضوعی',
    description: list?.subtitle || list?.description || undefined,
  });

  // Dynamic list query (live catalog results)
  const dynamicParams = useMemo(
    () => (list && isDynamic ? buildSearchQueryFromListParams(list.filter_params) : null),
    [list, isDynamic]
  );

  const dynamicQuery = useQuery({
    queryKey: ['curated_list_dynamic_items', list?.slug, page, dynamicParams],
    queryFn: async () => {
      if (!dynamicParams) return { results: [] as Edition[], totalCount: 0 };
      if (dynamicParams.viewMode === 'productions') {
        return fetchProductions({
          searchTerm: dynamicParams.searchTerm,
          filters: dynamicParams.filters,
          page,
          pageSize: PAGE_SIZE,
          sortBy: dynamicParams.sortBy,
        });
      }
      return fetchSearchResults({
        searchTerm: dynamicParams.searchTerm,
        searchScope: dynamicParams.searchScope,
        filters: dynamicParams.filters,
        page,
        pageSize: PAGE_SIZE,
        sortBy: dynamicParams.sortBy,
        groupByWork: dynamicParams.groupByWork,
      });
    },
    enabled: Boolean(list && isDynamic && dynamicParams),
    staleTime: 30 * 1000,
  });

  // Editorial moderator quick-add search query
  const canEditEditorialItems = Boolean(
    canModerate && list && !isDynamic && !list.is_fallback
  );
  const existingEditionIds = useMemo(
    () => new Set(editorialItems.map((it) => it.edition_id)),
    [editorialItems]
  );

  const addCandidatesQuery = useQuery({
    queryKey: ['curated_list_add_candidates', debouncedAddSearch],
    queryFn: () =>
      fetchSearchResults({
        searchTerm: debouncedAddSearch.trim(),
        searchScope: 'title',
        filters: defaultFilters,
        page: 1,
        pageSize: 8,
        sortBy: 'newest',
        groupByWork: false,
      }),
    enabled: canEditEditorialItems && debouncedAddSearch.trim().length >= 2,
    staleTime: 30 * 1000,
  });

  const filterSummary = useMemo(
    () => (list && isDynamic ? summarizeListFilterParams(list.filter_params) : []),
    [list, isDynamic]
  );

  const catalogExploreUrl = useMemo(
    () => (list && isDynamic ? buildCatalogUrlFromListFilters(list.filter_params) : '/works'),
    [list, isDynamic]
  );

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success('نشانی فهرست کپی شد.');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('امکان کپی خودکار نشانی نبود.');
    }
  };

  const handleOpenEdition = async (edition: Edition) => {
    setSelectedEdition(edition);
    const full = await getEditionFull(edition.id);
    if (full) setSelectedEdition(full);
  };

  const handleOpenEditionId = async (editionId: string) => {
    const full = await getEditionFull(editionId);
    if (full) setSelectedEdition(full);
  };

  const handleDataMutated = () => {
    void queryClient.invalidateQueries({ queryKey: ['curated_list_detail', slug] });
    void queryClient.invalidateQueries({ queryKey: ['curated_list_dynamic_items', list?.slug] });
    void queryClient.invalidateQueries({ queryKey: ['curated_lists'] });
  };

  const handleListEdited = (saved: CuratedList) => {
    setListEditorOpen(false);
    void queryClient.invalidateQueries({ queryKey: ['curated_lists'] });
    void queryClient.invalidateQueries({ queryKey: ['curated_list_detail', slug] });
    if (saved.slug !== slug) {
      navigate(`/lists/${saved.slug}`, { replace: true });
    }
  };

  const handleDeleteList = async () => {
    if (!list || list.is_fallback) return;
    setDeletingList(true);
    try {
      await deleteCuratedList(list.id);
      toast.success('فهرست حذف شد.');
      void queryClient.invalidateQueries({ queryKey: ['curated_lists'] });
      navigate('/lists');
    } catch {
      toast.error('حذف فهرست با خطا مواجه شد.');
    } finally {
      setDeletingList(false);
    }
  };

  const handleAddEditorialItem = async (edition: Edition) => {
    if (!list || list.is_fallback) return;
    setAddingEditionId(edition.id);
    try {
      const nextPos =
        editorialItems.length > 0
          ? Math.max(...editorialItems.map((it) => it.position)) + 1
          : 1;
      await addCuratedListItem({
        listId: list.id,
        editionId: edition.id,
        position: nextPos,
        userId: user?.id,
      });
      toast.success(`«${edition.title_fa}» به فهرست اضافه شد.`);
      setAddSearchTerm('');
      handleDataMutated();
    } catch {
      toast.error('افزودن اثر به فهرست با خطا مواجه شد.');
    } finally {
      setAddingEditionId(null);
    }
  };

  const handleRemoveEditorialItem = async (item: CuratedListItem) => {
    try {
      await removeCuratedListItem(item.id);
      toast.success('اثر از فهرست حذف شد.');
      handleDataMutated();
    } catch {
      toast.error('حذف اثر از فهرست با خطا مواجه شد.');
    }
  };

  const handleMoveEditorialItem = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= editorialItems.length) return;
    const current = editorialItems[index];
    const neighbor = editorialItems[targetIdx];
    try {
      await swapCuratedListItemPositions(
        { id: current.id, position: current.position },
        { id: neighbor.id, position: neighbor.position }
      );
      handleDataMutated();
    } catch {
      toast.error('تغییر ترتیب آثار با خطا مواجه شد.');
    }
  };

  const handleSaveNote = async (itemId: string) => {
    setSavingNote(true);
    try {
      await updateCuratedListItemNote(itemId, noteDraft);
      setEditingNoteId(null);
      setNoteDraft('');
      toast.success('یادداشت ویراستار ذخیره شد.');
      handleDataMutated();
    } catch {
      toast.error('ذخیرهٔ یادداشت با خطا مواجه شد.');
    } finally {
      setSavingNote(false);
    }
  };

  if (detailQuery.isPending) {
    return (
      <main className="max-w-4xl mx-auto py-8 space-y-4" dir="rtl" aria-busy="true">
        <div className="h-4 w-32 bg-subtle rounded animate-pulse" />
        <div className="h-9 w-2/3 bg-subtle rounded animate-pulse" />
        <div className="h-24 w-full bg-subtle rounded-2xl animate-pulse" />
      </main>
    );
  }

  if (detailQuery.isError || !list) {
    return (
      <main className="max-w-lg mx-auto py-16 text-center space-y-4" dir="rtl">
        <h1 className="text-2xl font-bold text-ink">فهرست موردنظر یافت نشد</h1>
        <p className="text-sm text-ink-muted">
          ممکن است این فهرست هنوز منتشر نشده باشد یا نشانی آن تغییر کرده باشد.
        </p>
        <Link
          to="/lists"
          className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2.5 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover transition-colors"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>بازگشت به فهرست‌ها</span>
        </Link>
      </main>
    );
  }

  const dynamicResults = dynamicQuery.data?.results || [];
  const dynamicTotal = dynamicQuery.data?.totalCount || 0;
  const dynamicTotalPages = Math.max(1, Math.ceil(dynamicTotal / PAGE_SIZE));
  const displayCount = isDynamic ? dynamicTotal : editorialItems.length;

  return (
    <main className="max-w-4xl mx-auto space-y-6 pb-12" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه" className="flex items-center gap-2 text-xs text-ink-muted">
        <Link
          to="/lists"
          className="inline-flex items-center gap-1 hover:text-accent font-medium transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>همهٔ فهرست‌ها</span>
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink-muted truncate">{list.title}</span>
      </nav>

      {/* Header card */}
      <header className="p-5 sm:p-6 rounded-2xl border border-border bg-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="text-accent">{getCuratedListCategoryLabel(list.category)}</span>
            <span className="text-ink-muted" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-ink-muted">
              {isDynamic ? (
                <>
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>فهرست پویا</span>
                </>
              ) : (
                <>
                  <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>فهرست ویراستاری‌شده</span>
                </>
              )}
            </span>
            {!list.is_published && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-soft text-warning text-[11px]">
                <EyeOff className="w-3 h-3" aria-hidden="true" />
                <span>پیش‌نویس</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-surface hover:border-border-strong text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'کپی شد' : 'کپی لینک'}</span>
            </button>

            {canModerate && !list.is_fallback && (
              <>
                <button
                  type="button"
                  onClick={() => setListEditorOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-surface hover:border-border-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ویرایش</span>
                </button>
                <button
                  type="button"
                  disabled={deletingList}
                  onClick={() => void handleDeleteList()}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-danger/30 bg-danger-soft/40 hover:bg-danger-soft text-xs font-medium text-danger transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>حذف</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink leading-snug">
            {list.title}
          </h1>
          {list.subtitle && (
            <p className="text-sm font-medium text-ink-muted">{list.subtitle}</p>
          )}
          {list.description && (
            <p className="text-xs sm:text-sm text-ink-muted leading-7 pt-1">
              {list.description}
            </p>
          )}
        </div>

        {filterSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {filterSummary.map((criterion) => (
              <span
                key={criterion}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-subtle text-xs font-medium text-ink-muted"
              >
                {criterion}
              </span>
            ))}
          </div>
        )}

        <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-ink-muted">
            {isDynamic && dynamicQuery.isPending
              ? 'در حال دریافت آثار…'
              : `${formatPersianNumber(displayCount)} اثر در این فهرست`}
          </span>

          {isDynamic && (
            <Link
              to={catalogExploreUrl}
              className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
            >
              <span>مشاهده و فیلتر بیشتر در کاتالوگ</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>

      {/* Moderator inline add-play panel for editorial lists */}
      {canEditEditorialItems && (
        <section
          aria-label="افزودن اثر به فهرست ویراستاری‌شده"
          className="p-4 rounded-2xl border border-dashed border-accent/40 bg-accent-soft/25 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Plus className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>افزودن نمایشنامه به این فهرست</span>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={addSearchTerm}
              onChange={(e) => setAddSearchTerm(e.target.value)}
              placeholder="عنوان نمایشنامه را بنویسید (حداقل ۲ حرف)…"
              className="w-full min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          {debouncedAddSearch.trim().length >= 2 && (
            <div className="editorial-drawer-enter rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
              {addCandidatesQuery.isPending ? (
                <p className="p-3 text-xs text-ink-muted">در حال جست‌وجو…</p>
              ) : (addCandidatesQuery.data?.results || []).length === 0 ? (
                <p className="p-3 text-xs text-ink-muted">اثری با این عنوان یافت نشد.</p>
              ) : (
                (addCandidatesQuery.data?.results || []).map((ed) => {
                  const alreadyInList = existingEditionIds.has(ed.id);
                  const playwrightLabel = joinNamesFromArray(ed.works?.playwright_fa || []);
                  return (
                    <div
                      key={ed.id}
                      className="p-2.5 sm:px-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-ink truncate">
                          {ed.title_fa}
                        </p>
                        <p className="text-[11px] text-ink-muted truncate">
                          {[playwrightLabel, ed.publisher].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyInList || addingEditionId === ed.id}
                        onClick={() => void handleAddEditorialItem(ed)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {alreadyInList ? 'موجود در فهرست' : addingEditionId === ed.id ? '…' : 'افزودن'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>
      )}

      {/* Results list: Dynamic OR Editorial */}
      {isDynamic ? (
        dynamicQuery.isPending ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl border border-border bg-surface animate-pulse" />
            ))}
          </div>
        ) : dynamicQuery.isError ? (
          <div className="p-8 rounded-2xl border border-border bg-surface text-center space-y-3">
            <p className="text-sm text-ink-muted">دریافت آثار این فهرست با خطا مواجه شد.</p>
            <button
              type="button"
              onClick={() => void dynamicQuery.refetch()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
            >
              تلاش مجدد
            </button>
          </div>
        ) : dynamicResults.length === 0 ? (
          <div className="p-10 rounded-2xl border border-border bg-surface text-center space-y-2.5">
            <p className="text-sm font-semibold text-ink">
              هنوز اثری با این معیارها در پایگاه ثبت نشده است.
            </p>
            <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
              با تکمیل اطلاعات ناقص نمایشنامه‌ها (مثل سال نگارش یا تعداد بازیگران)، آثار مرتبط به‌طور خودکار در این فهرست نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <>
            <div
              key={`${list.slug}:p${page}:${dynamicResults[0]?.id ?? 'empty'}`}
              className={
                dynamicQuery.isFetching && !dynamicQuery.isPending
                  ? 'space-y-3 opacity-60 transition-opacity duration-150'
                  : 'catalog-list-stage space-y-3 transition-opacity duration-150'
              }
              aria-busy={dynamicQuery.isFetching && !dynamicQuery.isPending ? 'true' : undefined}
            >
              {dynamicResults.map((ed) =>
                dynamicParams?.viewMode === 'productions' ? (
                  <ProductionCard
                    key={ed.id}
                    edition={ed}
                    onClick={handleOpenEdition}
                    canEdit={canModerate}
                    onEdit={canModerate ? (target) => setEditModalTarget(target) : undefined}
                  />
                ) : (
                  <PlayCard
                    key={ed.id}
                    edition={ed}
                    groupByWork={dynamicParams?.groupByWork ?? true}
                    onClick={handleOpenEdition}
                    onOpenEditionId={handleOpenEditionId}
                    onCompareWork={(work, currentEditionId) =>
                      setCompareTarget({ work, currentEditionId })
                    }
                    libraryEntry={user?.id ? libraryEntryMap.get(ed.id) || null : null}
                    onOpenLibrary={user?.id ? (target) => setLibraryTarget(target) : undefined}
                  />
                )
              )}
            </div>

            <Pagination
              page={page}
              totalPages={dynamicTotalPages}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )
      ) : editorialItems.length === 0 ? (
        <div className="p-10 rounded-2xl border border-border bg-surface text-center space-y-2">
          <p className="text-sm font-semibold text-ink">هنوز نمایشنامه‌ای به این فهرست اضافه نشده است.</p>
          {canEditEditorialItems && (
            <p className="text-xs text-ink-muted">
              از کادر جست‌وجوی بالا برای افزودن آثار و ثبت یادداشت ویراستار استفاده کنید.
            </p>
          )}
        </div>
      ) : (
        <ol key={list.slug} className="catalog-list-stage space-y-4">
          {editorialItems.map((item, idx) => (
            <li key={item.id} className="catalog-stagger-item space-y-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-ink-muted tabular-nums">
                  {formatPersianNumber(idx + 1)}.
                </span>

                {canEditEditorialItems && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveEditorialItem(idx, -1)}
                      aria-label="جابه‌جایی به بالا"
                      className="p-1.5 rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === editorialItems.length - 1}
                      onClick={() => void handleMoveEditorialItem(idx, 1)}
                      aria-label="جابه‌جایی به پایین"
                      className="p-1.5 rounded-lg border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(item.id);
                        setNoteDraft(item.curator_note || '');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-border bg-surface text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
                    >
                      {item.curator_note ? 'ویرایش یادداشت' : 'افزودن یادداشت'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveEditorialItem(item)}
                      aria-label="حذف از فهرست"
                      className="p-1.5 rounded-lg border border-danger/30 bg-surface text-danger hover:bg-danger-soft cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <PlayCard
                edition={item.edition}
                groupByWork={false}
                onClick={handleOpenEdition}
                onOpenEditionId={handleOpenEditionId}
                onCompareWork={(work, currentEditionId) =>
                  setCompareTarget({ work, currentEditionId })
                }
                libraryEntry={user?.id ? libraryEntryMap.get(item.edition.id) || null : null}
                onOpenLibrary={user?.id ? (target) => setLibraryTarget(target) : undefined}
              />

              {editingNoteId === item.id ? (
                <div className="editorial-drawer-enter p-3 rounded-xl border border-accent/35 bg-surface space-y-2">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="یادداشت کوتاه ویراستار دربارهٔ جایگاه این اثر در فهرست…"
                    className="w-full px-3 py-2 rounded-lg border border-border-strong bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteDraft('');
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      disabled={savingNote}
                      onClick={() => void handleSaveNote(item.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover cursor-pointer disabled:opacity-50"
                    >
                      {savingNote ? 'در حال ذخیره…' : 'ذخیرهٔ یادداشت'}
                    </button>
                  </div>
                </div>
              ) : (
                item.curator_note && (
                  <blockquote className="px-4 py-2.5 rounded-xl bg-subtle/60 border-s-2 border-accent/60 text-xs sm:text-sm text-ink-muted leading-relaxed">
                    <span className="font-semibold text-ink">یادداشت ویراستار: </span>
                    {item.curator_note}
                  </blockquote>
                )
              )}
            </li>
          ))}
        </ol>
      )}

      {/* Play detail & action modals */}
      <Suspense fallback={null}>
        {selectedEdition && (
          <PlayDetailModal
            edition={selectedEdition}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedEdition(null)}
            onEdit={(ed) => setEditModalTarget(ed)}
            onSuggest={(ed, fieldKey) => {
              setSuggestTarget(ed);
              setSuggestInitialField(fieldKey || '');
              setSuggestMode('suggest');
            }}
            onFlag={(ed) => {
              setSuggestTarget(ed);
              setSuggestInitialField('');
              setSuggestMode('flag');
            }}
            onDelete={(ed) => setDeletePlayTarget(ed)}
            onSwitchEdition={(ed) => setSelectedEdition(ed)}
            onProductionAdded={async (editionId?: string) => {
              handleDataMutated();
              if (!editionId) return;
              const refreshed = await getEditionFull(editionId);
              if (refreshed) setSelectedEdition(refreshed);
            }}
            onSelectPerson={(name) => {
              setSelectedEdition(null);
              navigate(`/person/${encodeURIComponent(name)}`);
            }}
            onSelectBook={(bookId) => {
              setSelectedEdition(null);
              navigate(`/book/${bookId}`);
            }}
            libraryEntry={user?.id ? libraryEntryMap.get(selectedEdition.id) || null : null}
            onOpenLibrary={user?.id ? (target) => setLibraryTarget(target) : undefined}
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
            canModerate={canModerate}
            onClose={() => setEditModalTarget(null)}
            onSubmitted={() => {
              setEditModalTarget(null);
              handleDataMutated();
            }}
          />
        )}

        {suggestTarget && (
          <EditSuggestModal
            edition={suggestTarget}
            user={user}
            mode={suggestMode}
            initialField={suggestMode === 'suggest' ? suggestInitialField : ''}
            onClose={() => {
              setSuggestTarget(null);
              setSuggestInitialField('');
            }}
            onSubmitted={() => {
              setSuggestTarget(null);
              setSuggestInitialField('');
              handleDataMutated();
            }}
          />
        )}

        {deletePlayTarget && (
          <DeleteConfirmModal
            edition={deletePlayTarget}
            user={user}
            onClose={() => setDeletePlayTarget(null)}
            onSubmitted={() => {
              setDeletePlayTarget(null);
              setSelectedEdition(null);
              handleDataMutated();
            }}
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
            onSaved={() => {
              setLibraryTarget(null);
              void queryClient.invalidateQueries({ queryKey: ['user_library_map', user.id] });
            }}
          />
        )}
      </Suspense>

      {listEditorOpen && (
        <CuratedListEditorModal
          existingList={list}
          userId={user?.id}
          onClose={() => setListEditorOpen(false)}
          onSaved={handleListEdited}
        />
      )}
    </main>
  );
}
