import React, { Suspense, lazy, useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import {
  BadgeCheck,
  Calendar,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useLibraryEntryMap, usePersonContactStatus } from '../../hooks/useUserAccount';
import { getEditionFull } from '../submit/submitActions';
import SearchResults from '../search/SearchResults';
import PlayDetailModal from '../search/PlayDetailModal';
import BookDetailModal from '../search/BookDetailModal';
import Modal from '../ui/Modal';
import SortControl from '../ui/SortControl';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { isValidHttpUrl, normalizeFarsi, sanitizeUrl } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Book, Edition, PersonProfile, SortOption, Work } from '../../types';

const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));
const ContactRequestModal = lazy(() => import('../account/ContactRequestModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));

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

async function fetchPersonBioProfile(
  role: 'playwright' | 'translator',
  personName: string
): Promise<PersonProfile | null> {
  if (!supabase || !personName) return null;
  const norm = normalizeFarsi(personName);
  const { data, error } = await supabase
    .from('person_profiles')
    .select('*')
    .eq('person_name_norm', norm)
    .eq('role', role)
    .maybeSingle();

  if (error) {
    return null;
  }
  return (data as PersonProfile | null) || null;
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
  role?: 'playwright' | 'translator';
  user: User | null;
  canModerate?: boolean;
}

export default function PersonProfileView({
  role = 'playwright',
  user,
  canModerate = false,
}: PersonProfileViewProps) {
  const { name } = useParams<{ name: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const personName = name || '';
  const isTranslator = role === 'translator';
  const personNorm = normalizeFarsi(personName);

  usePageMeta({
    title: personName ? `${personName} — ${isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'}` : undefined,
    description: personName
      ? `فهرست نمایشنامه‌ها و مشخصات ${personName} (${isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'}) در بانک اطلاعات نمایشنامه‌های فارسی.`
      : undefined,
  });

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

  const { data: contactStatus } = usePersonContactStatus(personName, role);
  const { entryMap: libraryEntryMap, lists: libraryLists } = useLibraryEntryMap(user?.id);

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

  const profileKey = `${role}:${personName}`;
  const [prevProfileKey, setPrevProfileKey] = useState(profileKey);
  if (prevProfileKey !== profileKey) {
    setPrevProfileKey(profileKey);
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

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['person_profile', role, personNorm, sortBy],
    queryFn: () => fetchPersonEditions(role, personName, sortBy),
    enabled: Boolean(personName),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const { data: bioProfile } = useQuery({
    queryKey: ['person_bio_profile', role, personNorm],
    queryFn: () => fetchPersonBioProfile(role, personName),
    enabled: Boolean(personName),
    staleTime: 60 * 1000,
  });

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
      const { error: upsertErr } = await supabase.from('person_profiles').upsert(
        {
          person_name: personName,
          person_name_norm: personNorm,
          role,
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
      queryClient.invalidateQueries({ queryKey: ['person_bio_profile', role, personNorm] });
      toast.success('مشخصات و زندگینامه با موفقیت ذخیره شد.');
      setShowBioModal(false);
    },
    onError: (err: unknown) => {
      toast.error(`خطا در ذخیرهٔ مشخصات: ${extractErrorMessage(err, 'خطای ناشناخته')}`);
    },
  });

  const results = useMemo(() => data?.results || [], [data]);
  const totalCount = data?.totalCount || 0;
  const distinctWorksCount = useMemo(
    () => new Set(results.map((r) => r.work_id).filter(Boolean)).size,
    [results]
  );

  const latinNames = useMemo(() => {
    const set = new Set<string>();
    for (const ed of results) {
      const list = isTranslator ? (ed.translator_fa || []) : (ed.works?.playwright_fa || []);
      const lats = isTranslator ? (ed.translator_latin || []) : (ed.works?.playwright_latin || []);
      const idx = list.findIndex((p) => normalizeFarsi(p) === personNorm);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (list.length === 1 && lats[0]) set.add(lats[0]);
    }
    return [...set];
  }, [results, isTranslator, personNorm]);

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
    for (const ed of results) {
      if (ed.publisher) set.add(ed.publisher);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'fa'));
  }, [results]);

  const hasActiveFilters = Boolean(
    filterText.trim() || filterPublisher || filterStatus !== 'all' || filterMonologue
  );

  const resetLocalFilters = () => {
    setFilterText('');
    setFilterPublisher('');
    setFilterStatus('all');
    setFilterMonologue(false);
  };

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

  const displayLatinName = bioProfile?.latin_name || (latinNames.length > 0 ? latinNames.join(', ') : '');
  const lifespanText =
    bioProfile?.birth_year || bioProfile?.death_year
      ? bioProfile.death_year
        ? `${bioProfile.birth_year || '؟'} – ${bioProfile.death_year}`
        : `تولد: ${bioProfile.birth_year}`
      : null;

  const safeWikiUrl = bioProfile?.wikipedia_url ? sanitizeUrl(bioProfile.wikipedia_url) : 'about:blank';
  const safeWebsiteUrl = bioProfile?.website_url ? sanitizeUrl(bioProfile.website_url) : 'about:blank';
  const hasBioContent = Boolean(
    bioProfile?.bio ||
    lifespanText ||
    bioProfile?.nationality ||
    safeWikiUrl !== 'about:blank' ||
    safeWebsiteUrl !== 'about:blank'
  );

  const refreshProfile = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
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

  const handleSelectPerson = (targetRole: string, targetName: string) => {
    setSelectedEdition(null);
    navigate(`/${targetRole}/${encodeURIComponent(targetName)}`);
  };

  const advancedSearchUrl = isTranslator
    ? `/?tr=${encodeURIComponent(personName)}`
    : `/?pw=${encodeURIComponent(personName)}`;

  return (
    <main className="space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">صفحه اصلی</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={isTranslator ? '/people?tab=translator' : '/people'}
              className="hover:text-accent transition-colors"
            >
              {isTranslator ? 'مترجمان' : 'نمایشنامه‌نویسان'}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold">
            <bdi>{personName}</bdi>
          </li>
        </ol>
      </nav>

      {/* Profile Header + Biography */}
      <section className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent border border-accent/25">
                {isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'}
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
              <p className="text-sm text-ink-muted mt-1" dir="ltr">
                <bdi>{displayLatinName}</bdi>
              </p>
            )}
            {!isLoading && (
              <div className="flex flex-wrap items-center gap-2.5 mt-3 text-sm tabular-nums">
                <span className="px-3 py-1 bg-accent-soft text-accent rounded-lg font-semibold">
                  {formatPersianNumber(distinctWorksCount)} اثر متمایز
                </span>
                <span className="px-3 py-1 bg-subtle text-ink rounded-lg font-semibold">
                  {formatPersianNumber(totalCount)} نسخه / ترجمه ثبت‌شده
                </span>
              </div>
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
          {(lifespanText || bioProfile?.nationality || safeWikiUrl !== 'about:blank' || safeWebsiteUrl !== 'about:blank') && (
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
                  <span><bdi>{bioProfile.nationality}</bdi></span>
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
              زندگینامهٔ کوتاه و مشخصات عمومی برای <bdi className="font-semibold text-ink">{personName}</bdi> هنوز تکمیل نشده است.
            </p>
          )}

          {user?.id && contactStatus && !contactStatus.is_claimed && (
            <div className="pt-1">
              <Link
                to={`/account?tab=profile&claimPerson=${encodeURIComponent(personName)}&claimRole=${role}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>این صفحه متعلق به شماست؟ درخواست اتصال حساب کاربری</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div role="alert" className="surface-card p-4 border-danger rounded-xl flex items-center justify-between gap-3">
          <p className="text-sm text-danger">خطا در بارگذاری آثار. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {totalCount > results.length && !isLoading && (
        <div className="p-3.5 rounded-xl bg-accent-soft border border-accent/25 text-xs text-accent flex flex-wrap items-center justify-between gap-2 tabular-nums">
          <span>
            نمایش {formatPersianNumber(results.length)} مورد از {formatPersianNumber(totalCount)} نسخهٔ ثبت‌شده.
          </span>
          <Link to={advancedSearchUrl} className="font-bold underline">
            مشاهدهٔ همه در جست‌وجوی پیشرفته
          </Link>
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
              placeholder="فیلتر در عنوان، ناشر یا مترجم…"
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

          {publisherOptions.length > 1 && (
            <select
              value={filterPublisher}
              onChange={(e) => setFilterPublisher(e.target.value)}
              aria-label="فیلتر بر اساس ناشر"
              className="min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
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
            className="min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:border-accent cursor-pointer"
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            {PUBLICATION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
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

      {/* Biography Editor Modal (Moderators/Admins) */}
      {showBioModal && (
        <Modal
          onClose={() => setShowBioModal(false)}
          title={hasBioContent ? 'ویرایش زندگینامه و مشخصات' : 'افزودن زندگینامه و مشخصات'}
          subtitle={`${personName} — ${isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'}`}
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
              <label htmlFor="person-bio-text" className="block text-sm font-semibold text-ink mb-1.5">
                زندگینامهٔ کوتاه
              </label>
              <textarea
                id="person-bio-text"
                rows={4}
                value={bioForm.bio}
                onChange={(e) => setBioForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder="معرفی کوتاهی از نویسنده یا مترجم، سبک کاری و مهم‌ترین آثار…"
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="person-birth-year" className="block text-sm font-semibold text-ink mb-1.5">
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
                <label htmlFor="person-death-year" className="block text-sm font-semibold text-ink mb-1.5">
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
                <label htmlFor="person-nationality" className="block text-sm font-semibold text-ink mb-1.5">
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
                <label htmlFor="person-latin-name" className="block text-sm font-semibold text-ink mb-1.5">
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
                <label htmlFor="person-wiki-url" className="block text-sm font-semibold text-ink mb-1.5">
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
                <label htmlFor="person-website-url" className="block text-sm font-semibold text-ink mb-1.5">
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

        {showContactModal && user?.id && (
          <ContactRequestModal
            personName={personName}
            personRole={role}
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
            onClose={() => setLibraryTarget(null)}
          />
        )}
      </Suspense>
    </main>
  );
}
