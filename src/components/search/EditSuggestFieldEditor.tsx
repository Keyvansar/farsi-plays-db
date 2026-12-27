import type React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  CAST_AGE_GROUP_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
  SOURCE_LANGUAGE_OPTIONS,
} from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  FIELD_INPUT_META,
  REF_TYPE_OPTIONS,
  type CastBreakdownDraft,
  type YearCalendarSelection,
} from './editSuggestHelpers';
import CastSuggestEditor from './CastSuggestEditor';
import SuggestTagsEditor from './SuggestTagsEditor';

const FIELD_CONTROL_CLASS =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted transition-colors';

export interface SuggestedRefDraft {
  url: string;
  ref_type: string;
  title: string;
}

interface EditSuggestFieldEditorProps {
  baseId: string;
  selectedField: string;
  newValue: string;
  onNewValueChange: (value: string) => void;
  castBreakdown: CastBreakdownDraft;
  onCastBreakdownChange: (next: CastBreakdownDraft) => void;
  yearCalendar: YearCalendarSelection;
  onYearCalendarChange: (value: YearCalendarSelection) => void;
  selectedAgeGroups: string[];
  setSelectedAgeGroups: React.Dispatch<React.SetStateAction<string[]>>;
  suggestedTags: string[];
  setSuggestedTags: React.Dispatch<React.SetStateAction<string[]>>;
  tagDraft: string;
  onTagDraftChange: (value: string) => void;
  suggestedRefs: SuggestedRefDraft[];
  setSuggestedRefs: React.Dispatch<React.SetStateAction<SuggestedRefDraft[]>>;
}

