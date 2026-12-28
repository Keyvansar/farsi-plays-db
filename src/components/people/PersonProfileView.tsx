import { useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { Feather, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { usePageMeta } from '../../hooks/usePageMeta';
import { getEditionFull } from '../../utils/editionReadActions';
import Pagination from '../search/Pagination';
import SearchResults from '../search/SearchResults';
import DirectorDeskIcon from '../ui/DirectorDeskIcon';
import DirectedProductionCard from './DirectedProductionCard';
import PersonProfileHeader from './PersonProfileHeader';
import PersonRoleTabs from './PersonRoleTabs';
import PersonWorksFilterBar from './PersonWorksFilterBar';
import PersonProfileModals from './PersonProfileModals';
import { usePersonProfileData, type ProfileRoleTab } from './usePersonProfileData';
import { getPersonProfilePath } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { matchesFarsiSearch } from '../../utils/textUtils';
import type { Book, Edition, SortOption, Work } from '../../types';

const PAGE_SIZE = 50;

export interface PersonProfileViewProps {
  /**
   * Optional initial role context (e.g. from legacy /playwright/:name, /translator/:name,
   * or /director/:name routes). Defaults to 'all' on canonical /person/:name pages.
   */
  initialRole?: ProfileRoleTab;
  user: User | null;
  canModerate?: boolean;
}

export default function PersonProfileView({
  initialRole = 'all',
  user,
  canModerate = false,
}: PersonProfileViewProps) {
  const resolvedInitialRole: ProfileRoleTab = initialRole;
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();

  const personName = name || '';

  const [selectedRoleTab, setSelectedRoleTab] = useState<ProfileRoleTab>(resolvedInitialRole);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterText, setFilterText] = useState('');
  const [filterPublisher, setFilterPublisher] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMonologue, setFilterMonologue] = useState(false);
  const [editionsPage, setEditionsPage] = useState(1);
  const [directedPage, setDirectedPage] = useState(1);

  const debouncedFilterText = useDebouncedValue(filterText, 200);

  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [selectedBook, setSelectedBook] = useState<{ id: string; initialBook: Book | null } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ work: Work; currentEditionId: string } | null>(null);
  const [editModalTarget, setEditModalTarget] = useState<Edition | null>(null);
  const [editTarget, setEditTarget] = useState<Edition | null>(null);
  const [editMode, setEditMode] = useState<'edit' | 'suggest' | 'flag'>('edit');
  const [deleteTarget, setDeleteTarget] = useState<Edition | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [libraryTarget, setLibraryTarget] = useState<Edition | null>(null);

  const [profileEditMode, setProfileEditMode] = useState<'direct' | 'suggest' | null>(null);
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [showLinkWorkModal, setShowLinkWorkModal] = useState(false);

  const profileKey = `${resolvedInitialRole}:${personName}`;
  const [prevProfileKey, setPrevProfileKey] = useState(profileKey);
  if (prevProfileKey !== profileKey) {
    setPrevProfileKey(profileKey);
    setSelectedRoleTab(resolvedInitialRole);
    setSortBy('newest');
    setFilterText('');
    setFilterPublisher('');
    setFilterStatus('all');
    setFilterMonologue(false);
    setEditionsPage(1);
    setDirectedPage(1);
    setSelectedEdition(null);
    setSelectedBook(null);
    setCompareTarget(null);
    setProfileEditMode(null);
    setShowMergeModal(false);
    setShowLinkWorkModal(false);
  }

  const filterResetKey = `${profileKey}|${selectedRoleTab}|${debouncedFilterText}|${filterPublisher}|${filterStatus}|${filterMonologue}|${sortBy}`;
  const [prevFilterResetKey, setPrevFilterResetKey] = useState(filterResetKey);
  if (prevFilterResetKey !== filterResetKey) {
    setPrevFilterResetKey(filterResetKey);
    setEditionsPage(1);
    setDirectedPage(1);
  }

  const profile = usePersonProfileData({
    personName,
    resolvedInitialRole,
    selectedRoleTab,
    sortBy,
    userId: user?.id,
    canModerate,
  });

  usePageMeta({
    title: personName ? `${personName} — ${profile.activeRolesLabel}` : undefined,
    description: personName
      ? `فهرست نمایشنامه‌ها، ترجمه‌ها و اجراهای ${personName} (${profile.activeRolesLabel}) در بانک اطلاعات نمایشنامه‌های فارسی.`
      : undefined,
  });

  const publisherOptions = useMemo(() => {
    const set = new Set<string>();
    for (const ed of profile.activeEditions) {
      if (ed.publisher) set.add(ed.publisher);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'fa'));
  }, [profile.activeEditions]);

  const hasActiveFilters = Boolean(
    filterText.trim() || filterPublisher || filterStatus !== 'all' || filterMonologue
  );

  const resetLocalFilters = () => {
    setFilterText('');
    setFilterPublisher('');
    setFilterStatus('all');
    setFilterMonologue(false);
  };

  const filteredEditions = useMemo(() => {
    const q = debouncedFilterText.trim();
    return profile.activeEditions.filter((ed) => {
      if (filterPublisher && ed.publisher !== filterPublisher) return false;
      if (filterStatus !== 'all' && ed.publication_status !== filterStatus) return false;
      if (filterMonologue && ed.cast_total !== 1) return false;
      if (q) {
        const hay = [
          ed.title_fa,
          ed.publisher,
          ed.collection_title,
          ...(ed.translator_fa || []),
          ...(ed.works?.playwright_fa || []),
          ed.works?.original_title,
          ed.works?.title_en,
        ]
          .filter(Boolean)
          .join(' ');
        if (!matchesFarsiSearch(hay, q)) return false;
      }
      return true;
    });
  }, [profile.activeEditions, debouncedFilterText, filterPublisher, filterStatus, filterMonologue]);

  const filteredDirectedProductions = useMemo(() => {
    const q = debouncedFilterText.trim();
    if (!q) return profile.directedProductions;
    return profile.directedProductions.filter((prod) => {
      const hay = [
        prod.title_fa,
        prod.original_title,
        ...(prod.playwright_fa || []),
        ...(prod.translator_fa || []),
        ...(prod.director_fa || []),
        prod.venue,
        prod.city,
        prod.theater_group,
        prod.festival,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesFarsiSearch(hay, q);
    });
  }, [profile.directedProductions, debouncedFilterText]);

  const editionsTotalPages = Math.max(1, Math.ceil(filteredEditions.length / PAGE_SIZE));
  const safeEditionsPage = Math.min(editionsPage, editionsTotalPages);
  const paginatedEditions = useMemo(
    () =>
      filteredEditions.slice(
        (safeEditionsPage - 1) * PAGE_SIZE,
        safeEditionsPage * PAGE_SIZE
      ),
    [filteredEditions, safeEditionsPage]
  );

  const directedTotalPages = Math.max(
    1,
    Math.ceil(filteredDirectedProductions.length / PAGE_SIZE)
  );
  const safeDirectedPage = Math.min(directedPage, directedTotalPages);
  const paginatedDirectedProductions = useMemo(
    () =>
      filteredDirectedProductions.slice(
        (safeDirectedPage - 1) * PAGE_SIZE,
        safeDirectedPage * PAGE_SIZE
      ),
    [filteredDirectedProductions, safeDirectedPage]
  );

  const handleOpenPlayById = async (editionId: string) => {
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

  const handleSelectPerson = (_targetRole: string, targetName: string) => {
    setSelectedEdition(null);
    navigate(getPersonProfilePath(targetName));
  };

  return (
    <main className="space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">
              صفحه اصلی
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/people" className="hover:text-accent transition-colors">
              پدیدآورندگان و هنرمندان
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold">
            <bdi>{profile.canonicalPersonName}</bdi>
          </li>
        </ol>
      </nav>

      <PersonProfileHeader
        canonicalPersonName={profile.canonicalPersonName}
        resolvedFromAlias={profile.resolvedFromAlias}
        activeRolesLabel={profile.activeRolesLabel}
        displayLatinName={profile.displayLatinName}
        personAliases={profile.personAliases}
        isLoading={profile.isLoading}
        headerStats={profile.headerStats}
        bioProfile={profile.bioProfile}
        lifespanText={profile.lifespanText}
        safeWikiUrl={profile.safeWikiUrl}
        safeWebsiteUrl={profile.safeWebsiteUrl}
        safeSocialLinks={profile.safeSocialLinks}
        hasBioContent={profile.hasBioContent}
        contactStatus={profile.contactStatus}
        user={user}
        canModerate={canModerate}
        isVerifiedSelfOwner={profile.isVerifiedSelfOwner}
        canEditDirectly={profile.canEditDirectly}
        canSuggestProfileEdit={profile.canSuggestProfileEdit}
        primaryRoleForActions={profile.primaryRoleForActions}
        quickSubmitUrl={profile.quickSubmitUrl}
        advancedSearchUrl={profile.advancedSearchUrl}
        publicReadingSummary={profile.publicReadingSummary}
        onOpenContactModal={() => setShowContactModal(true)}
        onOpenProfileEdit={(mode) => setProfileEditMode(mode)}
        onOpenLinkWorkModal={() => setShowLinkWorkModal(true)}
        onOpenMergeModal={() => setShowMergeModal(true)}
      />

      <PersonRoleTabs
        activeRoles={profile.activeRoles}
        effectiveRoleTab={profile.effectiveRoleTab}
        counts={profile.roleTabCounts}
        onSelectTab={setSelectedRoleTab}
      />

      {profile.error && (
        <div
          role="alert"
          className="surface-card p-4 border-danger/35 dark:border-danger/45 bg-danger-soft/50 dark:bg-danger-soft/85 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-danger">خطا در بارگذاری آثار. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={profile.handleRefetchAll}
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold cursor-pointer shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      <PersonWorksFilterBar
        effectiveRoleTab={profile.effectiveRoleTab}
        showEditionsSection={profile.showEditionsSection}
        isLoading={profile.isLoading}
        filterText={filterText}
        onFilterTextChange={setFilterText}
        filterPublisher={filterPublisher}
        onFilterPublisherChange={setFilterPublisher}
        publisherOptions={publisherOptions}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        filterMonologue={filterMonologue}
        onFilterMonologueChange={setFilterMonologue}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetLocalFilters}
        filteredEditionsCount={filteredEditions.length}
        activeEditionsCount={profile.activeEditions.length}
        filteredDirectedCount={filteredDirectedProductions.length}
        totalDirectedCount={profile.directedProductions.length}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      {/* Written / Translated Editions */}
      {profile.showEditionsSection && (
        <section className="space-y-3" aria-label="نمایشنامه‌ها و ترجمه‌ها">
          {profile.effectiveRoleTab === 'all' && profile.showDirectedSection && (
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <Feather className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>نمایشنامه‌ها و ترجمه‌ها</span>
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                ({formatPersianNumber(filteredEditions.length)})
              </span>
            </h2>
          )}
          <SearchResults
            results={paginatedEditions}
            loading={profile.isLoading}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetLocalFilters}
            viewMode="editions"
            onCardClick={(item) => setSelectedEdition(item as Edition)}
            onOpenPlayFromBook={handleOpenPlayById}
            onCompareWork={(work, currentEditionId) => setCompareTarget({ work, currentEditionId })}
            onSelectPerson={handleSelectPerson}
            libraryEntryMap={user?.id ? profile.libraryEntryMap : undefined}
            onOpenLibrary={user?.id ? (ed) => setLibraryTarget(ed) : undefined}
          />
          {editionsTotalPages > 1 && (
            <Pagination
              page={safeEditionsPage}
              totalPages={editionsTotalPages}
              onPageChange={(nextPage) => {
                setEditionsPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </section>
      )}

      {/* Directed Stage Productions */}
      {profile.showDirectedSection && (
        <section className="space-y-3" aria-labelledby="directed-productions-heading">
          <h2
            id="directed-productions-heading"
            className="text-base font-bold text-ink flex items-center gap-2"
          >
            <DirectorDeskIcon
              className="w-4 h-4 text-accent shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>اجراهای کارگردانی‌شده</span>
            <span className="text-xs font-medium text-ink-muted tabular-nums">
              ({formatPersianNumber(filteredDirectedProductions.length)})
            </span>
          </h2>

          {filteredDirectedProductions.length === 0 ? (
            <div className="surface-card rounded-xl p-8 text-center text-sm text-ink-muted">
              اجرایی مطابق با عبارت جست‌وجو یافت نشد.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {paginatedDirectedProductions.map((prod) => (
                  <DirectedProductionCard
                    key={prod.id}
                    production={prod}
                    onOpenPlay={handleOpenPlayById}
                  />
                ))}
              </div>
              {directedTotalPages > 1 && (
                <Pagination
                  page={safeDirectedPage}
                  totalPages={directedTotalPages}
                  onPageChange={(nextPage) => {
                    setDirectedPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
          )}
        </section>
      )}

      <PersonProfileModals
        user={user}
        canModerate={canModerate}
        personName={personName}
        canonicalPersonName={profile.canonicalPersonName}
        bioProfile={profile.bioProfile}
        latinNames={profile.latinNames}
        isVerifiedSelfOwner={profile.isVerifiedSelfOwner}
        primaryRoleForActions={profile.primaryRoleForActions}
        contactStatus={profile.contactStatus}
        mergeCounts={profile.mergeCounts}
        defaultLinkWorkRole={profile.defaultLinkWorkRole}
        libraryEntryMap={profile.libraryEntryMap}
        libraryLists={profile.libraryLists}
        libraryTags={profile.libraryTags}
        autoFillReadingDates={profile.libraryPreferences.auto_fill_reading_dates}
        profileEditMode={profileEditMode}
        onCloseProfileEdit={() => setProfileEditMode(null)}
        showMergeModal={showMergeModal}
        onCloseMergeModal={() => setShowMergeModal(false)}
        onMerged={(targetName) => {
          setShowMergeModal(false);
          profile.refreshProfile();
          navigate(getPersonProfilePath(targetName), { replace: true });
        }}
        showLinkWorkModal={showLinkWorkModal}
        onCloseLinkWorkModal={() => setShowLinkWorkModal(false)}
        selectedEdition={selectedEdition}
        onSelectEdition={setSelectedEdition}
        selectedBook={selectedBook}
        onSelectBook={setSelectedBook}
        compareTarget={compareTarget}
        onCloseCompareTarget={() => setCompareTarget(null)}
        editModalTarget={editModalTarget}
        onSelectEditModalTarget={setEditModalTarget}
        editTarget={editTarget}
        editMode={editMode}
        onOpenEditSuggest={(ed, mode) => {
          setEditTarget(ed);
          setEditMode(mode);
        }}
        onCloseEditTarget={() => setEditTarget(null)}
        deleteTarget={deleteTarget}
        onSelectDeleteTarget={setDeleteTarget}
        showContactModal={showContactModal}
        onCloseContactModal={() => setShowContactModal(false)}
        libraryTarget={libraryTarget}
        onSelectLibraryTarget={setLibraryTarget}
        onSelectPerson={handleSelectPerson}
        onRefreshProfile={profile.refreshProfile}
      />
    </main>
  );
}
