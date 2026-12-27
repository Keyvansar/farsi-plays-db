/**
 * Pure Phase B parser, matcher, validator, and idempotent fill-empty-only SQL generator
 * for international theatrical metadata backfill (Open Library, Wikipedia EN,
 * Concord Theatricals, Dramatists Play Service).
 * Zero external dependencies — works directly in Node.js ESM and Vitest.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'and',
  'in',
  'on',
  'at',
  'to',
  'for',
  'with',
  'by',
  'from',
  'de',
  'la',
  'le',
  'les',
  'der',
  'die',
  'das',
]);

export function normalizeLatinKey(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeLatin(str) {
  return normalizeLatinKey(str)
    .split(' ')
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/**
 * Checks whether a candidate title matches a target play title.
 * Requires exact normalized equality or strong token overlap (avoiding false positives on short titles).
 */
export function titleMatchesTarget(candidateTitle, targetTitle) {
  const cNorm = normalizeLatinKey(candidateTitle);
  const tNorm = normalizeLatinKey(targetTitle);
  if (!cNorm || !tNorm) return false;
  if (cNorm === tNorm) return true;

  // Allow subtitle suffix stripping like "Waiting for Godot: A Tragicomedy in Two Acts"
  const cMain = normalizeLatinKey(String(candidateTitle || '').split(':')[0]);
  const tMain = normalizeLatinKey(String(targetTitle || '').split(':')[0]);
  if (cMain && tMain && cMain === tMain) return true;

  const cTokens = tokenizeLatin(cMain || cNorm);
  const tTokens = tokenizeLatin(tMain || tNorm);
  if (cTokens.length === 0 || tTokens.length === 0) return false;

  const cSet = new Set(cTokens);
  const tSet = new Set(tTokens);
  let shared = 0;
  for (const tok of tSet) {
    if (cSet.has(tok)) shared += 1;
  }

  // Exact match on all target tokens when candidate doesn't add too many extra words
  const recall = shared / tSet.size;
  const precision = shared / cSet.size;
  return recall === 1 && precision >= 0.7;
}

/**
 * Checks whether a candidate author list matches at least one target playwright name.
 * Requires exact match OR matching surname (last token >= 3 chars) when multi-word.
 */
export function authorMatchesTarget(candidateAuthors, targetAuthors) {
  const candidates = (Array.isArray(candidateAuthors) ? candidateAuthors : [candidateAuthors])
    .map((a) => normalizeLatinKey(a))
    .filter(Boolean);
  const targets = (Array.isArray(targetAuthors) ? targetAuthors : [targetAuthors])
    .map((a) => normalizeLatinKey(a))
    .filter(Boolean);

  if (candidates.length === 0 || targets.length === 0) return false;

  for (const target of targets) {
    const tParts = target.split(' ').filter((p) => p.length >= 2);
    const tLast = tParts[tParts.length - 1];
    for (const candidate of candidates) {
      if (candidate === target) return true;
      const cParts = candidate.split(' ').filter((p) => p.length >= 1);
      const tPartsAll = target.split(' ').filter((p) => p.length >= 1);
      const cLast = cParts[cParts.length - 1];
      if (tPartsAll.length >= 2 && cParts.length >= 2 && tLast.length >= 3 && tLast === cLast) {
        if (cParts[0][0] === tPartsAll[0][0]) return true;
      }
    }
  }
  return false;
}

/**
 * Parses an Open Library search.json response and returns the best verified match.
 */
