import { describe, it, expect } from 'vitest';
import {
  formatPersianNumber,
  formatPersianYear,
  formatWrittenYear,
  parseFlexibleDigits,
  mirrorHorizontalInRTL,
} from './bilingual';

describe('bilingual utilities', () => {
  it('formats Persian numbers with and without grouping', () => {
    expect(formatPersianNumber(1250)).toBe('۱٬۲۵۰');
    expect(formatPersianNumber(23, { grouping: false })).toBe('۲۳');
    expect(formatPersianYear(1396)).toBe('۱۳۹۶');
    expect(formatPersianNumber(null)).toBe('');
    expect(formatPersianNumber(Number.NaN)).toBe('');
    expect(formatPersianNumber(Number.POSITIVE_INFINITY)).toBe('');
    expect(formatPersianNumber(Number.NEGATIVE_INFINITY)).toBe('');
    expect(formatWrittenYear(Number.NaN)).toBe('');
    expect(formatWrittenYear(Number.POSITIVE_INFINITY)).toBe('');
  });

  it('parses Persian, Arabic-Indic, and Latin digits permissively (Postel Law)', () => {
    expect(parseFlexibleDigits('۱۳۹۶')).toBe('1396');
    expect(parseFlexibleDigits('\u0661\u0664\u0660\u0662')).toBe('1402');
    expect(parseFlexibleDigits('۱٬۲۵۰٬۴۰۰')).toBe('1250400');
    expect(parseFlexibleDigits(' 978-600-123 ')).toBe('978-600-123');
    expect(parseFlexibleDigits('۱۲٫۵')).toBe('12.5');
  });

  it('mirrors horizontal arrow keys in RTL and keeps standard order in LTR', () => {
    const rtlEl = document.createElement('div');
    rtlEl.style.direction = 'rtl';
    expect(mirrorHorizontalInRTL('ArrowLeft', rtlEl)).toBe('next');
    expect(mirrorHorizontalInRTL('ArrowRight', rtlEl)).toBe('prev');
    expect(mirrorHorizontalInRTL('ArrowUp', rtlEl)).toBeNull();

    const ltrEl = document.createElement('div');
    ltrEl.style.direction = 'ltr';
    expect(mirrorHorizontalInRTL('ArrowRight', ltrEl)).toBe('next');
    expect(mirrorHorizontalInRTL('ArrowLeft', ltrEl)).toBe('prev');
  });
});
