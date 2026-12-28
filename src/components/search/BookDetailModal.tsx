import React, { Suspense, lazy, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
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
import ModalOverflowMenu, { type ModalOverflowMenuItem } from '../ui/ModalOverflowMenu';
import BookAddIcon from '../ui/BookAddIcon';
import { getBookDetail } from '../../hooks/useSearchBooks';
import { getEditionFull } from '../../utils/editionReadActions';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber } from '../../utils/bilingual';
import { getReadingStatusLabel } from '../../constants/editionConstants';
import { toast } from 'sonner';
import { BookBibliographicSection, ExternalReferencesSection } from './BookDetailSections';
import EditHistorySection from './EditHistorySection';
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

  const bookLibraryLabel = libraryEntry
    ? libraryEntry.reading_status
      ? getReadingStatusLabel(libraryEntry.reading_status)
      : libraryEntry.is_owned
        ? 'دارم'
        : 'در کتابخانه'
    : 'افزودن به کتابخانه';

  const mobileMenuItems: ModalOverflowMenuItem[] = resolvedBookId
    ? [
        {
          key: 'copy-link',
          label: 'کپی لینک مستقیم کتاب',
          icon: <Link2 className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />,
          onClick: handleCopyPermalink,
        },
        ...(inRouter
          ? [
              {
                key: 'open-page',
                label: 'باز کردن صفحهٔ مستقل کتاب',
                icon: <ExternalLink className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />,
                to: `/book/${resolvedBookId}`,
                onClick: onClose,
              },
            ]
          : []),
        ...(!canModerate && plays.length > 0
          ? [
              {
                key: 'flag',
                label: 'گزارش خطا / تفکیک مجموعه',
                icon: <Flag className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />,
                tone: 'warning' as const,
                dividerBefore: true,
                onClick: handleOpenFlagReport,
              },
            ]
          : []),
      ]
    : [];

  const modalFooter = resolvedBookId ? (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
        {canModerate && book && (
          <button
            type="button"
            onClick={() => setShowEditBook(true)}
            title="ویرایش کتاب و استخراج نمایشنامه‌ها"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              ویرایش<span className="hidden sm:inline"> کتاب</span>
            </span>
          </button>
        )}
        {!canModerate && book && (
          <button
            type="button"
            onClick={() => setShowSuggestBook(true)}
            title="پیشنهاد ویرایش مشخصات کتاب"
            className={`${
              onOpenLibrary ? 'shrink-0' : 'flex-1 sm:flex-initial'
            } inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              پیشنهاد<span className="hidden sm:inline"> ویرایش</span>
            </span>
          </button>
        )}
        {onOpenLibrary && book && (
          <button
            type="button"
            onClick={() => onOpenLibrary(book)}
            title={libraryEntry ? 'ویرایش در کتابخانهٔ من' : 'افزودن کتاب به کتابخانهٔ من'}
            className={`flex-1 sm:flex-initial min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              libraryEntry
                ? 'border-accent/35 dark:border-accent/45 bg-accent-soft text-accent hover:border-accent'
                : 'border-border-strong bg-surface dark:bg-elevated hover:border-accent text-ink hover:text-accent'
            }`}
          >
            {libraryEntry ? (
              <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <BookAddIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate" title={bookLibraryLabel}>{bookLibraryLabel}</span>
          </button>
        )}
      </div>

      {!canModerate && plays.length > 0 && (
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenFlagReport}
            title="گزارش خطا یا تفکیک مجموعه"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-warning hover:bg-warning-soft text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>گزارش خطا</span>
          </button>
        </div>
      )}

      <ModalOverflowMenu items={mobileMenuItems} />
    </div>
  ) : null;

  return (
    <>
      <Modal
        onClose={onClose}
        title={book?.title_fa || 'جزئیات کتاب'}
        maxWidth="max-w-2xl"
        footer={modalFooter}
        headerActions={
          resolvedBookId ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyPermalink}
                title="کپی لینک مستقیم کتاب"
                aria-label="کپی لینک مستقیم کتاب"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface dark:bg-elevated hover:bg-subtle text-ink-muted hover:text-accent transition-colors cursor-pointer"
              >
                <Link2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              {inRouter && (
                <Link
                  to={`/book/${resolvedBookId}`}
                  onClick={onClose}
                  title="باز کردن صفحهٔ مستقل کتاب"
                  aria-label="باز کردن صفحهٔ مستقل کتاب"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface dark:bg-elevated hover:bg-subtle text-ink-muted hover:text-accent transition-colors"
                >
                  <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          ) : null
        }
      >
        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
          {isLoading && !book ? (
            <p className="text-sm text-ink-muted text-center py-6">در حال بارگذاری مشخصات کتاب…</p>
          ) : isError && !book ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-sm text-danger">خطا در دریافت مشخصات کتاب.</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                تلاش مجدد
              </button>
            </div>
          ) : book ? (
            <>
              <BookBibliographicSection
                book={book}
                playCount={plays.length}
                headingAs="h3"
                inRouter={inRouter}
                showBookType
                onNavigate={onClose}
              />

              {/* Ordered Table of Contents */}
              <section className="pt-4 border-t border-border">
                <h3 className="text-sm font-bold text-accent mb-3 flex items-center gap-1.5 tabular-nums">
                  <BookOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>نمایشنامه‌های این کتاب ({formatPersianNumber(plays.length)})</span>
                </h3>
                <div className="space-y-2">
                  {plays.map((play, idx) => {
                    const isExpanded = expandedPlayId === play.edition_id;
                    const isOpening = openingPlayId === play.edition_id;
                    const showPlayAuthor = arraysDiffer(play.playwright_fa, bookAuthors);
                    const showPlayTranslator = arraysDiffer(play.translator_fa, bookTranslators);
                    const hasKnownCast = Boolean(play.cast_total && play.cast_total > 0);

                    return (
                      <div
                        key={play.edition_id}
                        className={`rounded-xl border transition-colors duration-150 ${
                          isExpanded
                            ? 'border-accent/50 bg-subtle/80 dark:bg-canvas/75'
                            : 'border-border bg-subtle/45 dark:bg-canvas/55 hover:bg-subtle/70 dark:hover:bg-canvas/70'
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
                          className="w-full min-h-[44px] text-start p-3 flex items-start justify-between gap-2.5 cursor-pointer"
                        >
                          <div className="min-w-0 flex items-start gap-2">
                            <span className="text-xs font-bold text-ink-muted shrink-0 pt-0.5 tabular-nums">
                              {formatPersianNumber(play.position_in_book || idx + 1)}.
                            </span>
                            <span
                              className={`font-bold text-sm text-ink leading-snug break-words ${
                                isExpanded ? '' : 'line-clamp-2'
                              }`}
                            >
                              <bdi>{play.title_fa}</bdi>
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-ink-muted shrink-0 mt-0.5 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180 text-accent' : ''
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>

                        {isExpanded && (
                          <div className="px-3 pb-3 pt-2.5 border-t border-border/70 space-y-3">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted">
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
                                <span className="text-ink-muted tabular-nums">
                                  {formatPersianNumber(play.page_count)} صفحه
                                </span>
                              ) : play.page_range ? (
                                <span className="text-ink-muted tabular-nums">ص {play.page_range}</span>
                              ) : null}
                              {hasKnownCast ? (
                                <span className="inline-flex items-center gap-1 text-accent font-semibold tabular-nums">
                                  <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                  <span>
                                    {play.cast_total === 1
                                      ? 'مونولوگ'
                                      : `${formatPersianNumber(play.cast_total!)} بازیگر`}
                                  </span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-ink-muted">
                                  <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                  <span>تعداد بازیگر: نامشخص</span>
                                </span>
                              )}
                              {play.tags && play.tags.length > 0 && (
                                <span className="text-ink-muted">
                                  <bdi>{play.tags.join(' · ')}</bdi>
                                </span>
                              )}
                            </div>

                            {onOpenPlay && (
                              <div className="flex sm:justify-end">
                                <button
                                  type="button"
                                  disabled={isOpening}
                                  onClick={() => handleOpenPlay(play.edition_id)}
                                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60"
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

              <ExternalReferencesSection refs={refs} title="لینک‌های رسمی کتاب" headingAs="h3" />

              <EditHistorySection createdAt={book.created_at} />
            </>
          ) : null}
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