export function extractOpenLibraryEnrichment(doc, { targetTitle, targetAuthors } = {}) {
  if (!doc || typeof doc !== 'object') return null;
  if (targetTitle && !titleMatchesTarget(doc.title, targetTitle)) return null;
  const hasTargetAuthors = Array.isArray(targetAuthors) && targetAuthors.length > 0;
  if (hasTargetAuthors && !authorMatchesTarget(doc.author_name, targetAuthors)) return null;

  const year =
    Number.isInteger(doc.first_publish_year) && doc.first_publish_year >= 1400 && doc.first_publish_year <= 2030
      ? doc.first_publish_year
      : null;
  const pages =
    Number.isInteger(doc.number_of_pages_median) && doc.number_of_pages_median >= 10 && doc.number_of_pages_median <= 1500
      ? doc.number_of_pages_median
      : null;
  const olKey = typeof doc.key === 'string' && doc.key.startsWith('/works/') ? doc.key : null;
  const url = olKey ? `https://openlibrary.org${olKey}` : null;

  if (!year && !pages && !url) return null;

  return {
    source: 'open_library',
    title: doc.title || null,
    first_publish_year: year,
    page_count: pages,
    url,
    verification: hasTargetAuthors ? 'author_verified' : 'title_only',
  };
}

/**
 * Parses a Wikipedia EN REST summary response.
 * When targetAuthors is provided, requires at least one playwright surname match in the extract
 * to avoid linking a different play that shares the same title (e.g. Sophocles vs. Anouilh).
 */
export function extractWikipediaEnEnrichment(summary, { targetTitle, targetAuthors } = {}) {
  if (!summary || typeof summary !== 'object') return null;
  if (summary.type === 'disambiguation') return null;
  const url = summary.content_urls?.desktop?.page || null;
  if (!url || !HTTP_URL_REGEX.test(url)) return null;

  const title = summary.title || '';
  if (targetTitle && !titleMatchesTarget(title.replace(/\s*\([^)]*\)\s*$/, ''), targetTitle)) {
    return null;
  }

  const extract = typeof summary.extract === 'string' ? summary.extract.trim() : '';
  const lower = extract.toLowerCase();
  const looksLikePlay =
    lower.includes('play') ||
    lower.includes('drama') ||
    lower.includes('comedy') ||
    lower.includes('tragedy') ||
    lower.includes('theatre') ||
    lower.includes('theater') ||
    lower.includes('opera') ||
    lower.includes('musical');

  if (!looksLikePlay) return null;

  const hasTargetAuthors = Array.isArray(targetAuthors) && targetAuthors.length > 0;
  if (hasTargetAuthors) {
    const extractNorm = normalizeLatinKey(extract);
    const extractTokens = new Set(extractNorm.split(' ').filter(Boolean));
    const authorFound = targetAuthors.some((author) => {
      const parts = normalizeLatinKey(author).split(' ').filter((p) => p.length >= 2);
      if (parts.length === 0) return false;
      const surname = parts[parts.length - 1];
      if (surname.length < 3) return false;
      return extractTokens.has(surname);
    });
    if (!authorFound) return null;
  }

  return {
    source: 'wikipedia_en',
    title,
    url,
    extract_en: extract.slice(0, 800) || null,
    verification: hasTargetAuthors ? 'author_verified' : 'title_only',
  };
}

/**
 * Parses cast count and duration from raw theatrical HTML/text (Concord, DPS, etc.).
 * Returns { cast_total, duration_minutes }.
 */
