/**
 * Pure helpers for extracting and verifying Iranian first-print solar publication years
 * from NLAI OPAC (opac.nlai.ir) and Iran Book House (ketab.ir) HTML responses.
 * Zero external dependencies — works directly in Node.js and Vitest.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const ORDINAL_PRINT_MAP = {
  اول: 1,
  نخست: 1,
  یکم: 1,
  اولین: 1,
  دوم: 2,
  سوم: 3,
  چهارم: 4,
  پنجم: 5,
  ششم: 6,
  هفتم: 7,
  هشتم: 8,
  نهم: 9,
  دهم: 10,
};

const SOLAR_YEAR_MIN = 1250;
const SOLAR_YEAR_MAX = 1410;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Convert Persian/Arabic numerals to ASCII digits. */
export function toAsciiDigits(value) {
  if (value == null) return '';
  return String(value)
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

/** Decode common HTML entities and strip tags cleanly. */
export function stripHtml(html) {
  if (!html) return '';
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|dd|dt|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&zwnj;/gi, '\u200c')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

const PERSIAN_STOPWORDS = new Set([
  'انتشارات',
  'نشر',
  'موسسه',
  'مؤسسه',
  'کتاب',
  'نمایشنامه',
  'نمایشنامه‌های',
  'مجموعه',
  'ترجمه',
  'اثر',
  'نوشته',
]);

/** Normalize Persian text for fuzzy title/publisher/author comparisons. */
export function normalizePersianText(input) {
  if (!input) return '';
  const cleaned = toAsciiDigits(input)
    .replace(/\u200c|\u200d|\u200e|\u200f|\u0640/g, ' ')
    .replace(/[\u064b-\u065f]|\u0670|\u0654/g, '')
    .replace(/[يیئ]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/[ةه]/g, 'ه')
    .replace(/[«»"'“”‘’()[\]{}:;.,!?/\\\-_–—]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return cleaned
    .split(' ')
    .filter((tok) => tok && !PERSIAN_STOPWORDS.has(tok))
    .join(' ');
}

/** Normalize ISBN-10 / ISBN-13 to bare uppercase alphanumeric digits (no hyphens/spaces). */
export function normalizeIsbn(raw) {
  if (!raw) return '';
  const cleaned = toAsciiDigits(raw)
    .toUpperCase()
    .replace(/[^0-9X]/g, '');
  if (cleaned.length === 13 || cleaned.length === 10) return cleaned;
  return '';
}

/** Extract all plausible Iranian solar Hijri years (1250..1410) from text. */
export function extractSolarYears(text) {
  if (!text) return [];
  const ascii = toAsciiDigits(text);
  const years = [];
  const re = /(?:^|[^\d])(1[234]\d{2})(?=[^\d]|$)/g;
  let match;
  while ((match = re.exec(ascii)) !== null) {
    const yr = Number(match[1]);
    if (yr >= SOLAR_YEAR_MIN && yr <= SOLAR_YEAR_MAX) {
      years.push(yr);
    }
  }
  return years;
}

/** Parse print number mentioned near "چاپ" (e.g., "چاپ اول" -> 1, "چاپ ۵" -> 5). */
export function extractPrintNumber(text) {
  if (!text) return null;
  const ascii = toAsciiDigits(text);
  const m = ascii.match(
    /چاپ\s*(?:و\s*پخش\s*)?(?:شماره\s*)?(اولین|اول|نخست|یکم|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|\d{1,3})/
  );
  if (!m) return null;
  const token = m[1];
  if (token in ORDINAL_PRINT_MAP) return ORDINAL_PRINT_MAP[token];
  const n = Number(token);
  return Number.isInteger(n) && n >= 1 && n <= 200 ? n : null;
}

/**
 * Extract explicit first-print solar year from bibliographic free text (notes, pub info, edition).
 * Returns { first_print_year, is_first_print, print_number, later_years, note }.
 */
export function extractFirstPrintFromText({
  pubInfo = '',
  edition = '',
  notes = '',
  rawDate = '',
  printCount = '',
  printDate = '',
  firstPrintDate = '',
} = {}) {
  const explicitFirst = extractSolarYears(firstPrintDate);
  if (explicitFirst.length > 0) {
    return {
      first_print_year: explicitFirst[0],
      is_first_print: true,
      print_number: 1,
      later_years: [],
      note: 'explicit_first_print_field',
    };
  }

  // Check explicit "چاپ اول: 13xx/14xx" or "چاپ نخست، 13xx" in notes/edition/pubInfo
  const combined = toAsciiDigits([notes, edition, pubInfo, printCount, printDate].filter(Boolean).join('\n'));
  const firstPrintPatterns = [
    /(?:تاریخ\s*)?چاپ\s*(?:اول|نخست|یکم|1)\s*[:：،,\-/]?\s*(?:سال\s*)?(?:در\s*)?(1[234]\d{2})\b/,
    /(1[234]\d{2})\s*[:：،,\-/(]?\s*چاپ\s*(?:اول|نخست|یکم|1)\b/,
    /چاپ\s*(?:اول|نخست|یکم|1)\s*[^\n\d]{0,25}(1[234]\d{2})\b/,
  ];
  for (const re of firstPrintPatterns) {
    const m = combined.match(re);
    if (m) {
      const yr = Number(m[1]);
      if (yr >= SOLAR_YEAR_MIN && yr <= SOLAR_YEAR_MAX) {
        return {
          first_print_year: yr,
          is_first_print: true,
          print_number: 1,
          later_years: extractSolarYears(combined).filter((y) => y > yr),
          note: 'explicit_first_print_note',
        };
      }
    }
  }

  // Check ketab.ir style "نوبت چاپ: 1" + "تاریخ چاپ: 1398/..."
  const explicitPrintNum = extractPrintNumber(printCount || edition);
  const numericPrintCount = toAsciiDigits(printCount).match(/^\s*(\d{1,3})\s*$/);
  const printNum =
    explicitPrintNum ?? (numericPrintCount ? Number(numericPrintCount[1]) : null);

  if (printNum === 1) {
    const yrs = extractSolarYears(printDate || rawDate || pubInfo);
    if (yrs.length > 0) {
      return {
        first_print_year: Math.min(...yrs),
        is_first_print: true,
        print_number: 1,
        later_years: [],
        note: 'print_number_is_1',
      };
    }
  }

  // If record explicitly says reprint (printNum >= 2) and has no "چاپ اول" year, DO NOT treat it as first print!
  if (printNum != null && printNum >= 2) {
    const yrs = extractSolarYears([printDate, rawDate, pubInfo, notes].filter(Boolean).join(' '));
    return {
      first_print_year: null,
      is_first_print: false,
      print_number: printNum,
      later_years: yrs,
      note: `reprint_only_print_${printNum}`,
    };
  }

  // NLAI often lists the original publication year in 260$c / مشخصات نشر without printing "چاپ اول"
  // when there is NO reprint phrase anywhere in the record.
  const hasReprintPhrase =
    /(چاپ\s*(?:دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|[2-9]|\d{2})|تجدید\s*چاپ|ویرایش\s*(?:دوم|سوم|جدید|[2-9])|چاپ\s*مجدد|چاپ\s*جدید)/.test(
      combined
    );
  const pubYears = extractSolarYears(rawDate || pubInfo || printDate);
  if (pubYears.length > 0 && !hasReprintPhrase) {
    return {
      first_print_year: Math.min(...pubYears),
      is_first_print: true,
      print_number: null,
      later_years: pubYears.length > 1 ? pubYears.slice(1) : [],
      note: 'pub_info_without_reprint_marker',
    };
  }

  if (pubYears.length > 0) {
    return {
      first_print_year: null,
      is_first_print: false,
      print_number: printNum,
      later_years: pubYears,
      note: 'ambiguous_reprint_or_revision',
    };
  }

  return {
    first_print_year: null,
    is_first_print: false,
    print_number: printNum,
    later_years: [],
    note: 'no_solar_year_found',
  };
}

/**
 * Parse key-value rows from an HTML table or definition list (<dt>/<dd> or <th>/<td> or <td>/<td>).
 */
export function parseHtmlFieldPairs(html) {
  const fields = {};
  if (!html) return fields;

  const push = (rawKey, rawVal) => {
    const key = toAsciiDigits(stripHtml(rawKey)).replace(/[:：]\s*$/, '').trim();
    const val = stripHtml(rawVal).replace(/\s+/g, ' ').trim();
    if (!key || !val || key.length > 60) return;
    if (!fields[key]) {
      fields[key] = val;
    } else if (!fields[key].includes(val)) {
      fields[key] = `${fields[key]}\n${val}`;
    }
  };

  // <tr>...<th|td>key</th|td>...<td|th>val</td|th>...</tr>
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(html)) !== null) {
    const cells = [];
    const cellRe = /<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi;
    let c;
    while ((c = cellRe.exec(tr[1])) !== null) cells.push(c[1]);
    if (cells.length >= 2) {
      push(cells[0], cells.slice(1).join(' '));
    }
  }

  // <dt>key</dt><dd>val</dd>
  const dtDdRe = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let m;
  while ((m = dtDdRe.exec(html)) !== null) {
    push(m[1], m[2]);
  }

  return fields;
}

function pickField(fields, patterns) {
  const entries = Object.entries(fields);
  for (const re of patterns) {
    const hits = entries.filter(([k]) => re.test(k)).map(([, v]) => v);
    if (hits.length > 0) return hits.join('\n');
  }
  return '';
}

/** Build manual reference search URLs for NLAI OPAC and ketab.ir. */
export function buildManualSearchUrls({ title_fa = '', isbn = '' } = {}) {
  const cleanIsbn = normalizeIsbn(isbn);
  const q = cleanIsbn || String(title_fa || '').trim();
  const nlai = `https://opac.nlai.ir/opac-prod/search/briefListSearch.do?command=CLEAN&usersetting=false&searchType=BRIEF&sort=0&search_field_1=${
    cleanIsbn ? 'ISBN' : 'TI'
  }&search_value_1=${encodeURIComponent(q)}`;
  const ketab = `https://ketab.ir/search?q=${encodeURIComponent(q)}`;
  return { nlai_search_url: nlai, ketab_search_url: ketab };
}

/** Extract NLAI FULL_VIEW record IDs from a brief search results HTML page. */
export function parseNlaiSearchResults(html, maxResults = 5) {
  if (!html) return [];
  const normalizedHtml = String(html).replace(/&amp;/gi, '&');
  const seen = new Set();
  const results = [];
  const idRe = /command=FULL_VIEW[^"'<>]*?[?&]id=(\d{4,12})/gi;
  let m;
  while ((m = idRe.exec(normalizedHtml)) !== null) {
    const id = m[1];
    if (seen.has(id)) continue;
    seen.add(id);
    results.push({
      id,
      url: `https://opac.nlai.ir/opac-prod/search/briefListSearch.do?command=FULL_VIEW&id=${id}&pageStatus=0&sortKeyValue1=&sortKeyValue2=`,
    });
    if (results.length >= maxResults) break;
  }
  return results;
}

/** Parse a single NLAI OPAC FULL_VIEW HTML page into structured bibliographic metadata. */
export function parseNlaiFullView(html, sourceUrl = '') {
  if (!html) return null;
  const fields = parseHtmlFieldPairs(html);
  const title = pickField(fields, [/عنوان\s*و\s*نام\s*پدیدآور/, /^عنوان/, /سرشناسه/]);
  const author = pickField(fields, [/پدیدآور/, /سرشناسه/, /نویسنده/]);
  const pubInfo = pickField(fields, [/مشخصات\s*نشر/, /وضعیت\s*نشر/, /ناشر/]);
  const edition = pickField(fields, [/وضعیت\s*ویراست/, /ویرایش/, /نوبت\s*چاپ/, /چاپ/]);
  const isbnRaw = pickField(fields, [/شابک/, /isbn/i]);
  const notes = pickField(fields, [/یادداشت/, /فروست/, /شماره\s*کتابشناسی/]);

  // Fallback: scan plain text for "چاپ اول" if table layout changes
  const plainFallback = !pubInfo && !notes ? stripHtml(html) : '';
  const extracted = extractFirstPrintFromText({
    pubInfo: pubInfo || plainFallback,
    edition,
    notes,
  });

  if (!title && !pubInfo && !isbnRaw && !extracted.first_print_year && extracted.later_years.length === 0) {
    return null;
  }

  return {
    source: 'nlai',
    url: sourceUrl,
    title: title || '',
    author: author || '',
    publisher: pubInfo || '',
    isbn: normalizeIsbn(isbnRaw),
    ...extracted,
  };
}

/** Extract candidate book detail URLs from a ketab.ir / db.ketab.ir search results HTML page. */
export function parseKetabSearchResults(html, maxResults = 5) {
  if (!html) return [];
  const seen = new Set();
  const results = [];
  const patterns = [
    /href=["'](https?:\/\/(?:db\.)?ketab\.ir\/bookview\.aspx\?bookid=\d+)["']/gi,
    /href=["'](\/bookview\.aspx\?bookid=\d+)["']/gi,
    /href=["'](https?:\/\/(?:www\.)?ketab\.ir\/book\/[^"'#?]+)["']/gi,
    /href=["'](\/book\/[^"'#?]+)["']/gi,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(html)) !== null) {
      let url = m[1];
      if (url.startsWith('/')) {
        url = url.includes('bookview.aspx')
          ? `https://db.ketab.ir${url}`
          : `https://ketab.ir${url}`;
      }
      if (/\/book\/search/i.test(url)) continue;
      if (seen.has(url)) continue;
      seen.add(url);
      results.push({ url });
      if (results.length >= maxResults) return results;
    }
  }
  return results;
}

/** Parse a ketab.ir / db.ketab.ir book detail HTML page into structured metadata. */
export function parseKetabBookDetail(html, sourceUrl = '') {
  if (!html) return null;
  const fields = parseHtmlFieldPairs(html);

  // Also parse simple inline "label: value" lines often used on modern ketab.ir cards
  const plain = toAsciiDigits(stripHtml(html));
  const inlineMatch = (re) => {
    const m = plain.match(re);
    return m ? m[1].trim() : '';
  };

  const title =
    pickField(fields, [/^عنوان/, /نام\s*کتاب/]) ||
    inlineMatch(/<h1[^>]*>([^<]+)<\/h1>/) ||
    stripHtml((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '');
  const author = pickField(fields, [/پدیدآور/, /نویسنده/, /مترجم/]);
  const publisher = pickField(fields, [/^ناشر/, /نام\s*ناشر/]);
  const isbnRaw =
    pickField(fields, [/شابک/, /isbn/i]) ||
    inlineMatch(/شابک\s*[:：]?\s*([0-9\- ]{10,17})/);
  const printCount =
    pickField(fields, [/نوبت\s*چاپ/, /چاپ/]) ||
    inlineMatch(/نوبت\s*چاپ\s*[:：]?\s*([^\n]{1,20})/);
  const printDate =
    pickField(fields, [/تاریخ\s*انتشار/, /تاریخ\s*چاپ/, /سال\s*چاپ/, /سال\s*انتشار/]) ||
    inlineMatch(/تاریخ\s*(?:چاپ|انتشار)\s*[:：]?\s*([^\n]{1,25})/);
  const firstPrintDate =
    pickField(fields, [/چاپ\s*اول/, /تاریخ\s*چاپ\s*اول/]) ||
    inlineMatch(/(?:تاریخ\s*)?چاپ\s*(?:اول|نخست)\s*[:：]?\s*([^\n]{1,25})/);
  const notes = pickField(fields, [/توضیحات/, /یادداشت/]);

  const extracted = extractFirstPrintFromText({
    pubInfo: publisher,
    printCount,
    printDate,
    firstPrintDate,
    notes,
  });

  if (!title && !isbnRaw && !extracted.first_print_year && extracted.later_years.length === 0) {
    return null;
  }

  return {
    source: 'ketab',
    url: sourceUrl,
    title: title || '',
    author: author || '',
    publisher: publisher || '',
    isbn: normalizeIsbn(isbnRaw),
    ...extracted,
  };
}

/** Check whether a parsed catalog candidate genuinely matches the target edition. */
export function matchConfidence(target, candidate) {
  const targetIsbn = normalizeIsbn(target.isbn);
  const candIsbn = normalizeIsbn(candidate.isbn);
  if (targetIsbn && candIsbn) {
    if (targetIsbn === candIsbn) return 'exact_isbn';
    // ISBN-10 vs ISBN-13 tail-9 check (excluding prefix & check digit)
    if (
      targetIsbn.slice(-10, -1) &&
      targetIsbn.slice(-10, -1) === candIsbn.slice(-10, -1)
    ) {
      return 'exact_isbn';
    }
    return 'isbn_mismatch';
  }

  const tTitle = normalizePersianText(target.title_fa);
  const cTitle = normalizePersianText(candidate.title);
  if (!tTitle || !cTitle) return 'low';
  const titleMatch = tTitle === cTitle || cTitle.startsWith(tTitle) || tTitle.startsWith(cTitle);
  if (!titleMatch) return 'low';

  const tPub = normalizePersianText(target.publisher);
  const cPub = normalizePersianText(candidate.publisher);
  const pubMatch = Boolean(tPub && cPub && (cPub.includes(tPub) || tPub.includes(cPub)));

  const tAuthors = (Array.isArray(target.playwright_fa) ? target.playwright_fa : [])
    .map((a) => normalizePersianText(a).split(' ').pop())
    .filter((tok) => tok && tok.length >= 2);
  const cAuthorNorm = normalizePersianText(candidate.author);
  const authorMatch = tAuthors.some((tok) => cAuthorNorm.includes(tok));

  if (pubMatch && authorMatch) return 'title_author_publisher';
  if (pubMatch) return 'title_publisher';
  if (authorMatch) return 'title_author';
  return 'low';
}

/**
 * Evaluate NLAI + ketab.ir candidates for a single edition and decide whether it is safe
 * to auto-approve a first-print year update.
 */
export function evaluateFirstPrintCandidate(target, candidates = []) {
  const currentYear =
    typeof target.publication_year_solar === 'number' && Number.isFinite(target.publication_year_solar)
      ? target.publication_year_solar
      : null;

  const usable = candidates
    .filter(Boolean)
    .map((c) => ({ ...c, confidence: matchConfidence(target, c) }))
    .filter((c) => c.confidence !== 'low' && c.confidence !== 'isbn_mismatch');

  const firstPrintHits = usable.filter(
    (c) => c.is_first_print && typeof c.first_print_year === 'number'
  );

  if (firstPrintHits.length === 0) {
    const hasReprintOnly = usable.some((c) => c.later_years?.length > 0 || c.print_number >= 2);
    return {
      status: hasReprintOnly ? 'reprint_only' : 'not_found',
      approved: false,
      proposed_year_solar: null,
      current_year_solar: currentYear,
      confidence: usable[0]?.confidence || 'none',
      reason: hasReprintOnly
        ? 'Only reprint or ambiguous edition date found; manual check required.'
        : 'No verified first-print record found.',
      sources: usable,
    };
  }

  // Pick the earliest verified first-print year among high-confidence hits;
  // flag conflict if two sources disagree by more than 1 year.
  const uniqueYears = [...new Set(firstPrintHits.map((h) => h.first_print_year))].sort((a, b) => a - b);
  const earliest = uniqueYears[0];
  const latest = uniqueYears[uniqueYears.length - 1];
  const hasConflict = latest - earliest > 1;
  const bestHit = firstPrintHits.find((h) => h.first_print_year === earliest);

  if (hasConflict) {
    return {
      status: 'needs_review',
      approved: false,
      proposed_year_solar: earliest,
      current_year_solar: currentYear,
      confidence: bestHit.confidence,
      reason: `Sources disagree on first-print year (${uniqueYears.join(' vs ')}).`,
      sources: usable,
    };
  }

  if (currentYear == null) {
    return {
      status: 'fill_missing',
      approved: true,
      proposed_year_solar: earliest,
      current_year_solar: null,
      confidence: bestHit.confidence,
      reason: `Verified first-print year from ${bestHit.source} (${bestHit.note}).`,
      sources: usable,
    };
  }

  if (earliest === currentYear) {
    return {
      status: 'match',
      approved: false,
      proposed_year_solar: earliest,
      current_year_solar: currentYear,
      confidence: bestHit.confidence,
      reason: 'Current DB year already matches verified first-print year.',
      sources: usable,
    };
  }

  if (earliest < currentYear) {
    return {
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: earliest,
      current_year_solar: currentYear,
      confidence: bestHit.confidence,
      reason: `Verified earlier first-print year (${earliest} < ${currentYear}) from ${bestHit.source} (${bestHit.note}).`,
      sources: usable,
    };
  }

  // Source year is LATER than DB year: never push an earlier DB year forward automatically.
  return {
    status: 'needs_review',
    approved: false,
    proposed_year_solar: earliest,
    current_year_solar: currentYear,
    confidence: bestHit.confidence,
    reason: `Source year (${earliest}) is later than DB year (${currentYear}); kept DB year.`,
    sources: usable,
  };
}

/**
 * Generate a safe, idempotent, transactional SQL script from evaluated report items.
 */
export function buildFirstPrintSql(items = [], { fillOnly = false } = {}) {
  const lines = [
    '-- ==============================================================================',
    '-- First-Print Solar Year Enrichment / Correction SQL (NLAI OPAC + ketab.ir)',
    '-- Generated in dry-run review mode. Change COMMIT to ROLLBACK for preview first.',
    '-- Strictly updates rows guarded by exact id and expected previous value.',
    '-- ==============================================================================',
    '',
    'BEGIN;',
    '',
  ];

  let editionsUpdated = 0;
  let booksUpdated = 0;
  const seenBooks = new Set();

  for (const item of items) {
    if (!item?.approved) continue;
    if (!UUID_RE.test(String(item.edition_id || ''))) continue;
    const nextYear = item.proposed_year_solar;
    if (!Number.isInteger(nextYear) || nextYear < SOLAR_YEAR_MIN || nextYear > SOLAR_YEAR_MAX) continue;
    const prevYear = item.current_year_solar;
    if (fillOnly && prevYear != null) continue;

    const label = String(item.title_fa || '').replace(/[\r\n]+/g, ' ').slice(0, 80);
    const guard =
      prevYear == null
        ? 'publication_year_solar IS NULL'
        : `publication_year_solar = ${prevYear}`;

    lines.push(
      `-- [${item.status} | ${item.confidence}] ${label} (${prevYear ?? 'NULL'} -> ${nextYear})`
    );
    lines.push(
      `UPDATE public.farsi_editions SET publication_year_solar = ${nextYear} WHERE id = '${item.edition_id}' AND ${guard};`
    );
    editionsUpdated++;

    if (item.book_id && UUID_RE.test(String(item.book_id)) && !seenBooks.has(item.book_id)) {
      seenBooks.add(item.book_id);
      lines.push(
        `UPDATE public.books SET publication_year_solar = ${nextYear} WHERE id = '${item.book_id}' AND ${guard};`
      );
      booksUpdated++;
    }
  }

  lines.push('');
  lines.push(`-- Summary: ${editionsUpdated} farsi_editions update(s), ${booksUpdated} books update(s).`);
  lines.push('COMMIT;');
  lines.push('');

  return { sql: lines.join('\n'), editionsUpdated, booksUpdated };
}
