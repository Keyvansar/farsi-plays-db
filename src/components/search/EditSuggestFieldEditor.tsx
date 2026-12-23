import type React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  CAST_AGE_GROUP_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
  SOURCE_LANGUAGE_OPTIONS,
} from '../../constants/editionConstants';
import { standardizePersianSpelling } from '../../utils/textUtils';
import { REF_TYPE_OPTIONS, type YearCalendarSelection } from './editSuggestHelpers';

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
  const addTagDraft = () => {
    const clean = standardizePersianSpelling(tagDraft);
    if (clean && !suggestedTags.includes(clean)) {
      setSuggestedTags((prev) => [...prev, clean]);
    }
    onTagDraftChange('');
  };

  if (selectedField === 'synopsis') {
    return (
      <textarea
        id={`${baseId}-new-value`}
        value={newValue}
        onChange={(e) => onNewValueChange(e.target.value)}
        rows={4}
        className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted transition-colors"
        placeholder="مقدار جدید را وارد کنید..."
      />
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
        <option value="">انتخاب زبان اصلی...</option>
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
        <option value="">انتخاب وضعیت انتشار...</option>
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
      <div className="flex flex-wrap gap-2">
        {CAST_AGE_GROUP_OPTIONS.map((opt) => {
          const checked = selectedAgeGroups.includes(opt.value);
          return (
            <label
              key={opt.value}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                checked
                  ? 'bg-accent-soft text-accent border-accent'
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
    );
  }

  if (selectedField === 'tags') {
    return (
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <input
            id={`${baseId}-tag-draft`}
            type="text"
            value={tagDraft}
            onChange={(e) => onTagDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTagDraft();
              }
            }}
            placeholder="نام برچسب را وارد و Enter بزنید..."
            className="flex-1 min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <button
            type="button"
            onClick={addTagDraft}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border text-xs font-semibold text-ink hover:text-accent cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>افزودن</span>
          </button>
        </div>
        {suggestedTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {suggestedTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-subtle border border-border text-xs text-ink"
              >
                <bdi>{tag}</bdi>
                <button
                  type="button"
                  onClick={() => setSuggestedTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`حذف برچسب ${tag}`}
                  className="text-ink-muted hover:text-danger cursor-pointer"
                >
                  <X className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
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
                value={ref.url}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], url: e.target.value };
                  setSuggestedRefs(next);
                }}
                placeholder="https://..."
                className="flex-1 min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
              {suggestedRefs.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSuggestedRefs((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="حذف لینک"
                  className="p-2 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={ref.ref_type}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], ref_type: e.target.value };
                  setSuggestedRefs(next);
                }}
                className="min-h-[36px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              >
                {REF_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={ref.title}
                onChange={(e) => {
                  const next = [...suggestedRefs];
                  next[idx] = { ...next[idx], title: e.target.value };
                  setSuggestedRefs(next);
                }}
                placeholder="عنوان لینک (اختیاری)"
                className="min-h-[36px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>
        ))}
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

  return (
    <input
      id={`${baseId}-new-value`}
      type="text"
      dir={
        selectedField === 'translator_latin' ||
        selectedField === 'playwright_latin' ||
        selectedField === 'title_en'
          ? 'ltr'
          : undefined
      }
      value={newValue}
      onChange={(e) => onNewValueChange(e.target.value)}
      className={FIELD_CONTROL_CLASS}
      placeholder="مقدار جدید را وارد کنید..."
    />
  );
}
