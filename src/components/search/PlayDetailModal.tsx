import React, { useEffect, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BookMarked, CheckCircle2, ChevronLeft, ExternalLink, Library, Link2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getReadingStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import { toast } from 'sonner';
import { getEditionFull } from '../submit/submitActions';
import EditHistorySection from './EditHistorySection';
import ProductionsSection from './ProductionsSection';
import OwnerStagedPlayEditModal from './OwnerStagedPlayEditModal';
import OwnerUnproducedPlayEditModal from './OwnerUnproducedPlayEditModal';
import PlayScriptAndContactSection from './PlayScriptAndContactSection';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { recordEditionInteraction } from '../../utils/editionPopularity';
import type { Edition, UserLibraryEntry, Work } from '../../types';

interface OtherEditionRow {
  id: string;
  title_fa: string;
  translator_fa: string[] | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_status: string;
  is_verified: boolean;
  page_count: number | null;
}

async function fetchOtherEditions(
  workId: string | undefined,
  editionId: string | undefined,
  work?: Partial<Work> | null,
  titleHint?: string | null
): Promise<OtherEditionRow[]> {
  if (!workId || !editionId) return [];
  const all = await fetchWorkEditionsForComparison(workId, { work, titleHint });
  return all.filter((ed) => ed.id !== editionId);
}

export interface PlayDetailModalProps {
  edition: Edition | null | undefined;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onClose: () => void;
  onEdit?: (edition: Edition) => void | Promise<void>;
  onOwnerEdit?: (edition: Edition) => void | Promise<void>;
  onSuggest?: (edition: Edition) => void;
  onFlag?: (edition: Edition) => void;
  onDelete?: (edition: Edition) => void;
  onSwitchEdition?: (edition: Edition) => void;
  onSelectPerson?: (role: string, name: string) => void;
  onSelectBook?: (bookId: string) => void;
  onProductionAdded?: (editionId?: string) => void | Promise<void>;
  onProductionChanged?: () => void | Promise<void>;
  libraryEntry?: UserLibraryEntry | null;
  onOpenLibrary?: (edition: Edition) => void;
}

export default function PlayDetailModal({
  edition,
  user = null,
  canModerate = false,
  onClose,
  onEdit,
  onOwnerEdit,
  onSuggest,
  onFlag,
  onDelete,
  onSwitchEdition,
  onSelectPerson,
  onSelectBook,
  onProductionAdded,
  onProductionChanged,
  libraryEntry = null,
  onOpenLibrary,
}: PlayDetailModalProps) {
  const inRouter = useInRouterContext();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [showLocalOwnerEdit, setShowLocalOwnerEdit] = useState(false);

  const workId = edition?.work_id || edition?.works?.id;
  const editionId = edition?.id;

  useEffect(() => {
    if (editionId) {
      recordEditionInteraction(editionId);
    }
  }, [editionId]);

  const { data: fullEdition, refetch: refetchFullEdition } = useQuery({
    queryKey: ['edition_full', editionId],
    queryFn: () => getEditionFull(editionId || ''),
    enabled: Boolean(editionId && typeof supabase?.rpc === 'function'),
    staleTime: 30 * 1000,
  });

  const {
    data: otherEditions = [],
    isLoading: loadingEditions,
    isError: errorEditions,
    refetch: refetchEditions,
  } = useQuery({
    queryKey: ['other_editions', workId, editionId],
    queryFn: () => fetchOtherEditions(workId, editionId, edition?.works, edition?.title_fa),
    enabled: Boolean(workId && editionId),
  });

  if (!edition) return null;

  const activeEdition: Edition = fullEdition || edition;
  const work = activeEdition.works;
  const tags =
    activeEdition.edition_tags
      ?.map((et) => et.taxonomy?.label_fa)
      .filter((label): label is string => Boolean(label)) || [];
  const refs = activeEdition.external_references || [];

  const handleSwitchEdition = async (targetEdition: OtherEditionRow) => {
    setSwitchingId(targetEdition.id);
    try {
      const full = await getEditionFull(targetEdition.id);
      if (full && onSwitchEdition) {
        onSwitchEdition(full);
      }
    } catch (err) {
      console.error('Error fetching full edition:', err);
      toast.error('خطا در بارگذاری نسخه.');
    } finally {
      setSwitchingId(null);
    }
  };

  const modalSubtitle =
    [work?.original_title, work?.title_en]
      .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
      .join(' — ') || undefined;

  const handleCopyPermalink = async () => {
    try {
      const url = `${window.location.origin}/play/${edition.id}`;
      await navigator.clipboard.writeText(url);
      toast.success('لینک مستقیم نمایشنامه کپی شد.');
    } catch {
      toast.error('کپی لینک ممکن نشد.');
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={activeEdition.title_fa}
      subtitle={modalSubtitle}
      maxWidth="max-w-2xl"
      headerActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyPermalink}
            title="کپی لینک مستقیم"
            aria-label="کپی لینک مستقیم نمایشنامه"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          {inRouter && activeEdition.id && (
            <Link
              to={`/play/${activeEdition.id}`}
              onClick={onClose}
              title="باز کردن صفحهٔ مستقل نمایشنامه"
              aria-label="باز کردن صفحهٔ مستقل نمایشنامه"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors"
            >
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      }
    >
      <div className="p-6 space-y-6">
        {!activeEdition.is_verified && (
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

        {/* Basic Info */}
        <section>
          <h3 className="text-sm font-bold text-accent mb-3">اطلاعات اصلی</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-ink-muted">نویسنده:</span>{' '}
              {work?.playwright_fa && work.playwright_fa.length > 0 && onSelectPerson ? (
                <span className="inline-flex flex-wrap gap-1">
                  {work.playwright_fa.map((pw, idx) => (
                    <React.Fragment key={pw}>
                      {idx > 0 && <span className="text-ink-muted">،</span>}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPerson('playwright', pw);
                        }}
                        className="font-bold text-accent hover:underline cursor-pointer"
                      >
                        <bdi>{pw}</bdi>
                      </button>
                    </React.Fragment>
                  ))}
                </span>
              ) : (
                <strong className="text-ink"><bdi>{joinNamesFromArray(work?.playwright_fa || []) || '—'}</bdi></strong>
              )}
            </div>
            <div>
              <span className="text-ink-muted">مترجم:</span>{' '}
              {activeEdition.translator_fa && activeEdition.translator_fa.length > 0 && onSelectPerson ? (
                <span className="inline-flex flex-wrap gap-1">
                  {activeEdition.translator_fa.map((tr, idx) => (
                    <React.Fragment key={tr}>
                      {idx > 0 && <span className="text-ink-muted">،</span>}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPerson('translator', tr);
                        }}
                        className="font-bold text-accent hover:underline cursor-pointer"
                      >
                        <bdi>{tr}</bdi>
                      </button>
                    </React.Fragment>
                  ))}
                </span>
              ) : (
                <strong className="text-ink"><bdi>{joinNamesFromArray(activeEdition.translator_fa || []) || '—'}</bdi></strong>
              )}
            </div>
            <div>
              <span className="text-ink-muted">زبان اصلی:</span>{' '}
              <strong className="text-ink">{getSourceLanguageLabel(work?.source_language)}</strong>
            </div>
            {activeEdition.translated_from_language && (
              <div>
                <span className="text-ink-muted">ترجمه از زبان غیراصلی:</span>{' '}
                <strong className="text-ink">
                  {getSourceLanguageLabel(activeEdition.translated_from_language)}
                </strong>
              </div>
            )}
            <div>
              <span className="text-ink-muted">وضعیت:</span>{' '}
              <strong className="text-ink">{getPublicationStatusLabel(activeEdition.publication_status)}</strong>
            </div>
            {activeEdition.original_year != null && (
              <div>
                <span className="text-ink-muted">تاریخ نگارش:</span>{' '}
                <strong className="text-ink tabular-nums">
                  {formatWrittenYear(activeEdition.original_year, work?.source_language, activeEdition.original_year_calendar)}
                </strong>
              </div>
            )}
            {work?.playwright_latin && work.playwright_latin.length > 0 && (
              <div>
                <span className="text-ink-muted">نویسنده (لاتین):</span>{' '}
                <strong className="text-ink" dir="ltr">{joinNamesFromArray(work.playwright_latin)}</strong>
              </div>
            )}
            {activeEdition.translator_latin && activeEdition.translator_latin.length > 0 && (
              <div>
                <span className="text-ink-muted">مترجم (لاتین):</span>{' '}
                <strong className="text-ink" dir="ltr">{joinNamesFromArray(activeEdition.translator_latin)}</strong>
              </div>
            )}
            {work?.title_en && (
              <div>
                <span className="text-ink-muted">نام انگلیسی / شناخته‌شده:</span>{' '}
                <strong className="text-ink" dir="ltr">{work.title_en}</strong>
              </div>
            )}
          </div>
        </section>

        {/* Stage Productions Timeline */}
        <ProductionsSection
          edition={activeEdition}
          user={user}
          canModerate={canModerate}
          onProductionAdded={onProductionAdded}
          onProductionChanged={onProductionChanged || onProductionAdded}
        />

        {/* Publication */}
        {((activeEdition.publication_status !== 'staged_unpublished' &&
          activeEdition.publication_status !== 'unproduced') ||
          activeEdition.publisher ||
          activeEdition.isbn ||
          activeEdition.publication_year_solar ||
          activeEdition.publication_year_gregorian ||
          activeEdition.page_count ||
          activeEdition.book_id) && (
          <section className="pt-4 border-t border-border">
            <h3 className="text-sm font-bold text-accent mb-3">نشر</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm tabular-nums">
              <div>
                <span className="text-ink-muted">ناشر:</span>{' '}
                {activeEdition.publisher && inRouter ? (
                  <Link
                    to={`/publishers/${encodeURIComponent(activeEdition.publisher)}`}
                    onClick={onClose}
                    className="font-bold text-accent hover:underline"
                  >
                    <bdi>{activeEdition.publisher}</bdi>
                  </Link>
                ) : (
                  <strong className="text-ink"><bdi>{activeEdition.publisher || '—'}</bdi></strong>
                )}
              </div>
              <div>
                <span className="text-ink-muted">سال شمسی:</span>{' '}
                <strong className="text-ink">
                  {activeEdition.publication_year_solar ? formatPersianYear(activeEdition.publication_year_solar) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">سال میلادی:</span>{' '}
                <strong className="text-ink" dir="ltr">
                  {activeEdition.publication_year_gregorian ? formatPersianYear(activeEdition.publication_year_gregorian) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">شابک:</span>{' '}
                <strong className="text-ink" dir="ltr">{activeEdition.isbn || '—'}</strong>
              </div>
              {activeEdition.is_in_collection || activeEdition.book_is_collection ? (
                <>
                  <div>
                    <span className="text-ink-muted">صفحات نمایشنامه:</span>{' '}
                    <strong className="text-ink">
                      {activeEdition.page_count
                        ? `${formatPersianNumber(activeEdition.page_count)} صفحه`
                        : activeEdition.page_range
                          ? `ص ${activeEdition.page_range}`
                          : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">صفحات کل کتاب:</span>{' '}
                    <strong className="text-ink">
                      {activeEdition.book_total_page_count
                        ? `${formatPersianNumber(activeEdition.book_total_page_count)} صفحه`
                        : '—'}
                    </strong>
                  </div>
                </>
              ) : (
                <div>
                  <span className="text-ink-muted">تعداد صفحات کتاب:</span>{' '}
                  <strong className="text-ink">
                    {activeEdition.page_count || activeEdition.book_total_page_count
                      ? `${formatPersianNumber(activeEdition.page_count || activeEdition.book_total_page_count || 0)} صفحه`
                      : '—'}
                  </strong>
                </div>
              )}
              {(activeEdition.book_title_fa || activeEdition.collection_title) &&
                (activeEdition.is_in_collection || activeEdition.book_is_collection) && (
                  <div className="sm:col-span-2">
                    <span className="text-ink-muted">کتاب مجموعه:</span>{' '}
                    {activeEdition.book_id && onSelectBook ? (
                      <button
                        type="button"
                        onClick={() => onSelectBook(activeEdition.book_id!)}
                        className="inline-flex items-center gap-1.5 font-bold text-accent hover:underline cursor-pointer"
                      >
                        <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <bdi>{activeEdition.book_title_fa || activeEdition.collection_title}</bdi>
                        {(activeEdition.book_play_count ?? 0) > 1 && (
                          <span className="text-xs font-normal text-ink-muted">
                            ({formatPersianNumber(activeEdition.book_play_count ?? 0)} نمایشنامه)
                          </span>
                        )}
                      </button>
                    ) : (
                      <strong className="text-ink">
                        <bdi>{activeEdition.book_title_fa || activeEdition.collection_title}</bdi>
                      </strong>
                    )}
                  </div>
                )}
            </div>
          </section>
        )}

        {/* Cast & Performance Info */}
        <section className="pt-4 border-t border-border">
          <h3 className="text-sm font-bold text-accent mb-3">بازیگران و اجرا</h3>
          {activeEdition.cast_total ? (
            <div className="flex gap-4 text-sm flex-wrap text-ink tabular-nums">
              <span>مرد: <strong>{formatPersianNumber(activeEdition.cast_men || 0)}</strong></span>
              <span>زن: <strong>{formatPersianNumber(activeEdition.cast_women || 0)}</strong></span>
              <span>نامشخص: <strong>{formatPersianNumber(activeEdition.cast_nonspecific || 0)}</strong></span>
              <span>مجموع: <strong>{formatPersianNumber(activeEdition.cast_total)}</strong></span>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">تعداد بازیگران: نامشخص</p>
          )}
          {activeEdition.duration_minutes && (
            <p className="text-sm text-ink mt-2 tabular-nums">
              <span className="text-ink-muted">زمان تقریبی اجرا:</span>{' '}
              <strong>{formatPersianNumber(activeEdition.duration_minutes)} دقیقه</strong>
            </p>
          )}
          {Array.isArray(activeEdition.cast_age_groups) && activeEdition.cast_age_groups.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap mt-2">
              <span className="text-sm text-ink-muted">رده‌های سنی:</span>
              {activeEdition.cast_age_groups.map((group) => (
                <span
                  key={group}
                  className="px-2.5 py-0.5 bg-accent-soft text-accent rounded-full text-xs font-semibold"
                >
                  {getCastAgeGroupLabel(group)}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Synopsis */}
        {activeEdition.synopsis && (
          <section className="pt-4 border-t border-border">
            <h3 className="text-sm font-bold text-accent mb-3">خلاصه</h3>
            <p className="text-sm text-ink max-w-[66ch]"><bdi>{activeEdition.synopsis}</bdi></p>
          </section>
        )}

        {/* PDF Script Sample & Privacy-Preserving Contact Relay (Phase 3) */}
        <PlayScriptAndContactSection edition={activeEdition} user={user} />

        {/* Tags */}
        {tags.length > 0 && (
          <section className="pt-4 border-t border-border">
            <h3 className="text-sm font-bold text-accent mb-3">برچسب‌ها</h3>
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
            <h3 className="text-sm font-bold text-accent mb-3">لینک‌های خارجی</h3>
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

        {/* Other Editions Section */}
        {(otherEditions.length > 0 || loadingEditions || errorEditions) && (
          <section className="pt-4 border-t border-border">
            <h3 className="text-sm font-bold text-accent mb-3">
              نسخه‌های دیگر این اثر
              {otherEditions.length > 0 && (
                <span className="ms-2 text-xs font-normal text-ink-muted tabular-nums">
                  ({formatPersianNumber(otherEditions.length)} نسخه)
                </span>
              )}
            </h3>

            {loadingEditions ? (
              <p className="text-sm text-ink-muted">در حال بارگذاری...</p>
            ) : errorEditions ? (
              <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-danger-soft text-danger text-xs">
                <span>خطا در دریافت نسخه‌های دیگر این اثر.</span>
                <button
                  type="button"
                  onClick={() => refetchEditions()}
                  className="text-accent font-semibold hover:underline cursor-pointer"
                >
                  تلاش مجدد
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {otherEditions.map((ed) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => handleSwitchEdition(ed)}
                    disabled={switchingId === ed.id}
                    className="w-full text-start p-3 rounded-lg border border-border hover:border-accent hover:bg-subtle transition-colors duration-150 group disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex justify-between items-center gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink group-hover:text-accent transition-colors flex items-center gap-1.5">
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
                        <p className="text-xs text-ink-muted mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          {ed.translator_fa && ed.translator_fa.length > 0 && (
                            <span><bdi>{joinNamesFromArray(ed.translator_fa)}</bdi></span>
                          )}
                          {ed.publisher && (
                            <>
                              {ed.translator_fa && ed.translator_fa.length > 0 && <span aria-hidden="true">•</span>}
                              <span><bdi>{ed.publisher}</bdi></span>
                            </>
                          )}
                          {ed.publication_year_solar && (
                            <>
                              {((ed.translator_fa && ed.translator_fa.length > 0) || ed.publisher) && (
                                <span aria-hidden="true">•</span>
                              )}
                              <span>{formatPersianYear(ed.publication_year_solar)}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent shrink-0">
                        <span>{switchingId === ed.id ? '…' : 'مشاهده'}</span>
                        <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Edit History */}
        <EditHistorySection editionId={edition.id} canModerate={canModerate} />
      </div>

      {/* Action Buttons */}
      <div className="sticky bottom-0 bg-overlay border-t border-border px-6 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {canModerate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit?.(activeEdition);
                }}
                className="min-h-[40px] px-4 py-2 bg-accent text-accent-fg rounded-lg font-semibold hover:bg-accent-hover transition-colors duration-150 text-sm cursor-pointer"
              >
                ویرایش
              </button>
            )}
            {!canModerate && activeEdition.can_edit_play && (
              <button
                type="button"
                onClick={() => {
                  if (onOwnerEdit) {
                    onClose();
                    onOwnerEdit(activeEdition);
                  } else {
                    setShowLocalOwnerEdit(true);
                  }
                }}
                className="min-h-[40px] px-4 py-2 bg-accent text-accent-fg rounded-lg font-semibold hover:bg-accent-hover transition-colors duration-150 text-sm cursor-pointer"
              >
                ویرایش مشخصات نمایشنامه
              </button>
            )}
            {onOpenLibrary && (
              <button
                type="button"
                onClick={() => onOpenLibrary(activeEdition)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg font-semibold transition-colors duration-150 text-sm cursor-pointer border ${
                  libraryEntry
                    ? 'bg-accent-soft text-accent border-accent/30 hover:border-accent'
                    : 'bg-surface text-ink border-border-strong hover:border-accent hover:text-accent'
                }`}
              >
                <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {libraryEntry
                    ? [
                        libraryEntry.is_owned ? 'دارم' : null,
                        libraryEntry.reading_status
                          ? getReadingStatusLabel(libraryEntry.reading_status)
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'در کتابخانه'
                    : 'افزودن به کتابخانه'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onSuggest?.(activeEdition);
              }}
              className={`min-h-[40px] px-4 py-2 rounded-lg font-semibold transition-colors duration-150 text-sm cursor-pointer ${
                canModerate || activeEdition.can_edit_play
                  ? 'bg-subtle text-ink border border-border hover:bg-border/50'
                  : 'bg-accent text-accent-fg hover:bg-accent-hover'
              }`}
            >
              پیشنهاد
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onFlag?.(activeEdition);
              }}
              className="min-h-[38px] px-3 py-1.5 text-warning hover:bg-warning-soft rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer"
            >
              گزارش
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete?.(activeEdition);
              }}
              className="min-h-[38px] px-3 py-1.5 text-danger hover:bg-danger-soft rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer"
            >
              حذف
            </button>
          </div>
        </div>
      </div>

      {showLocalOwnerEdit &&
        (activeEdition.publication_status === 'unproduced' ? (
          <OwnerUnproducedPlayEditModal
            edition={activeEdition}
            userId={user?.id}
            onClose={() => setShowLocalOwnerEdit(false)}
            onSaved={() => {
              setShowLocalOwnerEdit(false);
              refetchFullEdition();
              onProductionAdded?.(activeEdition.id);
            }}
          />
        ) : (
          <OwnerStagedPlayEditModal
            edition={activeEdition}
            onClose={() => setShowLocalOwnerEdit(false)}
            onSaved={() => {
              setShowLocalOwnerEdit(false);
              refetchFullEdition();
              onProductionAdded?.(activeEdition.id);
            }}
          />
        ))}
    </Modal>
  );
}
