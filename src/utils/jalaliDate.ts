import { formatPersianNumber, formatPersianYear } from './bilingual';

export interface JalaliDateParts {
  jy: number;
  jm: number;
  jd: number;
}

export interface GregorianDateParts {
  gy: number;
  gm: number;
  gd: number;
}

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

// Standard Borkowski / Jalaali astronomical break points for exact leap-year calculation
const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = JALALI_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jump = 0;

  if (jy < jp || jy >= JALALI_BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalali year ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    const jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }

  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDateParts {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDateParts {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function isJalaliLeapYear(jy: number): boolean {
  if (jy < 1 || jy > 3177) return false;
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm >= 1 && jm <= 6) return 31;
  if (jm >= 7 && jm <= 11) return 30;
  if (jm === 12) return isJalaliLeapYear(jy) ? 30 : 29;
  return 0;
}

export function isValidJalaliDate(jy: number, jm: number, jd: number): boolean {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return false;
  if (jy < 1300 || jy > 1500) return false;
  if (jm < 1 || jm > 12) return false;
  const maxDay = jalaliMonthLength(jy, jm);
  return jd >= 1 && jd <= maxDay;
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDateParts {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDateParts {
  return d2g(j2d(jy, jm, jd));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function jalaliToIsoDate(jy: number, jm: number, jd: number): string | null {
  if (!isValidJalaliDate(jy, jm, jd)) return null;
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
  return `${String(gy).padStart(4, '0')}-${pad2(gm)}-${pad2(gd)}`;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export function parseIsoDateParts(iso: string | null | undefined): GregorianDateParts | null {
  if (!iso) return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;

  // Full ISO timestamp with time/offset (e.g. 2025-12-31T23:30:00-08:00): convert to local date parts
  if (trimmed.includes('T') || trimmed.includes('t')) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return null;
    return {
      gy: parsed.getFullYear(),
      gm: parsed.getMonth() + 1,
      gd: parsed.getDate(),
    };
  }

  // Date-only ISO string (YYYY-MM-DD): parse literally to avoid timezone shifts on calendar dates
  const m = ISO_DATE_RE.exec(trimmed);
  if (!m) return null;
  const gy = Number(m[1]);
  const gm = Number(m[2]);
  const gd = Number(m[3]);
  if (!Number.isInteger(gy) || gm < 1 || gm > 12 || gd < 1 || gd > 31) return null;
  return { gy, gm, gd };
}

export function isoDateToJalali(iso: string | null | undefined): JalaliDateParts | null {
  const parts = parseIsoDateParts(iso);
  if (!parts) return null;
  // Borkowski JALALI_BREAKS covers Jalali years [-61, 3177] (~Gregorian 561..3798)
  if (parts.gy < 561 || parts.gy > 3798) return null;
  try {
    return gregorianToJalali(parts.gy, parts.gm, parts.gd);
  } catch {
    return null;
  }
}

export function getTodayIsoDate(now = new Date()): string {
  const gy = now.getFullYear();
  const gm = now.getMonth() + 1;
  const gd = now.getDate();
  return `${String(gy).padStart(4, '0')}-${pad2(gm)}-${pad2(gd)}`;
}

export function getTodayJalali(now = new Date()): JalaliDateParts {
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function getCurrentSolarYear(now = new Date()): number {
  return getTodayJalali(now).jy;
}

export function getJalaliMonthName(jm: number): string {
  return JALALI_MONTH_NAMES[jm - 1] || '';
}

export function getSolarYearTotalDays(jy: number): number {
  return isJalaliLeapYear(jy) ? 366 : 365;
}

export function getSolarDayOfYear(jy: number, jm: number, jd: number): number {
  if (jm <= 6) {
    return (jm - 1) * 31 + jd;
  }
  return 6 * 31 + (jm - 7) * 30 + jd;
}

export function formatJalaliDate(
  iso: string | null | undefined,
  style: 'long' | 'short' | 'monthYear' = 'long'
): string {
  const j = isoDateToJalali(iso);
  if (!j) return '';

  if (style === 'short') {
    const mStr = formatPersianNumber(j.jm, { grouping: false }).padStart(2, '۰');
    const dStr = formatPersianNumber(j.jd, { grouping: false }).padStart(2, '۰');
    return `${formatPersianYear(j.jy)}/${mStr}/${dStr}`;
  }

  if (style === 'monthYear') {
    return `${getJalaliMonthName(j.jm)} ${formatPersianYear(j.jy)}`;
  }

  return `${formatPersianNumber(j.jd, { grouping: false })} ${getJalaliMonthName(j.jm)} ${formatPersianYear(j.jy)}`;
}

/**
 * Formats a Jalali date using ASCII digits (e.g. "1404/07/12") for CSV spreadsheets.
 */
export function formatJalaliDateAscii(iso: string | null | undefined): string {
  const j = isoDateToJalali(iso);
  if (!j) return '';
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
}

/**
 * Safe Persian locale date formatter that never outputs "Invalid Date" or throws
 * on malformed or out-of-range timestamps.
 */
export function formatSafePersianLocaleDate(
  iso: string | null | undefined,
  fallback = '—'
): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  try {
    const formatted = d.toLocaleDateString('fa-IR');
    return formatted && formatted !== 'Invalid Date' ? formatted : fallback;
  } catch {
    return formatJalaliDate(iso, 'short') || fallback;
  }
}

/**
 * Inclusive reading duration in days (same day = 1 day).
 * Returns null if either date is missing or finish is before start.
 */
export function calculateReadingDays(
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined
): number | null {
  const s = parseIsoDateParts(startedAt);
  const f = parseIsoDateParts(finishedAt);
  if (!s || !f) return null;
  const startUtc = Date.UTC(s.gy, s.gm - 1, s.gd);
  const finishUtc = Date.UTC(f.gy, f.gm - 1, f.gd);
  if (finishUtc < startUtc) return null;
  return Math.round((finishUtc - startUtc) / 86_400_000) + 1;
}

export function isFinishBeforeStart(
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined
): boolean {
  const s = parseIsoDateParts(startedAt);
  const f = parseIsoDateParts(finishedAt);
  if (!s || !f) return false;
  return Date.UTC(f.gy, f.gm - 1, f.gd) < Date.UTC(s.gy, s.gm - 1, s.gd);
}
