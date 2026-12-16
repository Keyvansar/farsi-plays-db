import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  BookMarked,
  BookOpen,
  Building2,
  Check,
  ChevronLeft,
  ExternalLink,
  Flag,
  Library,
  Link2,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { getBookDetail } from '../../hooks/useSearchBooks';
import { getEditionFull } from '../submit/submitActions';
import { useLibraryEntryMap } from '../../hooks/useUserAccount';
import { usePageMeta } from '../../hooks/usePageMeta';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getPublicationStatusLabel, getReadingStatusLabel } from '../../constants/editionConstants';
import type { Book, Edition } from '../../types';

const BookEditModal = lazy(() => import('./BookEditModal'));
const BookEditSuggestModal = lazy(() => import('./BookEditSuggestModal'));
const EditSuggestModal = lazy(() => import('./EditSuggestModal'));
const BookLibraryEntryModal = lazy(() => import('../account/BookLibraryEntryModal'));

interface BookPageViewProps {
  user?: { id?: string; email?: string } | null;
  canModerate?: boolean;
}

export default function BookPageView({ user = null, canModerate = false }: BookPageViewProps) {
  const { id } = useParams<{ id: string }>();
  const [copied, setCopied] = useState(false);
  const [showEditBook, setShowEditBook] = useState(false);
  const [showSuggestBook, setShowSuggestBook] = useState(false);
  const [flagEdition, setFlagEdition] = useState<Edition | null>(null);
  const [showLibraryModal, setShowLibraryModal] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    bookEntryMap,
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
    data: book,
    isLoading,
    isError,
    refetch,
  } = useQuery<Book | null>({
    queryKey: ['book_detail', id],
    queryFn: () => (id ? getBookDetail(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
  });

  usePageMeta({
    title: book
      ? book.publisher
        ? `${book.title_fa} — ${book.publisher}`
        : book.title_fa
      : 'مشخصات کتاب',
    description: book
      ? [
          `کتاب «${book.title_fa}»`,
          book.publisher ? `ناشر: ${book.publisher}` : null,
          book.play_count ? `شامل ${formatPersianNumber(book.play_count)} نمایشنامه` : null,
        ]
          .filter(Boolean)
          .join(' • ')
      : undefined,
  });

  const handleCopyPermalink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success('لینک مستقیم کتاب کپی شد.');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('کپی لینک ممکن نشد.');
    }
  };

  if (isLoading) {
    return (
      <main className="max-w-4xl mx-auto space-y-4" dir="rtl" role="status" aria-live="polite">
        <div className="h-6 w-48 bg-subtle rounded animate-pulse" />
        <div className="surface-card rounded-2xl p-6 space-y-4 animate-pulse">
          <div className="h-8 w-2/3 bg-subtle rounded" />
          <div className="h-4 w-1/3 bg-subtle rounded" />
          <div className="h-24 bg-subtle rounded-xl" />
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main role="alert" className="max-w-2xl mx-auto surface-card rounded-2xl p-8 text-center space-y-4" dir="rtl">
        <p className="text-sm font-medium text-danger">
          خطا در بارگذاری اطلاعات کتاب. لطفاً دوباره تلاش کنید.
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

  if (!book) {
    return (
      <main className="max-w-lg mx-auto py-16 text-center space-y-4" dir="rtl">
        <h1 className="text-2xl font-bold text-ink">کتاب یافت نشد</h1>
        <p className="text-sm text-ink-muted">این کتاب در کاتالوگ وجود ندارد.</p>
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[42px] px-5 py-2.5 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover transition-colors"
        >
          بازگشت به صفحه اصلی
        </Link>
      </main>
    );
  }

  const plays = book.plays || [];
  const refs = book.external_references || [];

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
            <bdi>{book.title_fa}</bdi>
          </li>
        </ol>
      </nav>

      <article className="surface-card rounded-2xl overflow-hidden">
        <header className="p-6 border-b border-border flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent">
              <Library className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{book.is_collection ? `مجموعه • ${formatPersianNumber(plays.length)} نمایشنامه` : 'کتاب تک‌نمایشنامه'}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              <bdi>{book.title_fa}</bdi>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {user?.id && (
              <button
                type="button"
                onClick={() => setShowLibraryModal(true)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  bookEntryMap.get(book.id)
                    ? 'bg-accent-soft text-accent border-accent/35 hover:bg-accent hover:text-accent-fg'
                    : 'border-border-strong bg-surface hover:bg-subtle text-ink hover:text-accent'
                }`}
              >
                {bookEntryMap.get(book.id)?.is_owned ? (
                  <BookMarked className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {(() => {
                    const entry = bookEntryMap.get(book.id);
                    if (!entry) return 'افزودن به کتابخانه';
                    if (entry.reading_status) return getReadingStatusLabel(entry.reading_status);
                    return entry.is_owned ? 'در کتابخانه (دارم)' : 'در کتابخانهٔ من';
                  })()}
                </span>
              </button>
            )}
            {canModerate && (
              <button
                type="button"
                onClick={() => setShowEditBook(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>ویرایش کتاب</span>
              </button>
            )}
            {!canModerate && (
              <button
                type="button"
                onClick={() => setShowSuggestBook(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink hover:text-accent transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>پیشنهاد ویرایش کتاب</span>
              </button>
            )}
            {!canModerate && plays.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const fullEd = await getEditionFull(plays[0].edition_id);
                    if (fullEd) setFlagEdition(fullEd);
                  } catch {
                    toast.error('خطا در باز کردن فرم گزارش.');
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink-muted hover:text-warning transition-colors cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>گزارش خطا / تفکیک مجموعه</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyPermalink}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink transition-colors cursor-pointer"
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

        <div className="p-6 space-y-6">
          {/* Bibliographic details */}
          <section>
            <h2 className="text-sm font-bold text-accent mb-3">شناسنامهٔ کتاب</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm tabular-nums">
              <div>
                <span className="text-ink-muted">ناشر:</span>{' '}
                {book.publisher ? (
                  <Link
                    to={`/publishers/${encodeURIComponent(book.publisher)}`}
                    className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <bdi>{book.publisher}</bdi>
                  </Link>
                ) : (
                  <strong className="text-ink">—</strong>
                )}
              </div>
              <div>
                <span className="text-ink-muted">سال انتشار شمسی:</span>{' '}
                <strong className="text-ink">
                  {book.publication_year_solar ? formatPersianYear(book.publication_year_solar) : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">تعداد کل صفحات کتاب:</span>{' '}
                <strong className="text-ink">
                  {book.total_page_count ? `${formatPersianNumber(book.total_page_count)} صفحه` : '—'}
                </strong>
              </div>
              <div>
                <span className="text-ink-muted">شابک:</span>{' '}
                <strong className="text-ink" dir="ltr">{book.isbn || '—'}</strong>
              </div>
              <div>
                <span className="text-ink-muted">وضعیت انتشار:</span>{' '}
                <strong className="text-ink">{getPublicationStatusLabel(book.publication_status)}</strong>
              </div>
            </div>
          </section>

          {/* Table of Contents */}
          <section className="pt-4 border-t border-border">
            <h2 className="text-sm font-bold text-accent mb-3 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>فهرست نمایشنامه‌های این کتاب ({formatPersianNumber(plays.length)})</span>
            </h2>
            <div className="space-y-2">
              {plays.map((play, idx) => (
                <Link
                  key={play.edition_id}
                  to={`/play/${play.edition_id}`}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border hover:border-accent/30 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-ink-muted tabular-nums">
                        {formatPersianNumber(play.position_in_book ?? idx + 1)}.
                      </span>
                      <span className="text-sm font-bold text-ink">
                        <bdi>{play.title_fa}</bdi>
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {[
                        play.playwright_fa?.length ? joinNamesFromArray(play.playwright_fa) : null,
                        play.translator_fa?.length ? `ترجمهٔ ${joinNamesFromArray(play.translator_fa)}` : null,
                        play.page_count ? `${formatPersianNumber(play.page_count)} صفحه` : null,
                        play.cast_total ? `${formatPersianNumber(play.cast_total)} بازیگر` : null,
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

          {/* Official Links */}
          {refs.length > 0 && (
            <section className="pt-4 border-t border-border">
              <h2 className="text-sm font-bold text-accent mb-3">لینک‌های رسمی کتاب</h2>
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
        </div>
      </article>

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

        {showLibraryModal && user?.id && book && (
          <BookLibraryEntryModal
            userId={user.id}
            bookId={book.id}
            bookTitle={book.title_fa}
            initialEntry={bookEntryMap.get(book.id) || null}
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
