import React from 'react';
import { Link } from 'react-router-dom';
import {
  Book as BookIcon,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Handshake,
  Library,
  Pencil,
  StickyNote,
  XCircle,
} from 'lucide-react';
import { getPersonalTagColorMeta } from './personalTagColors';
import {
  READING_STATUS_OPTIONS,
  getLendingStatusLabel,
  getReadingStatusLabel,
} from '../../constants/editionConstants';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { calculateReadingDays, formatJalaliDate } from '../../utils/jalaliDate';
import { joinNamesFromArray } from '../../utils/textUtils';
import type {
  ReadingStatus,
  UserBookLibraryEntry,
  UserLibraryEntry,
  UserPersonalTag,
} from '../../types';

export type UnifiedLibraryItem =
  | { kind: 'play'; entry: UserLibraryEntry }
  | { kind: 'book'; entry: UserBookLibraryEntry };

interface LibraryItemRowProps {
  item: UnifiedLibraryItem;
  isBusy: boolean;
  activeListId: string | null;
  activeTagId: string | null;
  listNameById: Map<string, string>;
  tagById: Map<string, UserPersonalTag>;
  onSelectListId: (id: string | null) => void;
  onSelectTagId: (id: string | null) => void;
  onQuickPlayStatusChange: (entry: UserLibraryEntry, nextStatus: ReadingStatus | null) => void;
  onQuickBookStatusChange: (entry: UserBookLibraryEntry, nextStatus: ReadingStatus | null) => void;
  onTogglePlayOwned: (entry: UserLibraryEntry) => void;
  onToggleBookOwned: (entry: UserBookLibraryEntry) => void;
  onEditPlay: (entry: UserLibraryEntry) => void;
  onEditBook: (entry: UserBookLibraryEntry) => void;
}

