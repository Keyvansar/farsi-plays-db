import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Handshake,
  Lock,
  Pencil,
  RotateCcw,
  StickyNote,
  User as UserIcon,
} from 'lucide-react';
import {
  formatBibliographicLine,
  type CheckedOutCopyItem,
} from '../../utils/lendingDashboard';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatJalaliDate } from '../../utils/jalaliDate';
import { getLendingDueState } from '../../utils/notifications';
import type { LendingStatus, UserLibraryEntry } from '../../types';

function formatDaysOutLabel(daysOut: number): string {
  if (daysOut <= 0) return 'امروز ثبت شده';
  return `${formatPersianNumber(daysOut)} روز بیرون از کتابخانه`;
}

export interface LendingCheckedOutRowProps {
  item: CheckedOutCopyItem;
  isBusy: boolean;
  isEditingNote: boolean;
  onStartEditNote: () => void;
  onCancelEditNote: () => void;
  onSaveNote: (entry: UserLibraryEntry, nextNote: string) => void;
  onSetLendingStatus: (entry: UserLibraryEntry, nextStatus: LendingStatus) => void;
  onEditEntry: (entry: UserLibraryEntry) => void;
}

export default function LendingCheckedOutRow({
  item,
  isBusy,
  isEditingNote,
  onStartEditNote,
  onCancelEditNote,
  onSaveNote,
  onSetLendingStatus,
  onEditEntry,
}: LendingCheckedOutRowProps) {
  const { entry, matchedRequest, checkedOutAt, daysOut, isLongLoan } = item;
  const [noteDraft, setNoteDraft] = useState(entry.borrower_note || '');
  const bibLine = formatBibliographicLine(entry);
  const isoDay = checkedOutAt ? checkedOutAt.slice(0, 10) : '';
  const dueState = getLendingDueState(entry.lending_due_at);

  const handleOpenNoteEditor = () => {
    setNoteDraft(entry.borrower_note || '');
    onStartEditNote();
  };

  return (
    <li className="py-4 first:pt-1 last:pb-1 space-y-3">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Link
              to={`/play/${entry.edition_id}`}
              className="text-sm sm:text-base font-bold text-ink hover:text-accent transition-colors"
            >
              <bdi>{entry.title_fa}</bdi>
            </Link>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning whitespace-nowrap">
              <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>امانت‌داده‌شده</span>
            </span>
          </div>

          {bibLine && <p className="text-xs text-ink-muted tabular-nums">{bibLine}</p>}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                isLongLoan ? 'text-warning' : 'text-ink-muted'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{formatDaysOutLabel(daysOut)}</span>
            </span>
            {isoDay && (
              <>
                <span className="text-ink-muted" aria-hidden="true">·</span>
                <span className="text-ink-muted">
                  ثبت وضعیت: {formatJalaliDate(isoDay, 'long')}
                </span>
              </>
            )}
            {entry.lending_due_at && dueState.kind !== 'none' && (
              <>
                <span className="text-ink-muted" aria-hidden="true">·</span>
                <span
                  className={
                    dueState.kind === 'overdue'
                      ? 'font-semibold text-danger'
                      : dueState.kind === 'due_soon'
                        ? 'font-semibold text-warning'
                        : 'text-ink-muted'
                  }
                >
                  {dueState.label}
                </span>
              </>
            )}
            {isLongLoan && dueState.kind !== 'overdue' && (
              <>
                <span className="text-ink-muted" aria-hidden="true">·</span>
                <span className="font-semibold text-warning">نیاز به پیگیری بازگشت</span>
              </>
            )}
          </div>

          {matchedRequest && (
            <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <UserIcon className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-semibold text-ink">درخواست‌کنندهٔ ثبت‌شده:</span>
              <span className="text-ink">
                <bdi>{matchedRequest.requester_name}</bdi>
              </span>
              {matchedRequest.requester_group && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    <bdi>{matchedRequest.requester_group}</bdi>
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <Link
                to="/account?tab=contacts"
                className="font-semibold text-accent hover:underline"
              >
                مشاهدهٔ پیام
              </Link>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSetLendingStatus(entry, 'available')}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{isBusy ? 'در حال ثبت…' : 'ثبت بازگشت'}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => (isEditingNote ? onCancelEditNote() : handleOpenNoteEditor())}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <StickyNote className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{entry.borrower_note ? 'ویرایش یادداشت' : 'افزودن یادداشت'}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSetLendingStatus(entry, 'private')}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-ink-muted text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            title="بازگرداندن به حالت خصوصی (عدم نمایش برای امانت)"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>خصوصی</span>
          </button>

          <button
            type="button"
            onClick={() => onEditEntry(entry)}
            aria-label={`ویرایش جزئیات ${entry.title_fa}`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 py-1.5 rounded-lg bg-subtle dark:bg-canvas/60 hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isEditingNote && entry.borrower_note && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/55 border border-border text-xs text-ink">
          <Lock
            className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
            <span className="font-semibold text-ink-muted me-1">یادداشت خصوصی امانت‌گیرنده:</span>
            <bdi>{entry.borrower_note}</bdi>
          </p>
        </div>
      )}

      {isEditingNote && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveNote(entry, noteDraft);
          }}
          className="p-3 rounded-xl bg-subtle/70 dark:bg-canvas/55 border border-border space-y-2.5"
        >
          <label
            htmlFor={`lending-note-input-${entry.edition_id}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-ink"
          >
            <Lock className="w-3.5 h-3.5 text-warning shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>یادداشت خصوصی امانت‌گیرنده (فقط برای شما؛ با ثبت بازگشت پاک می‌شود)</span>
          </label>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              id={`lending-note-input-${entry.edition_id}`}
              type="text"
              maxLength={200}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="مثلاً: امانت نزد سارا (گروه تئاتر)، بازگشت تا ۲۵ بهمن"
              className="flex-1 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={isBusy}
                onClick={onCancelEditNote}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50"
              >
                {isBusy ? 'در حال ذخیره…' : 'ذخیرهٔ یادداشت'}
              </button>
            </div>
          </div>
        </form>
      )}
    </li>
  );
}
