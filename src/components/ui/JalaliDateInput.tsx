import React, { useMemo } from 'react';
import { Calendar, X } from 'lucide-react';
import {
  JALALI_MONTH_NAMES,
  getCurrentSolarYear,
  getTodayIsoDate,
  getTodayJalali,
  isoDateToJalali,
  jalaliMonthLength,
  jalaliToIsoDate,
} from '../../utils/jalaliDate';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';

export interface JalaliDateInputProps {
  id: string;
  label: string;
  value: string | null;
  onChange: (nextIso: string | null) => void;
  hasError?: boolean;
  disabled?: boolean;
}

export default function JalaliDateInput({
  id,
  label,
  value,
  onChange,
  hasError = false,
  disabled = false,
}: JalaliDateInputProps) {
  const currentYear = getCurrentSolarYear();
  const parsed = useMemo(() => isoDateToJalali(value), [value]);

  const yearOptions = useMemo(() => {
    const startYear = Math.max(1350, Math.min(currentYear - 45, parsed?.jy ?? currentYear));
    const endYear = Math.max(currentYear + 1, parsed?.jy ?? currentYear);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y -= 1) {
      list.push(y);
    }
    return list;
  }, [currentYear, parsed?.jy]);

  const maxDay = useMemo(() => {
    if (!parsed) return 31;
    return jalaliMonthLength(parsed.jy, parsed.jm);
  }, [parsed]);

  const dayOptions = useMemo(() => {
    const list: number[] = [];
    for (let d = 1; d <= maxDay; d += 1) {
      list.push(d);
    }
    return list;
  }, [maxDay]);

  const handlePartChange = (part: 'jy' | 'jm' | 'jd', raw: string) => {
    if (!raw) {
      onChange(null);
      return;
    }
    const num = Number(raw);
    if (!Number.isInteger(num)) return;

    const today = getTodayJalali();
    const jy = part === 'jy' ? num : parsed?.jy ?? today.jy;
    const jm = part === 'jm' ? num : parsed?.jm ?? today.jm;
    const rawJd = part === 'jd' ? num : parsed?.jd ?? today.jd;
    const clampedJd = Math.min(rawJd, jalaliMonthLength(jy, jm));

    const nextIso = jalaliToIsoDate(jy, jm, clampedJd);
    if (nextIso) {
      onChange(nextIso);
    }
  };

  const selectClass = `min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border bg-surface dark:bg-canvas/70 text-ink tabular-nums transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 ${
    hasError ? 'border-danger' : 'border-border-strong'
  }`;

  return (
    <div className="space-y-1.5" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${id}-day`}
          className="text-xs font-semibold text-ink inline-flex items-center gap-1.5"
        >
          <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{label}</span>
        </label>

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(getTodayIsoDate())}
            className="inline-flex items-center min-h-[44px] sm:min-h-[28px] text-xs font-semibold text-accent hover:underline cursor-pointer disabled:opacity-50 px-2 py-1"
          >
            امروز
          </button>
          {value && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange(null)}
              aria-label={`پاک کردن ${label}`}
              className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-xs font-medium text-ink-muted hover:text-danger cursor-pointer disabled:opacity-50 px-2 py-1"
            >
              <X className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
              <span>پاک</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <select
          id={`${id}-day`}
          aria-label={`روز ${label}`}
          disabled={disabled}
          value={parsed ? String(parsed.jd) : ''}
          onChange={(e) => handlePartChange('jd', e.target.value)}
          className={selectClass}
        >
          <option value="">روز</option>
          {dayOptions.map((d) => (
            <option key={d} value={String(d)}>
              {formatPersianNumber(d, { grouping: false })}
            </option>
          ))}
        </select>

        <select
          id={`${id}-month`}
          aria-label={`ماه ${label}`}
          disabled={disabled}
          value={parsed ? String(parsed.jm) : ''}
          onChange={(e) => handlePartChange('jm', e.target.value)}
          className={selectClass}
        >
          <option value="">ماه</option>
          {JALALI_MONTH_NAMES.map((mName, idx) => (
            <option key={mName} value={String(idx + 1)}>
              {mName}
            </option>
          ))}
        </select>

        <select
          id={`${id}-year`}
          aria-label={`سال ${label}`}
          disabled={disabled}
          value={parsed ? String(parsed.jy) : ''}
          onChange={(e) => handlePartChange('jy', e.target.value)}
          className={selectClass}
        >
          <option value="">سال</option>
          {yearOptions.map((y) => (
            <option key={y} value={String(y)}>
              {formatPersianYear(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