export default function LibraryItemRow({
  item,
  isBusy,
  activeListId,
  activeTagId,
  listNameById,
  tagById,
  onSelectListId,
  onSelectTagId,
  onQuickPlayStatusChange,
  onQuickBookStatusChange,
  onTogglePlayOwned,
  onToggleBookOwned,
  onEditPlay,
  onEditBook,
}: LibraryItemRowProps) {
  const isPlay = item.kind === 'play';
  const detailHref = isPlay ? `/play/${item.entry.edition_id}` : `/book/${item.entry.book_id}`;

  const metaParts = isPlay
    ? [
        item.entry.playwright_fa?.length ? joinNamesFromArray(item.entry.playwright_fa) : null,
        item.entry.translator_fa?.length
          ? `ترجمه: ${joinNamesFromArray(item.entry.translator_fa)}`
          : null,
        item.entry.publisher || null,
        item.entry.publication_year_solar
          ? formatPersianYear(item.entry.publication_year_solar)
          : null,
      ].filter(Boolean)
    : [
        item.entry.playwrights_fa?.length ? joinNamesFromArray(item.entry.playwrights_fa) : null,
        item.entry.translators_fa?.length
          ? `ترجمه: ${joinNamesFromArray(item.entry.translators_fa)}`
          : null,
        item.entry.publisher || null,
        item.entry.publication_year_solar
          ? formatPersianYear(item.entry.publication_year_solar)
          : null,
        item.entry.total_page_count
          ? `${formatPersianNumber(item.entry.total_page_count)} صفحه`
          : null,
      ].filter(Boolean);

  const days = calculateReadingDays(item.entry.started_at, item.entry.finished_at);
  const readingDateParts = [
    item.entry.started_at ? `شروع: ${formatJalaliDate(item.entry.started_at, 'long')}` : null,
    item.entry.finished_at ? `پایان: ${formatJalaliDate(item.entry.finished_at, 'long')}` : null,
    days !== null ? `در ${formatPersianNumber(days)} روز` : null,
  ].filter(Boolean);

  const assignedLists = item.entry.list_ids
    .map((id) => {
      const name = listNameById.get(id);
      return name ? { id, name } : null;
    })
    .filter(Boolean) as Array<{ id: string; name: string }>;

  const assignedTags = (item.entry.tag_ids || [])
    .map((id) => tagById.get(id))
    .filter(Boolean) as UserPersonalTag[];

  return (
    <li className="py-4 first:pt-1 last:pb-1 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {!isPlay && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-muted">
                <BookIcon className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>
                  {item.entry.is_collection && item.entry.play_count > 1
                    ? `کتاب مجموعه (${formatPersianNumber(item.entry.play_count)} نمایشنامه)`
                    : 'کتاب'}
                </span>
              </span>
            )}

            <Link
              to={detailHref}
              className="text-sm sm:text-base font-bold text-ink hover:text-accent transition-colors"
            >
              <bdi>{item.entry.title_fa}</bdi>
            </Link>

            {item.entry.is_owned && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>دارم</span>
              </span>
            )}

            {isPlay &&
              item.entry.is_owned &&
              item.entry.lending_status &&
              item.entry.lending_status !== 'private' && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    item.entry.lending_status === 'available' ? 'text-success' : 'text-warning'
                  }`}
                >
                  <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{getLendingStatusLabel(item.entry.lending_status)}</span>
                </span>
              )}

            {item.entry.reading_status && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                {item.entry.reading_status === 'read' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : item.entry.reading_status === 'reading' ? (
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : item.entry.reading_status === 'dropped' ? (
                  <XCircle className="w-3.5 h-3.5 shrink-0 text-danger" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                )}
                <span>{getReadingStatusLabel(item.entry.reading_status)}</span>
              </span>
            )}
          </div>

          {metaParts.length > 0 && (
            <p className="text-xs text-ink-muted tabular-nums">{metaParts.join(' · ')}</p>
          )}

          {readingDateParts.length > 0 && (
            <p className="text-xs text-accent font-medium inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{readingDateParts.join(' · ')}</span>
            </p>
          )}

          {(assignedLists.length > 0 || assignedTags.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {assignedLists.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-1 text-ink-muted">
                  <span className="font-medium text-ink">فهرست‌ها:</span>
                  {assignedLists.map((lst, i) => (
                    <React.Fragment key={lst.id}>
                      {i > 0 && <span aria-hidden="true">·</span>}
                      <button
                        type="button"
                        onClick={() => onSelectListId(activeListId === lst.id ? null : lst.id)}
                        className="max-w-full min-w-0 [overflow-wrap:anywhere] text-start hover:text-accent hover:underline cursor-pointer"
                      >
                        <bdi>{lst.name}</bdi>
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}

              {assignedTags.length > 0 && (
                <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {assignedTags.map((tg) => {
                    const colorMeta = getPersonalTagColorMeta(tg.color);
                    return (
                      <button
                        key={tg.id}
                        type="button"
                        onClick={() => onSelectTagId(activeTagId === tg.id ? null : tg.id)}
                        className={`inline-flex items-center gap-1 max-w-full min-w-0 [overflow-wrap:anywhere] text-start font-medium hover:underline cursor-pointer ${colorMeta.textClass}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${colorMeta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>
                          #<bdi>{tg.name}</bdi>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick Row Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={`تغییر وضعیت خوانش ${item.entry.title_fa}`}
            value={item.entry.reading_status || ''}
            disabled={isBusy}
            onChange={(e) => {
              const nextVal = (e.target.value || null) as ReadingStatus | null;
              if (isPlay) {
                onQuickPlayStatusChange(item.entry, nextVal);
              } else {
                onQuickBookStatusChange(item.entry, nextVal);
              }
            }}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="">بدون وضعیت</option>
            {READING_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              isPlay ? onTogglePlayOwned(item.entry) : onToggleBookOwned(item.entry)
            }
            aria-pressed={item.entry.is_owned}
            className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              item.entry.is_owned
                ? 'bg-success-soft text-success border-success/30 dark:border-success/45'
                : 'bg-surface dark:bg-elevated text-ink-muted border-border-strong hover:text-ink'
            }`}
          >
            {item.entry.is_owned ? 'دارم ✓' : 'دارم'}
          </button>

          <button
            type="button"
            onClick={() => (isPlay ? onEditPlay(item.entry) : onEditBook(item.entry))}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isPlay ? 'برچسب، تاریخ و امانت' : 'دسته‌بندی، برچسب و تاریخ'}</span>
          </button>

          <Link
            to={detailHref}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 py-1 rounded-lg bg-subtle dark:bg-canvas/60 hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent inline-flex items-center justify-center gap-1 transition-colors"
            aria-label={`مشاهدهٔ صفحهٔ ${item.entry.title_fa}`}
          >
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {item.entry.personal_note && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/55 border border-border text-xs text-ink">
          <StickyNote className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <p className="leading-relaxed whitespace-pre-wrap min-w-0 [overflow-wrap:anywhere]">
            <bdi>{item.entry.personal_note}</bdi>
          </p>
        </div>
      )}
    </li>
  );
}
