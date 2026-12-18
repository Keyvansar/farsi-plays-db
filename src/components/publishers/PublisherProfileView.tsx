import React, { Suspense, lazy, useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import {
  Building2,
  Calendar,
  Globe,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import { getEditionFull } from '../submit/submitActions';
import SearchResults from '../search/SearchResults';
import { LazyBookDetailModal, LazyPlayDetailModal } from '../search/detailModalLoaders';
import Modal from '../ui/Modal';
import SortControl from '../ui/SortControl';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  canonicalizePublisher,
  isValidHttpUrl,
  normalizeFarsi,
  normalizePublisherKey,
  sanitizeUrl,
} from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import type { Book, Edition, PublisherProfile, SortOption, Work } from '../../types';

const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));

interface PublisherEditionRpcRow {
  id?: string;
  edition_id?: string;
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
  created_at?: string | null;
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
  productions?: Edition['productions'];
  total_count?: number;
}

function mapRpcRow(row: PublisherEditionRpcRow): Edition {
  return {
    id: row.id || row.edition_id || '',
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
    created_at: row.created_at ?? null,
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
    productions: Array.isArray(row.productions) ? row.productions : [],
  };
}

async function fetchPublisherEditions(
  publisherName: string
): Promise<{ results: Edition[]; totalCount: number }> {
  if (!supabase || !publisherName) return { results: [], totalCount: 0 };

  const RPC_PAGE_SIZE = 500;
  const MAX_RPC_PAGES = 40;
  const seenIds = new Set<string>();
  const collected: Edition[] = [];
  let reportedTotalCount = 0;

  // 1. Primary path: paginated get_publisher_editions(p_publisher, p_limit, p_offset)
  const firstRes = await supabase.rpc('get_publisher_editions', {
    p_publisher: publisherName,
    p_limit: RPC_PAGE_SIZE,
    p_offset: 0,
  });

  if (!firstRes.error && Array.isArray(firstRes.data)) {
    const firstRows = firstRes.data as PublisherEditionRpcRow[];
    reportedTotalCount = Number(firstRows[0]?.total_count || firstRows.length);
    for (const row of firstRows) {
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }

    let offset = firstRows.length;
    for (let page = 1; page < MAX_RPC_PAGES; page++) {
      if (collected.length >= reportedTotalCount || firstRows.length < RPC_PAGE_SIZE) break;
      const nextRes = await supabase.rpc('get_publisher_editions', {
        p_publisher: publisherName,
        p_limit: RPC_PAGE_SIZE,
        p_offset: offset,
      });
      if (nextRes.error || !Array.isArray(nextRes.data)) break;
      const batch = nextRes.data as PublisherEditionRpcRow[];
      if (batch.length === 0) break;
      for (const row of batch) {
        const mapped = mapRpcRow(row);
        if (mapped.id && !seenIds.has(mapped.id)) {
          seenIds.add(mapped.id);
          collected.push(mapped);
        }
      }
      offset += batch.length;
      if (batch.length < RPC_PAGE_SIZE) break;
    }

    return {
      results: collected,
      totalCount: Math.max(reportedTotalCount, collected.length),
    };
  }

  // 2. Fallback for environments where the 3-arg p_offset migration has not yet been pushed:
  //    try legacy 2-arg get_publisher_editions(p_limit: 500), and if truncated or unavailable,
  //    paginate search_editions filtered by canonical publisher key.
  const legacyRes = await supabase.rpc('get_publisher_editions', {
    p_publisher: publisherName,
    p_limit: RPC_PAGE_SIZE,
  });

  if (!legacyRes.error && Array.isArray(legacyRes.data)) {
    const legacyRows = legacyRes.data as PublisherEditionRpcRow[];
    const legacyTotal = Number(legacyRows[0]?.total_count || legacyRows.length);
    if (legacyRows.length >= legacyTotal) {
      const results = legacyRows.map(mapRpcRow);
      return {
        results,
        totalCount: Math.max(legacyTotal, results.length),
      };
    }
    for (const row of legacyRows) {
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }
    reportedTotalCount = legacyTotal;
  }

  const targetKey = normalizePublisherKey(publisherName);
  const SEARCH_PAGE_SIZE = 100;
  const MAX_SEARCH_PAGES = 100;

  for (let pageNumber = 1; pageNumber <= MAX_SEARCH_PAGES; pageNumber++) {
    const { data: fbData, error: fbErr } = await supabase.rpc('search_editions', {
      search_term: publisherName,
      search_scope: 'publisher',
      page_number: pageNumber,
      page_size: SEARCH_PAGE_SIZE,
      sort_by: 'newest',
    });
    if (fbErr) {
      if (collected.length > 0) break;
      throw fbErr;
    }
    const batch = (fbData as PublisherEditionRpcRow[] | null) || [];
    const batchTotal = Number(batch[0]?.total_count || 0);

    for (const row of batch) {
      if (normalizePublisherKey(row.publisher || '') !== targetKey) continue;
      const mapped = mapRpcRow(row);
      if (mapped.id && !seenIds.has(mapped.id)) {
        seenIds.add(mapped.id);
        collected.push(mapped);
      }
    }

    if (batch.length < SEARCH_PAGE_SIZE) break;
    if (batchTotal > 0 && pageNumber * SEARCH_PAGE_SIZE >= batchTotal) break;
  }

  return {
    results: collected,
    totalCount: Math.max(reportedTotalCount, collected.length),
  };
}

