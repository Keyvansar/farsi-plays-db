import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  Feather,
  Languages,
  Library,
  Users,
  X,
} from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getReadingStatusLabel } from '../../constants/editionConstants';
import { preloadBookDetailModal, preloadPlayDetailModal } from './detailModalLoaders';
import BookAddIcon from '../ui/BookAddIcon';
import type { Book, UserBookLibraryEntry } from '../../types';

const INITIAL_CHIP_LIMIT = 8;

function arraysDiffer(a: string[] = [], b: string[] = []): boolean {
  const normA = (a || []).filter(Boolean).sort();
  const normB = (b || []).filter(Boolean).sort();
  if (normA.length === 0) return false;
  if (normA.length !== normB.length) return true;
  return normA.some((val, idx) => val !== normB[idx]);
}

export interface BookCardProps {
  book: Book | null | undefined;
  onClick?: (book: Book) => void;
  onOpenPlay?: (editionId: string) => void | Promise<void>;
  libraryEntry?: UserBookLibraryEntry | null;
  onOpenLibrary?: (book: Book) => void;
}

function BookCard({
  book,
  onClick,
  onOpenPlay,
  libraryEntry = null,
  onOpenLibrary,
}: BookCardProps) {
  const [expandedPlayId, setExpandedPlayId] = useState<string | null>(null);
  const [showAllChips, setShowAllChips] = useState(false);
  const [openingPlayId, setOpeningPlayId] = useState<string | null>(null);

  if (!book) return null;

  const plays = book.plays || [];
  const visiblePlays = showAllChips ? plays : plays.slice(0, INITIAL_CHIP_LIMIT);
  const hiddenCount = plays.length - visiblePlays.length;
  const expandedPlay = plays.find((p) => p.edition_id === expandedPlayId) || null;

  const handleOpenPlayClick = async (e: React.MouseEvent<HTMLButtonElement>, editionId: string) => {
    e.stopPropagation();
    if (!onOpenPlay) return;
    setOpeningPlayId(editionId);
    try {
      await onOpenPlay(editionId);
    } finally {
      setOpeningPlayId(null);
    }
  };

  const showExpandedAuthor =
    expandedPlay && arraysDiffer(expandedPlay.playwright_fa, book.playwrights_fa);
  const showExpandedTranslator =
    expandedPlay && arraysDiffer(expandedPlay.translator_fa, book.translators_fa);

  const bookMetaItems: Array<{ key: string; node: React.ReactNode }> = [];
  if (book.publisher) {
    bookMetaItems.push({
      key: 'pub',
      node: (
        <span className="font-semibold text-ink">
          <bdi>{book.publisher}</bdi>
        </span>
      ),
    });
  }
  if (book.publication_year_solar) {
    bookMetaItems.push({
      key: 'year',
      node: <span>{formatPersianYear(book.publication_year_solar)}</span>,
    });
  }
  if (book.total_page_count) {
    bookMetaItems.push({
      key: 'pages',
      node: <span>کل کتاب: {formatPersianNumber(book.total_page_count)} صفحه</span>,
    });
  }
  if (book.isbn) {
    bookMetaItems.push({
      key: 'isbn',
      node: <span className="font-mono text-xs" dir="ltr">{book.isbn}</span>,
    });
  }

  const libraryLabel = libraryEntry
    ? libraryEntry.reading_status
      ? getReadingStatusLabel(libraryEntry.reading_status)
      : libraryEntry.is_owned
        ? 'دارم'
        : 'در کتابخانه'
    : 'افزودن به کتابخانه';

  return (
    <article className="catalog-card-item catalog-stagger-item group relative surface-card surface-card-interactive rounded-xl p-4 sm:p-5 has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-accent">
      {/* Quiet Editorial Top Metadata Kicker (Zero-Pill) */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs tabular-nums">
        {book.is_collection ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
            <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>مجموعه</span>
            <span aria-hidden="true" className="text-border-strong font-normal">·</span>
            <span className="font-medium text-ink-muted">
              {formatPersianNumber(book.play_count)} نمایشنامه
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-muted">
            <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>تک‌نمایشنامه</span>
          </span>
        )}
      </div>

      {/* Primary Title */}
      <div className="mb-3">
        <h3 className="text-lg sm:text-[1.2rem] font-extrabold leading-snug text-ink text-balance transition-colors duration-150 line-clamp-3 break-words">
          <button
            type="button"
            aria-label={`نمایش جزئیات کتاب ${book.title_fa}`}
            onClick={() => onClick?.(book)}
            onMouseEnter={preloadBookDetailModal}
            onFocus={preloadBookDetailModal}
            className="inline-block min-h-[44px] sm:min-h-[36px] text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
            title={book.title_fa}
          >
            <span className="editorial-title-text">
              <bdi>{book.title_fa}</bdi>
            </span>
          </button>
        </h3>
      </div>

      {/* Authors & Translators Hierarchy */}
      <div className="space-y-1.5 mb-3">
        <p className="flex items-start gap-2 min-w-0 text-sm sm:text-[15px]">
          <Feather className="w-3.5 h-3.5 shrink-0 mt-1.5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
          <span
            className="font-semibold text-ink leading-snug line-clamp-2 break-words min-w-0"
            title={joinNamesFromArray(book.playwrights_fa) || undefined}
          >
            <bdi>{joinNamesFromArray(book.playwrights_fa) || 'نامشخص'}</bdi>
          </span>
        </p>
        {book.translators_fa?.length > 0 && (
          <p className="flex items-start gap-2 text-xs sm:text-[13px] text-ink-muted min-w-0">
            <Languages className="w-3.5 h-3.5 shrink-0 mt-1 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            <span
              className="leading-snug line-clamp-2 break-words min-w-0"
              title={joinNamesFromArray(book.translators_fa)}
            >
              <bdi>{joinNamesFromArray(book.translators_fa)}</bdi>
            </span>
          </p>
        )}
      </div>

      {/* Clean Typographic Book Bibliographic Strip */}
      {bookMetaItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
          {bookMetaItems.map((item, idx) => (
            <React.Fragment key={item.key}>
              {idx > 0 && <span aria-hidden="true" className="text-border-strong">·</span>}
              {item.node}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Interactive Plays Inside Collection */}
      {book.is_collection && plays.length > 0 && (
        <div
          role="presentation"
          className="relative z-10 mt-3.5 pt-3 border-t border-border space-y-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-ink-muted me-1">نمایشنامه‌ها:</span>
            {visiblePlays.map((p) => {
              const isSelected = expandedPlayId === p.edition_id;
              return (
                <button
                  key={p.edition_id}
                  type="button"
                  title={p.title_fa}
                  aria-label={p.title_fa}
                  aria-expanded={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedPlayId((prev) => (prev === p.edition_id ? null : p.edition_id));
                  }}
                  className={`min-h-[44px] sm:min-h-[36px] max-w-full px-3 py-1.5 sm:py-1 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer text-start ${
                    isSelected
                      ? 'bg-accent text-accent-fg border-accent font-semibold'
                      : 'bg-canvas dark:bg-canvas/75 text-ink border-border hover:border-accent/50 hover:text-accent'
                  }`}
                >
                  <span className="block truncate" title={p.title_fa}>
                    <bdi>{p.title_fa}</bdi>
                  </span>
                </button>
              );
            })}
            {hiddenCount > 0 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAllChips(true);
                }}
                className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 text-xs font-semibold text-accent hover:underline cursor-pointer tabular-nums"
              >
                +{formatPersianNumber(hiddenCount)} نمایشنامهٔ دیگر
              </button>
            ) : plays.length > INITIAL_CHIP_LIMIT ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAllChips(false);
                }}
                className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-accent cursor-pointer"
              >
                نمایش کمتر
              </button>
            ) : null}
          </div>

          {/* Focused Inline Play Mini-Card Preview */}
          {expandedPlay && (
            <div className="editorial-drawer-enter rounded-xl border border-border bg-canvas dark:bg-canvas/75 p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-ink leading-snug break-words">
                  <bdi>{expandedPlay.title_fa}</bdi>
                </h4>
                <button
                  type="button"
                  aria-label="بستن پیش‌نمایش نمایشنامه"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedPlayId(null);
                  }}
                  className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted">
                {showExpandedAuthor && (
                  <span className="inline-flex items-center gap-1 text-ink font-medium">
                    <Feather className="w-3 h-3 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    <bdi>{joinNamesFromArray(expandedPlay.playwright_fa)}</bdi>
                  </span>
                )}
                {showExpandedTranslator && (
                  <span className="inline-flex items-center gap-1 text-ink">
                    <Languages className="w-3 h-3 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                    <bdi>{joinNamesFromArray(expandedPlay.translator_fa)}</bdi>
                  </span>
                )}
                {expandedPlay.cast_total && expandedPlay.cast_total > 0 ? (
                  <span className="inline-flex items-center gap-1 text-accent font-semibold tabular-nums">
                    <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {expandedPlay.cast_total === 1
                        ? 'مونولوگ'
                        : `${formatPersianNumber(expandedPlay.cast_total)} بازیگر`}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>تعداد بازیگر: نامشخص</span>
                  </span>
                )}
                {expandedPlay.tags && expandedPlay.tags.length > 0 && (
                  <span
                    className="text-ink-muted min-w-0 break-words"
                    title={expandedPlay.tags.join(' · ')}
                  >
                    <bdi>{expandedPlay.tags.slice(0, 3).join(' · ')}</bdi>
                    {expandedPlay.tags.length > 3 && (
                      <span className="ms-1">
                        (+{formatPersianNumber(expandedPlay.tags.length - 3)})
                      </span>
                    )}
                  </span>
                )}
              </div>

              {onOpenPlay && (
                <div className="pt-0.5 flex sm:justify-end">
                  <button
                    type="button"
                    disabled={openingPlayId === expandedPlay.edition_id}
                    onClick={(e) => handleOpenPlayClick(e, expandedPlay.edition_id)}
                    onMouseEnter={preloadPlayDetailModal}
                    onFocus={preloadPlayDetailModal}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {openingPlayId === expandedPlay.edition_id
                        ? 'در حال بارگذاری…'
                        : 'مشاهدهٔ کارت اصلی نمایشنامه'}
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer Library Action */}
      {onOpenLibrary && (
        <div className="mt-4 pt-3 border-t border-border flex items-center justify-end">
          <button
            type="button"
            aria-label={
              libraryEntry
                ? `ویرایش وضعیت «${book.title_fa}» در کتابخانهٔ شخصی`
                : `افزودن «${book.title_fa}» به کتابخانهٔ شخصی`
            }
            onClick={(e) => {
              e.stopPropagation();
              onOpenLibrary(book);
            }}
            className={`relative z-10 ms-auto shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold transition-colors duration-150 cursor-pointer ${
              libraryEntry
                ? 'border-accent/35 dark:border-accent/45 bg-accent-soft text-accent hover:border-accent'
                : 'border-border bg-surface dark:bg-elevated text-ink-muted hover:border-accent hover:text-accent'
            }`}
          >
            {libraryEntry ? (
              <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <BookAddIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="whitespace-nowrap">{libraryLabel}</span>
          </button>
        </div>
      )}
    </article>
  );
}

export default React.memo(BookCard);
