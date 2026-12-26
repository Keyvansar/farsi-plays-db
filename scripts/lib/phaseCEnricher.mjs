/**
 * Pure Phase C parser, matcher, validator, and idempotent fill-empty-only SQL generator
 * for Concord Theatricals & Dramatists Play Service theatrical metrics:
 *   - farsi_editions: cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes
 *   - external_references: verified Concord / DPS show links
 *
 * Builds on phaseBEnricher.mjs helpers (titleMatchesTarget, authorMatchesTarget,
 * parseTheatricalMetricsFromText) with zero external dependencies.
 */

import {
  authorMatchesTarget,
  normalizeLatinKey,
  parseTheatricalMetricsFromText,
  titleMatchesTarget,
} from './phaseBEnricher.mjs';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

export const CONCORD_BASE_URL = 'https://www.concordtheatricals.com';
export const DPS_BASE_URL = 'https://www.dramatists.com';

export function buildConcordSearchUrl(query) {
  return `${CONCORD_BASE_URL}/search?q=${encodeURIComponent(String(query || '').trim())}`;
}

export function buildDpsSearchUrl(query) {
  return `${DPS_BASE_URL}/search/advanced?title=${encodeURIComponent(String(query || '').trim())}`;
}

export function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, '-')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

export function stripHtml(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|tr|h[1-6]|dt|dd|section)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function isValidCastCount(n) {
  return Number.isInteger(n) && n >= 0 && n <= 60;
}

function isValidCastTotal(n) {
  return Number.isInteger(n) && n >= 1 && n <= 60;
}

function isValidDuration(n) {
  return Number.isInteger(n) && n >= 10 && n <= 480;
}

/**
 * Extracts structured cast counts from Concord / DPS / theatrical text.
 * Returns { cast_men, cast_women, cast_nonspecific, cast_total, cast_raw }.
 * Sets breakdown columns only when a real breakdown is matched; otherwise sets cast_total only.
 */
