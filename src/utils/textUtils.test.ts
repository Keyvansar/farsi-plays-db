import { describe, it, expect } from 'vitest';
import {
  normalizeFarsi,
  normalizePublisherKey,
  canonicalizePublisher,
  parseNamesToArray,
  joinNamesFromArray,
  sanitizeUrl,
} from './textUtils';

describe('parseNamesToArray', () => {
  it('handles null or empty input', () => {
    expect(parseNamesToArray(null)).toEqual([]);
    expect(parseNamesToArray(undefined)).toEqual([]);
    expect(parseNamesToArray('')).toEqual([]);
  });

  it('splits by English comma', () => {
    expect(parseNamesToArray('John Doe, Jane Doe')).toEqual(['John Doe', 'Jane Doe']);
  });

  it('splits by Persian comma', () => {
    expect(parseNamesToArray('بهرام بیضایی، اکبر رادی')).toEqual(['بهرام بیضایی', 'اکبر رادی']);
  });

  it('splits by hyphen', () => {
    expect(parseNamesToArray('Name One - Name Two')).toEqual(['Name One', 'Name Two']);
  });

  it('splits by mixed separators', () => {
    expect(parseNamesToArray('Name One, Name Two، Name Three - Name Four')).toEqual([
      'Name One',
      'Name Two',
      'Name Three',
      'Name Four',
    ]);
  });

  it('normalizes Arabic characters to Persian', () => {
    expect(parseNamesToArray('عل\u064A نص\u064Aر\u064Aان، بهرام ب\u064Aضا\u064A\u064A')).toEqual([
      'علی نصیریان',
      'بهرام بیضایی',
    ]);
    expect(parseNamesToArray('اکبر راد\u064A')).toEqual(['اکبر رادی']);
  });

  it('trims whitespace and ignores empty parts', () => {
    expect(parseNamesToArray('  Name One  , , Name Two ، - ')).toEqual(['Name One', 'Name Two']);
  });

  it('handles single name', () => {
    expect(parseNamesToArray('بهرام بیضایی')).toEqual(['بهرام بیضایی']);
  });
});

describe('normalizeFarsi', () => {
  it('converts Arabic ye and kaf to Persian equivalents', () => {
    expect(normalizeFarsi('عل\u064A نص\u064Aر\u064Aان')).toBe('علی نصیریان');
    expect(normalizeFarsi('ا\u0643بر راد\u064A')).toBe('اکبر رادی');
  });

  it('trims whitespace from both ends', () => {
    expect(normalizeFarsi('  متن تست  ')).toBe('متن تست');
  });

  it('collapses extra spaces and duplicate/stray ZWNJ cleanly', () => {
    expect(normalizeFarsi('درباره‌‌ی   ماندن‌ ')).toBe('درباره‌ی ماندن');
    expect(normalizeFarsi('‌ گفت‌وگو ‌')).toBe('گفت‌وگو');
  });

  it('returns empty string for falsy, whitespace-only, or ZWNJ-only input', () => {
    expect(normalizeFarsi(null)).toBe('');
    expect(normalizeFarsi(undefined)).toBe('');
    expect(normalizeFarsi('')).toBe('');
    expect(normalizeFarsi('   \t\n  ')).toBe('');
    expect(normalizeFarsi('\u200c\u200c')).toBe('');
    expect(normalizeFarsi(' \u200c \t ')).toBe('');
  });

  it('preserves Latin search queries while normalizing Arabic yeh/kaf', () => {
    expect(normalizeFarsi('  William   Shakespeare  ')).toBe('William Shakespeare');
    expect(normalizeFarsi('Hamlet')).toBe('Hamlet');
    expect(normalizeFarsi('ب\u064Aضا\u064A\u064A')).toBe('بیضایی');
    expect(normalizeFarsi('ش\u0643سپ\u064Aر')).toBe('شکسپیر');
  });
});

describe('joinNamesFromArray', () => {
  it('joins array with Persian comma and space', () => {
    expect(joinNamesFromArray(['بهرام بیضایی', 'اکبر رادی'])).toBe('بهرام بیضایی، اکبر رادی');
  });

  it('filters out falsy values (null, undefined, empty strings)', () => {
    expect(joinNamesFromArray(['بهرام بیضایی', null, '', 'اکبر رادی'] as string[])).toBe(
      'بهرام بیضایی، اکبر رادی'
    );
  });

  it('returns original value if input is not an array', () => {
    expect(joinNamesFromArray('just a string')).toBe('just a string');
  });

  it('returns empty string for null or undefined', () => {
    expect(joinNamesFromArray(null)).toBe('');
    expect(joinNamesFromArray(undefined)).toBe('');
  });
});

