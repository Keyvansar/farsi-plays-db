import React, { Suspense, lazy, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  Feather,
  Flag,
  Languages,
  Library,
  Link2,
  Pencil,
  Users,
} from 'lucide-react';
import Modal from '../ui/Modal';
import { getBookDetail } from '../../hooks/useSearchBooks';
import { getEditionFull } from '../submit/submitActions';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getPublicationStatusLabel, getReadingStatusLabel } from '../../constants/editionConstants';
import { toast } from 'sonner';
import type { Book, Edition, UserBookLibraryEntry } from '../../types';

const BookEditModal = lazy(() => import('./BookEditModal'));
const BookEditSuggestModal = lazy(() => import('./BookEditSuggestModal'));
const EditSuggestModal = lazy(() => import('./EditSuggestModal'));

function arraysDiffer(a: string[] = [], b: string[] = []): boolean {
  const normA = (a || []).filter(Boolean).sort();
  const normB = (b || []).filter(Boolean).sort();
  if (normA.length === 0) return false;
  if (normA.length !== normB.length) return true;
  return normA.some((val, idx) => val !== normB[idx]);
}

export interface BookDetailModalProps {
  bookId?: string | null;
  initialBook?: Book | null;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onClose: () => void;
  onOpenPlay?: (edition: Edition) => void;
  libraryEntry?: UserBookLibraryEntry | null;
  onOpenLibrary?: (book: Book) => void;
}