export default function EditSuggestFieldEditor({
  baseId,
  selectedField,
  newValue,
  onNewValueChange,
  castBreakdown,
  onCastBreakdownChange,
  yearCalendar,
  onYearCalendarChange,
  selectedAgeGroups,
  setSelectedAgeGroups,
  suggestedTags,
  setSuggestedTags,
  tagDraft,
  onTagDraftChange,
  suggestedRefs,
  setSuggestedRefs,
}: EditSuggestFieldEditorProps) {
  if (selectedField === 'cast_total') {
    return (
      <CastSuggestEditor
        baseId={baseId}
        draft={castBreakdown}
        onChange={onCastBreakdownChange}
      />
    );
  }

  if (selectedField === 'synopsis') {
    const charCount = newValue.trim().length;
    return (
      <div className="space-y-1.5">
        <textarea
          id={`${baseId}-new-value`}
          value={newValue}
          onChange={(e) => onNewValueChange(e.target.value)}
          rows={4}
          className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted transition-colors leading-relaxed"
          placeholder={FIELD_INPUT_META.synopsis.placeholder}
        />
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>توضیح مختصر و بی‌طرفانه از داستان و فضای نمایشنامه.</span>
          {charCount > 0 && (
            <span className="tabular-nums shrink-0">{formatPersianNumber(charCount)} نویسه</span>
          )}
        </div>
      </div>
    );
  }

  if (selectedField === 'source_language') {
    return (
      <select
        id={`${baseId}-new-value`}
        value={newValue}
        onChange={(e) => onNewValueChange(e.target.value)}
        className={FIELD_CONTROL_CLASS}
      >
        <option value="">انتخاب زبان اصلی…</option>
        {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }

  if (selectedField === 'publication_status') {
    return (
      <select
        id={`${baseId}-new-value`}
        value={newValue}
        onChange={(e) => onNewValueChange(e.target.value)}
        className={FIELD_CONTROL_CLASS}
      >
        <option value="">انتخاب وضعیت انتشار…</option>
        {PUBLICATION_STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }

  if (selectedField === 'cast_age_groups') {
    return (
      <fieldset className="space-y-2">
        <legend className="sr-only">رده‌های سنی شخصیت‌ها</legend>
        <div className="flex flex-wrap gap-2">
          {CAST_AGE_GROUP_OPTIONS.map((opt) => {
            const checked = selectedAgeGroups.includes(opt.value);
            return (
              <label
                key={opt.value}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  checked
                    ? 'bg-accent-soft text-accent border-accent font-semibold'
                    : 'bg-surface text-ink border-border-strong hover:border-accent/50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    setSelectedAgeGroups((prev) =>
                      e.target.checked
                        ? [...prev, opt.value]
                        : prev.filter((v) => v !== opt.value)
                    );
                  }}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
        <p className="text-xs text-ink-muted">
          می‌توانید چند ردهٔ سنی را هم‌زمان برای شخصیت‌های نمایشنامه انتخاب کنید.
        </p>
      </fieldset>
    );
  }

  if (selectedField === 'tags') {
    return (
      <SuggestTagsEditor
        baseId={baseId}
        suggestedTags={suggestedTags}
        setSuggestedTags={setSuggestedTags}
        tagDraft={tagDraft}
        onTagDraftChange={onTagDraftChange}
      />
    );
  }

  if (selectedField === 'external_references') {
    return (
      <div className="space-y-3">
        {suggestedRefs.map((ref, idx) => (
          <div key={idx} className="p-3 rounded-xl bg-subtle/50 border border-border space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="url"
                dir="ltr"
                aria-label={`نشانی لینک ${formatPersianNumber(idx + 1)}`}
                value={ref.url}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], url: e.target.value };
                  setSuggestedRefs(next);
                }}
                placeholder="https://example.com/..."
                className="flex-1 min-h-[40px] px-3 py-1.5 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
              {suggestedRefs.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSuggestedRefs((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`حذف لینک ${formatPersianNumber(idx + 1)}`}
                  className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label={`نوع منبع ${formatPersianNumber(idx + 1)}`}
                value={ref.ref_type}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], ref_type: e.target.value };
                  setSuggestedRefs(next);
                }}
                className="min-h-[38px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              >
                {REF_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label={`عنوان لینک ${formatPersianNumber(idx + 1)}`}
                value={ref.title}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setSuggestedRefs(next);
                }}
                placeholder="عنوان کوتاه لینک (اختیاری)"
                className="min-h-[38px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              setSuggestedRefs((prev) => [...prev, { url: '', ref_type: 'other', title: '' }])
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>افزودن لینک دیگر</span>
          </button>
          <span className="text-xs text-ink-muted">
            نشانی صفحهٔ ناشر، مقاله، نقد، ویدیوی اجرا یا نسخهٔ دیجیتال معتبر
          </span>
        </div>
      </div>
    );
  }

  if (selectedField === 'original_year') {
    return (
      <div className="space-y-3">
        <div>
          <label
            htmlFor={`${baseId}-year-calendar`}
            className="block text-xs font-medium text-ink-muted mb-1"
          >
            تقویم سال نگارش
          </label>
          <select
            id={`${baseId}-year-calendar`}
            value={yearCalendar}
            onChange={(e) => onYearCalendarChange(e.target.value as YearCalendarSelection)}
            className={FIELD_CONTROL_CLASS}
          >
            <option value="solar">خورشیدی (ه‍.ش)</option>
            <option value="gregorian">میلادی</option>
            <option value="bce">پیش از میلاد</option>
          </select>
        </div>
        <input
          id={`${baseId}-new-value`}
          type="text"
          inputMode="numeric"
          value={newValue}
          onChange={(e) => onNewValueChange(e.target.value)}
          className={`${FIELD_CONTROL_CLASS} tabular-nums`}
          placeholder={
            yearCalendar === 'solar'
              ? 'مثلاً ۱۳۴۲'
              : yearCalendar === 'bce'
                ? 'مثلاً ۴۴۱ (بدون علامت منفی)'
                : 'مثلاً ۱۹۵۲'
          }
        />
      </div>
    );
  }

  const meta = FIELD_INPUT_META[selectedField];
  const isNumeric = meta?.inputMode === 'numeric';
  const useTabular = isNumeric || selectedField === 'isbn';
  const dir = meta?.dir ?? (isNumeric ? 'rtl' : undefined);

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <input
          id={`${baseId}-new-value`}
          type="text"
          inputMode={meta?.inputMode}
          dir={dir}
          value={newValue}
          onChange={(e) => onNewValueChange(e.target.value)}
          className={`${FIELD_CONTROL_CLASS} ${useTabular ? 'tabular-nums' : ''} ${
            meta?.unit ? 'pe-16' : ''
          }`}
          placeholder={meta?.placeholder || 'مقدار جدید را وارد کنید…'}
        />
        {meta?.unit && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-xs font-medium text-ink-muted"
          >
            {meta.unit}
          </span>
        )}
      </div>
      {meta?.helperText && (
        <p className="text-xs text-ink-muted leading-relaxed">{meta.helperText}</p>
      )}
    </div>
  );
}