export function parseDetailedCastFromText(text) {
  const empty = {
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    cast_raw: null,
  };
  if (!text || typeof text !== 'string') return empty;

  const clean = text.replace(/\s+/g, ' ').trim();

  // 1. Men + Women + optional flexible/any/non-specific: "5M, 2W, 1 any", "3m/2f/1 flexible", "4 men, 2 women, 2 either"
  const mwfRe =
    /\b(\d{1,2})\s*(?:m|men|male)\s*[,/&+]\s*(\d{1,2})\s*(?:w|f|women|female)(?:\s*[,/&+]\s*(\d{1,2})\s*(?:any|either|flexible|flex|non[-\s]?specific|all[-\s]?gender|gender[-\s]?neutral|x|u|nb|nonbinary))?\b/i;
  const mwfMatch = clean.match(mwfRe);
  if (mwfMatch) {
    const men = Number(mwfMatch[1]);
    const women = Number(mwfMatch[2]);
    const hasFlex = mwfMatch[3] !== undefined;
    const flex = hasFlex ? Number(mwfMatch[3]) : 0;
    const total = men + women + flex;
    if (isValidCastCount(men) && isValidCastCount(women) && isValidCastCount(flex) && isValidCastTotal(total)) {
      return {
        cast_men: men,
        cast_women: women,
        cast_nonspecific: hasFlex ? flex : 0,
        cast_total: total,
        cast_raw: mwfMatch[0].trim(),
      };
    }
  }

  // 2. Women + Men order (some listings put W before M): "2W, 5M, 1 any"
  const wmfRe =
    /\b(\d{1,2})\s*(?:w|f|women|female)\s*[,/&+]\s*(\d{1,2})\s*(?:m|men|male)(?:\s*[,/&+]\s*(\d{1,2})\s*(?:any|either|flexible|flex|non[-\s]?specific|all[-\s]?gender|gender[-\s]?neutral|x|u|nb|nonbinary))?\b/i;
  const wmfMatch = clean.match(wmfRe);
  if (wmfMatch) {
    const women = Number(wmfMatch[1]);
    const men = Number(wmfMatch[2]);
    const hasFlex = wmfMatch[3] !== undefined;
    const flex = hasFlex ? Number(wmfMatch[3]) : 0;
    const total = men + women + flex;
    if (isValidCastCount(men) && isValidCastCount(women) && isValidCastCount(flex) && isValidCastTotal(total)) {
      return {
        cast_men: men,
        cast_women: women,
        cast_nonspecific: hasFlex ? flex : 0,
        cast_total: total,
        cast_raw: wmfMatch[0].trim(),
      };
    }
  }

  // 3. Explicit label followed by single-gender count: "Cast: 3 women", "Casting: 2 men"
  const singleWomenMatch = clean.match(/(?:cast(?:ing| size)?|characters?)\s*[:-]?\s*(\d{1,2})\s*(?:w|f|women|female)(?![a-z])/i);
  if (singleWomenMatch) {
    const women = Number(singleWomenMatch[1]);
    if (isValidCastTotal(women)) {
      return {
        cast_men: 0,
        cast_women: women,
        cast_nonspecific: 0,
        cast_total: women,
        cast_raw: singleWomenMatch[0].trim(),
      };
    }
  }

  const singleMenMatch = clean.match(/(?:cast(?:ing| size)?|characters?)\s*[:-]?\s*(\d{1,2})\s*(?:m|men|male)(?![a-z])/i);
  if (singleMenMatch) {
    const men = Number(singleMenMatch[1]);
    if (isValidCastTotal(men)) {
      return {
        cast_men: men,
        cast_women: 0,
        cast_nonspecific: 0,
        cast_total: men,
        cast_raw: singleMenMatch[0].trim(),
      };
    }
  }

  // 4. Cast size / total cast / performers / actors count (no gender breakdown)
  const labeledTotalMatch = clean.match(
    /(?:cast\s*size|total\s*cast|cast\s+of|characters?|casting)\s*[:-]?\s*(\d{1,2})\b/i
  );
  if (labeledTotalMatch) {
    const total = Number(labeledTotalMatch[1]);
    if (isValidCastTotal(total)) {
      return {
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: total,
        cast_raw: labeledTotalMatch[0].trim(),
      };
    }
  }

  const actorsMatch = clean.match(/\b(\d{1,2})\s*(?:actors?|performers?|players?)\b/i);
  if (actorsMatch) {
    const total = Number(actorsMatch[1]);
    if (isValidCastTotal(total)) {
      return {
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: total,
        cast_raw: actorsMatch[0].trim(),
      };
    }
  }

  // 5. Fallback to existing shared Phase B helper
  const fallback = parseTheatricalMetricsFromText(clean);
  if (isValidCastTotal(fallback.cast_total)) {
    return {
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: fallback.cast_total,
      cast_raw: String(fallback.cast_total),
    };
  }

  return empty;
}

/**
 * Extracts duration in minutes from theatrical text, building on phaseBEnricher's helper.
 * Supports decimal hours ("1.5 hours"), narrow minute ranges ("90-110 minutes" -> 100),
 * hours + minutes ("1 hr 45 mins"), and standalone minutes ("120 minutes").
 */
export function parseDurationMinutesFromText(text) {
  if (!text || typeof text !== 'string') {
    return { duration_minutes: null, duration_raw: null };
  }
  const clean = text.replace(/\s+/g, ' ').trim();

  // 1. Decimal hours: "1.5 hours", "2.5 hrs"
  const decHourMatch = clean.match(/\b(\d\.\d)\s*(?:hours?|hrs?)\b/i);
  if (decHourMatch) {
    const mins = Math.round(Number(decHourMatch[1]) * 60);
    if (isValidDuration(mins)) {
      return { duration_minutes: mins, duration_raw: decHourMatch[0].trim() };
    }
  }

  // 2. Minute range: "90-110 minutes", "90 to 105 mins" (only accept tight ranges <= 45 min spread)
  const rangeMatch = clean.match(/\b(\d{2,3})\s*(?:-|–|—|to)\s*(\d{2,3})\s*(?:minutes?|mins?)\b/i);
  if (rangeMatch) {
    const low = Number(rangeMatch[1]);
    const high = Number(rangeMatch[2]);
    if (high > low && high - low <= 45 && isValidDuration(low) && isValidDuration(high)) {
      const mid = Math.round((low + high) / 2);
      return { duration_minutes: mid, duration_raw: rangeMatch[0].trim() };
    }
    return { duration_minutes: null, duration_raw: null };
  }

  // 3. Shared Phase B helper covers "X hours Y minutes", "X hours", and "Y minutes"
  const shared = parseTheatricalMetricsFromText(clean);
  if (isValidDuration(shared.duration_minutes)) {
    const rawMatch =
      clean.match(/\b\d\s*(?:hours?|hrs?)\s*(?:and\s*)?\d{0,2}\s*(?:minutes?|mins?)?\b/i) ||
      clean.match(/\b\d{2,3}\s*(?:minutes?|mins?)\b/i);
    return {
      duration_minutes: shared.duration_minutes,
      duration_raw: rawMatch ? rawMatch[0].trim() : String(shared.duration_minutes),
    };
  }

  return { duration_minutes: null, duration_raw: null };
}