export default function BookDetailModal({
  bookId,
  initialBook = null,
  user = null,
  canModerate = false,
  onClose,
  onOpenPlay,
  libraryEntry = null,
  onOpenLibrary,
}: BookDetailModalProps) {
  const inRouter = useInRouterContext();
  const [expandedPlayId, setExpandedPlayId] = useState<string | null>(null);
  const [openingPlayId, setOpeningPlayId] = useState<string | null>(null);
  const [showEditBook, setShowEditBook] = useState(false);
  const [showSuggestBook, setShowSuggestBook] = useState(false);
  const [flagEdition, setFlagEdition] = useState<Edition | null>(null);

  const { data: fetchedBook, isLoading, isError, refetch } = useQuery({
    queryKey: ['book_detail', bookId],
    queryFn: () => getBookDetail(bookId || ''),
    enabled: Boolean(bookId),
  });

  const book = fetchedBook || initialBook;
  if (!bookId && !initialBook) return null;

  const handleOpenPlay = async (editionId: string) => {
    if (!onOpenPlay) return;
    setOpeningPlayId(editionId);
    try {
      const fullEdition = await getEditionFull(editionId);
      if (fullEdition) {
        onOpenPlay(fullEdition);
      } else {
        toast.error('اطلاعات نمایشنامه یافت نشد.');
      }
    } catch (err) {
      console.error('Error opening play from book:', err);
      toast.error('خطا در بارگذاری نمایشنامه.');
    } finally {
      setOpeningPlayId(null);
    }
  };

  const plays = book?.plays || [];
  const refs = book?.external_references || [];
  const bookAuthors = book?.playwrights_fa || Array.from(new Set(plays.flatMap((p) => p.playwright_fa || [])));
  const bookTranslators = book?.translators_fa || Array.from(new Set(plays.flatMap((p) => p.translator_fa || [])));

  const resolvedBookId = book?.id || bookId;
  const handleCopyPermalink = async () => {
    if (!resolvedBookId) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/book/${resolvedBookId}`);
      toast.success('لینک مستقیم کتاب کپی شد.');
    } catch {
      toast.error('کپی لینک ممکن نشد.');
    }
  };

  const handleOpenFlagReport = async () => {
    const firstEdId = plays[0]?.edition_id;
    if (!firstEdId) return;
    try {
      const fullEd = await getEditionFull(firstEdId);
      if (fullEd) setFlagEdition(fullEd);
    } catch {
      toast.error('خطا در باز کردن فرم گزارش.');
    }
  };

  return (
    <>
      <Modal
        onClose={onClose}
        title={book?.title_fa || 'جزئیات کتاب'}
        maxWidth="max-w-2xl"
        headerActions={
          resolvedBookId ? (
            <div className="flex items-center gap-1.5">
              {onOpenLibrary && book && (
                <button
                  type="button"
                  onClick={() => onOpenLibrary(book)}
                  title={libraryEntry ? 'ویرایش در کتابخانهٔ من' : 'افزودن کتاب به کتابخانهٔ من'}
                  aria-label={libraryEntry ? 'ویرایش در کتابخانهٔ من' : 'افزودن کتاب به کتابخانهٔ من'}
                  className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    libraryEntry
                      ? 'border-accent/35 bg-accent-soft text-accent hover:bg-accent hover:text-accent-fg'
                      : 'border-border bg-surface hover:bg-subtle text-ink hover:text-accent'
                  }`}
                >
                  {libraryEntry?.is_owned ? (
                    <BookMarked className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {libraryEntry
                      ? libraryEntry.reading_status
                        ? getReadingStatusLabel(libraryEntry.reading_status)
                        : libraryEntry.is_owned
                          ? 'دارم'
                          : 'در کتابخانه'
                      : 'افزودن به کتابخانه'}
                  </span>
                </button>
              )}
              {canModerate && book && (
                <button
                  type="button"
                  onClick={() => setShowEditBook(true)}
                  title="ویرایش کتاب و استخراج نمایشنامه‌ها"
                  aria-label="ویرایش کتاب و استخراج نمایشنامه‌ها"
                  className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft text-accent hover:opacity-90 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">ویرایش کتاب</span>
                </button>
              )}
              {!canModerate && book && (
                <button
                  type="button"
                  onClick={() => setShowSuggestBook(true)}
                  title="پیشنهاد ویرایش مشخصات کتاب"
                  aria-label="پیشنهاد ویرایش مشخصات کتاب"
                  className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface hover:bg-subtle text-ink hover:text-accent text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">پیشنهاد ویرایش</span>
                </button>
              )}
              {!canModerate && plays.length > 0 && (
                <button
                  type="button"
                  onClick={handleOpenFlagReport}
                  title="گزارش خطا یا تفکیک مجموعه"
                  aria-label="گزارش خطا یا تفکیک مجموعه"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-warning transition-colors cursor-pointer"
                >
                  <Flag className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleCopyPermalink}
                title="کپی لینک مستقیم کتاب"
                aria-label="کپی لینک مستقیم کتاب"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors cursor-pointer"
              >
                <Link2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              {inRouter && (
                <Link
                  to={`/book/${resolvedBookId}`}
                  onClick={onClose}
                  title="باز کردن صفحهٔ مستقل کتاب"
                  aria-label="باز کردن صفحهٔ مستقل کتاب"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors"
                >
                  <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          ) : null
        }
      >
        <div className="p-6 space-y-6">
          {isLoading && !book ? (
            <p className="text-sm text-ink-muted text-center py-6">در حال بارگذاری مشخصات کتاب…</p>
          ) : isError && !book ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-sm text-danger">خطا در دریافت مشخصات کتاب.</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                تلاش مجدد
              </button>
            </div>
          ) : (
            <>
              {/* Book Identity & Bibliographic Info */}
              <section>
                <h3 className="text-sm font-bold text-accent mb-3 flex items-center gap-1.5">
                  <Library className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>شناسنامهٔ کتاب</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm tabular-nums">
                  <div>
                    <span className="text-ink-muted">نوع کتاب:</span>{' '}
                    <strong className="text-ink">
                      {book?.is_collection
                        ? `مجموعه (${formatPersianNumber(plays.length)} نمایشنامه)`
                        : 'تک‌نمایشنامه'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">ناشر:</span>{' '}
                    {book?.publisher && inRouter ? (
                      <Link
                        to={`/publishers/${encodeURIComponent(book.publisher)}`}
                        onClick={onClose}
                        className="font-bold text-accent hover:underline"
                      >
                        <bdi>{book.publisher}</bdi>
                      </Link>
                    ) : (
                      <strong className="text-ink">
                        <bdi>{book?.publisher || '—'}</bdi>
                      </strong>
                    )}
                  </div>
                  <div>
                    <span className="text-ink-muted">تعداد صفحات کل کتاب:</span>{' '}
                    <strong className="text-ink">
                      {book?.total_page_count
                        ? `${formatPersianNumber(book.total_page_count)} صفحه`
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">شابک:</span>{' '}
                    <strong className="text-ink" dir="ltr">
                      {book?.isbn || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">سال انتشار شمسی:</span>{' '}
                    <strong className="text-ink">
                      {book?.publication_year_solar
                        ? formatPersianYear(book.publication_year_solar)
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-ink-muted">وضعیت انتشار:</span>{' '}
                    <strong className="text-ink">
                      {getPublicationStatusLabel(book?.publication_status)}
                    </strong>
                  </div>
                </div>
              </section>

              {/* Ordered Table of Contents */}
              <section className="pt-4 border-t border-border">
                <h3 className="text-sm font-bold text-accent mb-3 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    نمایشنامه‌های این کتاب ({formatPersianNumber(plays.length)})
                  </span>
                </h3>
                <div className="space-y-2">
                  {plays.map((play, idx) => {
                    const isExpanded = expandedPlayId === play.edition_id;
                    const isOpening = openingPlayId === play.edition_id;
                    const showPlayAuthor = arraysDiffer(play.playwright_fa, bookAuthors);
                    const showPlayTranslator = arraysDiffer(play.translator_fa, bookTranslators);

                    return (
                      <div
                        key={play.edition_id}
                        className={`rounded-xl border transition-colors duration-150 ${
                          isExpanded
                            ? 'border-accent/50 bg-subtle/80'
                            : 'border-border bg-subtle/40 hover:bg-subtle/70'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedPlayId((prev) =>
                              prev === play.edition_id ? null : play.edition_id
                            )
                          }
                          className="w-full text-start p-3 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="text-xs font-bold text-ink-muted tabular-nums shrink-0">
                              {formatPersianNumber(play.position_in_book || idx + 1)}.
                            </span>
                            <span className={`font-bold text-sm text-ink ${isExpanded ? '' : 'truncate'}`}>
                              <bdi>{play.title_fa}</bdi>
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180 text-accent' : ''
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>

                        {isExpanded && (
                          <div className="px-3 pb-3 pt-1 border-t border-border/70 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted tabular-nums">
                              {showPlayAuthor && (
                                <span className="inline-flex items-center gap-1 text-ink font-medium">
                                  <Feather className="w-3 h-3 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                                  <bdi>{joinNamesFromArray(play.playwright_fa)}</bdi>
                                </span>
                              )}
                              {showPlayTranslator && (
                                <span className="inline-flex items-center gap-1 text-ink">
                                  <Languages className="w-3 h-3 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                                  <bdi>{joinNamesFromArray(play.translator_fa)}</bdi>
                                </span>
                              )}
                              {play.page_count ? (
                                <span className="text-ink-muted">
                                  {formatPersianNumber(play.page_count)} صفحه
                                </span>
                              ) : play.page_range ? (
                                <span className="text-ink-muted">
                                  ص {play.page_range}
                                </span>
                              ) : null}
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-accent-soft text-accent font-medium">
                                <Users className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                {play.cast_total && play.cast_total > 0
                                  ? play.cast_total === 1
                                    ? 'مونولوگ'
                                    : `${formatPersianNumber(play.cast_total)} بازیگر`
                                  : 'تعداد بازیگر: نامشخص'}
                              </span>
                              {play.tags && play.tags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  {play.tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-2 py-0.5 rounded-full bg-surface border border-border text-ink-muted font-medium"
                                    >
                                      <bdi>{tag}</bdi>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {onOpenPlay && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={isOpening}
                                  onClick={() => handleOpenPlay(play.edition_id)}
                                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60"
                                >
                                  <span>
                                    {isOpening ? 'در حال بارگذاری…' : 'مشاهدهٔ کارت اصلی نمایشنامه'}
                                  </span>
                                  <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Official Links */}
              {refs.length > 0 && (
                <section className="pt-4 border-t border-border">
                  <h3 className="text-sm font-bold text-accent mb-3">لینک‌های رسمی کتاب</h3>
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
                          key={`${ref.url}-${idx}`}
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
            </>
          )}
        </div>
      </Modal>

      <Suspense fallback={null}>
        {showEditBook && book && (
          <BookEditModal
            book={book}
            onClose={() => setShowEditBook(false)}
            onSaved={() => {
              refetch();
            }}
          />
        )}

        {showSuggestBook && book && (
          <BookEditSuggestModal
            book={book}
            user={user}
            onClose={() => setShowSuggestBook(false)}
            onSubmitted={() => setShowSuggestBook(false)}
          />
        )}

        {flagEdition && (
          <EditSuggestModal
            edition={flagEdition}
            user={user}
            mode="flag"
            initialFlagType="collection_split"
            onClose={() => setFlagEdition(null)}
            onSubmitted={() => setFlagEdition(null)}
          />
        )}
      </Suspense>
    </>
  );
}
