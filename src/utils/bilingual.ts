const FA_NUMBER_GROUPED = new Intl.NumberFormat('fa-IR', {
  numberingSystem: 'arabext',
  useGrouping: true,
});

const FA_NUMBER_PLAIN = new Intl.NumberFormat('fa-IR', {
  numberingSystem: 'arabext',
  useGrouping: false,
});

/**
 * Format numeric values with canonical Persian digits (۰–۹).
 * Use `grouping: false` for solar years (e.g. ۱۳۵۸ instead of ۱٬۳۵۸).
 */
export function formatPersianNumber(
  value: number | string | null | undefined,
  options: { grouping?: boolean } = {}
): string {
  if (value === null || value === undefined || value === '') return '';
  const num = typeof value === 'number' ? value : Number(parseFlexibleDigits(String(value)));
  if (Number.isNaN(num)) return String(value);
  return options.grouping === false ? FA_NUMBER_PLAIN.format(num) : FA_NUMBER_GROUPED.format(num);
}

/**
 * Format a Solar Hijri (Shamsi) year without thousands separator (e.g. 1396 -> ۱۳۹۶).
 */
export function formatPersianYear(year: number | string | null | undefined): string {
  return formatPersianNumber(year, { grouping: false });
}

/**
 * Format a play's writing year (supports BCE negative years, Solar Hijri for Farsi works, and Gregorian).
 */
export function formatWrittenYear(
  year: number | null | undefined,
  sourceLanguage?: string | null,
  calendar?: 'solar' | 'gregorian' | null
): string {
  if (year === null || year === undefined) return '';
  if (year < 0) {
    return `${formatPersianYear(Math.abs(year))} ق.م.`;
  }
  if (calendar === 'solar') {
    return `${formatPersianYear(year)} ه‍.ش`;
  }
  if (calendar === 'gregorian') {
    return `${formatPersianYear(year)} م.`;
  }
  if (sourceLanguage === 'fa' && year < 1550) {
    return `${formatPersianYear(year)} ه‍.ش`;
  }
  return `${formatPersianYear(year)} م.`;
}

/**
 * Postel's Law digit parser: accepts Persian (U+06F0-U+06F9), Arabic-Indic (U+0660-U+0669),
 * and Latin (0-9) digits, stripping grouping separators and spaces.
 */
export function parseFlexibleDigits(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u066C,\s_]/g, '')
    .replace(/\u066B/g, '.');
}

export type LogicalHorizontalAction = 'next' | 'prev' | null;

/**
 * WAI-ARIA APG horizontal arrow-key mirroring for composite widgets in RTL.
 * In RTL, ArrowLeft advances to the next item and ArrowRight moves to the previous item.
 */
export function mirrorHorizontalInRTL(
  key: string,
  element: HTMLElement | null
): LogicalHorizontalAction {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
  const isRtl = element
    ? getComputedStyle(element).direction === 'rtl'
    : typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  if (key === 'ArrowRight') return isRtl ? 'prev' : 'next';
  return isRtl ? 'next' : 'prev';
}

/**
 * Normalize negative RTL scrollLeft across modern browsers.
 */
export function getLogicalScrollStart(el: HTMLElement): number {
  const isRtl = getComputedStyle(el).direction === 'rtl';
  return isRtl ? Math.abs(el.scrollLeft) : el.scrollLeft;
}
