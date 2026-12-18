import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronLeft,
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
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import EditHistorySection from './EditHistorySection';
import PlayDetailBody from './PlayDetailBody';
import BookAddIcon from '../ui/BookAddIcon';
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

  const libraryEntry = libraryEntryMap.get(edition.id) || null;

  return (
    <main className="max-w-4xl mx-auto space-y-5 sm:space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">صفحه اصلی</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold break-words">
            <bdi>{edition.title_fa}</bdi>
          </li>
        </ol>
      </nav>

      {/* Main Play Sheet */}
      <article className="surface-card rounded-2xl overflow-hidden">
        <header className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-3xl font-extrabold leading-snug text-ink break-words [text-wrap:balance]">
                <bdi>{edition.title_fa}</bdi>
              </h1>
              {edition.is_verified ? (
                <span title="تأییدشده" aria-label="تأییدشده" className="text-success">
                  <CheckCircle2 className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft border border-warning/30 text-warning text-xs font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>تأییدنشده</span>
                </span>
              )}
            </div>
            {(work?.original_title || work?.title_en) && (
              <p className="text-sm text-ink-muted leading-relaxed break-words" dir="auto">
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

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 shrink-0">
            {user?.id ? (
              <button
                type="button"
                onClick={() => setShowLibraryModal(true)}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  libraryEntry
                    ? 'border-accent/35 bg-accent-soft text-accent hover:border-accent'
                    : 'border-border-strong bg-surface hover:border-accent hover:text-accent text-ink'
                }`}
              >
                {libraryEntry ? (
                  <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <BookAddIcon className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">{formatPlayLibraryLabel(libraryEntry)}</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
              >
                <BookAddIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">افزودن به کتابخانه</span>
              </Link>
            )}

            <button
              type="button"
              onClick={handleCopyPermalink}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink transition-colors cursor-pointer shrink-0"
            >
              {copied ? (
                <Check className="w-4 h-4 text-success shrink-0" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Link2 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">{copied ? 'کپی شد' : 'کپی لینک مستقیم'}</span>
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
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
          />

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
                    className="flex items-start justify-between gap-3 p-3 rounded-xl bg-subtle hover:bg-accent-soft border border-border hover:border-accent/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink flex items-start gap-1.5 min-w-0 leading-snug">
                        <bdi className="line-clamp-2 break-words">{ed.title_fa}</bdi>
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
                      <p className="text-xs text-ink-muted mt-0.5 tabular-nums leading-relaxed">
                        {[
                          ed.translator_fa?.length ? joinNamesFromArray(ed.translator_fa) : null,
                          ed.publisher,
                          ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-ink-muted shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <EditHistorySection
            editionId={edition.id}
            createdAt={edition.created_at}
            canModerate={canModerate}
          />
        </div>

        {/* Action Footer */}
        <footer className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-border bg-subtle/40 flex flex-wrap items-center justify-between gap-2.5">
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
