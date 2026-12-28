import { useFormContext } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import type { StagedPlayFormData } from '../../schemas/stagedPlaySchema';
import { formatPersianNumber } from '../../utils/bilingual';
import ProductionCrewEditor from './ProductionCrewEditor';
import FieldError from '../ui/FieldError';

const INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

interface StagedProductionsListSectionProps {
  fields: Array<{ id: string }>;
  watchedProductions: StagedPlayFormData['productions'];
  onAddProduction: () => void;
  onRemoveProduction: (index: number) => void;
}

export default function StagedProductionsListSection({
  fields,
  watchedProductions,
  onAddProduction,
  onRemoveProduction,
}: StagedProductionsListSectionProps) {
  const {
    register,
    setValue,
    formState: { errors },
  } = useFormContext<StagedPlayFormData>();

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <h2 className="text-sm font-bold text-ink">
          ۲. مشخصات اجراها (نخستین اجرا و بازتولیدها)
        </h2>
        <button
          type="button"
          onClick={onAddProduction}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          <span>افزودن اجرای بعدی</span>
        </button>
      </div>

      <div className="space-y-4">
        {fields.map((field, index) => {
          const prodErrors = errors.productions?.[index];
          const isPremiere = index === 0;
          return (
            <div
              key={field.id}
              className="p-4 rounded-xl border border-border bg-subtle/40 dark:bg-canvas/55 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-accent">
                  {isPremiere
                    ? 'نخستین اجرا (الزامی)'
                    : `بازتولید / اجرای شمارهٔ ${formatPersianNumber(index + 1)}`}
                </span>
                {!isPremiere && (
                  <button
                    type="button"
                    onClick={() => onRemoveProduction(index)}
                    className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] px-2 -me-2 text-xs font-semibold text-danger hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`prod-dir-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    کارگردان <span className="text-danger">*</span>
                  </label>
                  <input
                    id={`prod-dir-${index}`}
                    type="text"
                    {...register(`productions.${index}.director_fa`)}
                    className={INPUT_CLASS}
                    placeholder="نام کارگردان (چند نفر با ویرگول)"
                  />
                  <FieldError
                    id={`prod-dir-error-${index}`}
                    message={prodErrors?.director_fa?.message}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`prod-year-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    سال اجرا (شمسی)
                  </label>
                  <input
                    id={`prod-year-${index}`}
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    {...register(`productions.${index}.year_solar`)}
                    className={`${INPUT_CLASS} tabular-nums text-center`}
                    placeholder="مثلاً ۱۴۰۳"
                  />
                  <FieldError
                    id={`prod-year-error-${index}`}
                    message={prodErrors?.year_solar?.message}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`prod-city-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    شهر اجرا
                  </label>
                  <input
                    id={`prod-city-${index}`}
                    type="text"
                    {...register(`productions.${index}.city`)}
                    className={INPUT_CLASS}
                    placeholder="تهران، مشهد، شیراز…"
                  />
                  <FieldError
                    id={`prod-city-error-${index}`}
                    message={prodErrors?.city?.message}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`prod-venue-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    سالن / تماشاخانه
                  </label>
                  <input
                    id={`prod-venue-${index}`}
                    type="text"
                    {...register(`productions.${index}.venue`)}
                    className={INPUT_CLASS}
                    placeholder="تئاتر شهر (سالن چهارسو)، تماشاخانه ایرانشهر…"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`prod-group-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    گروه اجرایی (اختیاری)
                  </label>
                  <input
                    id={`prod-group-${index}`}
                    type="text"
                    {...register(`productions.${index}.theater_group`)}
                    className={INPUT_CLASS}
                    placeholder="نام گروه تئاتر"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`prod-fest-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    جشنواره (اختیاری)
                  </label>
                  <input
                    id={`prod-fest-${index}`}
                    type="text"
                    {...register(`productions.${index}.festival`)}
                    className={INPUT_CLASS}
                    placeholder="جشنواره تئاتر فجر، دانشگاهی…"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`prod-cast-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    بازیگران این اجرا (اختیاری)
                  </label>
                  <input
                    id={`prod-cast-${index}`}
                    type="text"
                    {...register(`productions.${index}.cast_fa`)}
                    className={INPUT_CLASS}
                    placeholder="نام بازیگران را با ویرگول جدا کنید (مثلاً مهین صدری، الهام کردا، …)"
                  />
                  <FieldError
                    id={`prod-cast-error-${index}`}
                    message={prodErrors?.cast_fa?.message}
                  />
                </div>

                <div className="sm:col-span-2">
                  <ProductionCrewEditor
                    idPrefix={`staged-prod-${index}`}
                    members={watchedProductions[index]?.crew || []}
                    onChange={(nextCrew) =>
                      setValue(`productions.${index}.crew`, nextCrew, { shouldDirty: true })
                    }
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`prod-url-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    لینک منبع / تیوال / ایران‌تئاتر (اختیاری)
                  </label>
                  <input
                    id={`prod-url-${index}`}
                    type="url"
                    dir="ltr"
                    {...register(`productions.${index}.source_url`)}
                    className={`${INPUT_CLASS} text-start`}
                    placeholder="https://www.tiwall.com/..."
                  />
                  <FieldError
                    id={`prod-url-error-${index}`}
                    message={prodErrors?.source_url?.message}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`prod-notes-${index}`}
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    توضیحات اجرا (اختیاری)
                  </label>
                  <input
                    id={`prod-notes-${index}`}
                    type="text"
                    {...register(`productions.${index}.notes`)}
                    className={INPUT_CLASS}
                    placeholder="جوایز، نکات اجرایی یا یادداشت کوتاه"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
