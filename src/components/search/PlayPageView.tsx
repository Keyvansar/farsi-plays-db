import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  ExternalLink,
  Flag,
  Link2,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { getEditionFull } from '../submit/submitActions';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { recordEditionInteraction } from '../../utils/editionPopularity';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useLibraryEntryMap } from '../../hooks/useUserAccount';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import {
  formatPersianNumber,
  formatPersianYear,
  formatWrittenYear,
} from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getReadingStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import EditHistorySection from './EditHistorySection';
import ProductionsSection from './ProductionsSection';
import PlayScriptAndContactSection from './PlayScriptAndContactSection';
import type { Edition, Work } from '../../types';

const EditModal = lazy(() => import('./EditModal'));
const OwnerStagedPlayEditModal = lazy(() => import('./OwnerStagedPlayEditModal'));
const OwnerUnproducedPlayEditModal = lazy(() => import('./OwnerUnproducedPlayEditModal'));
const EditSuggestModal = lazy(() => import('./EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('./DeleteConfirmModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));

interface OtherEditionRow {
  id: string;
  title_fa: string;
  translator_fa: string[] | null;
  publisher: string | null;
  publication_year_solar: number | null;
  is_verified?: boolean;
}

async function fetchOtherEditions(
  workId: string,
  currentId: string,
  work?: Partial<Work> | null,
  titleHint?: string | null
): Promise<OtherEditionRow[]> {
  if (!workId) return [];
  const all = await fetchWorkEditionsForComparison(workId, { work, titleHint });
  return all.filter((ed) => ed.id !== currentId);
}

interface PlayPageViewProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
}

