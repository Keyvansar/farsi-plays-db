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