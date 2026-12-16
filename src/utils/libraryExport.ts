import { serializeToCsv, type CsvColumn } from './catalogExport';
import {
  getReadingStatusLabel,
  getSourceLanguageLabel,
} from '../constants/editionConstants';
import { calculateReadingDays, formatJalaliDateAscii } from './jalaliDate';
import type { UserLibraryEntry } from '../types';

export const PERSONAL_LIBRARY_CSV_COLUMNS: CsvColumn[] = [
  { key: 'title_fa', label: 'عنوان نمایشنامه' },
  { key: 'playwright_fa', label: 'نمایشنامه‌نویس' },
  { key: 'translator_fa', label: 'مترجم' },
  { key: 'publisher', label: 'ناشر' },
  { key: 'publication_year_solar', label: 'سال چاپ (شمسی)' },
  { key: 'source_language', label: 'زبان مبدأ' },
  { key: 'page_count', label: 'تعداد صفحات' },
  { key: 'reading_status', label: 'وضعیت مطالعه' },
  { key: 'is_owned', label: 'مالکیت نسخه' },
  { key: 'started_at_solar', label: 'تاریخ شروع مطالعه (شمسی)' },
  { key: 'finished_at_solar', label: 'تاریخ پایان مطالعه (شمسی)' },
  { key: 'reading_days', label: 'مدت مطالعه (روز)' },
  { key: 'personal_note', label: 'یادداشت شخصی' },
];

export function libraryEntryToCsvRow(
  entry: UserLibraryEntry,
  includeNotes = true
): Record<string, unknown> {
  const days = calculateReadingDays(entry.started_at, entry.finished_at);
  return {
    title_fa: entry.title_fa || '',
    playwright_fa: (entry.playwright_fa || []).join('؛ '),
    translator_fa: (entry.translator_fa || []).join('؛ '),
    publisher: entry.publisher || '',
    publication_year_solar: entry.publication_year_solar ?? '',
    source_language: entry.source_language ? getSourceLanguageLabel(entry.source_language) : '',
    page_count: entry.page_count ?? '',
    reading_status: entry.reading_status ? getReadingStatusLabel(entry.reading_status) : 'بدون وضعیت',
    is_owned: entry.is_owned ? 'دارم' : 'ندارم',
    started_at_solar: formatJalaliDateAscii(entry.started_at),
    finished_at_solar: formatJalaliDateAscii(entry.finished_at),
    reading_days: days ?? '',
    personal_note: includeNotes ? entry.personal_note || '' : '',
  };
}

export function buildPersonalLibraryCsv(
  entries: UserLibraryEntry[],
  includeNotes = true
): string {
  const columns = includeNotes
    ? PERSONAL_LIBRARY_CSV_COLUMNS
    : PERSONAL_LIBRARY_CSV_COLUMNS.filter((c) => c.key !== 'personal_note');
  return serializeToCsv(
    columns,
    entries.map((entry) => libraryEntryToCsvRow(entry, includeNotes))
  );
}

export function downloadPersonalLibraryCsv(
  entries: UserLibraryEntry[],
  scopeTag: string,
  includeNotes = true
): string {
  const csv = buildPersonalLibraryCsv(entries, includeNotes);
  const stamp = new Date().toISOString().slice(0, 10);
  const safeTag = scopeTag.replace(/[^a-zA-Z0-9_-]/g, '') || 'all';
  const filename = `my-reading-report-${safeTag}-${stamp}.csv`;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