async function fetchPublisherProfile(publisherName: string): Promise<PublisherProfile | null> {
  if (!supabase || !publisherName) return null;
  const norm = normalizeFarsi(publisherName);
  const { data, error } = await supabase
    .from('publisher_profiles')
    .select('*')
    .eq('publisher_name_norm', norm)
    .maybeSingle();

  if (error) return null;
  return (data as PublisherProfile | null) || null;
}

interface PublisherInfoFormState {
  description: string;
  city: string;
  founded_year: string;
  website_url: string;
}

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

  const filteredAndSortedResults = useMemo(() => {
    const q = normalizeFarsi(filterText.trim()).toLowerCase();
    const filtered = results.filter((ed) => {
      if (filterStatus !== 'all' && ed.publication_status !== filterStatus) return false;
      if (q) {
        const hay = normalizeFarsi(
          [
            ed.title_fa,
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

    const getWrittenSortKey = (ed: Edition): number | null => {
      if (ed.original_year == null) return null;
      return ed.original_year_calendar === 'solar' ? ed.original_year + 621 : ed.original_year;
    };

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return (a.publication_year_solar ?? 99999) - (b.publication_year_solar ?? 99999);
        case 'written_year_desc':
          return (getWrittenSortKey(b) ?? -99999) - (getWrittenSortKey(a) ?? -99999);
        case 'written_year_asc':
          return (getWrittenSortKey(a) ?? 99999) - (getWrittenSortKey(b) ?? 99999);
        case 'title_asc':
          return (a.title_fa || '').localeCompare(b.title_fa || '', 'fa');
        case 'title_desc':
          return (b.title_fa || '').localeCompare(a.title_fa || '', 'fa');
        case 'pages_desc':
          return (b.page_count ?? -1) - (a.page_count ?? -1);
        case 'pages_asc':
          return (a.page_count ?? 999999) - (b.page_count ?? 999999);
        case 'cast_asc':
          return (a.cast_total ?? 999999) - (b.cast_total ?? 999999);
        case 'cast_desc':
          return (b.cast_total ?? -1) - (a.cast_total ?? -1);
        case 'created_desc': {
          const tb = b.created_at ? Date.parse(b.created_at) : 0;
          const ta = a.created_at ? Date.parse(a.created_at) : 0;
          return tb - ta;
        }
        case 'created_asc': {
          const ta = a.created_at ? Date.parse(a.created_at) : Number.MAX_SAFE_INTEGER;
          const tb = b.created_at ? Date.parse(b.created_at) : Number.MAX_SAFE_INTEGER;
          return ta - tb;
        }
        case 'newest':
        default:
          return (b.publication_year_solar ?? -1) - (a.publication_year_solar ?? -1);
      }
    });
  }, [results, filterText, filterStatus, sortBy]);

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
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">صفحه اصلی</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/publishers" className="hover:text-accent transition-colors">ناشران</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold">
            <bdi>{displayPublisherName}</bdi>
          </li>
        </ol>
      </nav>

      {/* Publisher Header */}
      <section className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent border border-accent/25 mb-2">
              <Building2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>ناشر</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              <bdi>{displayPublisherName}</bdi>
            </h1>
            {!isLoading && (
              <div className="flex flex-wrap items-center gap-2.5 mt-3 text-sm tabular-nums">
                <span className="px-3 py-1 bg-accent-soft text-accent rounded-lg font-semibold">
                  {formatPersianNumber(totalCount)} نمایشنامهٔ ثبت‌شده
                </span>
                {distinctBooksCount > 0 && (
                  <span className="px-3 py-1 bg-subtle text-ink rounded-lg font-semibold">
                    {formatPersianNumber(distinctBooksCount)} کتاب
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canModerate && (
              <button
                type="button"
                onClick={openInfoModal}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-border-strong text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{hasInfoContent ? 'ویرایش اطلاعات ناشر' : 'افزودن اطلاعات ناشر'}</span>
              </button>
            )}
            <Link
              to={advancedSearchUrl}
              className="inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent-soft text-accent border border-accent/25 hover:opacity-85 transition-opacity"
            >
              جست‌وجو در آثار این ناشر
            </Link>
          </div>
        </div>

        {/* Publisher Details */}
        <div className="pt-4 border-t border-border space-y-3">
          {(pubProfile?.city || pubProfile?.founded_year || safeWebsiteUrl !== 'about:blank') && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted tabular-nums">
              {pubProfile?.city && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span><bdi>{pubProfile.city}</bdi></span>
                </span>
              )}
              {pubProfile?.founded_year && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>تأسیس: {pubProfile.founded_year}</span>
                </span>
              )}
              {safeWebsiteUrl !== 'about:blank' && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>وب‌سایت رسمی ناشر</span>
                </a>
              )}
            </div>
          )}

          {pubProfile?.description ? (
            <p className="text-sm text-ink leading-relaxed max-w-[72ch]">
              <bdi>{pubProfile.description}</bdi>
            </p>
          ) : (
            <p className="text-xs text-ink-muted">
              توضیحات و مشخصات رسمی برای <bdi className="font-semibold text-ink">{publisherName}</bdi> هنوز ثبت نشده است.
            </p>
          )}
        </div>
      </section>

      {error && (
        <div role="alert" className="surface-card p-4 border-danger rounded-xl flex items-center justify-between gap-3">
          <p className="text-sm text-danger">خطا در بارگذاری آثار این ناشر. لطفاً دوباره تلاش کنید.</p>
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
              placeholder="فیلتر در عنوان، نویسنده یا مترجم…"
              aria-label="فیلتر متنی در آثار ناشر"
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
      />

      {/* Publisher Info Editor Modal (Moderators/Admins) */}
      {showInfoModal && (
        <Modal
          onClose={() => setShowInfoModal(false)}
          title={hasInfoContent ? 'ویرایش اطلاعات ناشر' : 'افزودن اطلاعات ناشر'}
          subtitle={publisherName}
          maxWidth="max-w-lg"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveInfoMutation.mutate(infoForm);
            }}
            className="p-6 space-y-4"
          >
            <div>
              <label htmlFor="pub-desc" className="block text-sm font-semibold text-ink mb-1.5">
                معرفی کوتاه ناشر
              </label>
              <textarea
                id="pub-desc"
                rows={4}
                value={infoForm.description}
                onChange={(e) => setInfoForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="دربارهٔ فعالیت این نشر در حوزهٔ نمایشنامه و ادبیات نمایشی…"
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pub-city" className="block text-sm font-semibold text-ink mb-1.5">
                  شهر
                </label>
                <input
                  id="pub-city"
                  type="text"
                  value={infoForm.city}
                  onChange={(e) => setInfoForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="مثال: تهران"
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
              <div>
                <label htmlFor="pub-founded" className="block text-sm font-semibold text-ink mb-1.5">
                  سال تأسیس
                </label>
                <input
                  id="pub-founded"
                  type="text"
                  value={infoForm.founded_year}
                  onChange={(e) => setInfoForm((p) => ({ ...p, founded_year: e.target.value }))}
                  placeholder="مثال: ۱۳۶۳"
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pub-website" className="block text-sm font-semibold text-ink mb-1.5">
                وب‌سایت رسمی
              </label>
              <input
                id="pub-website"
                type="url"
                dir="ltr"
                value={infoForm.website_url}
                onChange={(e) => setInfoForm((p) => ({ ...p, website_url: e.target.value }))}
                placeholder="https://example.com"
                className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 text-sm"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink-muted hover:text-ink hover:bg-subtle text-sm font-semibold transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saveInfoMutation.isPending}
                aria-busy={saveInfoMutation.isPending}
                className="min-h-[42px] px-6 py-2 rounded-xl bg-accent text-accent-fg font-bold text-sm hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saveInfoMutation.isPending ? 'در حال ذخیره…' : 'ذخیرهٔ اطلاعات'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modals */}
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
