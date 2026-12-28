import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { usePersonSuggestions } from '../../hooks/usePersonSuggestions';
import { createEmptyPlayDraft, type CollectionPlayDraft } from './playDraftHelpers';

interface PlayItemsEditorProps {
  items: CollectionPlayDraft[];
  onChange: (next: CollectionPlayDraft[]) => void;
  defaultPlaywright?: string;
  defaultPlaywrightLatin?: string;
  defaultTranslator?: string;
  defaultSourceLanguage?: string;
  compact?: boolean;
}

const fieldCls =
  'w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';

export default function PlayItemsEditor({
  items,
  onChange,
  defaultPlaywright = '',
  defaultPlaywrightLatin = '',
  defaultTranslator = '',
  defaultSourceLanguage = 'fa',
  compact = false,
}: PlayItemsEditorProps) {
  const playwrightSuggestions = usePersonSuggestions('playwright');
  const translatorSuggestions = usePersonSuggestions('translator');

  const updateItem = (idx: number, patch: Partial<CollectionPlayDraft>) => {
    const next = items.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onChange(next);
  };

  const addItem = () => {
    onChange([
      ...items,
      createEmptyPlayDraft({
        playwright_fa: defaultPlaywright,
        playwright_latin: defaultPlaywrightLatin,
        translator_fa: defaultTranslator,
        source_language: defaultSourceLanguage,
      }),
    ]);
  };

  const removeItem = (idx: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3" dir="rtl">
      <datalist id="collection-playwright-suggestions">
        {playwrightSuggestions.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </datalist>
      <datalist id="collection-translator-suggestions">
        {translatorSuggestions.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </datalist>
      {items.map((item, idx) => {
        const isForeign = item.source_language !== 'fa';
        const fieldPrefix = `play-item-${item.id}`;
        return (
          <div
            key={item.id}
            className="p-3.5 sm:p-4 rounded-xl border border-border bg-surface dark:bg-elevated space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-accent-soft text-accent text-xs font-bold inline-flex items-center justify-center tabular-nums">
                  {formatPersianNumber(idx + 1)}
                </span>
                <span className="text-sm font-bold text-ink">
                  نمایشنامهٔ {formatPersianNumber(idx + 1)}
                </span>
              </div>
              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-danger hover:bg-danger-soft px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                  aria-label={`حذف نمایشنامه ${idx + 1}`}
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>حذف</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor={`${fieldPrefix}-title`} className="block text-xs font-semibold text-ink-muted mb-1">
                  عنوان نمایشنامه <span className="text-danger">*</span>
                </label>
                <input
                  id={`${fieldPrefix}-title`}
                  type="text"
                  value={item.title_fa}
                  onChange={(e) => updateItem(idx, { title_fa: e.target.value })}
                  className={fieldCls}
                  placeholder="مثال: آسید کاظم"
                />
              </div>

              <div>
                <label htmlFor={`${fieldPrefix}-playwright`} className="block text-xs font-semibold text-ink-muted mb-1">
                  نویسنده (جدا با ویرگول) <span className="text-danger">*</span>
                </label>
                <input
                  id={`${fieldPrefix}-playwright`}
                  type="text"
                  list="collection-playwright-suggestions"
                  value={item.playwright_fa}
                  onChange={(e) => updateItem(idx, { playwright_fa: e.target.value })}
                  className={fieldCls}
                  placeholder="مثال: محمود استادمحمد"
                />
              </div>

              <div>
                <label htmlFor={`${fieldPrefix}-source-lang`} className="block text-xs font-semibold text-ink-muted mb-1">
                  زبان اصلی
                </label>
                <select
                  id={`${fieldPrefix}-source-lang`}
                  value={item.source_language}
                  onChange={(e) => {
                    const nextLang = e.target.value;
                    updateItem(idx, {
                      source_language: nextLang,
                      original_year_calendar: nextLang === 'fa' ? 'solar' : 'gregorian',
                    });
                  }}
                  className={fieldCls}
                >
                  {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {isForeign && (
                <div>
                  <label htmlFor={`${fieldPrefix}-translator`} className="block text-xs font-semibold text-ink-muted mb-1">
                    مترجم (جدا با ویرگول) <span className="text-danger">*</span>
                  </label>
                  <input
                    id={`${fieldPrefix}-translator`}
                    type="text"
                    list="collection-translator-suggestions"
                    value={item.translator_fa}
                    onChange={(e) => updateItem(idx, { translator_fa: e.target.value })}
                    className={fieldCls}
                    placeholder="مثال: شهلا حائری"
                  />
                </div>
              )}

              <div>
                <label htmlFor={`${fieldPrefix}-page-range`} className="block text-xs font-semibold text-ink-muted mb-1">
                  بازهٔ صفحات در کتاب (اختیاری)
                </label>
                <input
                  id={`${fieldPrefix}-page-range`}
                  type="text"
                  value={item.page_range}
                  onChange={(e) => updateItem(idx, { page_range: e.target.value })}
                  className={fieldCls}
                  placeholder="مثال: ۷ تا ۶۴"
                />
              </div>

              {!compact && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={`${fieldPrefix}-orig-year`} className="block text-xs font-semibold text-ink-muted mb-1">
                        سال نگارش
                      </label>
                      <input
                        id={`${fieldPrefix}-orig-year`}
                        type="text"
                        inputMode="numeric"
                        value={item.original_year}
                        onChange={(e) => updateItem(idx, { original_year: e.target.value })}
                        className={fieldCls}
                        placeholder={isForeign ? '1953' : '1358'}
                      />
                    </div>
                    <div>
                      <label htmlFor={`${fieldPrefix}-orig-cal`} className="block text-xs font-semibold text-ink-muted mb-1">
                        تقویم
                      </label>
                      <select
                        id={`${fieldPrefix}-orig-cal`}
                        value={item.original_year_calendar}
                        onChange={(e) =>
                          updateItem(idx, {
                            original_year_calendar: e.target.value as 'solar' | 'gregorian' | 'bce',
                          })
                        }
                        className={fieldCls}
                      >
                        <option value="solar">شمسی</option>
                        <option value="gregorian">میلادی</option>
                        <option value="bce">ق.م.</option>
                      </select>
                    </div>
                  </div>

                  {isForeign && (
                    <div>
                      <label htmlFor={`${fieldPrefix}-orig-title`} className="block text-xs font-semibold text-ink-muted mb-1">
                        عنوان اصلی / انگلیسی (اختیاری)
                      </label>
                      <input
                        id={`${fieldPrefix}-orig-title`}
                        type="text"
                        dir="ltr"
                        value={item.original_title}
                        onChange={(e) => updateItem(idx, { original_title: e.target.value })}
                        className={fieldCls}
                        placeholder="e.g. Waiting for Godot"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addItem}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-dashed border-accent dark:border-accent/60 text-accent text-sm font-semibold hover:bg-accent-soft/60 transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
        <span>افزودن نمایشنامهٔ دیگر به این مجموعه</span>
      </button>
    </div>
  );
}