/** Extracts all valid JSON-LD objects from an HTML document (flattening @graph arrays). */
export function extractJsonLdFromHtml(html) {
  if (!html) return [];
  const items = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(String(html))) !== null) {
    const raw = m[1].trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const push = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(push);
          return;
        }
        items.push(node);
        if (Array.isArray(node['@graph'])) node['@graph'].forEach(push);
      };
      push(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return items;
}

function extractAuthorsFromJsonLd(node) {
  const out = [];
  const raw = node?.author ?? node?.creator ?? node?.composer;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const entry of list) {
    if (typeof entry === 'string') out.push(entry.trim());
    else if (entry && typeof entry.name === 'string') out.push(entry.name.trim());
  }
  return out.filter(Boolean);
}

function extractMetaContent(html, attrName, attrValue) {
  const re = new RegExp(
    `<meta[^>]+${attrName}=["']${attrValue}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${attrValue}["']`,
    'i'
  );
  const m = String(html || '').match(re);
  return m ? decodeHtmlEntities((m[1] || m[2] || '').trim()) : '';
}

function extractFirstHeading(html) {
  const m = String(html || '').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return m ? stripHtml(m[1]) : '';
}

function collectMetricSections(plainText) {
  const lines = String(plainText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const castChunks = [];
  const durationChunks = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const windowText = [line, lines[i + 1] || ''].join(' ');
    if (/\b(?:cast|casting|characters?|roles?|men|women|male|female|actors?|performers?|\d+\s*[mf]\s*[,/&+])/i.test(line)) {
      castChunks.push(windowText);
    }
    if (/\b(?:duration|run\s*time|running\s*time|length|minutes?|mins?|hours?|hrs?)\b/i.test(line)) {
      durationChunks.push(windowText);
    }
  }

  return { castChunks, durationChunks };
}

function resolveMetricsFromPage(plainText) {
  const { castChunks, durationChunks } = collectMetricSections(plainText);

  let cast = {
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    cast_raw: null,
  };
  for (const chunk of castChunks) {
    const parsed = parseDetailedCastFromText(chunk);
    if (parsed.cast_total !== null) {
      // Prefer full gender breakdown over total-only
      if (cast.cast_total === null || (cast.cast_men === null && parsed.cast_men !== null)) {
        cast = parsed;
      }
      if (cast.cast_men !== null) break;
    }
  }

  let duration = { duration_minutes: null, duration_raw: null };
  for (const chunk of durationChunks) {
    const parsed = parseDurationMinutesFromText(chunk);
    if (parsed.duration_minutes !== null) {
      duration = parsed;
      break;
    }
  }

  return { ...cast, ...duration };
}

function verifyTitleAndAuthor({ candidateTitle, candidateAuthors, pageText, targetTitle, targetAuthors }) {
  if (targetTitle && !titleMatchesTarget(candidateTitle, targetTitle)) {
    return { ok: false, reason: 'title_mismatch' };
  }

  if (Array.isArray(targetAuthors) && targetAuthors.length > 0) {
    if (candidateAuthors.length > 0) {
      if (authorMatchesTarget(candidateAuthors, targetAuthors)) {
        return { ok: true, reason: 'author_verified' };
      }
      return { ok: false, reason: 'author_mismatch' };
    }
    // Fallback when page lacks structured author metadata: require full surname match in page text
    const textTokens = new Set(normalizeLatinKey(pageText).split(' ').filter(Boolean));
    const surnameMatch = targetAuthors.some((author) => {
      const parts = normalizeLatinKey(author).split(' ').filter((p) => p.length >= 2);
      const surname = parts[parts.length - 1];
      return surname && surname.length >= 3 && textTokens.has(surname);
    });
    if (!surnameMatch) return { ok: false, reason: 'author_not_found' };
    return { ok: true, reason: 'author_text_verified' };
  }

  return { ok: true, reason: 'title_only' };
}

