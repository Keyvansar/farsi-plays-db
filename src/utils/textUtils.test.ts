import { describe, it, expect } from 'vitest';
import {
  normalizeFarsi,
  standardizePersianSpelling,
  normalizeFarsiSearchKey,
  normalizeFarsiCompactKey,
  matchesFarsiSearch,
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

  it('preserves hyphenated compound names while splitting on spaced dashes', () => {
    expect(
      parseNamesToArray('ژان-پل سارتر، Aleksandra Wiśniewska-Kowalczyk')
    ).toEqual(['ژان-پل سارتر', 'Aleksandra Wiśniewska-Kowalczyk']);
    expect(parseNamesToArray('ژان-پل سارتر - آلبر کامو')).toEqual([
      'ژان-پل سارتر',
      'آلبر کامو',
    ]);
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

describe('standardizePersianSpelling', () => {
  it('converts silent-heh ezafe variants (خانه‌ی / خانه ی / خانۀ) to خانهٔ', () => {
    expect(standardizePersianSpelling('خانه‌ی برناردا آلبا')).toBe('خانهٔ برناردا آلبا');
    expect(standardizePersianSpelling('خانه ی برناردا آلبا')).toBe('خانهٔ برناردا آلبا');
    expect(standardizePersianSpelling('خانۀ برناردا آلبا')).toBe('خانهٔ برناردا آلبا');
    expect(standardizePersianSpelling('خانه‌ی')).toBe('خانهٔ');
    expect(standardizePersianSpelling('در حاشیه‌ی تاتر')).toBe('در حاشیهٔ تئاتر');
  });

  it('standardizes hamza words including موسسه, تایید, مسئله, مسئول, هیئت, تئاتر, رئیس, جزئیات', () => {
    expect(standardizePersianSpelling('موسسه فرهنگی')).toBe('مؤسسه فرهنگی');
    expect(standardizePersianSpelling('موسسه‌ی فرهنگی و هنری')).toBe('مؤسسهٔ فرهنگی و هنری');
    expect(standardizePersianSpelling('موسسه ی فرهنگی')).toBe('مؤسسهٔ فرهنگی');
    expect(standardizePersianSpelling('موسسات نمایشی')).toBe('مؤسسات نمایشی');
    expect(standardizePersianSpelling('تایید و تائید نهایی')).toBe('تأیید و تأیید نهایی');
    expect(standardizePersianSpelling('مساله‌ی اصلی و مسأله مهم')).toBe('مسئلهٔ اصلی و مسئله مهم');
    expect(standardizePersianSpelling('مسوول و مسؤول فنی')).toBe('مسئول و مسئول فنی');
    expect(standardizePersianSpelling('هیات داوران و هیأت تحریریه')).toBe('هیئت داوران و هیئت تحریریه');
    expect(standardizePersianSpelling('تاتر و تآتر معاصر')).toBe('تئاتر و تئاتر معاصر');
    expect(standardizePersianSpelling('رییس و جزییات اثر')).toBe('رئیس و جزئیات اثر');
    expect(standardizePersianSpelling('تالیف مولفان و تاثیر موثر')).toBe('تألیف مؤلفان و تأثیر مؤثر');
  });

  it('standardizes compound forms, strips invalid ZWNJ after non-joining letters, and adds unambiguous tanvin', () => {
    expect(standardizePersianSpelling('جستجو و جستجوی متن')).toBe('جست‌وجو و جست‌وجوی متن');
    expect(standardizePersianSpelling('گفتگو با کارگردان')).toBe('گفت‌وگو با کارگردان');
    expect(standardizePersianSpelling('زندگینامه‌ی نویسنده')).toBe('زندگی‌نامهٔ نویسنده');
    expect(standardizePersianSpelling('کتاب\u200cخانه و نمایش\u200cنامه')).toBe('کتابخانه و نمایشنامه');
    expect(standardizePersianSpelling('اجرا\u200cنشده و چاپ\u200cنشده')).toBe('اجرانشده و چاپ‌نشده');
    expect(standardizePersianSpelling('لطفا قبلا و معمولا بررسی شود')).toBe('لطفاً قبلاً و معمولاً بررسی شود');
  });

  it('stays conservative and preserves literary phrases, suffixes, proper names, and Latin text', () => {
    expect(standardizePersianSpelling('باغ وحش شیشه‌ای')).toBe('باغ وحش شیشه‌ای');
    expect(standardizePersianSpelling('نمایشنامه‌ای تک‌پرده‌ای')).toBe('نمایشنامه‌ای تک‌پرده‌ای');
    expect(standardizePersianSpelling('به یک نفر')).toBe('به یک نفر');
    expect(standardizePersianSpelling('که یک روز آمد')).toBe('که یک روز آمد');
    expect(standardizePersianSpelling('ماهی سیاه کوچولو')).toBe('ماهی سیاه کوچولو');
    expect(standardizePersianSpelling('می ناب')).toBe('می ناب');
    expect(standardizePersianSpelling('نگاهی به صورت ماه')).toBe('نگاهی به صورت ماه');
    expect(standardizePersianSpelling('میرحسین موسوی')).toBe('میرحسین موسوی');
    expect(standardizePersianSpelling('The House of Bernarda Alba')).toBe('The House of Bernarda Alba');
    expect(standardizePersianSpelling('')).toBe('');
    expect(standardizePersianSpelling(null)).toBe('');
  });
});

describe('Persian orthographic-tolerant search matching', () => {
  it('produces identical search keys across all spelling, ezafe, hamza, and ZWNJ variants', () => {
    expect(normalizeFarsiSearchKey('موسسه')).toBe(normalizeFarsiSearchKey('مؤسسه'));
    expect(normalizeFarsiSearchKey('موسسه‌ی فرهنگی')).toBe(normalizeFarsiSearchKey('مؤسسهٔ فرهنگی'));

    const houseVariants = [
      'خانهٔ برناردا آلبا',
      'خانه‌ی برناردا آلبا',
      'خانه ی برناردا آلبا',
      'خانۀ برناردا آلبا',
      'خانه برناردا آلبا',
    ];
    const houseKey = normalizeFarsiSearchKey(houseVariants[0]);
    for (const variant of houseVariants) {
      expect(normalizeFarsiSearchKey(variant)).toBe(houseKey);
    }

    expect(normalizeFarsiSearchKey('جستجو')).toBe(normalizeFarsiSearchKey('جست‌وجو'));
    expect(normalizeFarsiSearchKey('جست و جو')).toBe(normalizeFarsiSearchKey('جست‌وجو'));
    expect(normalizeFarsiSearchKey('گفتگو')).toBe(normalizeFarsiSearchKey('گفت‌وگو'));
    expect(normalizeFarsiSearchKey('گفت و گو')).toBe(normalizeFarsiSearchKey('گفت‌وگو'));
    expect(normalizeFarsiSearchKey('تایید')).toBe(normalizeFarsiSearchKey('تأیید'));
    expect(normalizeFarsiSearchKey('تائید')).toBe(normalizeFarsiSearchKey('تأیید'));
    expect(normalizeFarsiSearchKey('مسئله')).toBe(normalizeFarsiSearchKey('مساله'));
    expect(normalizeFarsiSearchKey('مسئله')).toBe(normalizeFarsiSearchKey('مسأله'));
    expect(normalizeFarsiSearchKey('مسئول')).toBe(normalizeFarsiSearchKey('مسوول'));
    expect(normalizeFarsiSearchKey('مسئول')).toBe(normalizeFarsiSearchKey('مسؤول'));
    expect(normalizeFarsiSearchKey('هیئت')).toBe(normalizeFarsiSearchKey('هیات'));
    expect(normalizeFarsiSearchKey('هیئت')).toBe(normalizeFarsiSearchKey('هیأت'));
    expect(normalizeFarsiSearchKey('تئاتر')).toBe(normalizeFarsiSearchKey('تاتر'));
    expect(normalizeFarsiSearchKey('تئاتر')).toBe(normalizeFarsiSearchKey('تآتر'));
    expect(normalizeFarsiSearchKey('زندگینامه')).toBe(normalizeFarsiSearchKey('زندگی‌نامه'));
    expect(normalizeFarsiSearchKey('کتابخانه')).toBe(normalizeFarsiSearchKey('کتاب‌خانه'));
  });

  it('matches bidirectionally via matchesFarsiSearch including spacing differences', () => {
    expect(matchesFarsiSearch('مؤسسهٔ فرهنگی و هنری', 'موسسه')).toBe(true);
    expect(matchesFarsiSearch('موسسه فرهنگی و هنری', 'مؤسسهٔ')).toBe(true);
    expect(matchesFarsiSearch('خانهٔ برناردا آلبا', 'خانه‌ی برناردا')).toBe(true);
    expect(matchesFarsiSearch('خانهٔ برناردا آلبا', 'خانه ی برناردا')).toBe(true);
    expect(matchesFarsiSearch('خانهٔ برناردا آلبا', 'خانۀ برناردا')).toBe(true);
    expect(matchesFarsiSearch('خانهٔ برناردا آلبا', 'خانه برناردا')).toBe(true);
    expect(matchesFarsiSearch('در جست‌وجوی زمان ازدست‌رفته', 'جستجو')).toBe(true);
    expect(matchesFarsiSearch('در جستجوی زمان', 'جست‌وجو')).toBe(true);
    expect(matchesFarsiSearch('کارگاه تئاتر تهران', 'تاتر')).toBe(true);
    expect(matchesFarsiSearch('امیررضا کوهستانی', 'امیر رضا')).toBe(true);
    expect(normalizeFarsiCompactKey('امیر رضا')).toBe(normalizeFarsiCompactKey('امیررضا'));
    expect(matchesFarsiSearch('خانهٔ برناردا آلبا', 'مکبث')).toBe(false);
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
    expect(canonicalizePublisher('موسسه‌ی فرهنگی و هنری نوروز هنر')).toBe('نشر نوروز هنر');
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

  it('applies fallback standard and Persian orthography cleanly to unseen publishers and empty values', () => {
    expect(canonicalizePublisher('')).toBe('');
    expect(canonicalizePublisher('   ')).toBe('');
    expect(canonicalizePublisher('اطراف')).toBe('نشر اطراف');
    expect(canonicalizePublisher('مؤسسهٔ فرهنگی و هنری تستی')).toBe('نشر تستی');
    expect(canonicalizePublisher('دانشگاه تهران')).toBe('دانشگاه تهران');
    expect(canonicalizePublisher('انتشارات خانه‌ی تاتر')).toBe('انتشارات خانهٔ تئاتر');
  });
});
