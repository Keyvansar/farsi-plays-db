import { describe, it, expect } from 'vitest';
import {
  calculateReadingDays,
  formatJalaliDate,
  formatJalaliDateAscii,
  formatSafePersianLocaleDate,
  gregorianToJalali,
  isFinishBeforeStart,
  isJalaliLeapYear,
  isValidJalaliDate,
  isoDateToJalali,
  jalaliMonthLength,
  jalaliToGregorian,
  jalaliToIsoDate,
} from './jalaliDate';

describe('jalaliDate utilities', () => {
  it('converts known Gregorian dates to exact Solar Hijri (Jalali) dates and back', () => {
    // Nowruz 1403 = 2024-03-20 (Gregorian leap year)
    expect(gregorianToJalali(2024, 3, 20)).toEqual({ jy: 1403, jm: 1, jd: 1 });
    expect(jalaliToGregorian(1403, 1, 1)).toEqual({ gy: 2024, gm: 3, gd: 20 });

    // Nowruz 1404 = 2025-03-21 (1403 was a Jalali leap year with 30 Esfand)
    expect(gregorianToJalali(2025, 3, 20)).toEqual({ jy: 1403, jm: 12, jd: 30 });
    expect(gregorianToJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
    expect(jalaliToIsoDate(1404, 1, 1)).toBe('2025-03-21');

    // Nowruz 1405 = 2026-03-21
    expect(isoDateToJalali('2026-03-21')).toEqual({ jy: 1405, jm: 1, jd: 1 });
    expect(jalaliToIsoDate(1405, 9, 25)).toBe('2026-12-16');
    expect(isoDateToJalali('2026-12-16')).toEqual({ jy: 1405, jm: 9, jd: 25 });
  });

  it('handles Jalali leap years and Esfand day limits accurately', () => {
    expect(isJalaliLeapYear(1399)).toBe(true);
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(isJalaliLeapYear(1404)).toBe(false);
    expect(isJalaliLeapYear(1405)).toBe(false);
    expect(isJalaliLeapYear(1408)).toBe(true);

    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(jalaliMonthLength(1404, 1)).toBe(31);
    expect(jalaliMonthLength(1404, 7)).toBe(30);

    expect(isValidJalaliDate(1403, 12, 30)).toBe(true);
    expect(isValidJalaliDate(1404, 12, 30)).toBe(false);
    expect(jalaliToIsoDate(1404, 12, 30)).toBeNull();
  });

  it('formats Solar dates cleanly in Persian and ASCII CSV formats', () => {
    expect(formatJalaliDate('2026-12-16', 'long')).toBe('۲۵ آذر ۱۴۰۵');
    expect(formatJalaliDate('2026-03-21', 'short')).toBe('۱۴۰۵/۰۱/۰۱');
    expect(formatJalaliDate('2026-12-16', 'monthYear')).toBe('آذر ۱۴۰۵');
    expect(formatJalaliDateAscii('2026-12-16')).toBe('1405/09/25');
  });

  it('calculates inclusive reading days and detects inverted date ranges', () => {
    expect(calculateReadingDays('2026-12-10', '2026-12-10')).toBe(1);
    expect(calculateReadingDays('2026-12-10', '2026-12-15')).toBe(6);
    expect(calculateReadingDays('2026-12-15', '2026-12-10')).toBeNull();
    expect(isFinishBeforeStart('2026-12-15', '2026-12-10')).toBe(true);
    expect(isFinishBeforeStart('2026-12-10', '2026-12-15')).toBe(false);
  });

  it('returns null/empty instead of throwing on out-of-range or malformed dates', () => {
    expect(isoDateToJalali('9999-12-31')).toBeNull();
    expect(isoDateToJalali('0001-01-01')).toBeNull();
    expect(isoDateToJalali('not-a-date')).toBeNull();
    expect(formatJalaliDate('9999-12-31', 'long')).toBe('');
    expect(formatJalaliDate('not-a-date', 'short')).toBe('');
  });

  it('safely formats ISO dates with formatSafePersianLocaleDate without outputting Invalid Date', () => {
    expect(formatSafePersianLocaleDate(null)).toBe('—');
    expect(formatSafePersianLocaleDate('')).toBe('—');
    expect(formatSafePersianLocaleDate('not-a-date')).toBe('—');
    expect(formatSafePersianLocaleDate('not-a-date', 'نامشخص')).toBe('نامشخص');
    const valid = formatSafePersianLocaleDate('2026-03-21T12:00:00Z');
    expect(valid).not.toBe('—');
    expect(valid).not.toContain('Invalid');
  });
});
