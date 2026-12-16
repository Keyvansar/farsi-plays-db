import React, { Suspense, lazy, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import {
  Award,
  BadgeCheck,
  BarChart3,
  Calendar,
  ExternalLink,
  Feather,
  Globe,
  Languages,
  Layers,
  Mail,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import {
  useLibraryEntryMap,
  usePersonContactStatus,
  usePublicReadingProfile,
} from '../../hooks/useUserAccount';
import { computeLibraryAnalytics } from '../../utils/libraryAnalytics';
import { isAccountMigrationMissingError } from '../account/accountActions';
import { getEditionFull } from '../submit/submitActions';
import SearchResults from '../search/SearchResults';
import PlayDetailModal from '../search/PlayDetailModal';
import BookDetailModal from '../search/BookDetailModal';
import Modal from '../ui/Modal';
import SortControl from '../ui/SortControl';
import DirectorDeskIcon from '../ui/DirectorDeskIcon';
import {
  PUBLICATION_STATUS_OPTIONS,
  getPersonProfilePath,
  getPersonRoleLabel,
} from '../../constants/editionConstants';
import {
  formatPersianNumber,
  formatPersianYear,
  mirrorHorizontalInRTL,
} from '../../utils/bilingual';
import {
  isValidHttpUrl,
  joinNamesFromArray,
  normalizeFarsi,
  sanitizeUrl,
} from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  Book,
  DirectedProductionItem,
  Edition,
  PersonProfile,
  PersonRole,
  SortOption,
  UnifiedPersonProfile,
  Work,
} from '../../types';

const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));
const ContactRequestModal = lazy(() => import('../account/ContactRequestModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));

type ProfileRoleTab = 'all' | PersonRole;

interface SearchEditionsRpcRow {
  edition_id: string;
  work_id: string;
  title_fa: string;
  publisher: string | null;
  publication_status: string;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar?: 'solar' | 'gregorian' | null;
  page_count: number | null;
  page_range?: string | null;
  position_in_book?: number | null;
  isbn: string | null;
  synopsis: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes?: number | null;
  cast_age_groups?: string[] | null;
  is_in_collection: boolean;
  collection_title: string | null;
  translator_fa?: string[] | null;
  translator_latin?: string[] | null;
  is_verified: boolean;
  flag_count: number;
  book_id?: string | null;
  book_title_fa?: string | null;
  book_total_page_count?: number | null;
  book_is_collection?: boolean | null;
  book_play_count?: number | null;
  work_edition_count?: number;
  work_playwright_fa?: string[] | null;
  work_playwright_latin?: string[] | null;
  work_original_title: string | null;
  work_title_en?: string | null;
  work_source_language: string;
  work_alternative_titles?: string[] | null;
  edition_tags?: Edition['edition_tags'];
  external_references?: Edition['external_references'];
  total_count?: number;
}

async function fetchPersonEditions(
  role: 'playwright' | 'translator',
  personName: string,
  sortBy: SortOption = 'newest'
): Promise<{ results: Edition[]; totalCount: number }> {
  if (!supabase || !personName) return { results: [], totalCount: 0 };
  const targetName = normalizeFarsi(personName) || personName.trim();
  if (!targetName) return { results: [], totalCount: 0 };

  const PAGE_SIZE = 100;
  const MAX_PAGES = 100;
  const seenIds = new Set<string>();
  const allRows: SearchEditionsRpcRow[] = [];
  let reportedTotalCount = 0;

  for (let pageNumber = 1; pageNumber <= MAX_PAGES; pageNumber++) {
    const { data, error } = await supabase.rpc('search_editions', {
      search_term: '',
      search_scope: 'all',
      playwrights: role === 'playwright' ? [targetName] : [],
      translators: role === 'translator' ? [targetName] : [],
      page_number: pageNumber,
      page_size: PAGE_SIZE,
      sort_by: sortBy,
    });

    if (error) throw error;

    const batch = (data as SearchEditionsRpcRow[] | null) || [];
    if (pageNumber === 1 && batch[0]?.total_count) {
      reportedTotalCount = Number(batch[0].total_count);
    }

    for (const row of batch) {
      if (!seenIds.has(row.edition_id)) {
        seenIds.add(row.edition_id);
        allRows.push(row);
      }
    }

    if (batch.length < PAGE_SIZE) break;
    if (reportedTotalCount > 0 && allRows.length >= reportedTotalCount) break;
  }

  const results: Edition[] = allRows.map((row) => ({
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
    translator_latin: row.translator_latin || [],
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
    totalCount: Math.max(reportedTotalCount, results.length),
  };
}

async function fetchUnifiedPersonProfile(personName: string): Promise<UnifiedPersonProfile | null> {
  if (!supabase || !personName) return null;
  const { data, error } = await supabase.rpc('get_person_unified_profile', {
    p_person_name: personName,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return null;
    }
    throw error;
  }

  const res = data as UnifiedPersonProfile | null;
  if (!res?.success) return null;
  return {
    ...res,
    roles: Array.isArray(res.roles) ? res.roles : [],
    latin_names: Array.isArray(res.latin_names) ? res.latin_names : [],
    directed_productions: Array.isArray(res.directed_productions) ? res.directed_productions : [],
  };
}

async function fetchLegacyPersonBioProfile(personName: string): Promise<PersonProfile | null> {
  if (!supabase || !personName) return null;
  const norm = normalizeFarsi(personName);
  const { data, error } = await supabase
    .from('person_profiles')
    .select('*')
    .eq('person_name_norm', norm);

  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }

  const rows = data as PersonProfile[];
  const priority: Record<string, number> = { unified: 1, playwright: 2, translator: 3, director: 4 };
  rows.sort((a, b) => (priority[a.role] ?? 5) - (priority[b.role] ?? 5));

  const primary = rows[0];
  return {
    ...primary,
    bio: rows.find((r) => r.bio)?.bio ?? null,
    birth_year: rows.find((r) => r.birth_year)?.birth_year ?? null,
    death_year: rows.find((r) => r.death_year)?.death_year ?? null,
    nationality: rows.find((r) => r.nationality)?.nationality ?? null,
    latin_name: rows.find((r) => r.latin_name)?.latin_name ?? null,
    wikipedia_url: rows.find((r) => r.wikipedia_url)?.wikipedia_url ?? null,
    website_url: rows.find((r) => r.website_url)?.website_url ?? null,
  };
}

interface BioFormState {
  bio: string;
  birth_year: string;
  death_year: string;
  nationality: string;
  latin_name: string;
  wikipedia_url: string;
  website_url: string;
}

export interface PersonProfileViewProps {
  /**
   * Optional initial role context (e.g. from legacy /playwright/:name, /translator/:name,
   * or /director/:name routes). Defaults to 'all' on canonical /person/:name pages.
   */
  initialRole?: ProfileRoleTab;
  /** @deprecated Alias for initialRole kept for backward compatibility */
  role?: ProfileRoleTab;
  user: User | null;
  canModerate?: boolean;
}

function DirectedProductionCard({
  production,
  onOpenPlay,
}: {
  production: DirectedProductionItem;
  onOpenPlay: (editionId: string) => void;
}) {
  const safeSource = production.source_url ? sanitizeUrl(production.source_url) : 'about:blank';
  const locationText = [production.venue, production.city].filter(Boolean).join('، ');
  const yearText = [
    production.year_solar ? formatPersianYear(production.year_solar) : null,
    production.year_gregorian ? formatPersianYear(production.year_gregorian) : null,
  ]
    .filter(Boolean)
    .join(' / ');

  return (
    <article className="surface-card rounded-xl p-5 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ink">
              <button
                type="button"
                onClick={() => onOpenPlay(production.edition_id)}
                className="text-start hover:text-accent transition-colors cursor-pointer"
              >
                <bdi>{production.title_fa}</bdi>
              </button>
            </h3>
            {production.is_premiere && (
              <span className="text-xs font-semibold text-accent">· نخستین اجرا</span>
            )}
          </div>

          {production.playwright_fa?.length > 0 && (
            <p className="text-xs text-ink-muted">
              <span>نویسنده: </span>
              {production.playwright_fa.map((pw, idx) => (
                <React.Fragment key={pw}>
                  {idx > 0 && <span>، </span>}
                  <Link
                    to={getPersonProfilePath(pw)}
                    className="font-semibold text-ink hover:text-accent transition-colors"
                  >
                    <bdi>{pw}</bdi>
                  </Link>
                </React.Fragment>
              ))}
              {production.translator_fa?.length > 0 && (
                <>
                  <span> · ترجمه: </span>
                  {production.translator_fa.map((tr, idx) => (
                    <React.Fragment key={tr}>
                      {idx > 0 && <span>، </span>}
                      <Link
                        to={getPersonProfilePath(tr)}
                        className="font-semibold text-ink hover:text-accent transition-colors"
                      >
                        <bdi>{tr}</bdi>
                      </Link>
                    </React.Fragment>
                  ))}
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {yearText && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{yearText}</span>
            </span>
          )}
          <Link
            to={`/play/${production.edition_id}`}
            className="text-xs font-semibold text-accent hover:underline whitespace-nowrap"
          >
            صفحهٔ نمایشنامه
          </Link>
        </div>
      </div>

      {(locationText || production.theater_group || production.festival || production.director_fa.length > 1) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          {production.director_fa.length > 1 && (
            <span>
              کارگردانان:{' '}
              {production.director_fa.map((dir, idx) => (
                <React.Fragment key={dir}>
                  {idx > 0 && '، '}
                  <Link
                    to={getPersonProfilePath(dir)}
                    className="font-medium text-ink hover:text-accent transition-colors"
                  >
                    <bdi>{dir}</bdi>
                  </Link>
                </React.Fragment>
              ))}
            </span>
          )}
          {locationText && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <bdi>{locationText}</bdi>
            </span>
          )}
          {production.theater_group && (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                گروه <bdi>{production.theater_group}</bdi>
              </span>
            </span>
          )}
          {production.festival && (
            <span className="inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <bdi>{production.festival}</bdi>
            </span>
          )}
        </div>
      )}

      {Array.isArray(production.cast_fa) && production.cast_fa.length > 0 && (
        <p className="text-xs text-ink leading-relaxed">
          <span className="text-ink-muted font-medium">بازیگران: </span>
          <bdi>{joinNamesFromArray(production.cast_fa)}</bdi>
        </p>
      )}

      {production.notes && (
        <p className="text-xs text-ink-muted leading-relaxed">
          <bdi>{production.notes}</bdi>
        </p>
      )}

      {safeSource !== 'about:blank' && (
        <a
          href={safeSource}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>منبع اجرا</span>
        </a>
      )}
    </article>
  );
}

export default function PersonProfileView({
  initialRole,
  role,
  user,
  canModerate = false,
}: PersonProfileViewProps) {
  const resolvedInitialRole: ProfileRoleTab = initialRole ?? role ?? 'all';
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const roleTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const personName = name || '';
  const personNorm = normalizeFarsi(personName);

  const [selectedRoleTab, setSelectedRoleTab] = useState<ProfileRoleTab>(resolvedInitialRole);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterText, setFilterText] = useState('');
  const [filterPublisher, setFilterPublisher] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterMonologue, setFilterMonologue] = useState(false);
  const [selectedEdition, setSelectedEdition] = useState<Edition | null>(null);
  const [selectedBook, setSelectedBook] = useState<{ id: string; initialBook: Book | null } | null>(null);
  const [compareTarget, setCompareTarget] = useState<{ work: Work; currentEditionId: string } | null>(null);
  const [editModalTarget, setEditModalTarget] = useState<Edition | null>(null);
  const [editTarget, setEditTarget] = useState<Edition | null>(null);
  const [editMode, setEditMode] = useState<'edit' | 'suggest' | 'flag'>('edit');
  const [deleteTarget, setDeleteTarget] = useState<Edition | null>(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [libraryTarget, setLibraryTarget] = useState<Edition | null>(null);

  const [showBioModal, setShowBioModal] = useState(false);
  const [bioForm, setBioForm] = useState<BioFormState>({
    bio: '',
    birth_year: '',
    death_year: '',
    nationality: '',
    latin_name: '',
    wikipedia_url: '',
    website_url: '',
  });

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
    setSelectedEdition(null);
    setSelectedBook(null);
    setCompareTarget(null);
    setShowBioModal(false);
  }

  // 1. Unified profile RPC (gracefully returns null if migration hasn't been pushed yet)
  const unifiedQuery = useQuery({
    queryKey: ['person_unified_profile', personNorm],
    queryFn: () => fetchUnifiedPersonProfile(personName),
    enabled: Boolean(personName),
    staleTime: 30 * 1000,
  });

  const unifiedData = unifiedQuery.data ?? null;
  const unifiedLoaded = !unifiedQuery.isLoading;

  // 2. Fetch playwright & translator editions (parallel so both roles work even pre-migration)
  const shouldFetchPlaywright =
    Boolean(personName) &&
    (unifiedData === null ||
      unifiedData.counts.playwright_editions > 0 ||
      resolvedInitialRole === 'playwright');

  const shouldFetchTranslator =
    Boolean(personName) &&
    (unifiedData === null ||
      unifiedData.counts.translator_editions > 0 ||
      resolvedInitialRole === 'translator');

  const playwrightQuery = useQuery({
    queryKey: ['person_profile', 'playwright', personNorm, sortBy],
    queryFn: () => fetchPersonEditions('playwright', personName, sortBy),
    enabled: shouldFetchPlaywright,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const translatorQuery = useQuery({
    queryKey: ['person_profile', 'translator', personNorm, sortBy],
    queryFn: () => fetchPersonEditions('translator', personName, sortBy),
    enabled: shouldFetchTranslator,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  // 3. Fallback bio & contact status if unified RPC is unavailable (pre-migration)
  const legacyBioQuery = useQuery({
    queryKey: ['person_bio_profile', 'unified', personNorm],
    queryFn: () => fetchLegacyPersonBioProfile(personName),
    enabled: Boolean(personName) && unifiedLoaded && unifiedData === null,
    staleTime: 60 * 1000,
  });

  const fallbackContactQuery = usePersonContactStatus(
    personName,
    resolvedInitialRole === 'all' ? 'playwright' : resolvedInitialRole,
    Boolean(personName) && unifiedLoaded && unifiedData === null
  );

  const {
    entryMap: libraryEntryMap,
    lists: libraryLists,
    tags: libraryTags,
    preferences: libraryPreferences,
  } = useLibraryEntryMap(user?.id);

  const playwrightResults = useMemo(
    () => playwrightQuery.data?.results || [],
    [playwrightQuery.data]
  );
  const translatorResults = useMemo(
    () => translatorQuery.data?.results || [],
    [translatorQuery.data]
  );
  const directedProductions = useMemo(
    () => unifiedData?.directed_productions || [],
    [unifiedData]
  );

  const bioProfile: PersonProfile | null = unifiedData?.bio_profile ?? legacyBioQuery.data ?? null;
  const contactStatus = unifiedData?.contact_status ?? fallbackContactQuery.data ?? null;

  const publicReadingQuery = usePublicReadingProfile(
    { personName },
    Boolean(personName) && Boolean(contactStatus?.is_claimed)
  );

  const publicReadingSummary = useMemo(() => {
    const res = publicReadingQuery.data;
    if (!res?.is_public || !res.reader) return null;
    const allTime = computeLibraryAnalytics(res.entries || [], res.goals || [], 'all');
    const thisYear = computeLibraryAnalytics(
      res.entries || [],
      res.goals || [],
      allTime.currentSolarYear
    );
    return {
      userId: res.reader.user_id,
      allTime,
      thisYear,
    };
  }, [publicReadingQuery.data]);

  // Determine all active roles this person holds across the catalog
  const activeRoles = useMemo<PersonRole[]>(() => {
    const roles: PersonRole[] = [];
    const hasPw =
      playwrightResults.length > 0 ||
      Boolean(unifiedData?.roles?.includes('playwright')) ||
      (unifiedData?.counts?.playwright_editions ?? 0) > 0;
    const hasTr =
      translatorResults.length > 0 ||
      Boolean(unifiedData?.roles?.includes('translator')) ||
      (unifiedData?.counts?.translator_editions ?? 0) > 0;
    const hasDir =
      directedProductions.length > 0 ||
      Boolean(unifiedData?.roles?.includes('director')) ||
      (unifiedData?.counts?.director_productions ?? 0) > 0;

    if (hasPw) roles.push('playwright');
    if (hasTr) roles.push('translator');
    if (hasDir) roles.push('director');

    if (roles.length === 0 && resolvedInitialRole !== 'all') {
      roles.push(resolvedInitialRole);
    }
    return roles;
  }, [playwrightResults.length, translatorResults.length, directedProductions.length, unifiedData, resolvedInitialRole]);

  const activeRolesLabel = useMemo(() => {
    if (activeRoles.length === 0) return 'پدیدآورنده';
    return activeRoles.map((r) => getPersonRoleLabel(r)).join(' · ');
  }, [activeRoles]);

  usePageMeta({
    title: personName ? `${personName} — ${activeRolesLabel}` : undefined,
    description: personName
      ? `فهرست نمایشنامه‌ها، ترجمه‌ها و اجراهای ${personName} (${activeRolesLabel}) در بانک اطلاعات نمایشنامه‌های فارسی.`
      : undefined,
  });

  // Effective tab: if the user landed on a specific role URL that has no items while other roles do, fall back cleanly to 'all'
  const effectiveRoleTab: ProfileRoleTab = useMemo(() => {
    if (selectedRoleTab === 'all') return 'all';
    if (activeRoles.length === 0) return selectedRoleTab;
    if (activeRoles.includes(selectedRoleTab)) return selectedRoleTab;
    return activeRoles.length > 1 ? 'all' : activeRoles[0];
  }, [selectedRoleTab, activeRoles]);

  // Combined deduplicated editions for 'all' view
  const combinedEditions = useMemo<Edition[]>(() => {
    const map = new Map<string, Edition>();
    for (const ed of playwrightResults) {
      map.set(ed.id, ed);
    }
    for (const ed of translatorResults) {
      if (!map.has(ed.id)) {
        map.set(ed.id, ed);
      }
    }
    return [...map.values()];
  }, [playwrightResults, translatorResults]);

  const activeEditions = useMemo<Edition[]>(() => {
    if (effectiveRoleTab === 'playwright') return playwrightResults;
    if (effectiveRoleTab === 'translator') return translatorResults;
    if (effectiveRoleTab === 'director') return [];
    return combinedEditions;
  }, [effectiveRoleTab, playwrightResults, translatorResults, combinedEditions]);

  const showEditionsSection =
    effectiveRoleTab === 'playwright' ||
    effectiveRoleTab === 'translator' ||
    (effectiveRoleTab === 'all' &&
      (combinedEditions.length > 0 || directedProductions.length === 0));

  const showDirectedSection =
    (effectiveRoleTab === 'director' || effectiveRoleTab === 'all') &&
    directedProductions.length > 0;

  // Dynamic role tabs (shown whenever the person has 2+ roles)
  const roleTabs = useMemo(() => {
    if (activeRoles.length <= 1) return [];
    const tabs: Array<{
      id: ProfileRoleTab;
      label: string;
      count: number;
      Icon: React.ComponentType<{
        className?: string;
        strokeWidth?: number | string;
        'aria-hidden'?: boolean | 'true' | 'false';
      }>;
    }> = [
      {
        id: 'all',
        label: 'همهٔ نقش‌ها',
        count: combinedEditions.length + directedProductions.length,
        Icon: Layers,
      },
    ];
    if (activeRoles.includes('playwright')) {
      tabs.push({
        id: 'playwright',
        label: 'نمایشنامه‌نویس',
        count: Math.max(playwrightResults.length, unifiedData?.counts?.playwright_editions || 0),
        Icon: Feather,
      });
    }
    if (activeRoles.includes('translator')) {
      tabs.push({
        id: 'translator',
        label: 'مترجم',
        count: Math.max(translatorResults.length, unifiedData?.counts?.translator_editions || 0),
        Icon: Languages,
      });
    }
    if (activeRoles.includes('director')) {
      tabs.push({
        id: 'director',
        label: 'کارگردان',
        count: Math.max(directedProductions.length, unifiedData?.counts?.director_productions || 0),
        Icon: DirectorDeskIcon,
      });
    }
    return tabs;
  }, [
    activeRoles,
    combinedEditions.length,
    directedProductions.length,
    playwrightResults.length,
    translatorResults.length,
    unifiedData,
  ]);

  const handleRoleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (roleTabs.length === 0) return;
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % roleTabs.length
        : (idx - 1 + roleTabs.length) % roleTabs.length;
    setSelectedRoleTab(roleTabs[nextIdx].id);
    roleTabRefs.current[nextIdx]?.focus();
  };

  const isLoading =
    unifiedQuery.isLoading ||
    (shouldFetchPlaywright && playwrightQuery.isLoading) ||
    (shouldFetchTranslator && translatorQuery.isLoading);

  const error = playwrightQuery.error || translatorQuery.error || unifiedQuery.error;

  const primaryRoleForActions: PersonRole =
    contactStatus?.claimed_role || activeRoles[0] || 'playwright';

  const saveBioMutation = useMutation({
    mutationFn: async (form: BioFormState) => {
      if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست.');
      const wiki = form.wikipedia_url.trim();
      const web = form.website_url.trim();
      if (wiki && !isValidHttpUrl(wiki)) {
        throw new Error('لینک ویکی‌پدیا باید با http:// یا https:// شروع شود.');
      }
      if (web && !isValidHttpUrl(web)) {
        throw new Error('لینک وب‌سایت باید با http:// یا https:// شروع شود.');
      }

      const { data: rpcData, error: rpcErr } = await supabase.rpc('upsert_person_profile_unified', {
        p_person_name: personName,
        p_bio: normalizeFarsi(form.bio) || null,
        p_birth_year: normalizeFarsi(form.birth_year) || null,
        p_death_year: normalizeFarsi(form.death_year) || null,
        p_nationality: normalizeFarsi(form.nationality) || null,
        p_latin_name: form.latin_name.trim() || null,
        p_wikipedia_url: wiki || null,
        p_website_url: web || null,
      });

      if (!rpcErr) {
        const res = rpcData as { success?: boolean; error?: string } | null;
        if (!res?.success) {
          throw new Error(res?.error || 'خطا در ذخیرهٔ مشخصات');
        }
        return;
      }

      if (!isAccountMigrationMissingError(rpcErr)) {
        throw rpcErr;
      }

      // Pre-migration fallback: upsert on legacy person_profiles row
      const fallbackRole = primaryRoleForActions === 'translator' ? 'translator' : 'playwright';
      const { error: upsertErr } = await supabase.from('person_profiles').upsert(
        {
          person_name: personName,
          person_name_norm: personNorm,
          role: fallbackRole,
          bio: normalizeFarsi(form.bio) || null,
          birth_year: normalizeFarsi(form.birth_year) || null,
          death_year: normalizeFarsi(form.death_year) || null,
          nationality: normalizeFarsi(form.nationality) || null,
          latin_name: form.latin_name.trim() || null,
          wikipedia_url: wiki || null,
          website_url: web || null,
          updated_at: new Date().toISOString(),
          updated_by: user?.id || null,
        },
        { onConflict: 'person_name_norm,role' }
      );
      if (upsertErr) throw upsertErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['person_unified_profile', personNorm] });
      queryClient.invalidateQueries({ queryKey: ['person_bio_profile'] });
      toast.success('مشخصات و زندگینامه با موفقیت ذخیره شد.');
      setShowBioModal(false);
    },
    onError: (err: unknown) => {
      toast.error(`خطا در ذخیرهٔ مشخصات: ${extractErrorMessage(err, 'خطای ناشناخته')}`);
    },
  });

  const latinNames = useMemo(() => {
    const set = new Set<string>(unifiedData?.latin_names || []);
    for (const ed of playwrightResults) {
      const list = ed.works?.playwright_fa || [];
      const lats = ed.works?.playwright_latin || [];
      const idx = list.findIndex((p) => normalizeFarsi(p) === personNorm);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (list.length === 1 && lats[0]) set.add(lats[0]);
    }
    for (const ed of translatorResults) {
      const list = ed.translator_fa || [];
      const lats = ed.translator_latin || [];
      const idx = list.findIndex((p) => normalizeFarsi(p) === personNorm);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (list.length === 1 && lats[0]) set.add(lats[0]);
    }
    return [...set];
  }, [unifiedData?.latin_names, playwrightResults, translatorResults, personNorm]);

  const openBioModal = () => {
    setBioForm({
      bio: bioProfile?.bio || '',
      birth_year: bioProfile?.birth_year || '',
      death_year: bioProfile?.death_year || '',
      nationality: bioProfile?.nationality || '',
      latin_name: bioProfile?.latin_name || latinNames.join(', ') || '',
      wikipedia_url: bioProfile?.wikipedia_url || '',
      website_url: bioProfile?.website_url || '',
    });
    setShowBioModal(true);
  };

  const publisherOptions = useMemo(() => {
    const set = new Set<string>();
    for (const ed of activeEditions) {
      if (ed.publisher) set.add(ed.publisher);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'fa'));
  }, [activeEditions]);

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
    const q = normalizeFarsi(filterText.trim()).toLowerCase();
    return activeEditions.filter((ed) => {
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
  }, [activeEditions, filterText, filterPublisher, filterStatus, filterMonologue]);

  const filteredDirectedProductions = useMemo(() => {
    const q = normalizeFarsi(filterText.trim()).toLowerCase();
    if (!q) return directedProductions;
    return directedProductions.filter((prod) => {
      const hay = normalizeFarsi(
        [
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
          .join(' ')
      ).toLowerCase();
      return hay.includes(q);
    });
  }, [directedProductions, filterText]);

  const displayLatinName =
    bioProfile?.latin_name || (latinNames.length > 0 ? latinNames.join(', ') : '');
  const lifespanText =
    bioProfile?.birth_year || bioProfile?.death_year
      ? bioProfile.death_year
        ? `${bioProfile.birth_year || '؟'} – ${bioProfile.death_year}`
        : `تولد: ${bioProfile.birth_year}`
      : null;

  const safeWikiUrl = bioProfile?.wikipedia_url
    ? sanitizeUrl(bioProfile.wikipedia_url)
    : 'about:blank';
  const safeWebsiteUrl = bioProfile?.website_url
    ? sanitizeUrl(bioProfile.website_url)
    : 'about:blank';
  const hasBioContent = Boolean(
    bioProfile?.bio ||
      lifespanText ||
      bioProfile?.nationality ||
      safeWikiUrl !== 'about:blank' ||
      safeWebsiteUrl !== 'about:blank'
  );

  // Header summary counts across all roles (zero-pill typographic strip)
  const headerStats = useMemo(() => {
    const parts: string[] = [];
    const pwWorks = new Set(playwrightResults.map((r) => r.work_id).filter(Boolean)).size;
    const pwCount = Math.max(pwWorks, unifiedData?.counts?.playwright_works || 0);
    const pwEds = Math.max(playwrightResults.length, unifiedData?.counts?.playwright_editions || 0);
    const trEds = Math.max(translatorResults.length, unifiedData?.counts?.translator_editions || 0);
    const dirCount = Math.max(
      directedProductions.length,
      unifiedData?.counts?.director_productions || 0
    );

    if (pwEds > 0) {
      parts.push(
        pwCount > 0 && pwCount !== pwEds
          ? `${formatPersianNumber(pwCount)} نمایشنامه تألیفی (${formatPersianNumber(pwEds)} نسخه)`
          : `${formatPersianNumber(pwEds)} نمایشنامه تألیفی`
      );
    }
    if (trEds > 0) {
      parts.push(`${formatPersianNumber(trEds)} ترجمه`);
    }
    if (dirCount > 0) {
      parts.push(`${formatPersianNumber(dirCount)} کارگردانی`);
    }
    return parts;
  }, [playwrightResults, translatorResults, directedProductions.length, unifiedData]);

  const refreshProfile = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
    queryClient.invalidateQueries({ queryKey: ['person_unified_profile', personNorm] });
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
      console.error('Error loading edition from person profile:', err);
      toast.error('خطا در بارگذاری نمایشنامه.');
    }
  };

  const handleSelectPerson = (_targetRole: string, targetName: string) => {
    setSelectedEdition(null);
    navigate(getPersonProfilePath(targetName));
  };

  const advancedSearchUrl = useMemo(() => {
    if (effectiveRoleTab === 'translator') return `/?tr=${encodeURIComponent(personName)}`;
    if (effectiveRoleTab === 'director') {
      return `/?view=productions&dir=${encodeURIComponent(personName)}`;
    }
    if (effectiveRoleTab === 'playwright') return `/?pw=${encodeURIComponent(personName)}`;
    if (activeRoles.includes('playwright')) return `/?pw=${encodeURIComponent(personName)}`;
    if (activeRoles.includes('translator')) return `/?tr=${encodeURIComponent(personName)}`;
    if (activeRoles.includes('director')) {
      return `/?view=productions&dir=${encodeURIComponent(personName)}`;
    }
    return `/?q=${encodeURIComponent(personName)}`;
  }, [effectiveRoleTab, activeRoles, personName]);

  const handleRefetchAll = () => {
    void unifiedQuery.refetch();
    if (shouldFetchPlaywright) void playwrightQuery.refetch();
    if (shouldFetchTranslator) void translatorQuery.refetch();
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
            <bdi>{personName}</bdi>
          </li>
        </ol>
      </nav>

      {/* Unified Profile Header + Biography */}
      <section className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs font-bold text-accent">
                {activeRolesLabel}
              </span>
              {contactStatus?.is_claimed && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                  <BadgeCheck className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>عضو تاییدشده در سامانه</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              <bdi>{personName}</bdi>
            </h1>

            {displayLatinName && (
              <p className="text-sm text-ink-muted" dir="ltr">
                <bdi>{displayLatinName}</bdi>
              </p>
            )}

            {!isLoading && headerStats.length > 0 && (
              <p className="text-sm font-medium text-ink-muted tabular-nums pt-1">
                {headerStats.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {contactStatus?.accepts_contact && !contactStatus.is_self && (
              user?.id ? (
                <button
                  type="button"
                  onClick={() => setShowContactModal(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent text-accent-fg hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>درخواست تماس</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent text-accent-fg hover:bg-accent-hover transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ورود برای درخواست تماس</span>
                </Link>
              )
            )}
            {canModerate && (
              <button
                type="button"
                onClick={openBioModal}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-border-strong text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{hasBioContent ? 'ویرایش زندگینامه' : 'افزودن زندگینامه'}</span>
              </button>
            )}
            <Link
              to={advancedSearchUrl}
              className="inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent-soft text-accent border border-accent/25 hover:opacity-85 transition-opacity"
            >
              فیلتر پیشرفته روی این آثار
            </Link>
          </div>
        </div>

        {/* Biography & Public Info Block */}
        <div className="pt-4 border-t border-border space-y-3">
          {(lifespanText ||
            bioProfile?.nationality ||
            safeWikiUrl !== 'about:blank' ||
            safeWebsiteUrl !== 'about:blank') && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted tabular-nums">
              {lifespanText && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{lifespanText}</span>
                </span>
              )}
              {bioProfile?.nationality && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <bdi>{bioProfile.nationality}</bdi>
                  </span>
                </span>
              )}
              {safeWikiUrl !== 'about:blank' && (
                <a
                  href={safeWikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ویکی‌پدیا / منبع</span>
                </a>
              )}
              {safeWebsiteUrl !== 'about:blank' && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>وب‌سایت رسمی</span>
                </a>
              )}
            </div>
          )}

          {bioProfile?.bio ? (
            <p className="text-sm text-ink leading-relaxed max-w-[72ch]">
              <bdi>{bioProfile.bio}</bdi>
            </p>
          ) : (
            <p className="text-xs text-ink-muted">
              زندگینامهٔ کوتاه و مشخصات عمومی برای{' '}
              <bdi className="font-semibold text-ink">{personName}</bdi> هنوز تکمیل نشده است.
            </p>
          )}

          {user?.id && contactStatus && !contactStatus.is_claimed && (
            <div className="pt-1">
              <Link
                to={`/account?tab=profile&claimPerson=${encodeURIComponent(personName)}&claimRole=${primaryRoleForActions}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>این صفحه متعلق به شماست؟ درخواست اتصال حساب کاربری</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Opt-In Public Member Reading Stats Summary (only when claimed & publicly enabled) */}
      {publicReadingSummary && publicReadingSummary.allTime.totals.playsRead > 0 && (
        <section
          className="surface-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          aria-label="آمار عمومی مطالعهٔ این عضو"
        >
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>کارنامهٔ مطالعهٔ عضو در سامانه</span>
            </h2>
            <p className="text-xs text-ink-muted tabular-nums">
              <strong className="font-bold text-ink">
                {formatPersianNumber(publicReadingSummary.allTime.totals.playsRead)} نمایشنامه
              </strong>{' '}
              خوانده‌شده
              {publicReadingSummary.allTime.totals.pagesRead > 0 && (
                <> · {formatPersianNumber(publicReadingSummary.allTime.totals.pagesRead)} صفحه</>
              )}
              {publicReadingSummary.thisYear.totals.playsRead > 0 && (
                <>
                  {' '}· امسال ({formatPersianYear(publicReadingSummary.allTime.currentSolarYear)}):{' '}
                  {formatPersianNumber(publicReadingSummary.thisYear.totals.playsRead)} متن
                </>
              )}
              {publicReadingSummary.allTime.topPlaywrights.length > 0 && (
                <>
                  {' '}· پربسامدترین نویسنده:{' '}
                  <bdi className="text-ink font-medium">
                    {publicReadingSummary.allTime.topPlaywrights[0].label}
                  </bdi>
                </>
              )}
            </p>
          </div>

          <Link
            to={`/reader/${publicReadingSummary.userId}`}
            className="self-start sm:self-center inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-accent-soft text-accent hover:opacity-90 text-xs font-bold whitespace-nowrap shrink-0 transition-opacity"
          >
            <span>مشاهدهٔ گزارش کامل مطالعه</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Multi-Role Switcher Tabs (only shown when person holds > 1 role) */}
      {roleTabs.length > 1 && (
        <div
          role="tablist"
          aria-label="نقش‌های این هنرمند"
          className="inline-flex flex-wrap bg-subtle border border-border p-1 rounded-xl gap-1"
        >
          {roleTabs.map(({ id, label, count, Icon }, idx) => {
            const active = effectiveRoleTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  roleTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setSelectedRoleTab(id)}
                onKeyDown={(e) => handleRoleTabKeyDown(e, idx)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors duration-150 cursor-pointer ${
                  active ? 'bg-accent text-accent-fg' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{label}</span>
                <span className={`text-xs ${active ? 'opacity-90' : 'text-ink-muted'}`}>
                  ({formatPersianNumber(count)})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="surface-card p-4 border-danger rounded-xl flex items-center justify-between gap-3"
        >
          <p className="text-sm text-danger">خطا در بارگذاری آثار. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={handleRefetchAll}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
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
              dir="rtl"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={
                effectiveRoleTab === 'director'
                  ? 'فیلتر در عنوان نمایشنامه، تالار، شهر یا جشنواره…'
                  : 'فیلتر در عنوان، ناشر، نویسنده یا مترجم…'
              }
              aria-label="فیلتر متنی در آثار"
              className="w-full min-h-[38px] ps-9 pe-10 py-1.5 border border-border rounded-lg bg-surface text-sm text-ink placeholder:text-ink-muted focus:border-accent"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                aria-label="پاک کردن جست‌وجو"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg absolute top-1/2 -translate-y-1/2 end-0.5 text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {showEditionsSection && publisherOptions.length > 1 && (
            <select
              value={filterPublisher}
              onChange={(e) => setFilterPublisher(e.target.value)}
              aria-label="فیلتر بر اساس ناشر"
              className="min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
            >
              <option value="">همهٔ ناشران</option>
              {publisherOptions.map((pub) => (
                <option key={pub} value={pub}>
                  {pub}
                </option>
              ))}
            </select>
          )}

          {showEditionsSection && (
            <>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                aria-label="فیلتر بر اساس وضعیت انتشار"
                className="min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
              >
                <option value="all">همهٔ وضعیت‌ها</option>
                {PUBLICATION_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg bg-surface text-xs font-medium text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filterMonologue}
                  onChange={(e) => setFilterMonologue(e.target.checked)}
                  className="rounded accent-accent"
                />
                <span>مونولوگ</span>
              </label>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetLocalFilters}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-danger bg-danger-soft hover:opacity-90 transition-opacity cursor-pointer"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border/60">
          <p role="status" aria-live="polite" className="text-xs text-ink-muted tabular-nums">
            {isLoading
              ? 'در حال بارگذاری آثار…'
              : effectiveRoleTab === 'director'
                ? `نمایش ${formatPersianNumber(filteredDirectedProductions.length)} از ${formatPersianNumber(directedProductions.length)} کارگردانی`
                : hasActiveFilters
                  ? `نمایش ${formatPersianNumber(filteredEditions.length)} از ${formatPersianNumber(activeEditions.length)} اثر`
                  : `نمایش ${formatPersianNumber(activeEditions.length)} اثر`}
          </p>

          {showEditionsSection && <SortControl value={sortBy} onChange={setSortBy} />}
        </div>
      </div>

      {/* Written / Translated Editions */}
      {showEditionsSection && (
        <section className="space-y-3" aria-label="نمایشنامه‌ها و ترجمه‌ها">
          {effectiveRoleTab === 'all' && showDirectedSection && (
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <Feather className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>نمایشنامه‌ها و ترجمه‌ها</span>
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                ({formatPersianNumber(filteredEditions.length)})
              </span>
            </h2>
          )}
          <SearchResults
            results={filteredEditions}
            loading={isLoading}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetLocalFilters}
            viewMode="editions"
            onCardClick={(item) => setSelectedEdition(item as Edition)}
            onOpenPlayFromBook={handleOpenPlayById}
            onCompareWork={(work, currentEditionId) => setCompareTarget({ work, currentEditionId })}
            onSelectPerson={handleSelectPerson}
            libraryEntryMap={user?.id ? libraryEntryMap : undefined}
            onOpenLibrary={user?.id ? (ed) => setLibraryTarget(ed) : undefined}
          />
        </section>
      )}

      {/* Directed Stage Productions */}
      {showDirectedSection && (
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDirectedProductions.map((prod) => (
                <DirectedProductionCard
                  key={prod.id}
                  production={prod}
                  onOpenPlay={handleOpenPlayById}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Biography Editor Modal (Moderators/Admins) */}
      {showBioModal && (
        <Modal
          onClose={() => setShowBioModal(false)}
          title={hasBioContent ? 'ویرایش زندگینامه و مشخصات' : 'افزودن زندگینامه و مشخصات'}
          subtitle={`${personName} — ${activeRolesLabel}`}
          maxWidth="max-w-xl"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveBioMutation.mutate(bioForm);
            }}
            className="p-6 space-y-4"
          >
            <div>
              <label
                htmlFor="person-bio-text"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                زندگینامهٔ کوتاه
              </label>
              <textarea
                id="person-bio-text"
                rows={4}
                value={bioForm.bio}
                onChange={(e) => setBioForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="معرفی کوتاهی از هنرمند، سبک کاری و مهم‌ترین آثار…"
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="person-birth-year"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  سال تولد
                </label>
                <input
                  id="person-birth-year"
                  type="text"
                  value={bioForm.birth_year}
                  onChange={(e) => setBioForm((p) => ({ ...p, birth_year: e.target.value }))}
                  placeholder="مثال: ۱۳۱۷ یا ۱۸۶۰ م."
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="person-death-year"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  سال درگذشت (اختیاری)
                </label>
                <input
                  id="person-death-year"
                  type="text"
                  value={bioForm.death_year}
                  onChange={(e) => setBioForm((p) => ({ ...p, death_year: e.target.value }))}
                  placeholder="مثال: ۱۳۸۶ یا ۱۹۰۴ م."
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="person-nationality"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  ملیت / کشور
                </label>
                <input
                  id="person-nationality"
                  type="text"
                  value={bioForm.nationality}
                  onChange={(e) => setBioForm((p) => ({ ...p, nationality: e.target.value }))}
                  placeholder="مثال: ایران، روسیه، فرانسه"
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="person-latin-name"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  نام به حروف لاتین
                </label>
                <input
                  id="person-latin-name"
                  type="text"
                  dir="ltr"
                  value={bioForm.latin_name}
                  onChange={(e) => setBioForm((p) => ({ ...p, latin_name: e.target.value }))}
                  placeholder="Anton Chekhov"
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="person-wiki-url"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  لینک ویکی‌پدیا یا منبع معتبر
                </label>
                <input
                  id="person-wiki-url"
                  type="url"
                  dir="ltr"
                  value={bioForm.wikipedia_url}
                  onChange={(e) => setBioForm((p) => ({ ...p, wikipedia_url: e.target.value }))}
                  placeholder="https://fa.wikipedia.org/..."
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="person-website-url"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  وب‌سایت رسمی (اختیاری)
                </label>
                <input
                  id="person-website-url"
                  type="url"
                  dir="ltr"
                  value={bioForm.website_url}
                  onChange={(e) => setBioForm((p) => ({ ...p, website_url: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowBioModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink-muted hover:text-ink hover:bg-subtle text-sm font-semibold transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saveBioMutation.isPending}
                aria-busy={saveBioMutation.isPending}
                className="min-h-[42px] px-6 py-2 rounded-xl bg-accent text-accent-fg font-bold text-sm hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saveBioMutation.isPending ? 'در حال ذخیره…' : 'ذخیرهٔ مشخصات'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modals */}
      {selectedEdition && (
        <PlayDetailModal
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
          onSuggest={(ed) => {
            setEditTarget(ed);
            setEditMode('suggest');
          }}
          onFlag={(ed) => {
            setEditTarget(ed);
            setEditMode('flag');
          }}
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
          libraryEntry={user?.id ? libraryEntryMap.get(selectedEdition.id) || null : null}
          onOpenLibrary={user?.id ? (ed) => setLibraryTarget(ed) : undefined}
        />
      )}

      {selectedBook && (
        <BookDetailModal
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

      <Suspense fallback={null}>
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
              refreshProfile();
            }}
          />
        )}

        {editTarget && (
          <EditSuggestModal
            edition={editTarget}
            user={user}
            mode={editMode}
            onClose={() => setEditTarget(null)}
            onSubmitted={() => {
              setEditTarget(null);
              refreshProfile();
            }}
          />
        )}

        {deleteTarget && (
          <DeleteConfirmModal
            edition={deleteTarget}
            user={user}
            onClose={() => setDeleteTarget(null)}
            onSubmitted={() => {
              setDeleteTarget(null);
              refreshProfile();
            }}
          />
        )}

        {showContactModal && user?.id && (
          <ContactRequestModal
            personName={personName}
            personRole={primaryRoleForActions}
            contactGuidance={contactStatus?.contact_guidance || null}
            defaultRequesterName={
              typeof user.user_metadata?.display_name === 'string'
                ? user.user_metadata.display_name
                : ''
            }
            defaultRequesterEmail={user.email || ''}
            onClose={() => setShowContactModal(false)}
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
      </Suspense>
    </main>
  );
}