/**
 * Extract candidate show detail URLs from a Concord Theatricals search results page.
 * Matches `/p/<id>/<slug>` links while skipping duplicates.
 */
export function extractConcordSearchResults(html, maxResults = 5) {
  if (!html) return [];
  const seen = new Set();
  const results = [];
  const re = /href=["']((?:https?:\/\/(?:www\.)?concordtheatricals\.com)?\/p\/(\d{3,10})\/([^"'#?]+))["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html))) !== null) {
    const rawHref = m[1];
    const id = m[2];
    if (seen.has(id)) continue;
    seen.add(id);
    const url = rawHref.startsWith('http') ? rawHref : `${CONCORD_BASE_URL}${rawHref}`;
    const title = stripHtml(m[4]);
    results.push({ id, url, title });
    if (results.length >= maxResults) break;
  }
  return results;
}

/**
 * Parse a Concord Theatricals show detail page HTML and verify title + author.
 * Returns null if the page doesn't match targetTitle/targetAuthors.
 */
export function extractConcordShowMetadata(html, url, { targetTitle, targetAuthors } = {}) {
  if (!html) return null;
  const jsonLd = extractJsonLdFromHtml(html);
  const workNode = jsonLd.find((n) => {
    const t = Array.isArray(n['@type']) ? n['@type'].join(' ') : String(n['@type'] || '');
    return /product|creativework|play|book|event|theater/i.test(t);
  });

  const candidateTitle =
    (typeof workNode?.name === 'string' && workNode.name.trim()) ||
    extractFirstHeading(html) ||
    extractMetaContent(html, 'property', 'og:title').replace(/\s*\|\s*Concord Theatricals.*$/i, '').trim();

  if (!candidateTitle) return null;

  const candidateAuthors = extractAuthorsFromJsonLd(workNode);
  if (candidateAuthors.length === 0) {
    const bylineMatch = String(html).match(/\b(?:by|author|playwright)\b[^<]{0,20}<[^>]+>([^<]{2,80})</i);
    if (bylineMatch) candidateAuthors.push(stripHtml(bylineMatch[1]));
  }

  const plainText = stripHtml(html);
  const check = verifyTitleAndAuthor({
    candidateTitle,
    candidateAuthors,
    pageText: plainText,
    targetTitle,
    targetAuthors,
  });
  if (!check.ok) return null;

  const metrics = resolveMetricsFromPage(plainText);
  return {
    source: 'concord',
    url: url || null,
    title: candidateTitle,
    authors: candidateAuthors,
    verification: check.reason,
    ...metrics,
  };
}

/**
 * Extract candidate play detail URLs from a Dramatists Play Service search results page.
 */
export function extractDpsSearchResults(html, maxResults = 5) {
  if (!html) return [];
  const seen = new Set();
  const results = [];
  const re =
    /href=["']((?:https?:\/\/(?:www\.)?dramatists\.com)?\/(?:play\/|title\/|cgi-bin\/db\/single\.asp\?key=)([^"'#?/]+)(?:\/[^"'#?]*)?)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html))) !== null) {
    const rawHref = m[1];
    const url = rawHref.startsWith('http')
      ? rawHref
      : rawHref.startsWith('/')
        ? `${DPS_BASE_URL}${rawHref}`
        : `${DPS_BASE_URL}/${rawHref}`;
    const key = url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const title = stripHtml(m[3]);
    results.push({ url, title });
    if (results.length >= maxResults) break;
  }
  return results;
}

/**
 * Parse a Dramatists Play Service play detail page HTML and verify title + author.
 * Returns null if the page doesn't match targetTitle/targetAuthors.
 */
