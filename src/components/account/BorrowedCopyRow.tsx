import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Pencil,
  RotateCcw,
  StickyNote,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BorrowedCopyRecord, ComputedBorrowedCopyItem } from '../../utils/borrowedCopies';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatJalaliDate } from '../../utils/jalaliDate';
import { normalizeFarsi } from '../../utils/textUtils';

function formatHeldDaysLabel(daysHeld: number, isReturned: boolean): string {
  if (isReturned) {
    return daysHeld <= 0
      ? 'بازگشت در همان روز'
      : `مدت امانت: ${formatPersianNumber(daysHeld)} روز`;
  }
  return daysHeld <= 0
    ? 'امروز دریافت شده'
    : `${formatPersianNumber(daysHeld)} روز نزد شما`;
}

function formatDueCountdown(daysUntilDue: number): string {
  if (daysUntilDue < 0) {
    return `${formatPersianNumber(Math.abs(daysUntilDue))} روز گذشته از موعد`;
  }
  if (daysUntilDue === 0) {
    return 'امروز موعد بازگشت است';
  }
  return `${formatPersianNumber(daysUntilDue)} روز تا موعد بازگشت`;
}

export interface BorrowedCopyRowProps {
  item: ComputedBorrowedCopyItem;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (updates: {
    lenderName: string;
    lenderContact: string | null;
    dueDate: string | null;
    note: string | null;
  }) => void;
  onToggleReturned: (record: BorrowedCopyRecord) => void;
  onDelete: (record: BorrowedCopyRecord) => void;
}

export default function BorrowedCopyRow({
  item,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleReturned,
  onDelete,
}: BorrowedCopyRowProps) {
  const { record, isReturned, daysHeld, daysUntilDue, dueState } = item;
  const [editLender, setEditLender] = useState(record.lender_name);
  const [editContact, setEditContact] = useState(record.lender_contact || '');
  const [editDueDate, setEditDueDate] = useState(record.due_date || '');
  const [editNote, setEditNote] = useState(record.note || '');

  const handleOpenEdit = () => {
    setEditLender(record.lender_name);
    setEditContact(record.lender_contact || '');
    setEditDueDate(record.due_date || '');
    setEditNote(record.note || '');
    onStartEdit();
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLender = normalizeFarsi(editLender).trim();
    if (!cleanLender) {
      toast.error('نام دارنده نمی‌تواند خالی باشد.');
      return;
    }
    onSaveEdit({
      lenderName: cleanLender,
      lenderContact: editContact.trim() || null,
      dueDate: editDueDate || null,
      note: editNote.trim() ? normalizeFarsi(editNote).trim() : null,
    });
  };

  return (
    <li className="py-4 first:pt-1 last:pb-1 space-y-3">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {record.edition_id ? (
              <Link
                to={`/play/${record.edition_id}`}
                className="text-sm sm:text-base font-bold text-ink hover:text-accent transition-colors"
              >
                <bdi>{record.title_fa}</bdi>
              </Link>
            ) : (
              <span className="text-sm sm:text-base font-bold text-ink">
                <bdi>{record.title_fa}</bdi>
              </span>
            )}

            {isReturned ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-success whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>بازگردانده‌شده</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent whitespace-nowrap">
                <BookOpenCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>در دست شما</span>
              </span>
            )}
          </div>

          <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <UserIcon className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-semibold text-ink">از:</span>
            <span className="text-ink font-medium min-w-0 [overflow-wrap:anywhere]">
              <bdi>{record.lender_name}</bdi>
            </span>
            {record.lender_contact && (
              <>
                <span aria-hidden="true">·</span>
                <bdi dir="auto" className="select-all min-w-0 [overflow-wrap:anywhere]">
                  {record.lender_contact}
                </bdi>
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1 text-ink-muted font-medium">
              <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{formatHeldDaysLabel(daysHeld, isReturned)}</span>
            </span>

            <span className="text-ink-muted" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-ink-muted">
              <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>دریافت: {formatJalaliDate(record.borrowed_at, 'long')}</span>
            </span>

            {isReturned && record.returned_at && (
              <>
                <span className="text-ink-muted" aria-hidden="true">·</span>
                <span className="text-success font-medium">
                  بازگشت: {formatJalaliDate(record.returned_at, 'long')}
                </span>
              </>
            )}

            {!isReturned && record.due_date && (
              <>
                <span className="text-ink-muted" aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    dueState === 'overdue'
                      ? 'text-danger'
                      : dueState === 'due_soon'
                        ? 'text-warning'
                        : 'text-ink-muted'
                  }`}
                >
                  موعد: {formatJalaliDate(record.due_date, 'long')}
                  {daysUntilDue !== null && ` (${formatDueCountdown(daysUntilDue)})`}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isReturned ? (
            <button
              type="button"
              onClick={() => onToggleReturned(record)}
              className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>ثبت بازگشت</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleReturned(record)}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>بازگرداندن به در دست من</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => (isEditing ? onCancelEdit() : handleOpenEdit())}
            aria-label={`ویرایش امانت ${record.title_fa}`}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>ویرایش</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(record)}
            aria-label={`حذف ${record.title_fa} از فهرست امانت‌گرفته‌شده`}
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 py-1.5 rounded-lg bg-subtle dark:bg-canvas/60 hover:bg-danger-soft text-xs font-semibold text-ink-muted hover:text-danger inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!isEditing && record.note && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/55 border border-border text-xs text-ink">
          <StickyNote
            className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
            <span className="font-semibold text-ink-muted me-1">یادداشت:</span>
            <bdi>{record.note}</bdi>
          </p>
        </div>
      )}

      {isEditing && (
        <form
          onSubmit={handleSubmitEdit}
          className="p-3.5 rounded-xl bg-subtle/70 dark:bg-canvas/55 border border-border space-y-2.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor={`edit-lender-${record.id}`}
                className="block text-xs font-semibold text-ink mb-1"
              >
                نام دارنده
              </label>
              <input
                id={`edit-lender-${record.id}`}
                type="text"
                required
                maxLength={120}
                value={editLender}
                onChange={(e) => setEditLender(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div>
              <label
                htmlFor={`edit-contact-${record.id}`}
                className="block text-xs font-semibold text-ink mb-1"
              >
                راه ارتباطی
              </label>
              <input
                id={`edit-contact-${record.id}`}
                type="text"
                dir="auto"
                maxLength={160}
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div>
              <label
                htmlFor={`edit-due-${record.id}`}
                className="block text-xs font-semibold text-ink mb-1"
              >
                موعد بازگشت
              </label>
              <input
                id={`edit-due-${record.id}`}
                type="date"
                dir="ltr"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              aria-label="یادداشت امانت‌گرفته‌شده"
              maxLength={200}
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="یادداشت دربارهٔ وضعیت نسخه یا زمان تحویل…"
              className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onCancelEdit}
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
              >
                ذخیره
              </button>
            </div>
          </div>
        </form>
      )}
    </li>
  );
}
