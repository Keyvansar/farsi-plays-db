/**
 * Pure ISO-2709 MARC21 parser and DramaOnline enrichment matcher.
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

function extractHints(text) {
  if (!text) return { cast_hint: null, duration_hint: null };

  const castMatch = text.match(
    /\b(\d+\s*(?:men|women|male|female|cast|actors|characters)[^.;]*|monologue|one-person(?:\s+play)?|two-hander|solo\s+play)\b/i
  );
  const durationMatch = text.match(
    /\b(\d+\s*(?:minutes?|mins?|hours?)|one-act|two-act|three-act|full-length)\b/i
  );

  return {
    cast_hint: castMatch ? castMatch[0].trim() : null,
    duration_hint: durationMatch ? durationMatch[0].trim() : null,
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
  const { cast_hint, duration_hint } = extractHints(combinedText);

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
    source_file: sourceFile,
  };
}

function scoreRecordRichness(rec) {
  let score = 0;
  if (rec.synopsis_en) score += 100 + Math.min(rec.synopsis_en.length, 500) / 50;
  if (rec.original_year) score += 10;
  if (rec.author_en) score += 10;
  if (rec.doi_url) score += 5;
  score += Math.min(rec.subjects_en.length, 10) * 2;
  if (rec.notes_en) score += 5;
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

    const authorParts = (rec.author_en || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
    const surname = authorParts.length > 0 ? authorParts[authorParts.length - 1] : '';
    const key = `${titleKey}::${surname}`;

    const existing = byKey.get(key);
    if (!existing || scoreRecordRichness(rec) > scoreRecordRichness(existing)) {
      byKey.set(key, rec);
    }
  }

  return [...byKey.values()];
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

    if (exactKey && !exactIndex.has(exactKey)) exactIndex.set(exactKey, rec);
    if (articleKey && !articleIndex.has(articleKey)) articleIndex.set(articleKey, rec);
  }

  const matches = [];

  for (const work of worksWithEditions) {
    const candidateTitles = [work.title_en, work.original_title]
      .map((t) => (typeof t === 'string' ? t.trim() : ''))
      .filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
    if (candidateTitles.length === 0) continue;

    let marc = null;
    let match_confidence = 'exact';
    let matchedTitle = candidateTitles[0];

    for (const candidate of candidateTitles) {
      const exactKey = normalizeEnglishTitle(candidate, { stripLeadingArticle: false });
      const articleKey = normalizeEnglishTitle(candidate, { stripLeadingArticle: true });

      if (exactKey && exactIndex.has(exactKey)) {
        marc = exactIndex.get(exactKey);
        match_confidence = 'exact';
        matchedTitle = candidate;
        break;
      }
      if (!marc && articleKey && articleIndex.has(articleKey)) {
        marc = articleIndex.get(articleKey);
        match_confidence = 'article_normalized';
        matchedTitle = candidate;
      }
    }

    if (!marc) continue;

    const editions = Array.isArray(work.farsi_editions) ? work.farsi_editions : [];
    for (const ed of editions) {
      const missing_fields = [];
      if ((!ed.synopsis || !ed.synopsis.trim()) && marc.synopsis_en) {
        missing_fields.push('synopsis');
      }
      if (!ed.original_year && marc.original_year) {
        missing_fields.push('original_year');
      }
      if (!ed.duration_minutes && marc.duration_hint) {
        missing_fields.push('duration_minutes');
      }

      // Skip editions that already have all enrichable fields filled unless subjects/DOI exist
      if (missing_fields.length === 0 && marc.subjects_en.length === 0 && !marc.doi_url) {
        continue;
      }

      matches.push({
        approved: match_confidence === 'exact',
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
          subjects_en: marc.subjects_en,
          notes_en: marc.notes_en,
          doi_url: marc.doi_url,
          cast_hint: marc.cast_hint,
          duration_hint: marc.duration_hint,
          source_file: marc.source_file,
        },
        enrichment: {
          original_year: !ed.original_year && marc.original_year ? marc.original_year : null,
          synopsis_fa: '',
          duration_minutes: null,
          suggested_tags_fa: [],
          dramaonline_url: marc.doi_url,
        },
      });
    }
  }

  return matches;
}
