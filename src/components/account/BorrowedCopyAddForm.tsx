import React, { useState } from 'react';
import { toast } from 'sonner';
import { createBorrowedCopyRecord, type BorrowedCopyRecord } from '../../utils/borrowedCopies';
import { formatJalaliDate, getTodayIsoDate } from '../../utils/jalaliDate';
import { normalizeFarsi } from '../../utils/textUtils';
import type { UserLibraryEntry } from '../../types';

export interface BorrowedCopyAddFormProps {
  libraryEntries: UserLibraryEntry[];
  titleSuggestions: Array<{ title: string; editionId: string }>;
  onAdd: (record: BorrowedCopyRecord) => void;
  onCancel: () => void;
}

export default function BorrowedCopyAddForm({
  libraryEntries,
  titleSuggestions,
  onAdd,
  onCancel,
}: BorrowedCopyAddFormProps) {
  const [titleDraft, setTitleDraft] = useState('');
  const [lenderDraft, setLenderDraft] = useState('');
  const [contactDraft, setContactDraft] = useState('');
  const [borrowedAtDraft, setBorrowedAtDraft] = useState(() => getTodayIsoDate());
  const [dueDateDraft, setDueDateDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = normalizeFarsi(titleDraft).trim();
    const cleanLender = normalizeFarsi(lenderDraft).trim();
    if (!cleanTitle) {
      toast.error('لطفاً عنوان نمایشنامه را وارد کنید.');
      return;
    }
    if (!cleanLender) {
      toast.error('لطفاً نام دارنده یا کتابخانه را وارد کنید.');
      return;
    }

    const matchedEntry = libraryEntries.find(
      (en) => normalizeFarsi(en.title_fa).trim() === cleanTitle
    );

    const nextRecord = createBorrowedCopyRecord({
      titleFa: cleanTitle,
      editionId: matchedEntry?.edition_id || null,
      lenderName: cleanLender,
      lenderContact: contactDraft.trim() || null,
      borrowedAt: borrowedAtDraft || getTodayIsoDate(),
      dueDate: dueDateDraft || null,
      note: noteDraft.trim() || null,
    });

    onAdd(nextRecord);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-subtle/70 dark:bg-canvas/55 border border-border space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="borrowed-title-input"
            className="block text-xs font-semibold text-ink mb-1"
          >
            عنوان نمایشنامه <span className="text-danger">*</span>
          </label>
          <input
            id="borrowed-title-input"
            type="text"
            required
            maxLength={160}
            list="borrowed-library-titles"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="مثلاً: مرگ یزدگرد یا هملت"
            className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          {titleSuggestions.length > 0 && (
            <datalist id="borrowed-library-titles">
              {titleSuggestions.map((s) => (
                <option key={s.editionId} value={s.title}>{s.title}</option>
              ))}
            </datalist>
          )}
        </div>

        <div>
          <label
            htmlFor="borrowed-lender-input"
            className="block text-xs font-semibold text-ink mb-1"
          >
            امانت از (شخص، گروه یا کتابخانه) <span className="text-danger">*</span>
          </label>
          <input
            id="borrowed-lender-input"
            type="text"
            required
            maxLength={120}
            value={lenderDraft}
            onChange={(e) => setLenderDraft(e.target.value)}
            placeholder="مثلاً: سارا رضایی یا کتابخانهٔ دانشکده هنر"
            className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div>
          <label
            htmlFor="borrowed-contact-input"
            className="block text-xs font-semibold text-ink mb-1"
          >
            راه ارتباطی دارنده (اختیاری)
          </label>
          <input
            id="borrowed-contact-input"
            type="text"
            dir="auto"
            maxLength={160}
            value={contactDraft}
            onChange={(e) => setContactDraft(e.target.value)}
            placeholder="ایمیل، شماره یا شناسهٔ ارتباطی"
            className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="borrowed-date-input"
              className="block text-xs font-semibold text-ink mb-1"
            >
              تاریخ دریافت
            </label>
            <input
              id="borrowed-date-input"
              type="date"
              dir="ltr"
              value={borrowedAtDraft}
              onChange={(e) => setBorrowedAtDraft(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            {borrowedAtDraft && (
              <p className="text-xs text-ink-muted mt-1 tabular-nums">
                {formatJalaliDate(borrowedAtDraft, 'long')}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="borrowed-due-input"
              className="block text-xs font-semibold text-ink mb-1"
            >
              موعد بازگشت (اختیاری)
            </label>
            <input
              id="borrowed-due-input"
              type="date"
              dir="ltr"
              value={dueDateDraft}
              onChange={(e) => setDueDateDraft(e.target.value)}
              className="w-full min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            {dueDateDraft && (
              <p className="text-xs text-ink-muted mt-1 tabular-nums">
                {formatJalaliDate(dueDateDraft, 'long')}
              </p>
            )}
          </div>
        </div>
      </div>

      <div>
        <label
          htmlFor="borrowed-note-input"
          className="block text-xs font-semibold text-ink mb-1"
        >
          یادداشت (اختیاری)
        </label>
        <input
          id="borrowed-note-input"
          type="text"
          maxLength={200}
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="مثلاً: چاپ نشر نیلا، برای تمرین پردهٔ دوم"
          className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/70 text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
        >
          انصراف
        </button>
        <button
          type="submit"
          className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
        >
          ذخیره در فهرست
        </button>
      </div>
    </form>
  );
}
