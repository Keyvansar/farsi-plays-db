import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, History } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatPersianNumber } from '../../utils/bilingual';
import { getCastAgeGroupLabel, getPublicationStatusLabel } from '../../constants/editionConstants';

const FIELD_LABELS: Record<string, string> = {
  title_fa: 'عنوان نمایشنامه',
  playwright_fa: 'نویسنده',
  playwright_latin: 'نام لاتین نویسنده',
  source_language: 'زبان اصلی',
  translated_from_language: 'زبان واسط (ترجمه از زبان غیراصلی)',
  translator_fa: 'مترجم',
  translator_latin: 'نام لاتین مترجم',
  publication_status: 'وضعیت انتشار',
  publisher: 'ناشر',
  is_in_collection: 'بخشی از مجموعه',
  collection_title: 'عنوان مجموعه',
  original_title: 'عنوان به زبان اصلی',
  title_en: 'نام انگلیسی',
  alternative_titles: 'نام‌های دیگر',
  publication_year_solar: 'سال شمسی',
  publication_year_gregorian: 'سال میلادی',
  original_year: 'تاریخ نگارش',
  original_year_calendar: 'تقویم تاریخ نگارش',
  isbn: 'شابک',
  page_count: 'تعداد صفحات',
  cast_men: 'بازیگر مرد',
  cast_women: 'بازیگر زن',
  cast_nonspecific: 'بازیگر نامشخص',
  cast_total: 'مجموع بازیگران',
  duration_minutes: 'زمان اجرا',
  cast_age_groups: 'رده‌های سنی',
  synopsis: 'خلاصه اثر',
  tags: 'برچسب‌ها',
  external_references: 'لینک‌های خارجی',
  production: 'اطلاعات اجرا',
  production_deleted: 'حذف اجرا',
  complete_record: 'تکمیل اطلاعات اثر',
  'book.title_fa': 'عنوان کتاب',
  'book.publisher': 'ناشر کتاب',
  'book.publication_year_solar': 'سال انتشار شمسی کتاب',
  'book.publication_year_gregorian': 'سال انتشار میلادی کتاب',
  'book.isbn': 'شابک کتاب',
  'book.total_page_count': 'تعداد صفحات کتاب',
  'book.publication_status': 'وضعیت انتشار کتاب',
};

interface EditHistoryRow {
  id: string;
  field_name: string;
  old_value: unknown;
  new_value: unknown;
  changed_at?: string;
  created_at?: string;
}

function unwrapValue(fieldName: string, raw: unknown): string {
  if (raw === null || raw === undefined) return '(خالی)';
  let val: unknown = raw;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed === 'null' || trimmed === '""') return '(خالی)';
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || trimmed.startsWith('[')) {
      try {
        val = JSON.parse(trimmed);
      } catch {
        // Keep raw string
      }
    }
  }

  if (val === null || val === undefined || val === '') return '(خالی)';
  const str = Array.isArray(val) ? val.join('، ') : String(val).trim();
  if (!str) return '(خالی)';

  if (fieldName === 'publication_status') return getPublicationStatusLabel(str);
  if (fieldName === 'original_year_calendar') {
    if (str === 'solar') return 'شمسی (ه‍.ش)';
    if (str === 'gregorian') return 'میلادی (م.)';
  }
  if (fieldName === 'cast_age_groups') {
    return str
      .split(/[,،]/)
      .map((item) => getCastAgeGroupLabel(item.trim()))
      .filter(Boolean)
      .join('، ');
  }
  return str;
}

async function fetchEditHistory(editionId: string): Promise<EditHistoryRow[]> {
  if (!supabase || !editionId) return [];
  const { data, error } = await supabase
    .from('edit_history')
    .select('id, field_name, old_value, new_value, changed_at')
    .eq('edition_id', editionId)
    .order('changed_at', { ascending: false })
    .limit(20);

  if (error) {
    throw error;
  }
  return (data || []) as EditHistoryRow[];
}

export default function EditHistorySection({
  editionId,
  canModerate = false,
}: {
  editionId?: string | null;
  canModerate?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  const { data: history = [], isLoading, isError, refetch } = useQuery<EditHistoryRow[]>({
    queryKey: ['edit_history', editionId],
    queryFn: () => fetchEditHistory(editionId!),
    enabled: Boolean(canModerate && expanded && editionId),
    staleTime: 60 * 1000,
  });

  if (!editionId || !canModerate) return null;

  return (
    <section className="pt-4 border-t border-border">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[38px] flex items-center justify-between gap-2 text-sm font-bold text-ink-muted hover:text-accent transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <History className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>تاریخچهٔ تغییرات</span>
          {expanded && !isLoading && !isError && history.length > 0 && (
            <span className="text-xs font-normal text-ink-muted tabular-nums">
              ({formatPersianNumber(history.length)})
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-150 ${expanded ? 'rotate-180 text-accent' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </button>

      {expanded && (
        <div className="mt-3 space-y-2">
          {isLoading ? (
            <p role="status" className="text-xs text-ink-muted py-2">
              در حال بارگذاری تاریخچه…
            </p>
          ) : isError ? (
            <div role="alert" className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-danger-soft text-danger text-xs">
              <span>خطا در دریافت تاریخچهٔ تغییرات.</span>
              <button
                type="button"
                onClick={() => refetch()}
                className="text-accent font-semibold hover:underline cursor-pointer shrink-0"
              >
                تلاش مجدد
              </button>
            </div>
          ) : history.length === 0 ? (
            <p className="text-xs text-ink-muted py-2">
              هنوز تاریخچهٔ ویرایشی برای این نسخه ثبت نشده است.
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((item) => {
                const ts = item.changed_at || item.created_at;
                return (
                  <li
                    key={item.id}
                    className="p-3 rounded-xl bg-subtle/60 border border-border text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-ink">
                        {FIELD_LABELS[item.field_name] || item.field_name}
                      </span>
                      {ts && (
                        <span className="text-ink-muted tabular-nums">
                          {new Date(ts).toLocaleDateString('fa-IR')}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="px-2.5 py-1.5 rounded-lg bg-danger-soft/70 text-ink break-words">
                        <span className="text-danger font-semibold me-1">قبلی:</span>
                        <bdi>{unwrapValue(item.field_name, item.old_value)}</bdi>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-lg bg-success-soft/70 text-ink break-words">
                        <span className="text-success font-semibold me-1">جدید:</span>
                        <bdi>{unwrapValue(item.field_name, item.new_value)}</bdi>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