export function parseTheatricalMetricsFromText(text) {
  if (!text || typeof text !== 'string') {
    return { cast_total: null, duration_minutes: null };
  }

  let cast_total = null;
  let duration_minutes = null;

  // Match patterns like "5M, 2W", "3m, 4f", "4 men, 2 women"
  const mfMatch = text.match(/\b(\d{1,2})\s*(?:m|men|male)\s*[,/&+]\s*(\d{1,2})\s*(?:w|f|women|female)\b/i);
  if (mfMatch) {
    const total = Number(mfMatch[1]) + Number(mfMatch[2]);
    if (total >= 1 && total <= 60) cast_total = total;
  }

  if (cast_total === null) {
    const castSizeMatch = text.match(/(?:cast\s*size|total\s*cast|characters?)\s*[:-]?\s*(\d{1,2})\b/i);
    if (castSizeMatch) {
      const total = Number(castSizeMatch[1]);
      if (total >= 1 && total <= 60) cast_total = total;
    }
  }

  // Match hours + minutes first so "2 hours 15 minutes" isn't truncated to "15 minutes"
  const hmMatch = text.match(/\b(\d)\s*(?:hours?|hrs?)\s*(?:and\s*)?(\d{1,2})?\s*(?:minutes?|mins?)?\b/i);
  if (hmMatch) {
    const mins = Number(hmMatch[1]) * 60 + Number(hmMatch[2] || 0);
    if (mins >= 15 && mins <= 480) duration_minutes = mins;
  }

  // Match standalone duration in minutes like "90 minutes", "120 min"
  if (duration_minutes === null) {
    const minMatch = text.match(/\b(\d{2,3})\s*(?:minutes?|mins?)\b/i);
    if (minMatch) {
      const mins = Number(minMatch[1]);
      if (mins >= 10 && mins <= 480) duration_minutes = mins;
    }
  }

  return { cast_total, duration_minutes };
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
const ISO_DATE_PARTS_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:([T ])(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):?(\d{2}))?)?$/;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInGregorianMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

/**
 * Strictly validates an ISO-8601 calendar date (`YYYY-MM-DD`) or date-time
 * (`YYYY-MM-DD[T ]HH:MM[:SS[.fff]][Z|±HH:MM]`) against real Gregorian calendar
 * bounds, clock bounds (00..23, 00..59, 00..59), and real timezone offset bounds
 * (-12:00..+14:00, minutes 00..59).
 */
export function parseIsoDateOrDateTime(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  const match = ISO_DATE_PARTS_RE.exec(raw);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInGregorianMonth(year, month)) return null;

  const hasTime = match[4] !== undefined;
  if (!hasTime) {
    const iso = `${match[1]}-${match[2]}-${match[3]}T00:00:00Z`;
    return Number.isFinite(Date.parse(iso)) ? { raw, iso } : null;
  }

  const hour = Number(match[5]);
  const minute = Number(match[6]);
  const second = match[7] !== undefined ? Number(match[7]) : 0;
  if (hour < 0 || hour > 23) return null;
  if (minute < 0 || minute > 59) return null;
  if (second < 0 || second > 59) return null;

  let tzNormalized = 'Z';
  const tzFull = match[9];
  if (tzFull && tzFull !== 'Z') {
    const tzSign = match[10];
    const tzHour = Number(match[11]);
    const tzMinute = Number(match[12]);
    if (tzMinute < 0 || tzMinute > 59) return null;
    const totalOffsetMinutes = (tzSign === '-' ? -1 : 1) * (tzHour * 60 + tzMinute);
    if (totalOffsetMinutes < -12 * 60 || totalOffsetMinutes > 14 * 60) return null;
    tzNormalized = `${tzSign}${match[11]}:${match[12]}`;
  }

  const secPart = match[7] !== undefined ? match[7] : '00';
  const fracPart = match[8] !== undefined ? `.${match[8]}` : '';
  const iso = `${match[1]}-${match[2]}-${match[3]}T${match[5]}:${match[6]}:${secPart}${fracPart}${tzNormalized}`;

  if (!Number.isFinite(Date.parse(iso))) return null;
  return { raw, iso };
}

function sanitizeSqlComment(value, maxLen = 160) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates explicit manual-review audit metadata required when approving a record
 * that was NOT automatically author-verified.
 */
