import React, { Suspense, lazy, useState, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import { getEditionFull } from '../../utils/editionReadActions';
import SearchResults from '../search/SearchResults';
import { LazyBookDetailModal, LazyPlayDetailModal } from '../search/detailModalLoaders';
import PublisherProfileHeader from './PublisherProfileHeader';
import PublisherInfoModal from './PublisherInfoModal';
import {
  fetchPublisherEditions,
  fetchPublisherProfile,
  filterAndSortPublisherEditions,
  type PublisherInfoFormState,
} from './publisherProfileApi';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  canonicalizePublisher,
  isValidHttpUrl,
  normalizeFarsi,
  normalizePublisherKey,
  sanitizeUrl,
} from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import type { Book, Edition, SortOption, Work } from '../../types';

const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));

export interface PublisherProfileViewProps {
  user: User | null;
  canModerate?: boolean;
}

export default function PublisherProfileView({
  user,
  canModerate = false,
}: PublisherProfileViewProps) {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const publisherName = name || '';
  const initialCanonicalName = canonicalizePublisher(publisherName) || publisherName;
  const publisherKey = normalizePublisherKey(publisherName);

  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterText, setFilterText] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [selectedBook, setSelectedBook] = useState<{ id: string; initialBook: Book | null } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ work: Work; currentEditionId: string } | null>(null);
  const [editModalTarget, setEditModalTarget] = useState<Edition | null>(null);
  const [editTarget, setEditTarget] = useState<Edition | null>(null);
  const [editMode, setEditMode] = useState<'edit' | 'suggest' | 'flag'>('edit');
  const [deleteTarget, setDeleteTarget] = useState<Edition | null>(null);

  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoForm, setInfoForm] = useState<PublisherInfoFormState>({
    description: '',
    city: '',
    founded_year: '',
    website_url: '',
  });

  const [prevPublisherName, setPrevPublisherName] = useState(publisherName);
  if (prevPublisherName !== publisherName) {
    setPrevPublisherName(publisherName);
    setSortBy('newest');
    setFilterText('');
    setFilterStatus('all');
    setSelectedEdition(null);
    setSelectedBook(null);
    setCompareTarget(null);
    setShowInfoModal(false);
  }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['publisher_editions', publisherKey || publisherName],
    queryFn: () => fetchPublisherEditions(publisherName),
    enabled: Boolean(publisherName),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const resolvedCanonicalName = data?.results?.[0]?.publisher || initialCanonicalName;
  const resolvedCanonicalNorm = normalizeFarsi(resolvedCanonicalName);

  const { data: pubProfile } = useQuery({
    queryKey: ['publisher_profile', resolvedCanonicalNorm],
    queryFn: () => fetchPublisherProfile(resolvedCanonicalName),
    enabled: Boolean(resolvedCanonicalName),
    staleTime: 60 * 1000,
  });

  const displayPublisherName = pubProfile?.publisher_name || resolvedCanonicalName;

  usePageMeta({
    title: displayPublisherName ? `${displayPublisherName} — ناشر` : 'ناشر',
    description: displayPublisherName
      ? `فهرست نمایشنامه‌ها و کتاب‌های منتشرشده توسط ${displayPublisherName} در بانک اطلاعات نمایشنامه‌های فارسی.`
      : undefined,
  });

  const saveInfoMutation = useMutation({
    mutationFn: async (form: PublisherInfoFormState) => {
      if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست.');
      const web = form.website_url.trim();
      if (web && !isValidHttpUrl(web)) {
        throw new Error('لینک وب‌سایت باید با http:// یا https:// شروع شود.');
      }
      const canonicalToSave = canonicalizePublisher(displayPublisherName) || displayPublisherName;
      const { error: upsertErr } = await supabase.from('publisher_profiles').upsert(
        {
          publisher_name: canonicalToSave,
          publisher_name_norm: normalizeFarsi(canonicalToSave),
          description: normalizeFarsi(form.description) || null,
          city: normalizeFarsi(form.city) || null,
          founded_year: normalizeFarsi(form.founded_year) || null,
          website_url: web || null,
          updated_at: new Date().toISOString(),
          updated_by: user?.id || null,
        },
        { onConflict: 'publisher_name_norm' }
      );
      if (upsertErr) throw upsertErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['publisher_profile', resolvedCanonicalNorm] });
      queryClient.invalidateQueries({ queryKey: ['publishers_directory'] });
      toast.success('اطلاعات ناشر با موفقیت ذخیره شد.');
      setShowInfoModal(false);
    },
    onError: (err: unknown) => {
      toast.error(`خطا در ذخیرهٔ اطلاعات ناشر: ${extractErrorMessage(err, 'خطای ناشناخته')}`);
    },
  });

  const openInfoModal = () => {
    setInfoForm({
      description: pubProfile?.description || '',
      city: pubProfile?.city || '',
      founded_year: pubProfile?.founded_year || '',
      website_url: pubProfile?.website_url || '',
    });
    setShowInfoModal(true);
  };

  const results = useMemo(() => data?.results || [], [data]);
  const totalCount = data?.totalCount || 0;
  const distinctBooksCount = useMemo(
    () => new Set(results.map((r) => r.book_id).filter(Boolean)).size,
    [results]
  );

  const hasActiveFilters = Boolean(filterText.trim() || filterStatus !== 'all');
  const resetLocalFilters = () => {
    setFilterText('');
    setFilterStatus('all');
  };

  const filteredAndSortedResults = useMemo(
    () => filterAndSortPublisherEditions(results, filterText, filterStatus, sortBy),
    [results, filterText, filterStatus, sortBy]
  );

  const safeWebsiteUrl = pubProfile?.website_url ? sanitizeUrl(pubProfile.website_url) : 'about:blank';
  const hasInfoContent = Boolean(
    pubProfile?.description || pubProfile?.city || pubProfile?.founded_year || safeWebsiteUrl !== 'about:blank'
  );

  const refreshProfile = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
    queryClient.invalidateQueries({ queryKey: ['publisher_editions', publisherKey || publisherName] });
  };

  const handleOpenPlayById = async (editionId: string) => {
    try {
      const fullEdition = await getEditionFull(editionId);
      if (fullEdition) {
        setSelectedEdition(fullEdition);
      } else {
        toast.error('اطلاعات نمایشنامه یافت نشد.');
      }
    } catch (err) {
      console.error('Error loading edition from publisher profile:', err);
      toast.error('خطا در بارگذاری نمایشنامه.');
    }
  };

  const handleSelectPerson = (_targetRole: string, targetName: string) => {
    setSelectedEdition(null);
    navigate(`/person/${encodeURIComponent(targetName)}`);
  };

  const advancedSearchUrl = `/works?q=${encodeURIComponent(displayPublisherName)}&scope=publisher`;

  return (
    <main className="space-y-6" dir="rtl">
      <PublisherProfileHeader
        publisherName={publisherName}
        displayPublisherName={displayPublisherName}
        pubProfile={pubProfile}
        safeWebsiteUrl={safeWebsiteUrl}
        hasInfoContent={hasInfoContent}
        canModerate={canModerate}
        isLoading={isLoading}
        error={error}
        totalCount={totalCount}
        distinctBooksCount={distinctBooksCount}
        filteredCount={filteredAndSortedResults.length}
        resultsCount={results.length}
        advancedSearchUrl={advancedSearchUrl}
        filterText={filterText}
        setFilterText={setFilterText}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        sortBy={sortBy}
        setSortBy={setSortBy}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetLocalFilters}
        onOpenInfoModal={openInfoModal}
        onRefetch={() => void refetch()}
      />

      <SearchResults
        results={filteredAndSortedResults}
        loading={isLoading}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetLocalFilters}
        viewMode="editions"
        onCardClick={(item) => setSelectedEdition(item as Edition)}
        onOpenPlayFromBook={handleOpenPlayById}
        onCompareWork={(work, currentEditionId) => setCompareTarget({ work, currentEditionId })}
        onSelectPerson={handleSelectPerson}
      />

      {showInfoModal && (
        <PublisherInfoModal
          publisherName={publisherName}
          hasInfoContent={hasInfoContent}
          infoForm={infoForm}
          setInfoForm={setInfoForm}
          isPending={saveInfoMutation.isPending}
          onClose={() => setShowInfoModal(false)}
          onSubmit={() => saveInfoMutation.mutate(infoForm)}
        />
      )}

      <Suspense fallback={null}>
        {selectedEdition && (
          <LazyPlayDetailModal
            edition={selectedEdition}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedEdition(null)}
            onEdit={async (ed) => {
              try {
                const full = await getEditionFull(ed.id);
                setEditModalTarget(full || ed);
              } catch {
                setEditModalTarget(ed);
              }
            }}
            onSuggest={(ed) => { setEditTarget(ed); setEditMode('suggest'); }}
            onFlag={(ed) => { setEditTarget(ed); setEditMode('flag'); }}
            onDelete={(ed) => setDeleteTarget(ed)}
            onSwitchEdition={(ed) => setSelectedEdition(ed)}
            onSelectPerson={handleSelectPerson}
            onSelectBook={(bookId) => {
              setSelectedEdition(null);
              setSelectedBook({ id: bookId, initialBook: null });
            }}
            onProductionAdded={async () => {
              refreshProfile();
              if (selectedEdition?.id) {
                const refreshed = await getEditionFull(selectedEdition.id);
                if (refreshed) setSelectedEdition(refreshed);
              }
            }}
            onProductionChanged={async () => {
              refreshProfile();
              if (selectedEdition?.id) {
                const refreshed = await getEditionFull(selectedEdition.id);
                if (refreshed) setSelectedEdition(refreshed);
              }
            }}
          />
        )}

        {selectedBook && (
          <LazyBookDetailModal
            bookId={selectedBook.id}
            initialBook={selectedBook.initialBook}
            user={user}
            canModerate={canModerate}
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
            canModerate={canModerate}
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
      </Suspense>
    </main>
  );
}
