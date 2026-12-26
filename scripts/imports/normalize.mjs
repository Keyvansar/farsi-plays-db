/**
 * Pure normalization, canonicalization, ISBN cleanup, and pg_trgm similarity
 * helpers for the bulk catalog data-import pipeline (`scripts/imports/`).
 *
 * Mirrors `src/utils/textUtils.ts` and PostgreSQL helpers:
 *   - public.normalize_farsi_text
 *   - public.normalize_farsi_search_key
 *   - public.normalize_farsi_compact_key
 *   - public.normalize_publisher_key
 *   - public.canonicalize_publisher_name
 *
 * Zero external dependencies — works directly in Node.js and Vitest.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Convert Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII digits. */
export function toAsciiDigits(str) {
  if (str == null) return '';
  return String(str)
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

/** Standardize Arabic glyphs to Persian equivalents and clean stray ZWNJ/whitespace. */
export function normalizeFarsi(str) {
  if (!str) return '';
  return String(str)
    .replace(/\u064A/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0649/g, 'ی')
    .replace(/\u0629/g, 'ه')
    .replace(/\u200c{2,}/g, '\u200c')
    .replace(/\s+\u200c|\u200c\s+/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t\r\n\u200c]+|[ \t\r\n\u200c]+$/g, '');
}

const PERSIAN_LETTER_CLASS = '\u0621-\u065F\u0670-\u06D5\u200c';
const WORD_PREFIX_LOOKBEHIND = `(?<![${PERSIAN_LETTER_CLASS}])`;
const WORD_SUFFIX_LOOKAHEAD = `(?![${PERSIAN_LETTER_CLASS}])`;

const PERSIAN_SPELLING_RULES = [
  // Hamza words
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}موسسه(ٔ|‌ها|‌های|‌هایی|‌ای|‌اش|‌ام|‌ات)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مؤسسه$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}موسسات(ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مؤسسات$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}موسس(ان|ین|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مؤسس$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مولف(ان|ین|ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مؤلف$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تالیف(ات|ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تألیف$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تا[یئ]ید(یه|شده|نشده|ها|های|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأیید$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تاثیر(ات|گذار|گذاری|پذیر|پذیری|ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأثیر$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}موثر(تر|ترین|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مؤثر$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تاسیس(ات|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأسیس$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تاکید(ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأکید$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تامین(ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأمین$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تاخیر(ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأخیر$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تامل(ی|برانگیز)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأمل$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تاسف(بار|انگیز|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تأسف$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}متاسف(انه|م|یم|ند|ید|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'متأسف$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مبدا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مبدأ'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}منشا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'منشأ'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مامور(یت|ان|ین|ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مأمور$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}ماخذ(ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مأخذ$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}سوال(ات|ی|ها|های)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'سؤال$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مس[اأ]له(ٔ|‌ها|‌های|‌ای)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مسئله$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مس[وؤ]ول(یت|ان|ین|انه|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مسئول$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}جزیی(ات)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'جزئی$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}رییس(ان|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'رئیس$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}روسا(ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'رؤسا$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}هی[اأ]ت(ها|های|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'هیئت$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}ت[اآ]تر(ها|های|ی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تئاتر$1'],

  // Compound forms
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}جستجو(ی|ها|های|یی|گر|گران)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'جست‌وجو$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}گفتگو(ی|ها|های|یی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'گفت‌وگو$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}زندگینامه(ٔ|‌ها|‌های|‌ای|‌نویس|‌نویسی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'زندگی‌نامه$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}کتاب\u200cخانه(ٔ|‌ها|‌های|‌ای|‌دار|‌داری)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'کتابخانه$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}نمایش\u200cنامه(ٔ|‌ها|‌های|‌ای|‌نویس|‌نویسی|‌خوانی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'نمایشنامه$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}فیلم\u200cنامه(ٔ|‌ها|‌های|‌ای|‌نویس|‌نویسی)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'فیلمنامه$1'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}روز\u200cنامه(ٔ|‌ها|‌های|‌ای|‌نگار|‌نگاری)?${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'روزنامه$1'],

  // Unambiguous tanvin adverbs
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}لطفا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'لطفاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مثلا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مثلاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}فعلا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'فعلاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}معمولا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'معمولاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}قبلا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'قبلاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}تقریبا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'تقریباً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}احتمالا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'احتمالاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مجددا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مجدداً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}مستقیما${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'مستقیماً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}کاملا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'کاملاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}اصلا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'اصلاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}حتما${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'حتماً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}صرفا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'صرفاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}دقیقا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'دقیقاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}نهایتا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'نهایتاً'],
  [new RegExp(`${WORD_PREFIX_LOOKBEHIND}موقتا${WORD_SUFFIX_LOOKAHEAD}`, 'gu'), 'موقتاً'],
];