export function validateManualReview(review) {
  if (!review || typeof review !== 'object' || Array.isArray(review)) return null;
  const reviewer = sanitizeSqlComment(review.reviewer, 120);
  const reason = sanitizeSqlComment(review.reason, 500);
  if (reviewer.length < 2) return null;
  if (reason.length < 5) return null;

  const rawDate = typeof review.reviewed_at === 'string' ? review.reviewed_at.trim() : '';
  const parsedDate = parseIsoDateOrDateTime(rawDate);
  if (!parsedDate) return null;

  let reviewer_user_id = null;
  if (
    review.reviewer_user_id !== undefined &&
    review.reviewer_user_id !== null &&
    String(review.reviewer_user_id).trim() !== ''
  ) {
    const candidateUid = String(review.reviewer_user_id).trim();
    if (!UUID_REGEX.test(candidateUid)) return null;
    reviewer_user_id = candidateUid;
  }

  let source_url = null;
  if (
    review.source_url !== undefined &&
    review.source_url !== null &&
    String(review.source_url).trim() !== ''
  ) {
    const candidateUrl = String(review.source_url).trim();
    if (candidateUrl.length > 1000 || !HTTP_URL_REGEX.test(candidateUrl)) return null;
    source_url = candidateUrl;
  }

  return {
    reviewer,
    reviewer_user_id,
    reviewed_at: parsedDate.raw,
    reviewed_at_iso: parsedDate.iso,
    reason,
    source_url,
  };
}

/**
 * Builds an idempotent INSERT statement persisting a manual enrichment review
 * decision into the append-only `public.enrichment_manual_reviews` audit table.
 */
export function buildManualReviewAuditInsertSql({
  workId,
  phase,
  verification = null,
  review,
  fallbackSourceUrl = null,
}) {
  const resolvedSourceUrl =
    review.source_url ||
    (typeof fallbackSourceUrl === 'string' &&
    fallbackSourceUrl.length <= 1000 &&
    HTTP_URL_REGEX.test(fallbackSourceUrl)
      ? fallbackSourceUrl
      : null);

  return `INSERT INTO public.enrichment_manual_reviews (work_id, phase, verification, reviewer, reviewer_user_id, reviewed_at, reason, source_url) SELECT ${sqlLiteral(workId)}, ${sqlLiteral(phase)}, ${sqlLiteral(verification)}, ${sqlLiteral(review.reviewer)}, ${review.reviewer_user_id ? `${sqlLiteral(review.reviewer_user_id)}::uuid` : 'NULL'}, ${sqlLiteral(review.reviewed_at_iso)}::timestamptz, ${sqlLiteral(review.reason)}, ${sqlLiteral(resolvedSourceUrl)} WHERE EXISTS (SELECT 1 FROM public.works WHERE id = ${sqlLiteral(workId)}) ON CONFLICT DO NOTHING;`;
}

/**
 * Determines whether a Phase B enrichment record may emit SQL:
 *   - Must have approved === true and a valid UUID work_id.
 *   - Must EITHER be automatically author-verified (without needs_review)
 *     OR include complete, auditable manual_review metadata { reviewer, reviewed_at, reason }.
 */
