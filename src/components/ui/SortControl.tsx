import React, { useId } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { SortOption } from '../../hooks/useSearch';

interface SortFieldConfig {
  key: 'pub_year' | 'written_year' | 'title' | 'pages' | 'created';
  label: string;
  desc: SortOption;
  asc: SortOption;
  defaultDir: 'asc' | 'desc';
  descHint: string;
  ascHint: string;
}

const SORT_FIELDS: SortFieldConfig[] = [
  {
    key: 'pub_year',
    label: 'سال چاپ اول',
    desc: 'newest',
    asc: 'oldest',
    defaultDir: 'desc',
    descHint: 'جدید به قدیم',
    ascHint: 'قدیم به جدید',
  },
  {
    key: 'written_year',
    label: 'سال نگارش',
    desc: 'written_year_desc',
    asc: 'written_year_asc',
    defaultDir: 'desc',
    descHint: 'جدید به قدیم',
    ascHint: 'قدیم به جدید',
  },
  {
    key: 'title',
    label: 'عنوان',
    asc: 'title_asc',
    desc: 'title_desc',
    defaultDir: 'asc',
    ascHint: 'الف تا ی',
    descHint: 'ی تا الف',
  },
  {
    key: 'pages',
    label: 'تعداد صفحات',
    desc: 'pages_desc',
    asc: 'pages_asc',
    defaultDir: 'desc',
    descHint: 'بیشترین به کمترین',
    ascHint: 'کمترین به بیشترین',
  },
  {
    key: 'created',
    label: 'تاریخ ثبت',
    desc: 'created_desc',
    asc: 'created_asc',
    defaultDir: 'desc',
    descHint: 'جدید به قدیم',
    ascHint: 'قدیم به جدید',
  },
];

function resolveSortState(value: string): { field: SortFieldConfig; dir: 'asc' | 'desc' } {
  for (const field of SORT_FIELDS) {
    if (field.desc === value) return { field, dir: 'desc' };
    if (field.asc === value) return { field, dir: 'asc' };
  }
  return { field: SORT_FIELDS[0], dir: 'desc' };
}

export interface SortControlProps {
  value: SortOption | string;
  onChange: (value: SortOption) => void;
  id?: string;
  label?: string;
  className?: string;
  viewMode?: 'editions' | 'books' | 'productions';
}

export default function SortControl({
  value,
  onChange,
  id,
  label = 'مرتب‌سازی:',
  className = '',
  viewMode = 'editions',
}: SortControlProps) {
  const autoId = useId();
  const selectId = id || autoId;
  const availableFields =
    viewMode === 'productions'
      ? SORT_FIELDS.filter((f) => ['pub_year', 'title', 'created'].includes(f.key)).map((f) =>
          f.key === 'pub_year' ? { ...f, label: 'سال اجرا' } : f
        )
      : SORT_FIELDS;
  const rawResolved = resolveSortState(value);
  const field = availableFields.find((f) => f.key === rawResolved.field.key) || availableFields[0];
  const dir = rawResolved.field.key === field.key ? rawResolved.dir : field.defaultDir;
  const isDesc = dir === 'desc';

  const currentHint = isDesc ? field.descHint : field.ascHint;
  const nextHint = isDesc ? field.ascHint : field.descHint;
  const toggleLabel = `${field.label}: ${currentHint} — تغییر به ${nextHint}`;

  const handleFieldChange = (nextKey: string) => {
    const nextField = availableFields.find((f) => f.key === nextKey) || availableFields[0];
    onChange(nextField[nextField.defaultDir]);
  };

  const handleToggleDirection = () => {
    onChange(isDesc ? field.asc : field.desc);
  };

  return (
    <div className={`inline-flex items-center gap-1.5 text-xs text-ink-muted ${className}`}>
      <label htmlFor={selectId} className="sr-only sm:not-sr-only whitespace-nowrap">
        {label}
      </label>
      <div className="inline-flex items-center gap-1">
        <select
          id={selectId}
          value={field.key}
          onChange={(e) => handleFieldChange(e.target.value)}
          className="min-h-[40px] sm:min-h-[36px] ps-2.5 py-1 border border-border rounded-lg text-xs font-semibold bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
        >
          {availableFields.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleToggleDirection}
          title={toggleLabel}
          aria-label={toggleLabel}
          className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center border border-border rounded-lg bg-surface text-ink hover:border-accent hover:text-accent transition-colors duration-150 cursor-pointer"
        >
          {isDesc ? (
            <ArrowDown className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowUp className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
