import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Flag,
  Library,
  Link2,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { getEditionFull } from '../../utils/editionReadActions';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { recordEditionInteraction } from '../../utils/editionPopularity';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useLibraryEntryMap } from '../../hooks/useUserAccount';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import EditHistorySection from './EditHistorySection';
import PlayDetailBody from './PlayDetailBody';
import BookAddIcon from '../ui/BookAddIcon';
import ModalOverflowMenu, { type ModalOverflowMenuItem } from '../ui/ModalOverflowMenu';
import { formatPlayLibraryLabel } from './playDetailHelpers';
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
  page_count?: number | null;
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
  const [suggestInitialField, setSuggestInitialField] = useState<string>('');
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
    if (edition?.id && user?.id) {
      recordEditionInteraction(edition.id, true);
    }
  }, [edition?.id, user?.id]);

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
      <main className="max-w-6xl mx-auto" dir="rtl">
        <div className="space-y-4" role="status" aria-live="polite">
          <span className="sr-only">در حال بارگذاری اطلاعات نمایشنامه…</span>
          <div className="h-5 w-44 bg-subtle rounded animate-pulse" />
          <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6 animate-pulse">
            <div className="space-y-2 pb-5 border-b border-border">
              <div className="h-4 w-40 bg-subtle rounded" />
              <div className="h-9 w-2/3 bg-subtle rounded" />
              <div className="h-4 w-1/3 bg-subtle rounded" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-8">
              <div className="space-y-4">
                <div className="h-24 bg-subtle rounded-xl" />
                <div className="h-32 bg-subtle rounded-xl" />
              </div>
              <div className="h-64 bg-subtle rounded-xl" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main className="max-w-2xl mx-auto" dir="rtl">
        <div role="alert" className="surface-card rounded-2xl p-8 text-center space-y-4">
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
        </div>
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

  const isUnproduced = edition.publication_status === 'unproduced';
  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const libraryEntry = libraryEntryMap.get(edition.id) || null;
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work?.source_language,
    edition.original_year_calendar
  );
  const hasPrintYear = Boolean(edition.publication_year_solar || edition.publication_year_gregorian);
  const primaryYear = edition.publication_year_solar
    ? formatPersianYear(edition.publication_year_solar)
    : edition.publication_year_gregorian
      ? formatPersianYear(edition.publication_year_gregorian)
      : writtenYearLabel || null;

  const castBreakdownParts = [
    edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
    edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
    edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
  ].filter((part): part is string => Boolean(part));

  const castHeroValue =
    edition.cast_total != null && edition.cast_total > 0
      ? edition.cast_total === 1
        ? 'مونولوگ (۱ نفر)'
        : castBreakdownParts.length > 0
          ? `${formatPersianNumber(edition.cast_total)} نفر (${castBreakdownParts.join(' · ')})`
          : `${formatPersianNumber(edition.cast_total)} نفر`
      : null;

  const heroFacts: Array<{ label: string; value: string }> = [
    primaryYear
      ? {
          label: hasPrintYear ? 'سال چاپ' : 'سال نگارش',
          value: primaryYear,
        }
      : null,
    castHeroValue ? { label: 'بازیگران', value: castHeroValue } : null,
    edition.duration_minutes != null && edition.duration_minutes > 0
      ? { label: 'مدت تقریبی اجرا', value: `${formatPersianNumber(edition.duration_minutes)} دقیقه` }
      : null,
    edition.page_count || edition.book_total_page_count
      ? {
          label: 'حجم کتاب',
          value: `${formatPersianNumber(edition.page_count || edition.book_total_page_count || 0)} صفحه`,
        }
      : edition.script_sample_path
        ? {
            label: 'نمونهٔ متن',
            value: edition.script_sample_page_count
              ? `PDF (${formatPersianNumber(edition.script_sample_page_count)} صفحه)`
              : 'PDF موجود',
          }
        : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  const subtitleParts = [work?.original_title, work?.title_en].filter(
    (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx
  );

  const overflowItems: ModalOverflowMenuItem[] = [
    {
      key: 'flag',
      label: 'گزارش خطا',
      icon: <Flag className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />,
      tone: 'warning',
      onClick: () => setSuggestMode('flag'),
    },
    {
      key: 'delete',
      label: 'حذف',
      icon: <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />,
      tone: 'danger',
      dividerBefore: true,
      onClick: () => setShowDeleteModal(true),
    },
  ];

  const otherEditionsBlock =
    otherEditions.length > 0 ? (
      <section className="pt-5 border-t border-border">
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-ink">نسخه‌های دیگر این اثر</h2>
          <span className="text-xs text-ink-muted">
            {formatPersianNumber(otherEditions.length)} نسخه
          </span>
        </div>
        <div className="space-y-2">
          {otherEditions.map((ed) => (
            <Link
              key={ed.id}
              to={`/play/${ed.id}`}
              className="group flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl bg-surface border border-border surface-card-interactive transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p className="editorial-title-text text-sm font-semibold text-ink flex items-start gap-1.5 min-w-0 leading-snug">
                  <bdi className="line-clamp-2 break-words" title={ed.title_fa}>{ed.title_fa}</bdi>
                  {ed.is_verified && (
                    <span
                      title="تأییدشده"
                      aria-label="تأییدشده"
                      className="inline-flex items-center justify-center shrink-0 text-success mt-0.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span className="sr-only">تأییدشده</span>
                    </span>
                  )}
                </p>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  {[
                    ed.translator_fa?.length ? `ترجمهٔ ${joinNamesFromArray(ed.translator_fa)}` : null,
                    ed.publisher,
                    ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : null,
                    ed.page_count ? `${formatPersianNumber(ed.page_count)} صفحه` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <ChevronLeft
                className="editorial-chevron w-4 h-4 text-ink-muted shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
    ) : null;

  return (
    <main className="max-w-6xl mx-auto space-y-5" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-xs sm:text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-ink transition-colors">
              صفحه اصلی
            </Link>
          </li>
          {isUnproduced && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link to="/works?pub=unproduced" className="hover:text-ink transition-colors">
                  ویترین آثار اجرانشده
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-medium break-words">
            <bdi>{edition.title_fa}</bdi>
          </li>
        </ol>
      </nav>

      {/* Main Archival Dossier Sheet */}
      <article className="surface-card rounded-2xl p-4 sm:p-8 space-y-6">
        {/* Hero Header with unified actions, byline, and key facts strip */}
        <header className="pb-5 border-b border-border space-y-4">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
            <span className={isUnproduced ? 'font-semibold text-accent' : undefined}>
              {isUnproduced
                ? 'نمایشنامهٔ اجرانشده'
                : isStagedUnpublished
                  ? 'نمایشنامهٔ اجراشده (چاپ‌نشده)'
                  : translatorNames.length > 0
                    ? 'نمایشنامهٔ ترجمه‌شده'
                    : 'نمایشنامه'}
            </span>
            {work?.source_language && (
              <>
                <span aria-hidden="true">·</span>
                <span>{getSourceLanguageLabel(work.source_language)}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            {edition.is_verified ? (
              <span className="inline-flex items-center gap-1 font-medium text-success whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>تأییدشده</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-warning whitespace-nowrap">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>تأییدنشده</span>
              </span>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-ink break-words [text-wrap:balance]">
                <bdi>{edition.title_fa}</bdi>
              </h1>
              {subtitleParts.length > 0 && (
                <p className="text-sm text-ink-muted leading-relaxed break-words" dir="auto">
                  {subtitleParts.map((t, idx) => (
                    <React.Fragment key={t}>
                      {idx > 0 && ' — '}
                      <bdi>{t}</bdi>
                    </React.Fragment>
                  ))}
                </p>
              )}
              {(playwrightNames.length > 0 || translatorNames.length > 0) && (
                <p className="text-sm text-ink leading-relaxed pt-1">
                  {playwrightNames.length > 0 && (
                    <>
                      <span className="text-ink-muted">نوشتهٔ </span>
                      {playwrightNames.map((name, idx) => (
                        <React.Fragment key={name}>
                          {idx > 0 && <span className="text-ink-muted">، </span>}
                          <Link
                            to={`/person/${encodeURIComponent(name)}`}
                            className="font-semibold text-ink hover:text-accent hover:underline underline-offset-4 transition-colors"
                          >
                            <bdi>{name}</bdi>
                          </Link>
                        </React.Fragment>
                      ))}
                    </>
                  )}
                  {playwrightNames.length > 0 && translatorNames.length > 0 && (
                    <span className="text-ink-muted mx-2" aria-hidden="true">
                      ·
                    </span>
                  )}
                  {translatorNames.length > 0 && (
                    <>
                      <span className="text-ink-muted">ترجمهٔ </span>
                      {translatorNames.map((name, idx) => (
                        <React.Fragment key={name}>
                          {idx > 0 && <span className="text-ink-muted">، </span>}
                          <Link
                            to={`/person/${encodeURIComponent(name)}`}
                            className="font-medium text-ink hover:text-accent hover:underline underline-offset-4 transition-colors"
                          >
                            <bdi>{name}</bdi>
                          </Link>
                        </React.Fragment>
                      ))}
                    </>
                  )}
                </p>
              )}
            </div>

            {/* Unified Action Cluster */}
            <div className="flex flex-wrap items-center gap-2">
              {user?.id ? (
                <button
                  type="button"
                  onClick={() => setShowLibraryModal(true)}
                  className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    libraryEntry
                      ? 'border-accent/35 dark:border-accent/45 bg-accent-soft text-accent hover:border-accent'
                      : 'border-transparent bg-accent text-accent-fg hover:bg-accent-hover'
                  }`}
                >
                  {libraryEntry ? (
                    <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <BookAddIcon className="w-4 h-4 shrink-0" />
                  )}
                  <span>{formatPlayLibraryLabel(libraryEntry)}</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <BookAddIcon className="w-4 h-4 shrink-0" />
                  <span>افزودن به کتابخانه</span>
                </Link>
              )}

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {canModerate && (
                  <button
                    type="button"
                    onClick={() => setShowEditModal(true)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 rounded-lg border border-border bg-surface dark:bg-elevated text-ink text-xs font-medium hover:bg-subtle transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>ویرایش</span>
                  </button>
                )}

                {!canModerate && edition.can_edit_play && (
                  <button
                    type="button"
                    onClick={() => setShowOwnerEditModal(true)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 rounded-lg border border-border bg-surface dark:bg-elevated text-ink text-xs font-medium hover:bg-subtle transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>ویرایش</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyPermalink}
                  aria-label={copied ? 'لینک مستقیم کپی شد' : 'کپی لینک مستقیم'}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:bg-subtle text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-success shrink-0" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Link2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span className="sm:hidden">{copied ? 'کپی شد' : 'کپی لینک'}</span>
                  <span className="hidden sm:inline">{copied ? 'کپی شد' : 'کپی لینک مستقیم'}</span>
                </button>

                <ModalOverflowMenu
                  items={overflowItems}
                  label="کنش‌های بیشتر"
                  className=""
                  placement="bottom"
                />
              </div>
            </div>
          </div>

          {heroFacts.length > 0 && (
            <dl className="pt-4 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-3">
              {heroFacts.map((fact) => (
                <div key={fact.label} className="min-w-0">
                  <dt className="text-xs text-ink-muted">{fact.label}</dt>
                  <dd className="text-sm font-semibold text-ink mt-0.5 break-words leading-snug tabular-nums">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </header>

        {/* Body (70/30 asymmetric dossier layout) */}
        <PlayDetailBody
          edition={edition}
          user={user}
          canModerate={canModerate}
          variant="page"
          inRouter
          onProductionAdded={() => refreshData()}
          onProductionChanged={() => refreshData()}
          onCompleteField={(fieldKey) => {
            setSuggestInitialField(fieldKey);
            setSuggestMode('suggest');
          }}
          onCorrectExisting={
            !canModerate && !edition.can_edit_play
              ? () => {
                  setSuggestInitialField('');
                  setSuggestMode('suggest');
                }
              : undefined
          }
          onOpenDirectEdit={
            canModerate
              ? () => setShowEditModal(true)
              : edition.can_edit_play
                ? () => setShowOwnerEditModal(true)
                : undefined
          }
          onManageLibrary={user?.id ? () => setShowLibraryModal(true) : undefined}
          otherEditionsSection={otherEditionsBlock}
          editHistorySection={
            <EditHistorySection
              editionId={edition.id}
              createdAt={edition.created_at}
              canModerate={canModerate}
            />
          }
        />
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
            initialField={suggestMode === 'suggest' ? suggestInitialField : ''}
            onClose={() => {
              setSuggestMode(null);
              setSuggestInitialField('');
            }}
            onSubmitted={() => {
              setSuggestMode(null);
              setSuggestInitialField('');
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
            initialEntry={libraryEntry}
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