const EZAFE_EXCLUDED_STEMS = new Set(['به', 'که', 'نه', 'چه', 'سه']);

/** Standardize Persian orthography per فرهنگ املایی فارسی / سامانهٔ ویراستاران. */
export function standardizePersianSpelling(str) {
  let v = normalizeFarsi(str);
  if (!v) return '';

  v = v.replace(/([ادذرزژوآأإؤ])\u200c/g, '$1');
  v = v.replace(/\u06C0/g, 'هٔ');
  v = v.replace(
    /([\u0621-\u065F\u0670-\u06D5\u200c]+ه)(?:\u200cی| ی)(?=$|[\s،؛.()«»:\-/؟!])/gu,
    (match, stem) => (EZAFE_EXCLUDED_STEMS.has(stem) ? match : `${stem}ٔ`)
  );
  for (const [pattern, replacement] of PERSIAN_SPELLING_RULES) {
    v = v.replace(pattern, replacement);
  }
  return v;
}

/** Orthographic-tolerant Persian search key mirroring `public.normalize_farsi_search_key`. */
export function normalizeFarsiSearchKey(str) {
  let v = normalizeFarsi(str);
  if (!v) return '';

  v = v.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  v = v
    .replace(/\u06C0/g, 'ه')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ی');

  v = v
    .replace(/ه\u200cی(?=$|[\s،؛.()«»:\-/؟!])/g, 'ه')
    .replace(/ه ی(?=$|[\s،؛.()«»:\-/؟!])/g, 'ه');

  v = v.replace(/\u200c/g, '');
  v = v
    .replace(/جست\s*و\s*جو/g, 'جستجو')
    .replace(/گفت\s*و\s*گو/g, 'گفتگو')
    .replace(/مسیله/g, 'مساله')
    .replace(/مس[یو]ول/g, 'مسول')
    .replace(/هییت/g, 'هیات')
    .replace(/تیاتر/g, 'تاتر');

  return v.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Space-stripped search key mirroring `public.normalize_farsi_compact_key`. */
export function normalizeFarsiCompactKey(str) {
  const key = normalizeFarsiSearchKey(str);
  return key ? key.replace(/\s+/g, '') : '';
}

/** Trim and collapse spaces in Latin/English text. */
export function normalizeLatinText(str) {
  if (!str) return '';
  return String(str).replace(/[ \t]{2,}/g, ' ').trim();
}

/** Case- and diacritic-insensitive matching key for Latin/English titles and names. */
export function normalizeLatinKey(str) {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const PUBLISHER_KEY_ALIASES = {
  'روشنگران': 'روشنگران و مطالعات زنان',
  'روشنگران و مطالعات زبان': 'روشنگران و مطالعات زنان',
  'روشنگران و مطالعات زنان': 'روشنگران و مطالعات زنان',
  'سازمان نشر هنر شیراز': 'سازمان جشن هنر شیراز',
  'جشن هنر شیراز': 'سازمان جشن هنر شیراز',
  'سازمان جشن هنر شیراز': 'سازمان جشن هنر شیراز',
  'علمی فرهنگی': 'علمی و فرهنگی',
  'علمی و فرهنگی': 'علمی و فرهنگی',
  'اندیشه سازان': 'اندیشه‌سازان',
  'اندیشه‌سازان': 'اندیشه‌سازان',
  'فرزان': 'فرزان روز',
  'فرزان روز': 'فرزان روز',
  'هنوز/قطره': 'هنوز و قطره',
  'هنوز / قطره': 'هنوز و قطره',
  'هنوز و قطره': 'هنوز و قطره',
  'هنوز و نشر قطره': 'هنوز و قطره',
  'افکار و انتشارات تجربه': 'افکار و تجربه',
  'افکار و نشر تجربه': 'افکار و تجربه',
  'افکار و تجربه': 'افکار و تجربه',
  'کتاب‌خانه ابن سینا': 'کتابخانه ابن‌سینا',
  'کتابخانه ابن سینا': 'کتابخانه ابن‌سینا',
  'کتاب‌خانه ابن‌سینا': 'کتابخانه ابن‌سینا',
  'کتابخانه ابن‌سینا': 'کتابخانه ابن‌سینا',
  'سورهٔ مهر': 'سوره مهر',
  'سوره مهر': 'سوره مهر',
  'نو': 'فرهنگ نشر نو',
  'فرهنگ نشر نو': 'فرهنگ نشر نو',
};

const CANONICAL_PUBLISHERS = {
  'نی': 'نشر نی',
  'بیدگل': 'نشر بیدگل',
  'قطره': 'نشر قطره',
  'نیلا': 'انتشارات نیلا',
  'افراز': 'انتشارات افراز',
  'نمایش': 'انتشارات نمایش',
  'نوروز هنر': 'نشر نوروز هنر',
  'چشمه': 'نشر چشمه',
  'امیرکبیر': 'انتشارات امیرکبیر',
  'هرمس': 'نشر هرمس',
  'تجربه': 'انتشارات تجربه',
  'دیگر': 'نشر دیگر',
  'مینا': 'انتشارات مینا',
  'روشنگران و مطالعات زنان': 'انتشارات روشنگران و مطالعات زنان',
  'نیل': 'انتشارات نیل',
  'افکار و تجربه': 'نشر افکار و انتشارات تجربه',
  'امید': 'انتشارات امید',
  'خوارزمی': 'انتشارات خوارزمی',
  'زوار': 'انتشارات زوار',
  'سازمان جشن هنر شیراز': 'سازمان جشن هنر شیراز',
  'سیامک': 'انتشارات سیامک',
  'علمی و فرهنگی': 'انتشارات علمی و فرهنگی',
  'فردا': 'انتشارات فردا',
  'فرزان روز': 'نشر فرزان روز',
  'ماهی': 'نشر ماهی',
  'آگاه': 'انتشارات آگاه',
  'اشرافی': 'انتشارات اشرافی',
  'اندیشه': 'انتشارات اندیشه',
  'اندیشه‌سازان': 'انتشارات اندیشه‌سازان',
  'اختران': 'نشر اختران',
  'بوتیمار': 'انتشارات بوتیمار',
  'به‌نگار': 'انتشارات به‌نگار',
  'ثالث': 'نشر ثالث',
  'دیبایه': 'نشر دیبایه',
  'سپیده': 'انتشارات سپیده',
  'سحر': 'انتشارات سحر',
  'سروش': 'انتشارات سروش',
  'سوره مهر': 'انتشارات سوره مهر',
  'فرخی': 'انتشارات فرخی',
  'فردوسی': 'انتشارات فردوسی',
  'فرهنگ جاوید': 'نشر فرهنگ جاوید',
  'فرهنگ نشر نو': 'فرهنگ نشر نو',
  'ققنوس': 'انتشارات ققنوس',
  'کارگاه تئاتر تهران': 'کارگاه تئاتر تهران',
  'کتابخانه ابن‌سینا': 'کتابخانه ابن‌سینا',
  'ماهور': 'انتشارات ماهور',
  'مانوش': 'نشر مانوش',
  'مرکز': 'نشر مرکز',
  'مروارید': 'انتشارات مروارید',
  'مشکی': 'نشر مشکی',
  'مکتب تهران': 'انتشارات مکتب تهران',
  'ناهید': 'انتشارات ناهید',
  'نگاه': 'انتشارات نگاه',
  'هزاره سوم': 'انتشارات هزاره سوم',
  'هنوز': 'نشر هنوز',
  'هنوز و قطره': 'نشر هنوز و نشر قطره',
};

/** Normalized publisher matching key mirroring `public.normalize_publisher_key`. */
export function normalizePublisherKey(str) {
  let v = normalizeFarsi(str);
  if (!v) return '';

  v = v.replace(/ۀ|هٔ/g, 'ه').replace(/ؤ/g, 'و');
  v = v.replace(/^(شرکت|سازمان|بنگاه|مرکز|دفتر)\s+(چاپ\s+و\s+)?(انتشارات|نشر)\s+/, '');
  v = v.replace(/^(انتشارات|نشر)\s+(فرهنگی(\s+و)?\s+هنری\s+)?/, '');
  v = v.replace(/^موسسه(\u200c?ی|\s+ی)?\s+(فرهنگی(\s+و)?\s+هنری\s+)?(انتشارات\s+|نشر\s+)?/, '');
  v = v.replace(/^(انتشارات|نشر)\s+/, '');
  v = v.replace(/^[ \t\r\n\u200c]+|[ \t\r\n\u200c]+$/g, '');

  if (!v) return '';
  return PUBLISHER_KEY_ALIASES[v] || v;
}

/** Canonical bibliographic publisher name mirroring `public.canonicalize_publisher_name`. */
export function canonicalizePublisher(str) {
  const clean = standardizePersianSpelling(str);
  if (!clean) return '';

  const key = normalizePublisherKey(clean);
  if (!key) return '';

  if (CANONICAL_PUBLISHERS[key]) {
    return CANONICAL_PUBLISHERS[key];
  }

  if (
    /^(مؤسسهٔ?|موسسهٔ?|شرکت|بنگاه|دفتر)\s+/.test(clean) ||
    /^(انتشارات|نشر)\s+(مؤسسهٔ?|موسسهٔ?|فرهنگی(\s+و)?\s+هنری)\s+/.test(clean) ||
    /^سازمان\s+(انتشارات|نشر)\s+/.test(clean)
  ) {
    return `نشر ${standardizePersianSpelling(key)}`;
  }

  if (/^(نشر|انتشارات|سازمان|کارگاه|کتابخانه|کتاب‌خانه|دانشگاه|فرهنگستان|انجمن|کانون|بنیاد|حوزه)\s+/.test(clean)) {
    return clean;
  }

  return `نشر ${standardizePersianSpelling(key)}`;
}

/** Clean and validate an ISBN-10 or ISBN-13 (digits + optional trailing X for ISBN-10). */
export function normalizeIsbn(str) {
  if (!str) return '';
  const cleaned = toAsciiDigits(str)
    .toUpperCase()
    .replace(/[^0-9X]/g, '');
  if (cleaned.length === 13 && /^\d{13}$/.test(cleaned)) return cleaned;
  if (cleaned.length === 10 && /^\d{9}[\dX]$/.test(cleaned)) return cleaned;
  return '';
}

/**
 * Parse a Persian or Latin name string or array into a deduplicated normalized array.
 * Splits by Persian/English comma, semicolon, newline, or spaced hyphen (" - "),
 * preserving in-word hyphens such as ژان-پل سارتر or Jean-Paul Sartre.
 */
export function parseNamesArray(input, { latin = false } = {}) {
  const rawItems = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[،,;\n]|\s+-\s+/)
      : [];

  const seen = new Set();
  const out = [];
  for (const item of rawItems) {
    if (typeof item !== 'string') continue;
    const cleaned = latin ? normalizeLatinText(item) : standardizePersianSpelling(item);
    if (!cleaned) continue;
    const dedupeKey = latin ? normalizeLatinKey(cleaned) : normalizeFarsiSearchKey(cleaned);
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push(cleaned);
  }
  return out;
}

/**
 * Generate word-padded trigrams matching PostgreSQL `pg_trgm`:
 * each word is padded with two leading spaces and one trailing space (`  word `).
 */
export function trigramSet(str) {
  const key = normalizeFarsiSearchKey(str);
  const trigrams = new Set();
  if (!key) return trigrams;

  const words = key
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const word of words) {
    const padded = `  ${word} `;
    for (let i = 0; i <= padded.length - 3; i++) {
      trigrams.add(padded.slice(i, i + 3));
    }
  }
  return trigrams;
}

/** Jaccard trigram similarity in [0, 1] mirroring PostgreSQL `pg_trgm` `similarity()`. */
export function trigramSimilarity(a, b) {
  const setA = trigramSet(a);
  const setB = trigramSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const gram of smaller) {
    if (larger.has(gram)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}