export function extractDpsPlayMetadata(html, url, { targetTitle, targetAuthors } = {}) {
  if (!html) return null;
  const jsonLd = extractJsonLdFromHtml(html);
  const workNode = jsonLd.find((n) => {
    const t = Array.isArray(n['@type']) ? n['@type'].join(' ') : String(n['@type'] || '');
    return /product|creativework|play|book/i.test(t);
  });

  const candidateTitle =
    (typeof workNode?.name === 'string' && workNode.name.trim()) ||
    extractFirstHeading(html) ||
    extractMetaContent(html, 'property', 'og:title').replace(/\s*[-|]\s*Dramatists Play Service.*$/i, '').trim();

  if (!candidateTitle) return null;

  const candidateAuthors = extractAuthorsFromJsonLd(workNode);
  const plainText = stripHtml(html);
  if (candidateAuthors.length === 0) {
    const byMatch = plainText.match(/\bBy[ \t]+([A-Z][A-Za-z.'-]+(?:[ \t]+[A-Z][A-Za-z.'-]+){0,3})(?=[ \t]*[\n,;|:-]|$)/);
    if (byMatch) candidateAuthors.push(byMatch[1].trim());
  }

  const check = verifyTitleAndAuthor({
    candidateTitle,
    candidateAuthors,
    pageText: plainText,
    targetTitle,
    targetAuthors,
  });
  if (!check.ok) return null;

  const metrics = resolveMetricsFromPage(plainText);
  return {
    source: 'dps',
    url: url || null,
    title: candidateTitle,
    authors: candidateAuthors,
    verification: check.reason,
    ...metrics,
  };
}

/**
 * Dynamically extracts Concord Theatricals' public Algolia search config from homepage HTML.
 * Avoids hardcoding keys that could rotate.
 */
export function extractConcordAlgoliaConfig(html) {
  if (!html || typeof html !== 'string') return null;
  const unescape = (v) => String(v || '').replace(/\\\//g, '/').trim();
  const appId = html.match(/"algoliaAppId"\s*:\s*"([^"]+)"/)?.[1];
  const searchKey = html.match(/"algoliaSearchKey"\s*:\s*"([^"]+)"/)?.[1];
  const indexProducts =
    html.match(/"algoliaIndexProducts"\s*:\s*"([^"]+)"/)?.[1] || 'production_us_products_perform';
  if (!appId || !searchKey) return null;
  return {
    appId: unescape(appId),
    searchKey: unescape(searchKey),
    indexProducts: unescape(indexProducts),
  };
}

/**
 * Parses Concord's DurationApproximations string (e.g. "120 minutes (2 hours)", "75 Minutes", "90-110 minutes").
 * Intentionally returns duration_minutes: null for open-ended bounds ("More than 120 minutes",
 * "Less than 30 minutes", "Over 2 hours", "Under 60 minutes") while preserving duration_raw.
 */
export function parseConcordDurationApproximation(raw) {
  if (!raw || typeof raw !== 'string') {
    return { duration_minutes: null, duration_raw: null };
  }
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) return { duration_minutes: null, duration_raw: null };

  if (/\b(?:more\s+than|less\s+than|over|under|at\s+least|up\s+to|varies|tbd)\b/i.test(clean)) {
    return { duration_minutes: null, duration_raw: clean };
  }

  const parsed = parseDurationMinutesFromText(clean);
  return {
    duration_minutes: parsed.duration_minutes,
    duration_raw: clean,
  };
}

