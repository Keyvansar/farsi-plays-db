import React, { useState } from 'react';
import { BookOpen, ChevronLeft, Feather, Languages, Library, Users, X } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';

const INITIAL_CHIP_LIMIT = 8;

function arraysDiffer(a = [], b = []) {
  const normA = (a || []).filter(Boolean).sort();
  const normB = (b || []).filter(Boolean).sort();
  if (normA.length === 0) return false;
  if (normA.length !== normB.length) return true;
  return normA.some((val, idx) => val !== normB[idx]);
}

export default function BookCard({ book, onClick, onOpenPlay }) {
  const [expandedPlayId, setExpandedPlayId] = useState(null);
  const [showAllChips, setShowAllChips] = useState(false);
  const [openingPlayId, setOpeningPlayId] = useState(null);

  if (!book) return null;

  const plays = book.plays || [];
  const visiblePlays = showAllChips ? plays : plays.slice(0, INITIAL_CHIP_LIMIT);
  const hiddenCount = plays.length - visiblePlays.length;
  const expandedPlay = plays.find((p) => p.edition_id === expandedPlayId) || null;

  const handleOpenPlayClick = async (e, editionId) => {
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

  return (
    <article className="group relative surface-card surface-card-interactive rounded-xl p-5 focus-within:ring-2 focus-within:ring-accent">
      {/* Header Row */}
      <div className="flex justify-between items-start gap-4 mb-2.5">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink group-hover:text-accent transition-colors duration-150 line-clamp-2">
            <button
              type="button"
              aria-label={`نمایش جزئیات کتاب ${book.title_fa}`}
              onClick={() => onClick(book)}
              className="text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
            >
              <bdi>{book.title_fa}</bdi>
            </button>
          </h3>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          {book.is_collection ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-accent-soft text-accent tabular-nums">
              <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>مجموعه ({formatPersianNumber(book.play_count)} نمایشنامه)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-subtle text-ink-muted">
              <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>تک‌نمایشنامه</span>
            </span>
          )}
        </div>
      </div>

      {/* Authors & Translators */}
      <div className="space-y-1 mb-3.5 text-sm text-ink-muted">
        <p className="truncate flex items-center gap-1.5">
          <Feather className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="font-medium text-ink">
            <bdi>{joinNamesFromArray(book.playwrights_fa) || 'نامشخص'}</bdi>
          </span>
        </p>
        {book.translators_fa?.length > 0 && (
          <p className="truncate flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <bdi>{joinNamesFromArray(book.translators_fa)}</bdi>
            </span>
          </p>
        )}
      </div>

      {/* Book Bibliographic Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
        {book.publisher && (
          <span className="px-2 py-0.5 bg-subtle text-ink rounded-md font-medium">
            <bdi>{book.publisher}</bdi>
          </span>
        )}
        {book.publication_year_solar && (
          <span className="px-2 py-0.5 bg-subtle text-ink rounded-md font-medium">
            {formatPersianYear(book.publication_year_solar)}
          </span>
        )}
        {book.total_page_count && (
          <span className="px-2 py-0.5 bg-subtle text-ink rounded-md">
            کل کتاب: {formatPersianNumber(book.total_page_count)} صفحه
          </span>
        )}
        {book.isbn && (
          <span className="px-2 py-0.5 bg-subtle rounded-md" dir="ltr">
            {book.isbn}
          </span>
        )}
      </div>

      {/* Interactive Plays Inside Collection */}
      {book.is_collection && plays.length > 0 && (
        <div
          className="relative z-10 mt-3 pt-3 border-t border-border space-y-2.5"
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
                  aria-expanded={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedPlayId((prev) => (prev === p.edition_id ? null : p.edition_id));
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-accent text-accent-fg border-accent'
                      : 'bg-subtle text-ink border-transparent hover:border-accent/50 hover:text-accent'
                  }`}
                >
                  <bdi>{p.title_fa}</bdi>
                </button>
              );
            })}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAllChips(true);
                }}
                className="px-2 py-1 text-xs font-semibold text-accent hover:underline cursor-pointer tabular-nums"
              >
                +{formatPersianNumber(hiddenCount)} نمایشنامهٔ دیگر
              </button>
            )}
          </div>

          {/* Focused Inline Play Mini-Card Preview */}
          {expandedPlay && (
            <div className="rounded-xl border border-border bg-subtle/60 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-ink">
                  <bdi>{expandedPlay.title_fa}</bdi>
                </h4>
                <button
                  type="button"
                  aria-label="بستن پیش‌نمایش نمایشنامه"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedPlayId(null);
                  }}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors duration-150 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted tabular-nums">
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
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-accent-soft text-accent font-medium">
                  <Users className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  {expandedPlay.cast_total > 0
                    ? expandedPlay.cast_total === 1
                      ? 'مونولوگ'
                      : `${formatPersianNumber(expandedPlay.cast_total)} بازیگر`
                    : 'تعداد بازیگر: نامشخص'}
                </span>
                {expandedPlay.tags?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {expandedPlay.tags.map((tag) => (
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
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    disabled={openingPlayId === expandedPlay.edition_id}
                    onClick={(e) => handleOpenPlayClick(e, expandedPlay.edition_id)}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-60"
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
    </article>
  );
}
