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
  const clean = normalizeFarsi(str);
  if (!clean) return '';

  const key = normalizePublisherKey(clean);
  if (!key) return '';

  if (CANONICAL_PUBLISHERS[key]) {
    return CANONICAL_PUBLISHERS[key];
  }

  if (
    /^(مؤسسه|موسسه|شرکت|بنگاه|دفتر)\s+/.test(clean) ||
    /^(انتشارات|نشر)\s+(مؤسسه|موسسه|فرهنگی(\s+و)?\s+هنری)\s+/.test(clean) ||
    /^سازمان\s+(انتشارات|نشر)\s+/.test(clean)
  ) {
    return `نشر ${key}`;
  }

  if (/^(نشر|انتشارات|سازمان|کارگاه|کتابخانه|کتاب‌خانه|دانشگاه|فرهنگستان|انجمن|کانون|بنیاد|حوزه)\s+/.test(clean)) {
    return clean;
  }

  return `نشر ${key}`;
};

/**
 * Splits a string of names by common separators (، , -) and returns a normalized array
 * Example: "بهرام بیضایی، اکبر رادی" -> ["بهرام بیضایی", "اکبر رادی"]
 * @param str - The raw input string
 * @returns Array of normalized names
 */
export const parseNamesToArray = (str: string | null | undefined): string[] => {
  if (!str) return [];
  // Split by Persian comma (،), English comma (,), or hyphen (-)
  return str
    .split(/[،,-]/)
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