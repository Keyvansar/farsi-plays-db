import React, { useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { submitPendingSubmission } from '../../utils/submissionIntake';
import Modal from '../ui/Modal';
import {
  BOOK_PUBLICATION_STATUS_OPTIONS,
  getPublicationStatusLabel,
} from '../../constants/editionConstants';
import { formatPersianNumber, formatPersianYear, parseFlexibleDigits } from '../../utils/bilingual';
import { canonicalizePublisher, standardizePersianSpelling } from '../../utils/textUtils';
import { invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Book } from '../../types';

const BOOK_SUGGESTABLE_FIELDS = [
  { key: 'title_fa', label: 'عنوان کتاب' },
  { key: 'publisher', label: 'ناشر' },
  { key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' },
  { key: 'publication_year_gregorian', label: 'سال چاپ اول (میلادی)' },
  { key: 'isbn', label: 'شابک (ISBN)' },
  { key: 'total_page_count', label: 'تعداد کل صفحات کتاب' },
  { key: 'publication_status', label: 'وضعیت انتشار' },
] as const;

type BookFieldKey = (typeof BOOK_SUGGESTABLE_FIELDS)[number]['key'];

const INT_BOOK_FIELDS = new Set<BookFieldKey>([
  'publication_year_solar',
  'publication_year_gregorian',
  'total_page_count',
]);

interface BookEditSuggestModalProps {
  book: Book;
  user?: { id?: string; email?: string } | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function BookEditSuggestModal({
  book,
  user = null,
  onClose,
  onSubmitted,
}: BookEditSuggestModalProps) {
  const queryClient = useQueryClient();
  const baseId = useId();
  const [selectedField, setSelectedField] = useState<BookFieldKey | ''>('');
  const [newValue, setNewValue] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const getCurrentValue = (field: BookFieldKey | ''): string => {
    switch (field) {
      case 'title_fa':
        return book.title_fa || '';
      case 'publisher':
        return book.publisher || '';
      case 'publication_year_solar':
        return book.publication_year_solar ? formatPersianYear(book.publication_year_solar) : '';
      case 'publication_year_gregorian':
        return book.publication_year_gregorian ? formatPersianYear(book.publication_year_gregorian) : '';
      case 'isbn':
        return book.isbn || '';
      case 'total_page_count':
        return book.total_page_count ? formatPersianNumber(book.total_page_count) : '';
      case 'publication_status':
        return book.publication_status ? getPublicationStatusLabel(book.publication_status) : '';
      default:
        return '';
    }
  };

  const effectiveNewValue =
    selectedField && INT_BOOK_FIELDS.has(selectedField)
      ? parseFlexibleDigits(newValue.trim()).trim()
      : newValue.trim();

  const canSubmit = Boolean(selectedField && effectiveNewValue.length > 0);

  const handleSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }
    if (!selectedField) return;

    if (INT_BOOK_FIELDS.has(selectedField)) {
      const parsed = parseInt(effectiveNewValue, 10);
      if (!/^\d+$/.test(effectiveNewValue) || Number.isNaN(parsed)) {
        toast.error('لطفاً یک عدد صحیح معتبر وارد کنید.');
        return;
      }
      if (selectedField === 'publication_year_solar' && (parsed < 1000 || parsed > 1600)) {
        toast.error('سال انتشار شمسی باید بین ۱۰۰۰ تا ۱۶۰۰ باشد.');
        return;
      }
      if (selectedField === 'publication_year_gregorian' && (parsed < 1400 || parsed > 2200)) {
        toast.error('سال انتشار میلادی باید بین ۱۴۰۰ تا ۲۲۰۰ باشد.');
        return;
      }
      if (selectedField === 'total_page_count' && (parsed < 1 || parsed > 20000)) {
        toast.error('تعداد صفحات کتاب باید عددی مثبت و معتبر باشد.');
        return;
      }
    }

    const normalizedSuggestedValue =
      selectedField === 'publisher'
        ? canonicalizePublisher(effectiveNewValue) || standardizePersianSpelling(effectiveNewValue)
        : selectedField === 'title_fa'
          ? standardizePersianSpelling(effectiveNewValue)
          : effectiveNewValue;

    const fieldDef = BOOK_SUGGESTABLE_FIELDS.find((f) => f.key === selectedField);
    const firstEditionId = book.plays?.[0]?.edition_id ?? null;

    setSubmitting(true);
    try {
      await submitPendingSubmission(supabase, {
        action_type: 'edit_suggestion',
        edition_id: firstEditionId,
        field_name: selectedField,
        submitted_by: user?.id || null,
        payload: {
          submission_kind: 'book_edit',
          book_id: book.id,
          book_title: book.title_fa,
          title_fa: book.title_fa,
          field_label: fieldDef?.label || selectedField,
          current_value: getCurrentValue(selectedField),
          new_value: normalizedSuggestedValue,
          note: standardizePersianSpelling(note) || null,
        },
      });

      invalidateModerationQueries(queryClient);
      toast.success('پیشنهاد ویرایش کتاب برای بررسی ویراستاران ثبت شد.');

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        onSubmitted?.();
        onClose();
      }, 1100);
    } catch (err) {
      const message = extractErrorMessage(err, 'خطا در ثبت پیشنهاد');
      toast.error(`خطا در ثبت: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="پیشنهاد ویرایش کتاب"
      subtitle={book.title_fa}
      maxWidth="max-w-md"
    >
      <div className="p-6 space-y-4" dir="rtl">
        <div>
          <label htmlFor={`${baseId}-field`} className="block text-sm font-semibold text-ink mb-1.5">
            فیلد کتاب <span className="text-danger">*</span>
          </label>
          <select
            id={`${baseId}-field`}
            value={selectedField}
            onChange={(e) => {
              setSelectedField(e.target.value as BookFieldKey | '');
              setNewValue('');
            }}
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
          >
            <option value="">انتخاب کنید...</option>
            {BOOK_SUGGESTABLE_FIELDS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        {selectedField && (
          <div className="p-3 bg-subtle rounded-lg border border-border">
            <p className="text-xs text-ink-muted mb-1">مقدار فعلی:</p>
            <p className="text-sm text-ink break-words tabular-nums" dir="auto">
              <bdi>{getCurrentValue(selectedField) || '(خالی)'}</bdi>
            </p>
          </div>
        )}

        <div>
          <label htmlFor={`${baseId}-new-value`} className="block text-sm font-semibold text-ink mb-1.5">
            مقدار پیشنهادی <span className="text-danger">*</span>
          </label>
          {selectedField === 'publication_status' ? (
            <select
              id={`${baseId}-new-value`}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
            >
              <option value="">انتخاب وضعیت انتشار...</option>
              {BOOK_PUBLICATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`${baseId}-new-value`}
              type="text"
              inputMode={selectedField && INT_BOOK_FIELDS.has(selectedField) ? 'numeric' : undefined}
              dir={selectedField === 'isbn' ? 'ltr' : undefined}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors tabular-nums"
              placeholder="مقدار جدید را وارد کنید..."
            />
          )}
        </div>

        <div>
          <label htmlFor={`${baseId}-note`} className="block text-sm font-semibold text-ink mb-1.5">
            یادداشت یا منبع (اختیاری)
          </label>
          <input
            id={`${baseId}-note`}
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
            placeholder="مثلاً صفحهٔ شناسنامهٔ کتاب یا سایت ناشر..."
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 bg-subtle hover:bg-border/50 text-ink rounded-xl font-medium transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl font-bold bg-accent hover:bg-accent-hover text-accent-fg disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? 'در حال ثبت...' : 'ثبت پیشنهاد'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