export default function PlayPageView({ user, canModerate = false }: PlayPageViewProps) {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showOwnerEditModal, setShowOwnerEditModal] = useState(false);
  const [suggestMode, setSuggestMode] = useState<'suggest' | 'flag' | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showLibraryModal, setShowLibraryModal] = useState(false);

  const {
    entryMap: libraryEntryMap,
    lists: libraryLists,
    tags: libraryTags,
    preferences: libraryPreferences,
  } = useLibraryEntryMap(user?.id);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const {
    data: edition,
    isLoading,
    isError,
    refetch,
  } = useQuery<Edition | null>({
    queryKey: ['play_page', id],
    queryFn: () => (id ? getEditionFull(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (edition?.id) {
      recordEditionInteraction(edition.id);
    }
  }, [edition?.id]);

  const workId = edition?.works?.id || edition?.work_id || '';
  const { data: otherEditions = [] } = useQuery<OtherEditionRow[]>({
    queryKey: ['play_other_editions', workId, edition?.id],
    queryFn: () => fetchOtherEditions(workId, edition!.id, edition?.works, edition?.title_fa),
    enabled: Boolean(workId && edition?.id),
    staleTime: 60 * 1000,
  });

  const work = edition?.works;
  const playwrightNames = work?.playwright_fa || [];
  const translatorNames = edition?.translator_fa || [];

  usePageMeta({
    title: edition
      ? playwrightNames.length > 0
        ? `${edition.title_fa} — ${joinNamesFromArray(playwrightNames)}`
        : edition.title_fa
      : 'مشخصات نمایشنامه',
    description: edition
      ? [
          `نمایشنامه «${edition.title_fa}»`,
          playwrightNames.length > 0 ? `اثر ${joinNamesFromArray(playwrightNames)}` : null,
          translatorNames.length > 0 ? `ترجمهٔ ${joinNamesFromArray(translatorNames)}` : null,
          edition.publisher ? `ناشر: ${edition.publisher}` : null,
          edition.synopsis || null,
        ]
          .filter(Boolean)
          .join(' • ')
      : undefined,
  });

  const handleCopyPermalink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success('لینک مستقیم نمایشنامه کپی شد.');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('کپی لینک ممکن نشد.');
    }
  };

  const refreshData = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
    queryClient.invalidateQueries({ queryKey: ['play_page', id] });
  };

  if (isLoading) {
    return (
      <main className="max-w-4xl mx-auto space-y-4" dir="rtl" role="status" aria-live="polite">
        <div className="h-6 w-48 bg-subtle rounded animate-pulse" />
        <div className="surface-card rounded-2xl p-6 space-y-4 animate-pulse">
          <div className="h-8 w-2/3 bg-subtle rounded" />
          <div className="h-4 w-1/3 bg-subtle rounded" />
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="h-16 bg-subtle rounded-xl" />
            <div className="h-16 bg-subtle rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main role="alert" className="max-w-2xl mx-auto surface-card rounded-2xl p-8 text-center space-y-4" dir="rtl">
        <p className="text-sm font-medium text-danger">
          خطا در بارگذاری اطلاعات نمایشنامه. لطفاً اتصال را بررسی کنید و دوباره تلاش کنید.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
          <span>تلاش مجدد</span>
        </button>
      </main>
    );
  }

  if (!edition) {
    return (
      <main className="max-w-lg mx-auto py-16 text-center space-y-4" dir="rtl">
        <h1 className="text-2xl font-bold text-ink">نمایشنامه یافت نشد</h1>
        <p className="text-sm text-ink-muted">
          این شناسه وجود ندارد یا نمایشنامه هنوز منتشر نشده است.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[42px] px-5 py-2.5 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover transition-colors"
        >
          بازگشت به فهرست نمایشنامه‌ها
        </Link>
      </main>
    );
  }

  const tags = edition.edition_tags?.map((et) => et.taxonomy?.label_fa).filter(Boolean) || [];
  const refs = edition.external_references || [];
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work?.source_language,
    edition.original_year_calendar
  );

  return (
    <main className="max-w-4xl mx-auto space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">صفحه اصلی</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold">
            <bdi>{edition.title_fa}</bdi>
          </li>
        </ol>
      </nav>

      {/* Main Play Sheet */}
      <article className="surface-card rounded-2xl overflow-hidden">
        {/* Header */}
        <header className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
                <bdi>{edition.title_fa}</bdi>
              </h1>
              {edition.is_verified ? (
                <span
                  title="تأییدشده"
                  aria-label="تأییدشده"
                  className="text-success"
                >
                  <CheckCircle2 className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft border border-warning/30 text-warning text-xs font-semibold"
                >
                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>تأییدنشده</span>
                </span>
              )}
            </div>
            {(work?.original_title || work?.title_en) && (
              <p className="text-sm text-ink-muted" dir="auto">
                {[work.original_title, work.title_en]
                  .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
                  .map((t, idx) => (
                    <React.Fragment key={t}>
                      {idx > 0 && ' — '}
                      <bdi>{t}</bdi>
                    </React.Fragment>
                  ))}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {user?.id ? (
              (() => {
                const entry = libraryEntryMap.get(edition.id) || null;
                const label = entry
                  ? [
                      entry.is_owned ? 'دارم' : null,
                      entry.reading_status ? getReadingStatusLabel(entry.reading_status) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'در کتابخانه'
                  : 'افزودن به کتابخانه';
                return (
                  <button
                    type="button"
                    onClick={() => setShowLibraryModal(true)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      entry
                        ? 'border-accent/35 bg-accent-soft text-accent hover:border-accent'
                        : 'border-border-strong bg-surface hover:border-accent hover:text-accent text-ink'
                    }`}
                  >
                    <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })()
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
              >
                <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>افزودن به کتابخانه</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleCopyPermalink}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <Check className="w-4 h-4 text-success" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Link2 className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? 'کپی شد' : 'کپی لینک مستقیم'}</span>
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-6 space-y-6">
          {!edition.is_verified && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-warning-soft border border-warning/30 text-sm text-ink"
            >
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
              <div>
                <span className="font-bold text-warning">تأییدنشده:</span>{' '}
                <span>این اثر توسط یکی از کاربران ثبت شده و هنوز به تأیید ویراستاران نرسیده است.</span>
              </div>
            </div>
          )}

          {/* Core Metadata */}
          <section>
            <h2 className="text-sm font-bold text-accent mb-3">اطلاعات اصلی</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-ink-muted">نویسنده:</span>{' '}
                {playwrightNames.length > 0 ? (
                  playwrightNames.map((pw, idx) => (
                    <React.Fragment key={pw}>
                      {idx > 0 && <span className="text-ink-muted">، </span>}
                      <Link
                        to={`/person/${encodeURIComponent(pw)}`}
                        className="font-bold text-accent hover:underline"
                      >
                        <bdi>{pw}</bdi>
                      </Link>
                    </React.Fragment>
                  ))
                ) : (
                  <strong className="text-ink">نامشخص</strong>
                )}
              </div>

              {translatorNames.length > 0 && (
                <div>
                  <span className="text-ink-muted">مترجم:</span>{' '}
                  {translatorNames.map((tr, idx) => (
                    <React.Fragment key={tr}>
                      {idx > 0 && <span className="text-ink-muted">، </span>}
                      <Link
                        to={`/person/${encodeURIComponent(tr)}`}
                        className="font-bold text-accent hover:underline"
                      >
                        <bdi>{tr}</bdi>
                      </Link>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <div>
                <span className="text-ink-muted">زبان اصلی اثر:</span>{' '}
                <strong className="text-ink">
                  {getSourceLanguageLabel(work?.source_language)}
                </strong>
              </div>

              {edition.translated_from_language && (
                <div>
                  <span className="text-ink-muted">ترجمه از زبان غیراصلی:</span>{' '}
                  <strong className="text-ink">
                    {getSourceLanguageLabel(edition.translated_from_language)}
                  </strong>
                </div>
              )}

              <div>
                <span className="text-ink-muted">وضعیت انتشار:</span>{' '}
                <strong className="text-ink">
                  {getPublicationStatusLabel(edition.publication_status)}
                </strong>
              </div>

              {writtenYearLabel && (
                <div>
                  <span className="text-ink-muted">تاریخ نگارش:</span>{' '}
                  <strong className="text-ink tabular-nums">{writtenYearLabel}</strong>
                </div>
              )}

              {work?.playwright_latin && work.playwright_latin.length > 0 && (
                <div>
                  <span className="text-ink-muted">نویسنده (لاتین):</span>{' '}
                  <strong className="text-ink" dir="ltr">
                    {joinNamesFromArray(work.playwright_latin)}
                  </strong>
                </div>
              )}

              {edition.translator_latin && edition.translator_latin.length > 0 && (
                <div>
                  <span className="text-ink-muted">مترجم (لاتین):</span>{' '}
                  <strong className="text-ink" dir="ltr">
                    {joinNamesFromArray(edition.translator_latin)}
                  </strong>
                </div>
              )}
            </div>
          </section>

          {/* Stage Productions Timeline (Phase 2) */}
          <ProductionsSection
            edition={edition}
            user={user}
            canModerate={canModerate}
            onProductionAdded={() => refreshData()}
            onProductionChanged={() => refreshData()}
          />

          {/* Publication */}
          {((edition.publication_status !== 'staged_unpublished' &&
            edition.publication_status !== 'unproduced') ||
            edition.publisher ||
            edition.isbn ||
            edition.publication_year_solar ||
            edition.publication_year_gregorian ||
            edition.page_count ||
            edition.book_id) && (
          <section className="pt-4 border-t border-border">
            <h2 className="text-sm font-bold text-accent mb-3">نشر</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm tabular-nums">
              <div>
                <span className="text-ink-muted">ناشر:</span>{' '}
                {edition.publisher ? (
                  <Link
                    to={`/publishers/${encodeURIComponent(edition.publisher)}`}
                    className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <bdi>{edition.publisher}</bdi>
                  </Link>
                ) : (
                  <strong className="text-ink">—</strong>
                )}
              </div>
              <div>
                <span className="text-ink-muted">سال شمسی:</span>{' '}
                <strong className="text-ink">
                  {edition.publication_year_solar ? formatPersianYear(edition.publication_year_solar) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">سال میلادی:</span>{' '}
                <strong className="text-ink" dir="ltr">
                  {edition.publication_year_gregorian ? formatPersianYear(edition.publication_year_gregorian) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">شابک:</span>{' '}
                <strong className="text-ink" dir="ltr">{edition.isbn || '—'}</strong>
              </div>
              {edition.page_count && (
                <div>
                  <span className="text-ink-muted">تعداد صفحات:</span>{' '}
                  <strong className="text-ink">{formatPersianNumber(edition.page_count)} صفحه</strong>
                </div>
              )}
              {edition.book_id && (
                <div>
                  <span className="text-ink-muted">کتاب مرجع:</span>{' '}
                  <Link
                    to={`/book/${edition.book_id}`}
                    className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <bdi>{edition.book_title_fa || edition.collection_title || 'مشاهدهٔ کتاب'}</bdi>
                  </Link>
                </div>
              )}
            </div>
          </section>
          )}

          {/* Cast & Duration */}
          {(edition.cast_total != null || edition.duration_minutes != null || (edition.cast_age_groups?.length || 0) > 0) && (
            <section className="pt-4 border-t border-border space-y-2">
              <h2 className="text-sm font-bold text-accent mb-3">بازیگران و اجرا</h2>
              <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
                {edition.cast_total != null && (
                  <span>
                    <span className="text-ink-muted">تعداد بازیگران:</span>{' '}
                    <strong className="text-ink">
                      {edition.cast_total === 1 ? 'مونولوگ (۱ نفر)' : `${formatPersianNumber(edition.cast_total)} نفر`}
                    </strong>
                    {(edition.cast_men || edition.cast_women || edition.cast_nonspecific) ? (
                      <span className="text-ink-muted ms-1.5 text-xs">
                        (
                        {[
                          edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
                          edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
                          edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                        )
                      </span>
                    ) : null}
                  </span>
                )}
                {edition.duration_minutes != null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <strong className="text-ink">{formatPersianNumber(edition.duration_minutes)} دقیقه</strong>
                  </span>
                )}
              </div>
              {edition.cast_age_groups && edition.cast_age_groups.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-xs text-ink-muted">رده‌های سنی:</span>
                  {edition.cast_age_groups.map((g) => (
                    <span key={g} className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-xs font-semibold">
                      {getCastAgeGroupLabel(g)}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Synopsis */}
          {edition.synopsis && (
            <section className="pt-4 border-t border-border">
              <h2 className="text-sm font-bold text-accent mb-3">خلاصه</h2>
              <p className="text-sm text-ink leading-relaxed max-w-[70ch]">
                <bdi>{edition.synopsis}</bdi>
              </p>
            </section>
          )}

          {/* PDF Script Sample & Privacy-Preserving Contact Relay (Phase 3) */}
          <PlayScriptAndContactSection edition={edition} user={user} />

          {/* Tags */}
          {tags.length > 0 && (
            <section className="pt-4 border-t border-border">
              <h2 className="text-sm font-bold text-accent mb-3">برچسب‌ها</h2>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span key={tag} className="px-3 py-1 bg-subtle text-ink rounded-full text-xs font-medium">
                    <bdi>{tag}</bdi>
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* External References */}
          {refs.length > 0 && (
            <section className="pt-4 border-t border-border">
              <h2 className="text-sm font-bold text-accent mb-3">لینک‌های خارجی</h2>
              <div className="space-y-2">
                {refs.map((ref, idx) => {
                  const safeHref = sanitizeUrl(ref.url);
                  if (safeHref === 'about:blank') return null;
                  let host = '';
                  try {
                    host = new URL(safeHref).hostname.replace(/^www\./, '');
                  } catch {
                    host = ref.url;
                  }
                  return (
                    <a
                      key={ref.id || `${ref.url}-${idx}`}
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border hover:border-accent/30 transition-colors group"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <ExternalLink className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="text-sm font-medium text-ink group-hover:text-accent truncate">
                          {ref.title ? <bdi>{ref.title}</bdi> : <bdi dir="ltr">{host}</bdi>}
                        </span>
                      </span>
                      <span className="text-xs text-ink-muted shrink-0 truncate max-w-[160px]" dir="ltr">
                        {host}
                      </span>
                    </a>
                  );
                })}
              </div>
            </section>
          )}

          {/* Other Editions */}
          {otherEditions.length > 0 && (
            <section className="pt-4 border-t border-border">
              <h2 className="text-sm font-bold text-accent mb-3">
                نسخه‌های دیگر این اثر ({formatPersianNumber(otherEditions.length)})
              </h2>
              <div className="space-y-2">
                {otherEditions.map((ed) => (
                  <Link
                    key={ed.id}
                    to={`/play/${ed.id}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-subtle hover:bg-accent-soft border border-border hover:border-accent/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink flex items-center gap-1.5 min-w-0">
                        <bdi className="truncate">{ed.title_fa}</bdi>
                        {ed.is_verified && (
                          <span
                            title="تأییدشده"
                            aria-label="تأییدشده"
                            className="inline-flex items-center justify-center shrink-0 text-success"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                            <span className="sr-only">تأییدشده</span>
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                        {[
                          ed.translator_fa?.length ? joinNamesFromArray(ed.translator_fa) : null,
                          ed.publisher,
                          ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Edit History (lazy-loaded on expand, moderators only) */}
          <EditHistorySection editionId={edition.id} canModerate={canModerate} />
        </div>

        {/* Action Footer */}
        <footer className="px-6 py-4 border-t border-border bg-subtle/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {canModerate && (
              <button
                type="button"
                onClick={() => setShowEditModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>ویرایش</span>
              </button>
            )}
            {!canModerate && edition.can_edit_play && (
              <button
                type="button"
                onClick={() => setShowOwnerEditModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>ویرایش مشخصات نمایشنامه</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSuggestMode('suggest')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>پیشنهاد ویرایش</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSuggestMode('flag')}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-warning hover:bg-warning-soft transition-colors cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>گزارش خطا</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>حذف</span>
            </button>
          </div>
        </footer>
      </article>

      {/* Modals */}
      <Suspense fallback={null}>
        {showEditModal && (
          <EditModal
            edition={edition}
            user={user}
            canModerate={canModerate}
            onClose={() => setShowEditModal(false)}
            onSubmitted={() => {
              setShowEditModal(false);
              refreshData();
            }}
          />
        )}

        {showOwnerEditModal &&
          (edition.publication_status === 'unproduced' ? (
            <OwnerUnproducedPlayEditModal
              edition={edition}
              userId={user?.id}
              onClose={() => setShowOwnerEditModal(false)}
              onSaved={() => {
                setShowOwnerEditModal(false);
                refreshData();
              }}
            />
          ) : (
            <OwnerStagedPlayEditModal
              edition={edition}
              onClose={() => setShowOwnerEditModal(false)}
              onSaved={() => {
                setShowOwnerEditModal(false);
                refreshData();
              }}
            />
          ))}

        {suggestMode && (
          <EditSuggestModal
            edition={edition}
            user={user}
            mode={suggestMode}
            onClose={() => setSuggestMode(null)}
            onSubmitted={() => {
              setSuggestMode(null);
              refreshData();
            }}
          />
        )}

        {showDeleteModal && (
          <DeleteConfirmModal
            edition={edition}
            user={user}
            onClose={() => setShowDeleteModal(false)}
            onSubmitted={() => {
              setShowDeleteModal(false);
              refreshData();
            }}
          />
        )}

        {showLibraryModal && user?.id && (
          <LibraryEntryModal
            userId={user.id}
            editionId={edition.id}
            editionTitle={edition.title_fa}
            initialEntry={libraryEntryMap.get(edition.id) || null}
            lists={libraryLists}
            tags={libraryTags}
            autoFillDates={libraryPreferences.auto_fill_reading_dates}
            onClose={() => setShowLibraryModal(false)}
          />
        )}
      </Suspense>
    </main>
  );
}
