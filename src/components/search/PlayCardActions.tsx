import React from 'react';
import {
  BookCopy,
  ChevronDown,
  Columns2,
  Library,
  Tag,
  Users,
} from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { getReadingStatusLabel } from '../../constants/editionConstants';
import BookAddIcon from '../ui/BookAddIcon';
import type { Edition, UserLibraryEntry, Work } from '../../types';

export interface PlayCardActionsProps {
  edition: Edition;
  groupByWork: boolean;
  tags: string[];
  castLabel: string | null;
  hasCastBreakdown: boolean;
  castBreakdownParts: string[];
  castExpanded: boolean;
  onToggleCast: () => void;
  workEditionCount: number;
  versionsExpanded: boolean;
  onToggleVersions: () => void;
  resolvedWorkForCompare: Work | null;
  onCompareWork?: (work: Work, currentEditionId: string) => void;
  libraryEntry?: UserLibraryEntry | null;
  onOpenLibrary?: (edition: Edition) => void;
}

export default function PlayCardActions({
  edition,
  groupByWork,
  tags,
  castLabel,
  hasCastBreakdown,
  castBreakdownParts,
  castExpanded,
  onToggleCast,
  workEditionCount,
  versionsExpanded,
  onToggleVersions,
  resolvedWorkForCompare,
  onCompareWork,
  libraryEntry = null,
  onOpenLibrary,
}: PlayCardActionsProps) {
  const otherEditionCount = Math.max(0, workEditionCount - 1);
  const libraryLabel = libraryEntry
    ? [
        libraryEntry.is_owned ? 'دارم' : null,
        libraryEntry.reading_status ? getReadingStatusLabel(libraryEntry.reading_status) : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'در کتابخانه'
    : 'افزودن به کتابخانه';

  const hasFooterRow = Boolean(castLabel || workEditionCount > 1 || tags.length > 0 || onOpenLibrary);
  if (!hasFooterRow) return null;

  return (
    /* Tier 3 Expandable controls & Library action */
    <div className="flex flex-wrap items-center justify-between gap-2.5 mt-4 pt-3 border-t border-border">
      {(castLabel || workEditionCount > 1 || tags.length > 0) && (
        <div className="relative z-10 flex flex-wrap items-center gap-2 min-w-0">
          {castLabel &&
            (hasCastBreakdown ? (
              <button
                type="button"
                aria-expanded={castExpanded}
                title={castExpanded ? 'بستن جزئیات بازیگران' : 'مشاهدهٔ تفکیک بازیگران'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCast();
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 bg-subtle dark:bg-elevated border border-border/70 text-ink rounded-lg text-xs font-semibold hover:bg-accent-soft hover:text-accent hover:border-accent/30 transition-colors duration-150 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>{castLabel}</span>
                {castExpanded && (
                  <span className="border-s border-border-strong ps-1.5 font-normal text-ink-muted">
                    {castBreakdownParts.join('، ')}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${castExpanded ? 'rotate-180' : ''}`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>{castLabel}</span>
              </span>
            ))}

          {workEditionCount > 1 &&
            (groupByWork ? (
              <button
                type="button"
                aria-expanded={versionsExpanded}
                title={versionsExpanded ? 'بستن فهرست نسخه‌ها' : 'مشاهده و مقایسهٔ همهٔ نسخه‌های این اثر'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVersions();
                }}
                className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                  versionsExpanded
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-accent-soft text-accent border-accent/30 dark:border-accent/45 hover:border-accent'
                }`}
              >
                <BookCopy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {formatPersianNumber(workEditionCount)} نسخه
                  {edition.matched_edition_count &&
                  edition.matched_edition_count < workEditionCount ? (
                    <> ({formatPersianNumber(edition.matched_edition_count)} مطابق فیلتر)</>
                  ) : (
                    <> (مشاهدهٔ همه)</>
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${versionsExpanded ? 'rotate-180' : ''}`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <button
                type="button"
                title={`مقایسهٔ این نسخه با ${formatPersianNumber(otherEditionCount)} نسخهٔ دیگر این اثر`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onCompareWork && resolvedWorkForCompare) {
                    onCompareWork(resolvedWorkForCompare, edition.id);
                  } else {
                    onToggleVersions();
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-ink-muted hover:text-accent hover:bg-subtle transition-colors duration-150 cursor-pointer"
              >
                <Columns2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>مقایسه با {formatPersianNumber(otherEditionCount)} نسخهٔ دیگر</span>
              </button>
            ))}

          {tags.length > 0 && (
            <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted max-w-full min-w-0">
              <Tag className="w-3.5 h-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate" title={tags.join(' · ')}>
                <bdi>{tags.slice(0, 3).join(' · ')}</bdi>
              </span>
              {tags.length > 3 && (
                <span className="shrink-0" title={tags.slice(3).join(' · ')}>
                  (+{formatPersianNumber(tags.length - 3)})
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {onOpenLibrary && (
        <button
          type="button"
          title={
            libraryEntry
              ? `ویرایش وضعیت در کتابخانه (${libraryLabel})`
              : 'افزودن به کتابخانهٔ شخصی'
          }
          onClick={(e) => {
            e.stopPropagation();
            onOpenLibrary(edition);
          }}
          className={`relative z-10 ms-auto max-w-full min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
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
          <span className="truncate" title={libraryLabel}>{libraryLabel}</span>
        </button>
      )}
    </div>
  );
}