function stripTrailingParenthetical(title) {
  return String(title || '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toOptionalCount(val) {
  return Number.isInteger(val) && val >= 0 && val <= 60 ? val : null;
}

/**
 * Parses and verifies a single Concord Theatricals Algolia hit from `production_us_products_perform`
 * (which includes Dramatists Play Service, Samuel French, Playscripts, etc.).
 * Returns null if title or author does not verify against targetTitle/targetAuthors.
 */
export function extractConcordAlgoliaHit(hit, { targetTitle, targetAuthors } = {}) {
  if (!hit || typeof hit !== 'object') return null;
  const rawName = String(hit.Name || '').trim();
  if (!rawName) return null;

  const model = hit.TitleAttributeDisplayModel || {};
  const playType = String(model.Type || '').trim();
  if (playType && !/play|musical|revue|opera|monologue|theater|theatre|collection/i.test(playType)) {
    return null;
  }

  const titleCandidates = [rawName, stripTrailingParenthetical(rawName)].filter(Boolean);
  const titleMatched = targetTitle
    ? titleCandidates.some((cand) => titleMatchesTarget(cand, targetTitle))
    : true;
  if (!titleMatched) return null;

  const authors = Array.isArray(hit.TitleAuthors)
    ? hit.TitleAuthors.map((a) => (typeof a === 'string' ? a : a?.FullName || '')).filter(Boolean)
    : [];

  const hasTargetAuthors = Array.isArray(targetAuthors) && targetAuthors.length > 0;
  if (hasTargetAuthors) {
    if (authors.length === 0 || !authorMatchesTarget(authors, targetAuthors)) {
      return null;
    }
  }

  const cs = model.CastSize && typeof model.CastSize === 'object' ? model.CastSize : null;
  let cast = {
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    cast_raw: typeof hit.TitleCasting === 'string' && hit.TitleCasting.trim() ? hit.TitleCasting.trim() : null,
  };

  if (cs) {
    const men = toOptionalCount(cs.Men);
    const boys = toOptionalCount(cs.Boys);
    const women = toOptionalCount(cs.Women);
    const girls = toOptionalCount(cs.Girls);
    const anyAdult = toOptionalCount(cs.AnyGenderAdult);
    const anyYouth = toOptionalCount(cs.AnyGenderYouth);
    const gncAdult = toOptionalCount(cs.GenderNonConformingAdult);
    const gncYouth = toOptionalCount(cs.GenderNonConformingYouth);
    const hasAnyComponent =
      men !== null ||
      boys !== null ||
      women !== null ||
      girls !== null ||
      anyAdult !== null ||
      anyYouth !== null ||
      gncAdult !== null ||
      gncYouth !== null;
    const totalField = isValidCastTotal(cs.TotalCastSize) ? cs.TotalCastSize : null;

    if (hasAnyComponent) {
      const mTotal = (men ?? 0) + (boys ?? 0);
      const wTotal = (women ?? 0) + (girls ?? 0);
      const nTotal = (anyAdult ?? 0) + (anyYouth ?? 0) + (gncAdult ?? 0) + (gncYouth ?? 0);
      const sum = mTotal + wTotal + nTotal;
      if (isValidCastTotal(sum) && (totalField === null || totalField === sum)) {
        cast = {
          cast_men: mTotal,
          cast_women: wTotal,
          cast_nonspecific: nTotal,
          cast_total: sum,
          cast_raw: cast.cast_raw || `${mTotal}m, ${wTotal}w, ${nTotal}x`,
        };
      } else if (totalField !== null) {
        cast = {
          cast_men: null,
          cast_women: null,
          cast_nonspecific: null,
          cast_total: totalField,
          cast_raw: cast.cast_raw || String(totalField),
        };
      }
    } else if (totalField !== null) {
      cast = {
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: totalField,
        cast_raw: cast.cast_raw || String(totalField),
      };
    }
  }

  if (cast.cast_total === null && cast.cast_raw) {
    const parsedCasting = parseDetailedCastFromText(cast.cast_raw);
    if (parsedCasting.cast_total !== null) {
      cast = { ...parsedCasting, cast_raw: cast.cast_raw };
    }
  }

  const duration = parseConcordDurationApproximation(model.DurationApproximations);
  const objectId = String(hit.objectID || '').trim();
  const seName = String(hit.SeName || '').trim();
  const url = objectId && seName ? `${CONCORD_BASE_URL}/p/${objectId}/${seName}` : null;
  const imprint = String(hit.PublicImprint || '').trim() || 'Concord Theatricals';

  return {
    source: 'concord',
    imprint,
    url,
    title: rawName,
    authors,
    verification: hasTargetAuthors ? 'author_verified' : 'title_only',
    ...cast,
    ...duration,
  };
}

function sqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NULL';
    return String(value);
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

const AUTHOR_VERIFIED_STATES = new Set(['author_verified', 'author_text_verified']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

function sanitizeSqlComment(value, maxLen = 160) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeWorkAuthorsList(authors) {
  const arr = Array.isArray(authors) ? authors : authors ? [authors] : [];
  return arr
    .map((a) => normalizeLatinKey(a))
    .filter(Boolean)
    .sort();
}

/**
 * Determines whether a cached Phase C entry is still valid to reuse for `work`:
 *   - Never reuses when `noCache` or `forceBypass` (e.g. `--retry-from`) is true.
 *   - Never reuses records with fetch errors or `needs_review: true` (so retries
 *     and updated catalog metadata always trigger a fresh lookup).
 *   - Invalidates the cache if the work's Latin/English title or playwright list
 *     in the database changed since the cache entry was created.
 */
export function canReusePhaseCCacheEntry(cachedRec, work, { noCache = false, forceBypass = false } = {}) {
  if (noCache || forceBypass) return false;
  if (!cachedRec || typeof cachedRec !== 'object') return false;
  if (Array.isArray(cachedRec.errors) && cachedRec.errors.length > 0) return false;
  if (cachedRec.needs_review === true) return false;

  const currentTitle = normalizeLatinKey(work?.title_en || work?.original_title || '');
  const cachedTitle = normalizeLatinKey(cachedRec.title_en || '');
  if (currentTitle !== cachedTitle) return false;

  const currentAuthors = normalizeWorkAuthorsList(work?.playwright_latin);
  const cachedAuthors = normalizeWorkAuthorsList(cachedRec.playwright_latin);
  if (currentAuthors.length !== cachedAuthors.length) return false;
  for (let i = 0; i < currentAuthors.length; i += 1) {
    if (currentAuthors[i] !== cachedAuthors[i]) return false;
  }

  return true;
}

/**
 * Validates explicit manual-review audit metadata required when approving a record
 * that was NOT automatically author-verified.
 */
export function validateManualReview(review) {
  if (!review || typeof review !== 'object' || Array.isArray(review)) return null;
  const reviewer = sanitizeSqlComment(review.reviewer, 80);
  const reviewed_at = sanitizeSqlComment(review.reviewed_at, 40);
  const reason = sanitizeSqlComment(review.reason, 200);
  if (reviewer.length < 2) return null;
  if (!ISO_DATE_RE.test(reviewed_at)) return null;
  if (reason.length < 5) return null;
  return { reviewer, reviewed_at, reason };
}

/**
 * Determines whether a Phase C enrichment record may emit SQL:
 *   - Must have approved === true and a valid UUID work_id.
 *   - Must EITHER be automatically author-verified (without needs_review)
 *     OR include complete, auditable manual_review metadata { reviewer, reviewed_at, reason }.
 */
export function evaluatePhaseCApproval(rec) {
  if (!rec || rec.approved !== true || !UUID_REGEX.test(rec.work_id)) {
    return { eligible: false, mode: null, review: null };
  }
  const manualReview = validateManualReview(rec.manual_review);
  if (manualReview) {
    return { eligible: true, mode: 'manual_review', review: manualReview };
  }
  if (AUTHOR_VERIFIED_STATES.has(rec.verification) && rec.needs_review !== true) {
    return { eligible: true, mode: 'auto_verified', review: null };
  }
  return { eligible: false, mode: 'unverified', review: null };
}

/**
 * Generates idempotent, transactional, fill-empty-only SQL for Phase C enrichment records.
 * Safety invariants:
 *   - Only records that are automatically author-verified OR carry valid auditable
 *     `manual_review` metadata (`reviewer`, `reviewed_at`, `reason`) emit SQL.
 *   - Cast fields (cast_men, cast_women, cast_nonspecific, cast_total) are updated only when
 *     ALL FOUR columns are currently NULL so sums can never become inconsistent.
 *   - duration_minutes is updated only when currently NULL and within 10..480.
 *   - external_references inserts check EXISTS on farsi_editions (with work_id ownership)
 *     and NOT EXISTS on (farsi_edition_id, url).
 */
export function buildPhaseCSql(records) {
  const statements = [];
  let castUpdates = 0;
  let durationUpdates = 0;
  let externalRefsInserts = 0;
  let skippedUnverifiedCount = 0;
  let manualApprovedCount = 0;

  for (const rec of records) {
    const decision = evaluatePhaseCApproval(rec);
    if (!decision.eligible) {
      if (decision.mode === 'unverified') skippedUnverifiedCount += 1;
      continue;
    }

    const editionIds = Array.isArray(rec.edition_ids)
      ? rec.edition_ids.filter((id) => UUID_REGEX.test(id))
      : [];
    if (editionIds.length === 0) continue;

    // Validate cast payload
    const hasBreakdown =
      isValidCastCount(rec.cast_men) &&
      isValidCastCount(rec.cast_women) &&
      isValidCastCount(rec.cast_nonspecific) &&
      isValidCastTotal(rec.cast_total) &&
      rec.cast_men + rec.cast_women + rec.cast_nonspecific === rec.cast_total;

    const hasAnyBreakdownField =
      (rec.cast_men !== null && rec.cast_men !== undefined) ||
      (rec.cast_women !== null && rec.cast_women !== undefined) ||
      (rec.cast_nonspecific !== null && rec.cast_nonspecific !== undefined);
    const hasTotalOnly = !hasBreakdown && !hasAnyBreakdownField && isValidCastTotal(rec.cast_total);
    const hasDuration = isValidDuration(rec.duration_minutes);

    const recordStatements = [];

    for (const editionId of editionIds) {
      if (hasBreakdown) {
        recordStatements.push(
          `UPDATE public.farsi_editions SET cast_men = ${rec.cast_men}, cast_women = ${rec.cast_women}, cast_nonspecific = ${rec.cast_nonspecific}, cast_total = ${rec.cast_total} WHERE id = ${sqlLiteral(editionId)} AND work_id = ${sqlLiteral(rec.work_id)} AND cast_total IS NULL AND cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL;`
        );
        castUpdates += 1;
      } else if (hasTotalOnly) {
        recordStatements.push(
          `UPDATE public.farsi_editions SET cast_total = ${rec.cast_total} WHERE id = ${sqlLiteral(editionId)} AND work_id = ${sqlLiteral(rec.work_id)} AND cast_total IS NULL AND cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL;`
        );
        castUpdates += 1;
      }

      if (hasDuration) {
        recordStatements.push(
          `UPDATE public.farsi_editions SET duration_minutes = COALESCE(duration_minutes, ${rec.duration_minutes}) WHERE id = ${sqlLiteral(editionId)} AND work_id = ${sqlLiteral(rec.work_id)} AND duration_minutes IS NULL;`
        );
        durationUpdates += 1;
      }
    }

    const refs = Array.isArray(rec.references) ? rec.references : [];
    const targetEditionId = editionIds[0];
    for (const ref of refs) {
      if (!ref || !ref.url || !HTTP_URL_REGEX.test(ref.url)) continue;
      const refType = ref.ref_type || 'article';
      const title = ref.title || rec.title_en || rec.title_fa || 'Theatrical Reference';
      recordStatements.push(
        `INSERT INTO public.external_references (farsi_edition_id, ref_type, title, url) SELECT ${sqlLiteral(targetEditionId)}, ${sqlLiteral(refType)}, ${sqlLiteral(title)}, ${sqlLiteral(ref.url)} WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = ${sqlLiteral(targetEditionId)} AND work_id = ${sqlLiteral(rec.work_id)}) AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = ${sqlLiteral(targetEditionId)} AND url = ${sqlLiteral(ref.url)});`
      );
      externalRefsInserts += 1;
    }

    if (recordStatements.length > 0) {
      if (decision.mode === 'manual_review' && decision.review) {
        manualApprovedCount += 1;
        statements.push(
          `-- MANUAL REVIEW: work_id=${rec.work_id} reviewer=${decision.review.reviewer} reviewed_at=${decision.review.reviewed_at} reason=${decision.review.reason}`
        );
      }
      statements.push(...recordStatements);
    }
  }

  const sql = [
    '-- Phase C Theatrical Metrics Backfill — Concord Theatricals / DPS (fill-empty-only, idempotent)',
    'BEGIN;',
    ...statements,
    'COMMIT;',
    '',
  ].join('\n');

  return {
    sql,
    statementCount: castUpdates + durationUpdates + externalRefsInserts,
    castUpdates,
    durationUpdates,
    externalRefsInserts,
    skippedUnverifiedCount,
    manualApprovedCount,
  };
}
