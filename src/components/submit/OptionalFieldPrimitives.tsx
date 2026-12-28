import { useFormContext } from 'react-hook-form';
import FieldError from '../ui/FieldError';
import { getFieldErrorMessage, lockedClass } from './optionalFieldStyles';

export function SectionHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-2 text-accent font-bold text-xs">
      <span
        aria-hidden="true"
        className="w-5 h-5 rounded-full bg-accent-soft text-accent inline-flex items-center justify-center text-xs font-bold shrink-0"
      >
        {number}
      </span>
      <h3>{title}</h3>
    </div>
  );
}

interface WrittenYearFieldProps {
  locked: boolean;
  placeholder: string;
}

export function WrittenYearField({ locked, placeholder }: WrittenYearFieldProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext();

  return (
    <div>
      <label htmlFor="original_year" className="block text-sm font-semibold text-ink mb-1.5">
        تاریخ نگارش اثر (سال)
      </label>
      <div
        className={`flex items-stretch border border-border-strong rounded-xl overflow-hidden focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/35 transition-colors ${
          locked ? lockedClass : 'bg-surface dark:bg-canvas/65'
        }`}
      >
        <input
          id="original_year"
          type="text"
          inputMode="numeric"
          {...register('original_year')}
          disabled={locked}
          aria-invalid={Boolean(errors.original_year)}
          aria-describedby={errors.original_year ? 'original_year-error' : undefined}
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 bg-transparent text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed tabular-nums text-start"
          placeholder={placeholder}
          dir="rtl"
        />
        <select
          id="original_year_calendar"
          aria-label="تقویم تاریخ نگارش"
          {...register('original_year_calendar')}
          disabled={locked}
          className="min-h-[44px] px-3 py-2 bg-subtle dark:bg-elevated text-ink border-s border-border-strong text-xs font-semibold focus:outline-none focus-visible:bg-accent-soft focus-visible:text-accent shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <option value="solar">شمسی (ه‍.ش)</option>
          <option value="gregorian">میلادی (م.)</option>
          <option value="bce">پیش از میلاد (ق.م.)</option>
        </select>
      </div>
      <FieldError id="original_year-error" message={getFieldErrorMessage(errors, 'original_year')} />
    </div>
  );
}
