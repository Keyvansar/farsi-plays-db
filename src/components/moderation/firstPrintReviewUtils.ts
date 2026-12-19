import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';

export const SOLAR_YEAR_MIN = 1250;
export const SOLAR_YEAR_MAX = 1410;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FirstPrintStatus =
  | 'fill_missing'
  | 'earlier_first_print'
  | 'match'
  | 'needs_review'
  | 'reprint_only'
  | 'not_found'
  | string;

export interface FirstPrintSource {
  source: string;
  url?: string;
  title?: string;
  author?: string;
  publisher?: string;
  isbn?: string;
  first_print_year?: number | null;
  is_first_print?: boolean;
  print_number?: number | null;
  later_years?: number[];
  note?: string;
  confidence?: string;
  matched_via?: string | null;
}

export interface FirstPrintItem {
  edition_id: string;
  work_id?: string | null;
  book_id?: string | null;
  title_fa: string;
  book_title_fa?: string | null;
  book_is_collection?: boolean;
  lookup_mode?: string;
  matched_via?: string | null;
  publisher?: string | null;
  isbn?: string | null;
  playwright_fa?: string[];
  status: FirstPrintStatus;
  approved: boolean;
  proposed_year_solar: number | null;
  current_year_solar: number | null;
  confidence?: string;
  reason?: string;
  sources?: FirstPrintSource[];
  nlai_search_url?: string;
  ketab_search_url?: string;
  gisoom_search_url?: string;
  decision?: 'accepted' | 'rejected' | 'pending' | 'done';
  rejectionReason?: string;
  exportedAt?: string;
  exportedBatchLabel?: string;
  errors?: string[];
}

export interface FirstPrintReport {
  generated_at?: string;
  reviewed_at?: string;
  source?: string;
  total_candidates?: number;
  processed_count?: number;
  approved_count?: number;
  book_cache_hits?: number;
  summary?: Record<string, number>;
  items: FirstPrintItem[];
}

export interface ReviewedSqlResult {
  sql: string;
  editionsUpdated: number;
  booksUpdated: number;
}

export function isValidSolarYear(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= SOLAR_YEAR_MIN &&
    value <= SOLAR_YEAR_MAX
  );
}

/** Detect obvious ISBN-13 prefix typos such as 987-... instead of 978-/979-. */
export function hasSuspiciousIsbn(rawIsbn?: string | null): boolean {
  if (!rawIsbn) return false;
  const digits = parseFlexibleDigits(rawIsbn).replace(/[^0-9X]/gi, '');
  if (digits.length === 13 && !digits.startsWith('978') && !digits.startsWith('979')) {
    return true;
  }
  return false;
}

export function parseFirstPrintReport(rawJson: string): FirstPrintReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('فایل انتخاب‌شده JSON معتبر نیست.');
  }

  let report: FirstPrintReport;
  if (Array.isArray(parsed)) {
    report = { items: parsed as FirstPrintItem[] };
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as FirstPrintReport).items)) {
    report = parsed as FirstPrintReport;
  } else {
    throw new Error('ساختار فایل معتبر نیست. آرایهٔ items در فایل JSON پیدا نشد.');
  }

  const validItems = report.items
    .filter((item): item is FirstPrintItem => Boolean(item && typeof item === 'object' && item.edition_id))
    .map((item) => ({
      ...item,
      approved: Boolean(item.approved),
      proposed_year_solar: isValidSolarYear(item.proposed_year_solar) ? item.proposed_year_solar : null,
      current_year_solar: isValidSolarYear(item.current_year_solar) ? item.current_year_solar : null,
      sources: Array.isArray(item.sources) ? item.sources : [],
      playwright_fa: Array.isArray(item.playwright_fa) ? item.playwright_fa : [],
      errors: Array.isArray(item.errors) ? item.errors : [],
    }));

  if (validItems.length === 0) {
    throw new Error('هیچ رکورد معتبری (دارای edition_id) در این فایل یافت نشد.');
  }

  return {
    ...report,
    processed_count: report.processed_count ?? validItems.length,
    total_candidates: report.total_candidates ?? validItems.length,
    approved_count: validItems.filter((x) => x.approved).length,
    items: validItems,
  };
}

export function recalculateSummary(items: FirstPrintItem[]): Record<string, number> {
  const summary: Record<string, number> = {
    fill_missing: 0,
    earlier_first_print: 0,
    match: 0,
    needs_review: 0,
    reprint_only: 0,
    not_found: 0,
    fetch_errors: 0,
  };
  for (const item of items) {
    summary[item.status] = (summary[item.status] || 0) + 1;
    if (item.errors && item.errors.length > 0) summary.fetch_errors++;
  }
  return summary;
}

