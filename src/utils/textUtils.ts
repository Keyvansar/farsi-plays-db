// ===== UTILITY FUNCTIONS =====

/**
 * Normalizes standard Farsi text by converting Arabic characters to Persian equivalents
 * @param str - The input string to normalize
 * @returns The normalized string
 */
export const normalizeFarsi = (str: string | null | undefined): string => {
  if (!str) return '';
  return str
    .replace(/\u064A/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0649/g, 'ی')
    .replace(/\u0629/g, 'ه')
    .replace(/\u200c{2,}/g, '\u200c')
    .replace(/\s+\u200c|\u200c\s+/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t\r\n\u200c]+|[ \t\r\n\u200c]+$/g, '');
};

const PERSIAN_LETTER_CLASS = '\u0621-\u065F\u0670-\u06D5\u200c';
const WORD_PREFIX_LOOKBEHIND = `(?<![${PERSIAN_LETTER_CLASS}])`;
const WORD_SUFFIX_LOOKAHEAD = `(?![${PERSIAN_LETTER_CLASS}])`;

// Unambiguous word-level Persian orthography replacements (فرهنگ املایی فارسی / ویراستاران).
// Ordered cleanly; suffixes (ezafe, plural, indefinite) are handled explicitly so proper names
// and unrelated stems are never corrupted.
const PERSIAN_SPELLING_RULES: Array<[RegExp, string]> = [
  // Hamza words (with optional inflectional suffixes where unambiguous)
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

  // Standard compound forms (فرهنگ املایی فارسی / ویراستاران)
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

/**
 * Automatically standardizes Persian orthography in user-submitted/edited text
 * according to فرهنگ املایی فارسی & سامانهٔ ویراستاران (emla.virastaran.net):
 *  - Converts Arabic chars (ي/ك/ى/ة) & cleans duplicate/stray ZWNJ (via normalizeFarsi)
 *  - Strips invalid ZWNJ after non-joining Persian letters (e.g. اجرا‌نشده -> اجرانشده)
 *  - Unifies silent-heh ezafe: خانه‌ی / خانه ی / خانۀ -> خانهٔ
 *  - Standardizes unambiguous hamza, compound, and tanvin words (e.g. موسسه -> مؤسسه, جستجو -> جست‌وجو)
 *
 * Conservative by design: preserves literary phrases and Latin text untouched.
 */
export const standardizePersianSpelling = (str: string | null | undefined): string => {
  let v = normalizeFarsi(str);
  if (!v) return '';

  // 1. Remove invalid ZWNJ immediately after non-joining Persian letters (ا د ذ ر ز ژ و آ أ إ ؤ)
  v = v.replace(/([ادذرزژوآأإؤ])\u200c/g, '$1');

  // 2. Unify precomposed ۀ (\u06C0) to standard هٔ (\u0647\u0654)
  v = v.replace(/\u06C0/g, 'هٔ');

  // 3. Convert silent-heh ezafe (خانه‌ی / خانه ی -> خانهٔ), excluding short function words
  v = v.replace(
    /([\u0621-\u065F\u0670-\u06D5\u200c]+ه)(?:\u200cی| ی)(?=$|[\s،؛.()«»:\-/؟!])/gu,
    (match, stem: string) => (EZAFE_EXCLUDED_STEMS.has(stem) ? match : `${stem}ٔ`)
  );

  // 4. Apply unambiguous Persian orthographic word rules
  for (const [pattern, replacement] of PERSIAN_SPELLING_RULES) {
    v = v.replace(pattern, replacement);
  }

  return v;
};

/**
 * Produces an orthographic-tolerant Persian search key mirroring PostgreSQL's
 * `public.normalize_farsi_search_key(text)`. Searching ANY spelling variant
 * (موسسه / مؤسسه, خانه‌ی / خانه ی / خانهٔ / خانۀ / خانه, جستجو / جست‌وجو,
 * گفتگو / گفت‌وگو, تایید / تأیید, مسئله / مساله / مسأله, هیئت / هیات, تئاتر / تاتر,
 * زندگی‌نامه / زندگینامه, کتاب‌خانه / کتابخانه, etc.) yields the exact same key.
 */
export const normalizeFarsiSearchKey = (str: string | null | undefined): string => {
  let v = normalizeFarsi(str);
  if (!v) return '';

  // Strip Arabic/Persian diacritics (fatha, kasra, damma, shadda, sukun, hamza above/below, tatweel)
  v = v.replace(/[\u064B-\u065F\u0670\u0640]/g, '');

  // Unify orthographic variants: ۀ -> ه, آ/أ/إ/ٱ -> ا, ؤ -> و, ئ -> ی
  v = v
    .replace(/\u06C0/g, 'ه')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ی');

  // Unify trailing ezafe after silent ه: خانه‌ی / خانه ی -> خانه
  v = v
    .replace(/ه\u200cی(?=$|[\s،؛.()«»:\-/؟!])/g, 'ه')
    .replace(/ه ی(?=$|[\s،؛.()«»:\-/؟!])/g, 'ه');

  // Remove ZWNJ so گفت‌وگو/گفتوگو, زندگی‌نامه/زندگینامه, کتاب‌خانه/کتابخانه match seamlessly
  v = v.replace(/\u200c/g, '');

  // Unify multi-character Persian spelling equivalences (including spaced جست و جو / گفت و گو)
  v = v
    .replace(/جست\s*و\s*جو/g, 'جستجو')
    .replace(/گفت\s*و\s*گو/g, 'گفتگو')
    .replace(/مسیله/g, 'مساله')
    .replace(/مس[یو]ول/g, 'مسول')
    .replace(/هییت/g, 'هیات')
    .replace(/تیاتر/g, 'تاتر');

  return v.toLowerCase().replace(/\s+/g, ' ').trim();
};

/**
 * Space-stripped search key mirroring PostgreSQL's `public.normalize_farsi_compact_key(text)`.
 * Allows matching across spacing differences (e.g. امیر رضا <-> امیررضا, چاپ نشده <-> چاپ‌نشده).
 */
export const normalizeFarsiCompactKey = (str: string | null | undefined): string => {
  const key = normalizeFarsiSearchKey(str);
  return key ? key.replace(/\s+/g, '') : '';
};

/**
 * Orthographic- and spacing-tolerant Persian substring search helper for client-side filters.
 * Matches across hamza, ezafe (خانه‌ی/خانهٔ/خانه ی/خانه), ZWNJ, Arabic/Persian chars,
 * and multi-character spelling variants (جستجو/جست‌وجو, موسسه/مؤسسه, تئاتر/تاتر, etc.).
 */
export const matchesFarsiSearch = (
  haystack: string | null | undefined,
  query: string | null | undefined
): boolean => {
  const qKey = normalizeFarsiSearchKey(query);
  if (!qKey) return true;
  const hayKey = normalizeFarsiSearchKey(haystack);
  if (!hayKey) return false;
  if (hayKey.includes(qKey)) return true;

  const qCompact = qKey.replace(/\s+/g, '');
  if (qCompact.length >= 2) {
    return hayKey.replace(/\s+/g, '').includes(qCompact);
  }
  return false;
};

/**
 * Normalizes Latin/English text by trimming and collapsing extra spaces.
 */
export const normalizeLatinText = (str: string | null | undefined): string => {
  if (!str) return '';
  return str.replace(/[ \t]{2,}/g, ' ').trim();
};

const PUBLISHER_KEY_ALIASES: Record<string, string> = {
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

const CANONICAL_PUBLISHERS: Record<string, string> = {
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

/**
 * Extracts a normalized matching key for a Persian publisher name, stripping
 * generic/legal publishing prefixes (نشر، انتشارات، مؤسسهٔ فرهنگی و هنری، …).
 */
export const normalizePublisherKey = (str: string | null | undefined): string => {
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
};

/**
 * Canonicalizes a Persian publisher name to the catalog's unified bibliographic standard.
 */
export const canonicalizePublisher = (str: string | null | undefined): string => {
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
};

/**
 * Splits a string of names by common separators (، , -) and returns a normalized array
 * Example: "بهرام بیضایی، اکبر رادی" -> ["بهرام بیضایی", "اکبر رادی"]
 * @param str - The raw input string
 * @returns Array of normalized names
 */
export const parseNamesToArray = (str: string | null | undefined): string[] => {
  if (!str) return [];
  // Split by Persian/English comma, semicolon, newline, or spaced hyphen (" - "),
  // preserving in-word hyphens such as ژان-پل سارتر or Wiśniewska-Kowalczyk.
  return str
    .split(/[،,;\n]|\s+-\s+/)
    .map((name) => normalizeFarsi(name))
    .filter((name) => name.length > 0);
};

/**
 * Helper to display arrays nicely in the UI
 * @param arr - The array of names
 * @returns Comma-separated string for display
 */
export const joinNamesFromArray = (arr: string[] | string | null | undefined): string => {
  // ✅ FIX: If it's not an array (like the test passing 'just a string'), return it as-is!
  if (!Array.isArray(arr)) return arr ?? '';

  // If it IS an array, filter out empty strings and join with Persian comma
  return arr.filter(Boolean).join('، ');
};

/**
 * Validates that a URL is a well-formed http:// or https:// URL.
 */
export const isValidHttpUrl = (urlString: string | null | undefined): boolean => {
  if (!urlString) return false;
  const trimmed = urlString.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Sanitizes a URL to ensure it uses a safe protocol (http, https, or mailto).
 * Prevents XSS attacks via javascript:, data:, or vbscript: URLs.
 * @param urlString - The URL to sanitize
 * @returns The sanitized URL or 'about:blank' if unsafe/invalid
 */
export const sanitizeUrl = (urlString: string | null | undefined): string => {
  if (!urlString) return 'about:blank';
  try {
    const url = new URL(urlString);
    const safeProtocols = ['http:', 'https:', 'mailto:'];
    if (safeProtocols.includes(url.protocol.toLowerCase())) {
      return url.href;
    }
    return 'about:blank';
  } catch {
    // If URL parsing fails, we treat it as an unsafe/invalid URL
    return 'about:blank';
  }
};