describe('sanitizeUrl', () => {
  it('allows safe protocols (http, https, mailto)', () => {
    expect(sanitizeUrl('https://example.com')).toBe('https://example.com/');
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com/');
    expect(sanitizeUrl('mailto:test@example.com')).toBe('mailto:test@example.com');
  });

  it('blocks dangerous protocols (javascript, data)', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('about:blank');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('about:blank');
  });

  it('returns about:blank for invalid URLs', () => {
    expect(sanitizeUrl('not a url')).toBe('about:blank');
  });

  it('returns about:blank for empty or null input', () => {
    expect(sanitizeUrl('')).toBe('about:blank');
    expect(sanitizeUrl(null)).toBe('about:blank');
  });
});

describe('publisher canonicalization', () => {
  it('unifies all Norooz Honar variants to نشر نوروز هنر', () => {
    expect(canonicalizePublisher('نشر نوروز هنر')).toBe('نشر نوروز هنر');
    expect(canonicalizePublisher('مؤسسهٔ فرهنگی و هنری نوروز هنر')).toBe('نشر نوروز هنر');
    expect(canonicalizePublisher('مؤسسه فرهنگی هنری نوروز هنر')).toBe('نشر نوروز هنر');
    expect(canonicalizePublisher('انتشارات فرهنگی هنری نوروز هنر')).toBe('نشر نوروز هنر');
    expect(canonicalizePublisher('انتشارات نوروز هنر')).toBe('نشر نوروز هنر');
    expect(canonicalizePublisher('نوروز هنر')).toBe('نشر نوروز هنر');
    expect(normalizePublisherKey('مؤسسهٔ فرهنگی و هنری نوروز هنر')).toBe('نوروز هنر');
  });

  it('unifies Qatreh, Nila, Nil, Roshangaran, and Shiraz Arts Festival variants accurately', () => {
    expect(canonicalizePublisher('قطره')).toBe('نشر قطره');
    expect(canonicalizePublisher('انتشارات قطره')).toBe('نشر قطره');
    expect(canonicalizePublisher('نیلا')).toBe('انتشارات نیلا');
    expect(canonicalizePublisher('انتشارات نیلا')).toBe('انتشارات نیلا');
    expect(canonicalizePublisher('نیل')).toBe('انتشارات نیل');
    expect(canonicalizePublisher('انتشارات روشنگران')).toBe('انتشارات روشنگران و مطالعات زنان');
    expect(canonicalizePublisher('انتشارات روشنگران و مطالعات زبان')).toBe('انتشارات روشنگران و مطالعات زنان');
    expect(canonicalizePublisher('روشنگران و مطالعات زنان')).toBe('انتشارات روشنگران و مطالعات زنان');
    expect(canonicalizePublisher('انتشارات سازمان نشر هنر شیراز')).toBe('سازمان جشن هنر شیراز');
    expect(canonicalizePublisher('سازمان جشن هنر شیراز')).toBe('سازمان جشن هنر شیراز');
    expect(canonicalizePublisher('هنوز/قطره')).toBe('نشر هنوز و نشر قطره');
  });

  it('canonicalizes the newly added major drama publishers consistently', () => {
    expect(canonicalizePublisher('نشر نو')).toBe('فرهنگ نشر نو');
    expect(canonicalizePublisher('فرهنگ نشر نو')).toBe('فرهنگ نشر نو');
    expect(canonicalizePublisher('هنوز')).toBe('نشر هنوز');
    expect(canonicalizePublisher('نگاه')).toBe('انتشارات نگاه');
    expect(canonicalizePublisher('مروارید')).toBe('انتشارات مروارید');
    expect(canonicalizePublisher('سروش')).toBe('انتشارات سروش');
    expect(canonicalizePublisher('ققنوس')).toBe('انتشارات ققنوس');
    expect(canonicalizePublisher('اختران')).toBe('نشر اختران');
  });

  it('applies fallback standard cleanly to unseen publishers and empty values', () => {
    expect(canonicalizePublisher('')).toBe('');
    expect(canonicalizePublisher('   ')).toBe('');
    expect(canonicalizePublisher('اطراف')).toBe('نشر اطراف');
    expect(canonicalizePublisher('مؤسسهٔ فرهنگی و هنری تستی')).toBe('نشر تستی');
    expect(canonicalizePublisher('دانشگاه تهران')).toBe('دانشگاه تهران');
  });
});