export function buildReviewedReportJson(
  originalReport: FirstPrintReport,
  items: FirstPrintItem[]
): string {
  const payload: FirstPrintReport = {
    ...originalReport,
    reviewed_at: new Date().toISOString(),
    processed_count: items.length,
    approved_count: items.filter((item) => item.approved && isValidSolarYear(item.proposed_year_solar)).length,
    summary: recalculateSummary(items),
    items,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates the exact same guarded transactional SQL as scripts/firstPrintFinder.mjs.
 */
export function buildReviewedFirstPrintSql(
  items: FirstPrintItem[],
  { fillOnly = false }: { fillOnly?: boolean } = {}
): ReviewedSqlResult {
  const lines: string[] = [
    '-- ==============================================================================',
    '-- First-Print Solar Year Review SQL (Generated from JSON Review UI)',
    '-- Change COMMIT to ROLLBACK first if you want a dry-run check in SQL Editor.',
    '-- Strictly updates rows guarded by exact id and expected previous value.',
    '-- ==============================================================================',
    '',
    'BEGIN;',
    '',
  ];

  let editionsUpdated = 0;
  let booksUpdated = 0;
  const seenBooks = new Set<string>();

  for (const item of items) {
    if (!item?.approved) continue;
    if (!UUID_RE.test(String(item.edition_id || ''))) continue;
    const nextYear = item.proposed_year_solar;
    if (!isValidSolarYear(nextYear)) continue;
    const prevYear = item.current_year_solar;
    if (fillOnly && prevYear != null) continue;

    const label = String(item.title_fa || '').replace(/[\r\n]+/g, ' ').slice(0, 80);
    const guard =
      prevYear == null
        ? 'publication_year_solar IS NULL'
        : `publication_year_solar = ${prevYear}`;

    lines.push(
      `-- [${item.status} | ${item.confidence || 'manual'}] ${label} (${prevYear ?? 'NULL'} -> ${nextYear})`
    );
    lines.push(
      `UPDATE public.farsi_editions SET publication_year_solar = ${nextYear} WHERE id = '${item.edition_id}' AND ${guard};`
    );
    editionsUpdated++;

    if (item.book_id && UUID_RE.test(String(item.book_id)) && !seenBooks.has(item.book_id)) {
      seenBooks.add(item.book_id);
      lines.push(
        `UPDATE public.books SET publication_year_solar = ${nextYear} WHERE id = '${item.book_id}' AND ${guard};`
      );
      booksUpdated++;
    }
  }

  lines.push('');
  lines.push(`-- Summary: ${editionsUpdated} farsi_editions update(s), ${booksUpdated} books update(s).`);
  lines.push('COMMIT;');
  lines.push('');

  return { sql: lines.join('\n'), editionsUpdated, booksUpdated };
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getFirstPrintStatusMeta(status: FirstPrintStatus): {
  label: string;
  textClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'earlier_first_print':
      return {
        label: 'چاپ اول زودتر',
        textClass: 'text-success',
        borderClass: 'border-success/30',
      };
    case 'fill_missing':
      return {
        label: 'تکمیل سال خالی',
        textClass: 'text-accent',
        borderClass: 'border-accent/30',
      };
    case 'match':
      return {
        label: 'تطابق فعلی',
        textClass: 'text-ink-muted',
        borderClass: 'border-border',
      };
    case 'needs_review':
      return {
        label: 'نیازمند بررسی',
        textClass: 'text-warning',
        borderClass: 'border-warning/35',
      };
    case 'reprint_only':
      return {
        label: 'فقط تجدیدچاپ',
        textClass: 'text-warning',
        borderClass: 'border-warning/25',
      };
    case 'not_found':
      return {
        label: 'پیدا نشد',
        textClass: 'text-ink-muted',
        borderClass: 'border-border',
      };
    default:
      return {
        label: status || 'نامشخص',
        textClass: 'text-ink-muted',
        borderClass: 'border-border',
      };
  }
}

export function getConfidenceLabel(confidence?: string): string {
  switch (confidence) {
    case 'exact_isbn':
      return 'شابک دقیق';
    case 'title_author_publisher':
      return 'عنوان + نویسنده + ناشر';
    case 'title_publisher':
      return 'عنوان + ناشر';
    case 'title_author':
      return 'عنوان + نویسنده (ناشر متفاوت)';
    case 'manual':
      return 'ویرایش دستی';
    case 'none':
    case undefined:
      return 'بدون تطابق';
    default:
      return confidence;
  }
}

export function getYearDeltaLabel(currentYear: number | null, proposedYear: number | null): {
  text: string;
  toneClass: string;
} | null {
  if (proposedYear == null) return null;
  if (currentYear == null) {
    return { text: 'تکمیل سال خالی', toneClass: 'text-accent' };
  }
  const diff = currentYear - proposedYear;
  if (diff === 0) {
    return { text: 'بدون تغییر', toneClass: 'text-ink-muted' };
  }
  if (diff > 0) {
    return {
      text: `${formatPersianNumber(diff)} سال زودتر`,
      toneClass: 'text-success',
    };
  }
  return {
    text: `${formatPersianNumber(Math.abs(diff))} سال دیرتر`,
    toneClass: 'text-warning',
  };
}
