import React, { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { usePageMeta } from '../../hooks/usePageMeta';
import { fetchSearchResults } from '../../hooks/useSearch';
import { fetchProductions } from '../../hooks/useSearchProductions';
import { useLibraryEntryMap } from '../../hooks/useUserAccount';
import {
  buildCatalogUrlFromListFilters,
  buildSearchQueryFromListParams,
  deleteCuratedList,
  fetchCuratedListDetail,
  summarizeListFilterParams,
  type CuratedList,
} from '../../utils/curatedLists';
import { getEditionFull } from '../../utils/editionReadActions';
import PlayCard from '../search/PlayCard';
import ProductionCard from '../search/ProductionCard';
import Pagination from '../search/Pagination';
import CuratedListEditorModal from './CuratedListEditorModal';
import CuratedListHeader from './CuratedListHeader';
import CuratedListEditorialSection from './CuratedListEditorialSection';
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

  const canEditEditorialItems = Boolean(
    canModerate && list && !isDynamic && !list.is_fallback
  );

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
        <h1 className="text-2xl font-bold text-ink">فهرست مورد نظر یافت نشد</h1>
        <p className="text-sm text-ink-muted">
          ممکن است این فهرست هنوز منتشر نشده باشد یا نشانی آن تغییر کرده باشد.
        </p>
        <Link
          to="/lists"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[42px] px-5 py-2.5 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover transition-colors"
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
      <CuratedListHeader
        list={list}
        isDynamic={isDynamic}
        isDynamicPending={dynamicQuery.isPending}
        displayCount={displayCount}
        filterSummary={filterSummary}
        catalogExploreUrl={catalogExploreUrl}
        copiedLink={copiedLink}
        canModerate={canModerate}
        deletingList={deletingList}
        onCopyLink={() => void handleCopyLink()}
        onEditList={() => setListEditorOpen(true)}
        onDeleteList={() => void handleDeleteList()}
      />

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
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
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
      ) : (
        <CuratedListEditorialSection
          list={list}
          editorialItems={editorialItems}
          canEditEditorialItems={canEditEditorialItems}
          userId={user?.id}
          libraryEntryMap={libraryEntryMap}
          onOpenEdition={handleOpenEdition}
          onOpenEditionId={handleOpenEditionId}
          onCompareWork={(work, currentEditionId) =>
            setCompareTarget({ work, currentEditionId })
          }
          onOpenLibrary={user?.id ? (target) => setLibraryTarget(target) : undefined}
          onDataMutated={handleDataMutated}
        />
      )}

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
