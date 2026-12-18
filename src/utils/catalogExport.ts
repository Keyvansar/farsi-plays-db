import { fetchSearchResults, type CatalogViewMode, type SortOption } from '../hooks/useSearch';
import { fetchBooksPage } from '../hooks/useSearchBooks';
import { fetchProductions } from '../hooks/useSearchProductions';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../constants/editionConstants';
import type { Book, Edition, SearchFilters, SearchScope } from '../types';

export const EXPORT_MAX_ROWS = 1000;
export const EXPORT_PAGE_SIZE = 100;
export type ExportFormat = 'csv' | 'json';

const FORMULA_TRIGGER_RE = /^(?:[\t\r\n=+\-@]|\s+[=+\-@])/;

/**
 * RFC 4180 CSV cell escaping with spreadsheet formula-injection neutralization.
 * Prefixes dangerous leading characters (=, +, -, @, tab, CR, LF, or leading whitespace before =/+/-/@) on string cells with `'`.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }

  let text = String(value);
  if (FORMULA_TRIGGER_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export interface CsvColumn {
  key: string;
  label: string;
}

export function serializeToCsv(
  columns: CsvColumn[],
  rows: Array<Record<string, unknown>>
): string {
  const headerLine = columns.map((col) => escapeCsvCell(col.label)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(',')
  );
  // Prepend UTF-8 BOM so Microsoft Excel detects Persian UTF-8 cleanly
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

const formatWrittenYearForExport = (
  year: number | null | undefined,
  calendar: string | null | undefined
): string => {
  if (year === null || year === undefined) return '';
  if (year < 0) return `${Math.abs(year)} ق.م.`;
  return calendar === 'solar' ? `${year} ش` : String(year);
};

export const PLAY_CSV_COLUMNS: CsvColumn[] = [
  { key: 'title_fa', label: 'عنوان فارسی' },
  { key: 'original_title', label: 'عنوان اصلی' },
  { key: 'title_en', label: 'عنوان انگلیسی' },
  { key: 'playwright_fa', label: 'نمایشنامه‌نویس' },
  { key: 'playwright_latin', label: 'نام لاتین نویسنده' },
  { key: 'source_language', label: 'زبان مبدأ' },
  { key: 'translator_fa', label: 'مترجم' },
  { key: 'translator_latin', label: 'نام لاتین مترجم' },
  { key: 'publisher', label: 'ناشر' },
  { key: 'publication_status', label: 'وضعیت انتشار' },
  { key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' },
  { key: 'publication_year_gregorian', label: 'سال چاپ اول (میلادی)' },
  { key: 'written_year', label: 'سال نگارش' },
  { key: 'page_count', label: 'تعداد صفحات' },
  { key: 'isbn', label: 'شابک' },
  { key: 'book_title_fa', label: 'عنوان کتاب / مجموعه' },
  { key: 'cast_total', label: 'تعداد کل شخصیت‌ها' },
  { key: 'cast_women', label: 'شخصیت‌های زن' },
  { key: 'cast_men', label: 'شخصیت‌های مرد' },
  { key: 'cast_nonspecific', label: 'شخصیت‌های نامشخص' },
  { key: 'duration_minutes', label: 'زمان اجرا (دقیقه)' },
  { key: 'cast_age_groups', label: 'رده‌های سنی' },
  { key: 'tags', label: 'برچسب‌ها' },
  { key: 'work_edition_count', label: 'تعداد نسخه‌های اثر' },
  { key: 'matched_edition_count', label: 'نسخه‌های مطابق فیلتر' },
  { key: 'is_verified', label: 'تأییدشده' },
  { key: 'synopsis', label: 'خلاصه' },
  { key: 'external_urls', label: 'پیوندهای بیرونی' },
];

export const BOOK_CSV_COLUMNS: CsvColumn[] = [
  { key: 'title_fa', label: 'عنوان کتاب' },
  { key: 'publisher', label: 'ناشر' },
  { key: 'publication_status', label: 'وضعیت انتشار' },
  { key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' },
  { key: 'publication_year_gregorian', label: 'سال چاپ اول (میلادی)' },
  { key: 'total_page_count', label: 'تعداد صفحات کتاب' },
  { key: 'isbn', label: 'شابک' },
  { key: 'is_collection', label: 'مجموعه نمایشنامه' },
  { key: 'play_count', label: 'تعداد نمایشنامه‌ها' },
  { key: 'playwrights_fa', label: 'نمایشنامه‌نویسان' },
  { key: 'translators_fa', label: 'مترجمان' },
  { key: 'play_titles', label: 'فهرست نمایشنامه‌ها' },
];

export const PRODUCTION_CSV_COLUMNS: CsvColumn[] = [
  { key: 'title_fa', label: 'عنوان نمایشنامه' },
  { key: 'original_title', label: 'عنوان اصلی' },
  { key: 'playwright_fa', label: 'نمایشنامه‌نویس' },
  { key: 'playwright_latin', label: 'نام لاتین نویسنده' },
  { key: 'source_language', label: 'زبان مبدأ' },
  { key: 'translator_fa', label: 'مترجم' },
  { key: 'premiere_director', label: 'کارگردان اجرای نخست' },
  { key: 'premiere_year_solar', label: 'سال اجرای نخست (شمسی)' },
  { key: 'premiere_venue', label: 'سالن اجرای نخست' },
  { key: 'premiere_city', label: 'شهر' },
  { key: 'premiere_group', label: 'گروه تئاتری' },
  { key: 'premiere_festival', label: 'جشنواره' },
  { key: 'production_count', label: 'تعداد اجراها' },
  { key: 'cast_total', label: 'تعداد شخصیت‌ها' },
  { key: 'duration_minutes', label: 'زمان اجرا (دقیقه)' },
  { key: 'tags', label: 'برچسب‌ها' },
  { key: 'is_verified', label: 'تأییدشده' },
  { key: 'synopsis', label: 'خلاصه' },
];

export function editionToExportRow(edition: Edition): Record<string, unknown> {
  const work = edition.works;
  const tags = (edition.edition_tags || [])
    .map((t) => t.taxonomy?.label_fa)
    .filter(Boolean);
  const urls = (edition.external_references || [])
    .map((r) => r.url)
    .filter(Boolean);

  return {
    edition_id: edition.id,
    work_id: edition.work_id,
    title_fa: edition.title_fa || '',
    original_title: work?.original_title || '',
    title_en: work?.title_en || '',
    playwright_fa: (work?.playwright_fa || []).join('؛ '),
    playwright_latin: (work?.playwright_latin || []).join('; '),
    source_language: work?.source_language ? getSourceLanguageLabel(work.source_language) : '',
    translator_fa: (edition.translator_fa || []).join('؛ '),
    translator_latin: (edition.translator_latin || []).join('; '),
    publisher: edition.publisher || '',
    publication_status: getPublicationStatusLabel(edition.publication_status),
    publication_year_solar: edition.publication_year_solar ?? '',
    publication_year_gregorian: edition.publication_year_gregorian ?? '',
    written_year: formatWrittenYearForExport(edition.original_year, edition.original_year_calendar),
    page_count: edition.page_count ?? '',
    isbn: edition.isbn || '',
    book_title_fa: edition.book_title_fa || edition.collection_title || '',
    cast_total: edition.cast_total ?? '',
    cast_women: edition.cast_women ?? '',
    cast_men: edition.cast_men ?? '',
    cast_nonspecific: edition.cast_nonspecific ?? '',
    duration_minutes: edition.duration_minutes ?? '',
    cast_age_groups: (edition.cast_age_groups || []).map(getCastAgeGroupLabel).join('؛ '),
    tags: tags.join('؛ '),
    work_edition_count: edition.work_edition_count ?? 1,
    matched_edition_count: edition.matched_edition_count ?? edition.work_edition_count ?? 1,
    is_verified: edition.is_verified ? 'بله' : 'خیر',
    synopsis: edition.synopsis || '',
    external_urls: urls.join(' | '),
  };
}

export function bookToExportRow(book: Book): Record<string, unknown> {
  return {
    book_id: book.id,
    title_fa: book.title_fa || '',
    publisher: book.publisher || '',
    publication_status: getPublicationStatusLabel(book.publication_status),
    publication_year_solar: book.publication_year_solar ?? '',
    publication_year_gregorian: book.publication_year_gregorian ?? '',
    total_page_count: book.total_page_count ?? '',
    isbn: book.isbn || '',
    is_collection: book.is_collection ? 'بله' : 'خیر',
    play_count: book.play_count ?? 0,
    playwrights_fa: (book.playwrights_fa || []).join('؛ '),
    translators_fa: (book.translators_fa || []).join('؛ '),
    play_titles: (book.plays || []).map((p) => p.title_fa).filter(Boolean).join('؛ '),
  };
}

export function productionToExportRow(edition: Edition): Record<string, unknown> {
  const work = edition.works;
  const productions = edition.productions || [];
  const premiere = productions.find((p) => p.is_premiere) || productions[0] || null;
  const tags = (edition.edition_tags || [])
    .map((t) => t.taxonomy?.label_fa)
    .filter(Boolean);

  return {
    edition_id: edition.id,
    work_id: edition.work_id,
    title_fa: edition.title_fa || '',
    original_title: work?.original_title || '',
    playwright_fa: (work?.playwright_fa || []).join('؛ '),
    playwright_latin: (work?.playwright_latin || []).join('; '),
    source_language: work?.source_language ? getSourceLanguageLabel(work.source_language) : '',
    translator_fa: (edition.translator_fa || []).join('؛ '),
    premiere_director: (premiere?.director_fa || []).join('؛ '),
    premiere_year_solar: premiere?.year_solar ?? edition.premiere_year_solar ?? '',
    premiere_venue: premiere?.venue || '',
    premiere_city: premiere?.city || '',
    premiere_group: premiere?.theater_group || '',
    premiere_festival: premiere?.festival || '',
    production_count: edition.production_count ?? productions.length,
    cast_total: edition.cast_total ?? '',
    duration_minutes: edition.duration_minutes ?? '',
    tags: tags.join('؛ '),
    is_verified: edition.is_verified ? 'بله' : 'خیر',
    synopsis: edition.synopsis || '',
  };
}

export interface JsonExportEnvelope<T> {
  exported_at: string;
  source: string;
  view: CatalogViewMode;
  grouped_by_work: boolean;
  query: string;
  search_scope: string;
  sort_by: SortOption;
  filters: Record<string, unknown>;
  total_matching: number;
  exported_count: number;
  max_rows_cap: number;
  truncated: boolean;
  items: T[];
}

export function compactActiveFilters(filters: SearchFilters): Record<string, unknown> {
  const active: Record<string, unknown> = {};
  const hasWrittenYear = Boolean(filters.writtenYearMin?.trim() || filters.writtenYearMax?.trim());
  for (const [key, val] of Object.entries(filters)) {
    if (key === 'writtenYearCalendar' && !hasWrittenYear) continue;
    if (Array.isArray(val) && val.length > 0) {
      active[key] = val;
    } else if (typeof val === 'boolean' && val) {
      active[key] = true;
    } else if (typeof val === 'string' && val.trim() !== '' && val !== 'all') {
      active[key] = val;
    }
  }
  return active;
}

export function buildJsonExportPayload<T>(params: {
  viewMode: CatalogViewMode;
  groupByWork: boolean;
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  sortBy: SortOption;
  totalMatching: number;
  items: T[];
  exportedAt?: string;
}): JsonExportEnvelope<T> {
  return {
    exported_at: params.exportedAt || new Date().toISOString(),
    source: 'Farsi Plays Database (farsiplays.netlify.app)',
    view: params.viewMode,
    grouped_by_work: params.viewMode === 'editions' ? params.groupByWork : false,
    query: params.searchTerm.trim(),
    search_scope: params.viewMode === 'productions' ? 'all' : params.searchScope,
    sort_by: params.sortBy,
    filters: compactActiveFilters(params.filters),
    total_matching: params.totalMatching,
    exported_count: params.items.length,
    max_rows_cap: EXPORT_MAX_ROWS,
    truncated: params.totalMatching > params.items.length,
    items: params.items,
  };
}

export function buildExportFilename(
  viewMode: CatalogViewMode,
  groupByWork: boolean,
  format: ExportFormat,
  date = new Date()
): string {
  const stamp = date.toISOString().slice(0, 10);
  const suffix =
    viewMode === 'books'
      ? 'books'
      : viewMode === 'productions'
        ? 'productions'
        : groupByWork
          ? 'works'
          : 'plays';
  return `farsi-plays-${suffix}-${stamp}.${format}`;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface ExportCatalogParams {
  viewMode: CatalogViewMode;
  groupByWork: boolean;
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  sortBy: SortOption;
  format: ExportFormat;
  signal?: AbortSignal;
  onProgress?: (loaded: number, target: number) => void;
}

export interface ExportCatalogResult {
  exportedCount: number;
  totalMatching: number;
  truncated: boolean;
  filename: string;
}

export async function exportCatalogResults(
  params: ExportCatalogParams
): Promise<ExportCatalogResult> {
  const {
    viewMode,
    groupByWork,
    searchTerm,
    searchScope,
    filters,
    sortBy,
    format,
    signal,
    onProgress,
  } = params;

  const maxPages = Math.ceil(EXPORT_MAX_ROWS / EXPORT_PAGE_SIZE);
  let totalMatching = 0;

  if (viewMode === 'books') {
    const collected: Book[] = [];
    for (let page = 1; page <= maxPages; page++) {
      if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
      const res = await fetchBooksPage({
        searchTerm,
        searchScope,
        filters,
        page,
        pageSize: EXPORT_PAGE_SIZE,
        sortBy,
      });
      if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
      totalMatching = res.totalCount;
      collected.push(...res.books);
      const target = Math.min(totalMatching, EXPORT_MAX_ROWS);
      onProgress?.(Math.min(collected.length, target), target);
      if (res.books.length < EXPORT_PAGE_SIZE || collected.length >= target) break;
    }

    const capped = collected.slice(0, EXPORT_MAX_ROWS);
    const filename = buildExportFilename(viewMode, false, format);
    if (format === 'csv') {
      const csv = serializeToCsv(BOOK_CSV_COLUMNS, capped.map(bookToExportRow));
      triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
    } else {
      const payload = buildJsonExportPayload({
        viewMode,
        groupByWork: false,
        searchTerm,
        searchScope,
        filters,
        sortBy,
        totalMatching,
        items: capped,
      });
      triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8;');
    }
    return {
      exportedCount: capped.length,
      totalMatching,
      truncated: totalMatching > capped.length,
      filename,
    };
  }

  if (viewMode === 'productions') {
    const collected: Edition[] = [];
    for (let page = 1; page <= maxPages; page++) {
      if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
      const res = await fetchProductions({
        searchTerm,
        filters,
        page,
        pageSize: EXPORT_PAGE_SIZE,
        sortBy,
      });
      if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
      totalMatching = res.totalCount;
      collected.push(...res.results);
      const target = Math.min(totalMatching, EXPORT_MAX_ROWS);
      onProgress?.(Math.min(collected.length, target), target);
      if (res.results.length < EXPORT_PAGE_SIZE || collected.length >= target) break;
    }

    const capped = collected.slice(0, EXPORT_MAX_ROWS);
    const filename = buildExportFilename(viewMode, false, format);
    if (format === 'csv') {
      const csv = serializeToCsv(PRODUCTION_CSV_COLUMNS, capped.map(productionToExportRow));
      triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
    } else {
      const payload = buildJsonExportPayload({
        viewMode,
        groupByWork: false,
        searchTerm,
        searchScope,
        filters,
        sortBy,
        totalMatching,
        items: capped,
      });
      triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8;');
    }
    return {
      exportedCount: capped.length,
      totalMatching,
      truncated: totalMatching > capped.length,
      filename,
    };
  }

  // Default: Plays / Editions (honoring groupByWork)
  const collected: Edition[] = [];
  for (let page = 1; page <= maxPages; page++) {
    if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
    const res = await fetchSearchResults({
      searchTerm,
      searchScope,
      filters,
      page,
      pageSize: EXPORT_PAGE_SIZE,
      sortBy,
      groupByWork,
    });
    if (signal?.aborted) throw new DOMException('Export aborted', 'AbortError');
    totalMatching = res.totalCount;
    collected.push(...res.results);
    const target = Math.min(totalMatching, EXPORT_MAX_ROWS);
    onProgress?.(Math.min(collected.length, target), target);
    if (res.results.length < EXPORT_PAGE_SIZE || collected.length >= target) break;
  }

  const capped = collected.slice(0, EXPORT_MAX_ROWS);
  const filename = buildExportFilename(viewMode, groupByWork, format);
  if (format === 'csv') {
    const csv = serializeToCsv(PLAY_CSV_COLUMNS, capped.map(editionToExportRow));
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8;');
  } else {
    const payload = buildJsonExportPayload({
      viewMode,
      groupByWork,
      searchTerm,
      searchScope,
      filters,
      sortBy,
      totalMatching,
      items: capped,
    });
    triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8;');
  }

  return {
    exportedCount: capped.length,
    totalMatching,
    truncated: totalMatching > capped.length,
    filename,
  };
}
