import React from 'react';
import ProductionCrewEditor from '../submit/ProductionCrewEditor';
import type { ProductionFormState } from './productionFormHelpers';

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

interface ProductionFieldsGridProps {
  idPrefix: string;
  state: ProductionFormState;
  errors: Record<string, string>;
  showPremiereToggle?: boolean;
  onChange: <K extends keyof ProductionFormState>(field: K, value: ProductionFormState[K]) => void;
}

export default function ProductionFieldsGrid({
  idPrefix,
  state,
  errors,
  showPremiereToggle = false,
  onChange,
}: ProductionFieldsGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${idPrefix}-director`} className="block text-xs font-medium text-ink mb-1">
          کارگردان <span className="text-danger">*</span>
        </label>
        <input
          id={`${idPrefix}-director`}
          type="text"
          value={state.director_fa}
          onChange={(e) => onChange('director_fa', e.target.value)}
          placeholder="نام کارگردان (چند نام با ویرگول)"
          className={INPUT_CLASS}
        />
        {errors.director_fa && <p className="text-xs text-danger mt-1">{errors.director_fa}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-year`} className="block text-xs font-medium text-ink mb-1">
          سال اجرا (شمسی)
        </label>
        <input
          id={`${idPrefix}-year`}
          type="text"
          inputMode="numeric"
          value={state.year_solar}
          onChange={(e) => onChange('year_solar', e.target.value)}
          placeholder="مثلاً ۱۴۰۳"
          className={`${INPUT_CLASS} tabular-nums`}
        />
        {errors.year_solar && <p className="text-xs text-danger mt-1">{errors.year_solar}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-city`} className="block text-xs font-medium text-ink mb-1">
          شهر اجرا
        </label>
        <input
          id={`${idPrefix}-city`}
          type="text"
          value={state.city}
          onChange={(e) => onChange('city', e.target.value)}
          placeholder="مثلاً تهران"
          className={INPUT_CLASS}
        />
        {errors.city && <p className="text-xs text-danger mt-1">{errors.city}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-venue`} className="block text-xs font-medium text-ink mb-1">
          سالن / تماشاخانه
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          value={state.venue}
          onChange={(e) => onChange('venue', e.target.value)}
          placeholder="مثلاً تئاتر شهر — تالار چهارسو"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-group`} className="block text-xs font-medium text-ink mb-1">
          گروه تئاتر (اختیاری)
        </label>
        <input
          id={`${idPrefix}-group`}
          type="text"
          value={state.theater_group}
          onChange={(e) => onChange('theater_group', e.target.value)}
          placeholder="نام گروه اجرایی"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-festival`} className="block text-xs font-medium text-ink mb-1">
          جشنواره (اختیاری)
        </label>
        <input
          id={`${idPrefix}-festival`}
          type="text"
          value={state.festival}
          onChange={(e) => onChange('festival', e.target.value)}
          placeholder="مثلاً جشنوارهٔ تئاتر فجر"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-year-greg`} className="block text-xs font-medium text-ink mb-1">
          سال اجرا (میلادی — اختیاری)
        </label>
        <input
          id={`${idPrefix}-year-greg`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={state.year_gregorian}
          onChange={(e) => onChange('year_gregorian', e.target.value)}
          placeholder="2024"
          className={`${INPUT_CLASS} tabular-nums`}
        />
        {errors.year_gregorian && (
          <p className="text-xs text-danger mt-1">{errors.year_gregorian}</p>
        )}
      </div>

      {showPremiereToggle && (
        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={state.is_premiere}
              onChange={(e) => onChange('is_premiere', e.target.checked)}
              className="w-4 h-4 rounded accent-accent"
            />
            <span>نخستین اجرا (پریمیر)</span>
          </label>
        </div>
      )}

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-cast`} className="block text-xs font-medium text-ink mb-1">
          بازیگران این اجرا (اختیاری)
        </label>
        <input
          id={`${idPrefix}-cast`}
          type="text"
          value={state.cast_fa}
          onChange={(e) => onChange('cast_fa', e.target.value)}
          placeholder="نام بازیگران (با ویرگول جدا کنید)"
          className={INPUT_CLASS}
        />
        {errors.cast_fa && <p className="text-xs text-danger mt-1">{errors.cast_fa}</p>}
      </div>

      <div className="sm:col-span-2">
        <ProductionCrewEditor
          idPrefix={`${idPrefix}-crew`}
          members={state.crew}
          onChange={(nextCrew) => onChange('crew', nextCrew)}
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-source`} className="block text-xs font-medium text-ink mb-1">
          لینک منبع (تیوال، خبرگزاری، پوستر — اختیاری)
        </label>
        <input
          id={`${idPrefix}-source`}
          type="url"
          dir="ltr"
          value={state.source_url}
          onChange={(e) => onChange('source_url', e.target.value)}
          placeholder="https://..."
          className={INPUT_CLASS}
        />
        {errors.source_url && <p className="text-xs text-danger mt-1">{errors.source_url}</p>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-notes`} className="block text-xs font-medium text-ink mb-1">
          توضیحات اجرا (اختیاری)
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={2}
          value={state.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          placeholder="جوایز، نکات اجرایی یا یادداشت کوتاه..."
          className="w-full px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors"
        />
      </div>
    </div>
  );
}
