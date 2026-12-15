/**
 * Pure ISO-2709 MARC21 parser, structured metadata extractor, and DramaOnline enrichment matcher.
 * Zero external dependencies — works directly with Node.js Buffer.
 */

const BOILERPLATE_SUBJECTS = new Set([
  'drama',
  'electronic books',
  'english drama',
  'canadian drama',
  'american drama',
  'plays',
  'theater',
  'theatre',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parse a binary ISO-2709 (.mrc) Buffer into an array of MARC field lists.
 * Each field is either `{ tag, val }` (control fields 001-009) or `{ tag, sub }` (data fields).
 */
export function parseMarcBuffer(buf) {
  const records = [];
  let pos = 0;

  while (pos < buf.length) {
    const end = buf.indexOf(0x1d, pos);
    if (end === -1) break;

    const rec = buf.subarray(pos, end + 1);
    pos = end + 1;
    if (rec.length < 24) continue;

    const baseAddr = parseInt(rec.subarray(12, 17).toString('ascii'), 10);
    if (Number.isNaN(baseAddr) || baseAddr < 25 || baseAddr > rec.length) continue;

    const dirBuf = rec.subarray(24, baseAddr - 1);
    const fields = [];

    for (let i = 0; i + 12 <= dirBuf.length; i += 12) {
      const tag = dirBuf.subarray(i, i + 3).toString('ascii');
      const len = parseInt(dirBuf.subarray(i + 3, i + 7).toString('ascii'), 10);
      const start = parseInt(dirBuf.subarray(i + 7, i + 12).toString('ascii'), 10);
      if (Number.isNaN(len) || Number.isNaN(start) || len <= 1) continue;

      const fieldStart = baseAddr + start;
      const fieldEnd = Math.min(rec.length, fieldStart + len - 1);
      if (fieldStart >= fieldEnd) continue;

      const raw = rec.subarray(fieldStart, fieldEnd);
      if (parseInt(tag, 10) < 10) {
        fields.push({ tag, val: raw.toString('utf8') });
      } else {
        const parts = raw.subarray(2).toString('utf8').split('\x1f').filter(Boolean);
        const sub = {};
        for (const part of parts) {
          const code = part[0];
          const text = part.slice(1);
          if (!sub[code]) sub[code] = [];
          sub[code].push(text);
        }
        fields.push({ tag, sub });
      }
    }

    if (fields.length > 0) {
      records.push(fields);
    }
  }

  return records;
}

export function cleanIsbd(str) {
  if (!str) return '';
  return str
    .replace(/\s*[:/;,]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeAuthorName(raw) {
  const cleaned = cleanIsbd(raw).replace(/\.$/, '').trim();
  if (!cleaned) return '';
  const commaIdx = cleaned.indexOf(',');
  if (commaIdx === -1) return cleaned;

  const last = cleaned.slice(0, commaIdx).trim();
  const rest = cleaned
    .slice(commaIdx + 1)
    .replace(/\d{4}-(\d{4})?/g, '')
    .replace(/,\s*$/, '')
    .trim();

  return rest ? `${rest} ${last}`.replace(/\s+/g, ' ').trim() : last;
}

/**
 * Extract normalized lowercase surname tokens from an author name for disambiguation.
 * Handles "William Shakespeare", "Shakespeare, William", and compound surnames like "García Lorca".
 */
export function extractAuthorSurnames(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const normalized = normalizeAuthorName(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];
  const tokens = normalized
    .split(/[\s-]+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return [];
  const surnames = new Set([tokens[tokens.length - 1]]);
  // Include penultimate token for compound surnames (e.g., Federico García Lorca -> garcia, lorca)
  if (tokens.length >= 3 && tokens[tokens.length - 2].length >= 4) {
    surnames.add(tokens[tokens.length - 2]);
  }
  return [...surnames];
}

/**
 * Check whether a MARC author name matches any of the work's known Latin playwright names/aliases.
 */
export function isAuthorSurnameMatch(marcAuthor, workLatinNames) {
  const marcSurnames = extractAuthorSurnames(marcAuthor);
  if (marcSurnames.length === 0) return false;

  const workSurnames = new Set();
  for (const name of workLatinNames || []) {
    for (const s of extractAuthorSurnames(name)) {
      workSurnames.add(s);
    }
  }
  if (workSurnames.size === 0) return false;

  return marcSurnames.some((s) => workSurnames.has(s));
}

export function normalizeEnglishTitle(str, { stripLeadingArticle = false } = {}) {
  if (!str) return '';
  let out = str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (stripLeadingArticle) {
    out = out.replace(/^(the|a|an)\s+/, '');
  }

  return out;
}

function extractYear(fields) {
  for (const fld of fields) {
    if ((fld.tag === '264' || fld.tag === '260') && fld.sub?.c) {
      for (const c of fld.sub.c) {
        const match = c.match(/\b(1[5-9]\d{2}|20\d{2})\b/);
        if (match) return parseInt(match[1], 10);
      }
    }
  }

  const f008 = fields.find((f) => f.tag === '008')?.val || '';
  if (f008.length >= 11) {
    const yearStr = f008.slice(7, 11);
    if (/^(1[5-9]\d{2}|20\d{2})$/.test(yearStr)) {
      return parseInt(yearStr, 10);
    }
  }

  return null;
}

/**
 * Parse concrete cast numbers (men, women, nonspecific, total) from free-text MARC notes/synopses.
 */
export function parseCastBreakdown(text) {
  const empty = {
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
  };
  if (!text || typeof text !== 'string') return empty;

  let cast_men = null;
  let cast_women = null;
  let cast_nonspecific = null;
  let cast_total = null;

  // 1. Paired compact notation like "3m, 2w", "2f/3m", "4M, 2F, 1 any"
  const compactMenWomen = text.match(/\b(\d{1,2})\s*m\s*[,/&+]\s*(\d{1,2})\s*[fw]\b/i);
  const compactWomenMen = text.match(/\b(\d{1,2})\s*[fw]\s*[,/&+]\s*(\d{1,2})\s*m\b/i);
  if (compactMenWomen) {
    cast_men = parseInt(compactMenWomen[1], 10);
    cast_women = parseInt(compactMenWomen[2], 10);
  } else if (compactWomenMen) {
    cast_women = parseInt(compactWomenMen[1], 10);
    cast_men = parseInt(compactWomenMen[2], 10);
  }

  // 2. Explicit word-based gender counts ("2 women and 1 man", "3 male, 2 female")
  if (cast_men === null) {
    const menMatch = text.match(/\b(\d{1,2})\s*(?:men|man|males?)\b/i);
    if (menMatch) cast_men = parseInt(menMatch[1], 10);
  }
  if (cast_women === null) {
    const womenMatch = text.match(/\b(\d{1,2})\s*(?:women|woman|females?)\b/i);
    if (womenMatch) cast_women = parseInt(womenMatch[1], 10);
  }

  const flexMatch = text.match(/\b(\d{1,2})\s*(?:any\s+gender|flexible|non-?specific|unspecified|either)\b/i);
  if (flexMatch) {
    cast_nonspecific = parseInt(flexMatch[1], 10);
  }

  // 3. Solo / monologue / two-hander keywords (when explicit counts weren't given)
  if (cast_men === null && cast_women === null && cast_nonspecific === null) {
    if (/\b(?:one-woman\s+(?:play|show)|solo\s+female|female\s+monologue)\b/i.test(text)) {
      cast_men = 0;
      cast_women = 1;
      cast_total = 1;
    } else if (/\b(?:one-man\s+(?:play|show)|solo\s+male|male\s+monologue)\b/i.test(text)) {
      cast_men = 1;
      cast_women = 0;
      cast_total = 1;
    } else if (/\b(?:monologue|one-person\s+(?:play|show)|solo\s+(?:play|show|performance))\b/i.test(text)) {
      cast_nonspecific = 1;
      cast_total = 1;
    } else if (/\b(?:two-hander|2-hander)\b/i.test(text)) {
      cast_nonspecific = 2;
      cast_total = 2;
    }
  }

  // 4. Explicit total count ("cast of 6", "for 5 actors")
  const explicitTotalMatch = text.match(
    /\b(?:cast\s+of\s+(\d{1,3})|for\s+(\d{1,3})\s+(?:actors|performers|players|characters|roles))\b/i
  );
  if (explicitTotalMatch) {
    const parsedTotal = parseInt(explicitTotalMatch[1] || explicitTotalMatch[2], 10);
    if (parsedTotal >= 1 && parsedTotal <= 150) {
      cast_total = parsedTotal;
    }
  }

  // Sanity guard & total derivation
  if (cast_men !== null && (cast_men < 0 || cast_men > 100)) cast_men = null;
  if (cast_women !== null && (cast_women < 0 || cast_women > 100)) cast_women = null;
  if (cast_nonspecific !== null && (cast_nonspecific < 0 || cast_nonspecific > 100)) {
    cast_nonspecific = null;
  }

  const hasBreakdown = cast_men !== null || cast_women !== null || cast_nonspecific !== null;
  if (hasBreakdown && cast_total === null) {
    const sum = (cast_men ?? 0) + (cast_women ?? 0) + (cast_nonspecific ?? 0);
    if (sum >= 1 && sum <= 150) {
      cast_total = sum;
    }
  }

  return { cast_men, cast_women, cast_nonspecific, cast_total };
}

/**
 * Parse concrete performance duration in integer minutes from MARC text.
 * Leaves vague terms ("one-act", "full-length") as null so numbers are never guessed.
 */
export function parseDurationMinutes(text) {
  if (!text || typeof text !== 'string') return null;

  // 1. Hours + minutes ("1 hour 30 minutes", "2 hrs 15 mins")
  const hmMatch = text.match(
    /\b(\d{1,2})\s*(?:hours?|hrs?)\s*(?:and\s*)?(\d{1,2})\s*(?:minutes?|mins?)\b/i
  );
  if (hmMatch) {
    const mins = parseInt(hmMatch[1], 10) * 60 + parseInt(hmMatch[2], 10);
    if (mins >= 5 && mins <= 600) return mins;
  }

  // 2. Decimal or integer hours ("1.5 hours", "2 hrs")
  const hMatch = text.match(/\b(\d(?:\.\d+)?)\s*(?:hours?|hrs?)\b/i);
  if (hMatch) {
    const mins = Math.round(parseFloat(hMatch[1]) * 60);
    if (mins >= 5 && mins <= 600) return mins;
  }

  // 3. Explicit minutes ("90 minutes", "75 mins")
  const mMatch = text.match(/\b(\d{1,3})\s*(?:minutes?|mins?)\b/i);
  if (mMatch) {
    const mins = parseInt(mMatch[1], 10);
    if (mins >= 5 && mins <= 600) return mins;
  }

  return null;
}

function extractHints(text) {
  if (!text) {
    return {
      cast_hint: null,
      duration_hint: null,
      parsed_cast: parseCastBreakdown(''),
      parsed_duration_minutes: null,
    };
  }

  const castMatch = text.match(
    /\b(\d+\s*(?:men|women|male|female|cast|actors|characters)[^.;]*|\d+\s*[mfw]\s*[,/&+]\s*\d+\s*[mfw]|monologue|one-(?:person|woman|man)(?:\s+play)?|two-hander|solo\s+play)\b/i
  );
  const durationMatch = text.match(
    /\b(\d+(?:\.\d+)?\s*(?:minutes?|mins?|hours?|hrs?)(?:\s*(?:and\s*)?\d+\s*(?:minutes?|mins?))?|one-act|two-act|three-act|full-length)\b/i
  );

  return {
    cast_hint: castMatch ? castMatch[0].trim() : null,
    duration_hint: durationMatch ? durationMatch[0].trim() : null,
    parsed_cast: parseCastBreakdown(text),
    parsed_duration_minutes: parseDurationMinutes(text),
  };
}

/**
 * Extract structured DramaOnline play metadata from parsed MARC fields.
 */
export function extractDramaOnlineRecord(fields, sourceFile = '') {
  const f245 = fields.find((f) => f.tag === '245');
  const title_en = cleanIsbd(f245?.sub?.a?.[0] || '');
  const subtitle_en = cleanIsbd(f245?.sub?.b?.[0] || '') || null;

  const f100 = fields.find((f) => f.tag === '100');
  const author_en = normalizeAuthorName(f100?.sub?.a?.[0] || '');

  const synopsisParts = fields
    .filter((f) => f.tag === '520' && f.sub?.a)
    .flatMap((f) => f.sub.a)
    .map((s) => s.trim())
    .filter(Boolean);
  const synopsis_en = synopsisParts.join('\n\n') || null;

  const notesParts = fields
    .filter((f) => (f.tag === '500' || f.tag === '518') && f.sub?.a)
    .flatMap((f) => f.sub.a)
    .map((s) => s.trim())
    .filter(Boolean);
  const notes_en = notesParts.length > 0 ? notesParts.join(' | ') : null;

  const subjectSet = new Set();
  for (const fld of fields) {
    if ((fld.tag === '650' || fld.tag === '651' || fld.tag === '655') && fld.sub?.a) {
      for (const rawSubj of fld.sub.a) {
        const cleaned = cleanIsbd(rawSubj).replace(/\.$/, '').trim();
        if (!cleaned) continue;
        if (BOILERPLATE_SUBJECTS.has(cleaned.toLowerCase())) continue;
        subjectSet.add(cleaned);
      }
    }
  }

  const doiField = fields.find((f) => f.tag === '856' && f.sub?.u?.[0]);
  const doi_url = doiField?.sub?.u?.[0]?.trim() || null;

  const original_year = extractYear(fields);
  const combinedText = [synopsis_en, notes_en].filter(Boolean).join(' ');
  const { cast_hint, duration_hint, parsed_cast, parsed_duration_minutes } =
    extractHints(combinedText);

  return {
    title_en,
    subtitle_en,
    author_en: author_en || null,
    original_year,
    synopsis_en,
    subjects_en: [...subjectSet],
    notes_en,
    doi_url,
    cast_hint,
    duration_hint,
    parsed_cast,
    parsed_duration_minutes,
    source_file: sourceFile,
  };
}

function scoreRecordRichness(rec) {
  let score = 0;
  if (rec.synopsis_en) score += 100 + Math.min(rec.synopsis_en.length, 500) / 50;
  if (rec.original_year) score += 10;
  if (rec.author_en) score += 10;
  if (rec.doi_url) score += 5;
  score += Math.min((rec.subjects_en || []).length, 10) * 2;
  if (rec.notes_en) score += 5;
  if (rec.parsed_cast?.cast_total) score += 5;
  if (rec.parsed_duration_minutes) score += 5;
  return score;
}

/**
 * Deduplicate regional DramaOnline copies (_ROW, _US-CA, _UK-EU, _ZA)
 * keeping the richest metadata record per normalized (title, author surname).
 */
export function deduplicateMarcRecords(records) {
  const byKey = new Map();

  for (const rec of records) {
    if (!rec.title_en) continue;
    const titleKey = normalizeEnglishTitle(rec.title_en);
    if (!titleKey) continue;

    const surnames = extractAuthorSurnames(rec.author_en || '');
    const surname = surnames[0] || '';
    const key = `${titleKey}::${surname}`;

    const existing = byKey.get(key);
    if (!existing || scoreRecordRichness(rec) > scoreRecordRichness(existing)) {
      byKey.set(key, rec);
    }
  }

  return [...byKey.values()];
}

function pushToIndex(map, key, rec) {
  if (!key) return;
  const list = map.get(key);
  if (list) {
    list.push(rec);
  } else {
    map.set(key, [rec]);
  }
}

/**
 * Select the best matching MARC candidate for a work, verifying author surnames to block
 * homonym title false positives (e.g. two different playwrights who wrote a play of the same title).
 */
function selectCandidateForWork(candidates, workLatinNames) {
  if (!candidates || candidates.length === 0) return null;

  const hasWorkLatin = Array.isArray(workLatinNames) && workLatinNames.some((n) => Boolean(n && n.trim()));

  // 1. Prefer an explicit author-surname match whenever work has Latin author metadata
  if (hasWorkLatin) {
    const verified = candidates.find(
      (rec) => rec.author_en && isAuthorSurnameMatch(rec.author_en, workLatinNames)
    );
    if (verified) {
      return { marc: verified, author_verified: true };
    }

    // If all candidates have a conflicting author_en, reject homonym false positive!
    const unattributed = candidates.find((rec) => !rec.author_en);
    if (!unattributed) {
      return null;
    }
    return { marc: unattributed, author_verified: false };
  }

  // 2. Work has no Latin playwright names yet — allow match for manual editorial review
  return { marc: candidates[0], author_verified: false };
}

/**
 * Match deduplicated DramaOnline MARC records strictly against EXISTING works in Supabase.
 * Never proposes inserting new works — only lists empty enrichable fields on existing editions.
 */
export function matchMarcToWorks(marcRecords, worksWithEditions) {
  const exactIndex = new Map();
  const articleIndex = new Map();

  for (const rec of marcRecords) {
    const exactKey = normalizeEnglishTitle(rec.title_en, { stripLeadingArticle: false });
    const articleKey = normalizeEnglishTitle(rec.title_en, { stripLeadingArticle: true });

    pushToIndex(exactIndex, exactKey, rec);
    pushToIndex(articleIndex, articleKey, rec);
  }

  const matches = [];

  for (const work of worksWithEditions) {
    const candidateTitles = [work.title_en, work.original_title]
      .map((t) => (typeof t === 'string' ? t.trim() : ''))
      .filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
    if (candidateTitles.length === 0) continue;

    const workLatinNames = [
      ...(Array.isArray(work.playwright_latin) ? work.playwright_latin : []),
      ...(Array.isArray(work.playwright_aliases) ? work.playwright_aliases : []),
    ];

    let marc = null;
    let author_verified = false;
    let match_confidence = 'exact';
    let matchedTitle = candidateTitles[0];

    for (const candidate of candidateTitles) {
      const exactKey = normalizeEnglishTitle(candidate, { stripLeadingArticle: false });
      const articleKey = normalizeEnglishTitle(candidate, { stripLeadingArticle: true });

      if (exactKey && exactIndex.has(exactKey)) {
        const picked = selectCandidateForWork(exactIndex.get(exactKey), workLatinNames);
        if (picked) {
          marc = picked.marc;
          author_verified = picked.author_verified;
          match_confidence = 'exact';
          matchedTitle = candidate;
          break;
        }
      }

      if (!marc && articleKey && articleIndex.has(articleKey)) {
        const picked = selectCandidateForWork(articleIndex.get(articleKey), workLatinNames);
        if (picked) {
          marc = picked.marc;
          author_verified = picked.author_verified;
          match_confidence = 'article_normalized';
          matchedTitle = candidate;
        }
      }
    }

    if (!marc) continue;

    const parsedCast =
      marc.parsed_cast ||
      parseCastBreakdown([marc.synopsis_en, marc.notes_en, marc.cast_hint].filter(Boolean).join(' '));
    const parsedDuration =
      marc.parsed_duration_minutes ??
      parseDurationMinutes([marc.synopsis_en, marc.notes_en, marc.duration_hint].filter(Boolean).join(' '));

    const editions = Array.isArray(work.farsi_editions) ? work.farsi_editions : [];
    for (const ed of editions) {
      const missing_fields = [];
      if ((!ed.synopsis || !ed.synopsis.trim()) && marc.synopsis_en) {
        missing_fields.push('synopsis');
      }
      if (!ed.original_year && marc.original_year) {
        missing_fields.push('original_year');
      }
      if (!ed.duration_minutes && (parsedDuration || marc.duration_hint)) {
        missing_fields.push('duration_minutes');
      }

      const canFillCast =
        ed.cast_men == null &&
        ed.cast_women == null &&
        ed.cast_nonspecific == null &&
        ed.cast_total == null;
      const enrichCastMen =
        canFillCast && ed.cast_men == null && parsedCast.cast_men != null
          ? parsedCast.cast_men
          : null;
      const enrichCastWomen =
        canFillCast && ed.cast_women == null && parsedCast.cast_women != null
          ? parsedCast.cast_women
          : null;
      const enrichCastNonspecific =
        canFillCast && ed.cast_nonspecific == null && parsedCast.cast_nonspecific != null
          ? parsedCast.cast_nonspecific
          : null;
      const enrichCastTotal =
        canFillCast && ed.cast_total == null && parsedCast.cast_total != null
          ? parsedCast.cast_total
          : null;

      if (enrichCastMen != null) missing_fields.push('cast_men');
      if (enrichCastWomen != null) missing_fields.push('cast_women');
      if (enrichCastNonspecific != null) missing_fields.push('cast_nonspecific');
      if (enrichCastTotal != null) missing_fields.push('cast_total');

      if (
        missing_fields.length === 0 &&
        (marc.subjects_en || []).length === 0 &&
        !marc.doi_url
      ) {
        continue;
      }

      matches.push({
        approved: match_confidence === 'exact' && author_verified,
        author_verified,
        match_confidence,
        work_id: work.id,
        edition_id: ed.id,
        title_fa: ed.title_fa,
        playwright_fa: work.playwright_fa || [],
        playwright_latin: work.playwright_latin || [],
        db_original_title: work.original_title || null,
        db_title_en: work.title_en || null,
        matched_via_title: matchedTitle,
        missing_fields,
        marc: {
          title_en: marc.title_en,
          author_en: marc.author_en,
          original_year: marc.original_year,
          synopsis_en: marc.synopsis_en,
          subjects_en: marc.subjects_en || [],
          notes_en: marc.notes_en,
          doi_url: marc.doi_url,
          cast_hint: marc.cast_hint || null,
          duration_hint: marc.duration_hint || null,
          source_file: marc.source_file,
        },
        enrichment: {
          original_year: !ed.original_year && marc.original_year ? marc.original_year : null,
          synopsis_fa: '',
          duration_minutes: !ed.duration_minutes && parsedDuration ? parsedDuration : null,
          cast_men: enrichCastMen,
          cast_women: enrichCastWomen,
          cast_nonspecific: enrichCastNonspecific,
          cast_total: enrichCastTotal,
          suggested_tags_fa: [],
          dramaonline_url: marc.doi_url,
        },
      });
    }
  }

  return matches;
}

function sqlLiteral(str) {
  return `'${String(str).replace(/'/g, "''")}'`;
}

/**
 * Generate an auditable, idempotent, strictly non-destructive PostgreSQL migration
 * from approved workbook matches. Never inserts works/editions and never overwrites filled columns.
 */
export function buildEnrichmentSql(approvedItems, { includeDoi = false } = {}) {
  const lines = [
    '-- Auto-generated non-destructive MARC metadata enrichment migration.',
    '-- Strictly updates existing farsi_editions rows where target columns are NULL/blank.',
    'BEGIN;',
    '',
  ];

  let statementCount = 0;

  for (const item of approvedItems || []) {
    if (!item || item.approved !== true) continue;
    if (!item.edition_id || !UUID_REGEX.test(item.edition_id)) continue;

    const e = item.enrichment || {};
    const assignments = [];

    if (typeof e.synopsis_fa === 'string' && e.synopsis_fa.trim()) {
      assignments.push(
        `synopsis = CASE WHEN NULLIF(BTRIM(synopsis), '') IS NULL THEN ${sqlLiteral(e.synopsis_fa.trim())} ELSE synopsis END`
      );
    }
    if (
      Number.isInteger(e.original_year) &&
      e.original_year >= -1000 &&
      e.original_year <= 2200 &&
      e.original_year !== 0
    ) {
      assignments.push(`original_year = COALESCE(original_year, ${e.original_year})`);
    }
    if (Number.isInteger(e.duration_minutes) && e.duration_minutes > 0) {
      assignments.push(`duration_minutes = COALESCE(duration_minutes, ${e.duration_minutes})`);
    }
    const castNullGuard =
      'cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL AND cast_total IS NULL';
    if (Number.isInteger(e.cast_men) && e.cast_men >= 0) {
      assignments.push(
        `cast_men = CASE WHEN ${castNullGuard} THEN ${e.cast_men} ELSE cast_men END`
      );
    }
    if (Number.isInteger(e.cast_women) && e.cast_women >= 0) {
      assignments.push(
        `cast_women = CASE WHEN ${castNullGuard} THEN ${e.cast_women} ELSE cast_women END`
      );
    }
    if (Number.isInteger(e.cast_nonspecific) && e.cast_nonspecific >= 0) {
      assignments.push(
        `cast_nonspecific = CASE WHEN ${castNullGuard} THEN ${e.cast_nonspecific} ELSE cast_nonspecific END`
      );
    }
    if (Number.isInteger(e.cast_total) && e.cast_total > 0) {
      assignments.push(
        `cast_total = CASE WHEN ${castNullGuard} THEN ${e.cast_total} ELSE cast_total END`
      );
    }

    if (assignments.length > 0) {
      const safeComment = String(item.title_fa || item.edition_id).replace(/[\r\n]+/g, ' ');
      lines.push(`-- ${safeComment}`);
      lines.push(`UPDATE public.farsi_editions`);
      lines.push(`SET ${assignments.join(',\n    ')}`);
      lines.push(`WHERE id = ${sqlLiteral(item.edition_id)};`);
      lines.push('');
      statementCount++;
    }

    if (includeDoi && typeof e.dramaonline_url === 'string' && /^https?:\/\//.test(e.dramaonline_url)) {
      const urlLit = sqlLiteral(e.dramaonline_url.trim());
      const edLit = sqlLiteral(item.edition_id);
      lines.push(`INSERT INTO public.external_references (farsi_edition_id, url, ref_type)`);
      lines.push(`SELECT ${edLit}, ${urlLit}, 'other'`);
      lines.push(
        `WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = ${edLit})`
      );
      lines.push(
        `  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = ${edLit} AND url = ${urlLit});`
      );
      lines.push('');
      statementCount++;
    }
  }

  lines.push('COMMIT;');
  lines.push('');

  return { sql: lines.join('\n'), statementCount };
}