export function evaluatePhaseBApproval(rec) {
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
 * Generates idempotent, transactional, fill-empty-only SQL for Phase B enrichment records.
 */
export function buildPhaseBSql(records) {
  const statements = [];
  let worksUpdates = 0;
  let editionsUpdates = 0;
  let externalRefsInserts = 0;
  let manualReviewAuditInserts = 0;
  let skippedUnverifiedCount = 0;
  let manualApprovedCount = 0;

  for (const rec of records) {
    const decision = evaluatePhaseBApproval(rec);
    if (!decision.eligible) {
      if (decision.mode === 'unverified') skippedUnverifiedCount += 1;
      continue;
    }

    const recordStatements = [];

    // 1. works: fill written_year only if NULL and within DB CHECK constraint (-1000..2200, <> 0)
    if (
      Number.isInteger(rec.written_year) &&
      rec.written_year !== 0 &&
      rec.written_year >= -1000 &&
      rec.written_year <= 2200
    ) {
      const calendar = rec.written_year_calendar === 'solar' ? 'solar' : 'gregorian';
      recordStatements.push(
        `UPDATE public.works SET written_year = COALESCE(written_year, ${rec.written_year}), written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN ${sqlLiteral(calendar)} ELSE written_year_calendar END WHERE id = ${sqlLiteral(rec.work_id)} AND written_year IS NULL;`
      );
      worksUpdates += 1;
    }

    // 2. farsi_editions: fill cast_total, duration_minutes, page_count only if NULL and owned by work_id
    const editionIds = Array.isArray(rec.edition_ids)
      ? rec.edition_ids.filter((id) => UUID_REGEX.test(id))
      : [];
    const editionSet = [];
    const editionWhere = [];

    if (Number.isInteger(rec.cast_total) && rec.cast_total >= 1 && rec.cast_total <= 60) {
      editionSet.push(`cast_total = COALESCE(cast_total, ${rec.cast_total})`);
      editionWhere.push('cast_total IS NULL');
    }
    if (Number.isInteger(rec.duration_minutes) && rec.duration_minutes >= 10 && rec.duration_minutes <= 480) {
      editionSet.push(`duration_minutes = COALESCE(duration_minutes, ${rec.duration_minutes})`);
      editionWhere.push('duration_minutes IS NULL');
    }
    if (Number.isInteger(rec.page_count) && rec.page_count >= 10 && rec.page_count <= 1500) {
      editionSet.push(`page_count = COALESCE(page_count, ${rec.page_count})`);
      editionWhere.push('page_count IS NULL');
    }

    if (editionSet.length > 0 && editionIds.length > 0) {
      for (const editionId of editionIds) {
        recordStatements.push(
          `UPDATE public.farsi_editions SET ${editionSet.join(', ')} WHERE id = ${sqlLiteral(editionId)} AND work_id = ${sqlLiteral(rec.work_id)} AND (${editionWhere.join(' OR ')});`
        );
        editionsUpdates += 1;
      }
    }

    // 3. external_references: Open Library / Wikipedia EN / Concord / DPS (guarded by work_id ownership)
    const refs = Array.isArray(rec.references) ? rec.references : [];
    for (const ref of refs) {
      if (!ref || !ref.url || !HTTP_URL_REGEX.test(ref.url)) continue;
      if (editionIds.length === 0) continue;
      const targetEditionId = editionIds[0];
      const refType = ref.ref_type || 'article';
      const title = ref.title || rec.title_en || rec.title_fa || 'Reference';
      recordStatements.push(
        `INSERT INTO public.external_references (farsi_edition_id, ref_type, title, url) SELECT ${sqlLiteral(targetEditionId)}, ${sqlLiteral(refType)}, ${sqlLiteral(title)}, ${sqlLiteral(ref.url)} WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = ${sqlLiteral(targetEditionId)} AND work_id = ${sqlLiteral(rec.work_id)}) AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = ${sqlLiteral(targetEditionId)} AND url = ${sqlLiteral(ref.url)});`
      );
      externalRefsInserts += 1;
    }

    if (recordStatements.length > 0) {
      if (decision.mode === 'manual_review' && decision.review) {
        manualApprovedCount += 1;
        manualReviewAuditInserts += 1;
        const fallbackSourceUrl =
          refs.find((r) => r && typeof r.url === 'string' && HTTP_URL_REGEX.test(r.url))?.url || null;
        statements.push(
          `-- MANUAL REVIEW: work_id=${rec.work_id} reviewer=${decision.review.reviewer} reviewed_at=${decision.review.reviewed_at} reason=${decision.review.reason}`
        );
        statements.push(
          buildManualReviewAuditInsertSql({
            workId: rec.work_id,
            phase: 'phase_b',
            verification: typeof rec.verification === 'string' ? rec.verification : null,
            review: decision.review,
            fallbackSourceUrl,
          })
        );
      }
      statements.push(...recordStatements);
    }
  }

  const sql = [
    '-- Phase B International Theatrical Metadata Backfill (fill-empty-only, idempotent)',
    'BEGIN;',
    ...statements,
    'COMMIT;',
    '',
  ].join('\n');

  return {
    sql,
    statementCount: worksUpdates + editionsUpdates + externalRefsInserts + manualReviewAuditInserts,
    worksUpdates,
    editionsUpdates,
    externalRefsInserts,
    manualReviewAuditInserts,
    skippedUnverifiedCount,
    manualApprovedCount,
  };
}
