/**
 * Pure Wikidata + Wikipedia parser, validator, matcher, and idempotent SQL generator
 * for Phase 1 bulk enrichment of farsi-plays-db.
 * Zero external dependencies — works directly in Node.js ESM and Vitest.
 */

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

const DRAMA_OCCUPATION_QIDS = new Set([
  'Q214917', // playwright
  'Q36180', // writer
  'Q487596', // dramaturge
  'Q49757', // poet
  'Q333634', // translator
  'Q3387717', // theatrical director
  'Q2526255', // film director
  'Q6625963', // novelist
  'Q482980', // author
  'Q28389', // screenwriter
  'Q33999', // actor
  'Q10800557', // film actor
  'Q2259451', // stage actor
  'Q4263842', // literary critic
  'Q15980158', // non-fiction writer
  'Q1930187', // journalist
  'Q11774202', // essayist
  'Q12859263', // orator
  'Q12144794', // prose writer
]);

const DRAMA_DESCRIPTION_KEYWORDS = [
  'playwright',
  'dramatist',
  'dramaturge',
  'writer',
  'author',
  'poet',
  'translator',
  'director',
  'novelist',
  'screenwriter',
  'actor',
  'critic',
  'essayist',
  'نمایشنامه‌نویس',
  'نمایشنامه نویس',
  'نویسنده',
  'مترجم',
  'کارگردان',
  'شاعر',
  'درام‌نویس',
  'ادبی',
  'بازیگر',
];

const WORK_ACCEPTED_INSTANCE_QIDS = new Set([
  'Q25379', // play
  'Q7725634', // literary work
  'Q1344', // opera
  'Q40831', // comedy
  'Q80930', // tragedy
  'Q571', // book
  'Q2188189', // musical work
  'Q116476516', // dramatic work
  'Q11895495', // radio drama
  'Q1318295', // dramatic fiction
  'Q47461344', // written work
  'Q131539', // tragicomedy
  'Q193979', // farce
  'Q27968055', // one-act play
  'Q3331189', // version, edition or translation
  'Q49084', // short story
]);

const WORK_REJECTED_INSTANCE_QIDS = new Set([
  'Q5', // human
  'Q4167410', // Wikimedia disambiguation page
  'Q4167836', // Wikimedia category
  'Q11266439', // Wikimedia template
  'Q13406463', // Wikimedia list article
  'Q515', // city
  'Q482994', // album
  'Q5398426', // television series
  'Q7889', // video game
]);

const FILM_ONLY_QIDS = new Set([
  'Q11424', // film
  'Q24856', // film series
  'Q202866', // animated film
  'Q506240', // television film
]);

const IRAN_NATIONALITY_QIDS = new Set([
  'Q794', // Iran
  'Q207991', // Pahlavi Iran
  'Q389688', // Qajar Iran / Persia
]);

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(value) {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function normalizeFarsiKey(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/\u200c/g, ' ')
    .replace(/[يیى]/g, 'ی')
    .replace(/[كک]/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[\u064b-\u065f\u0670]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function sqlLiteral(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 'NULL';
    return `'${trimmed.replace(/'/g, "''")}'`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

/**
 * Parse a Wikidata ISO-like time string (e.g. "+1828-03-20T00:00:00Z" or "-0441-01-01T00:00:00Z").
 * Never returns 0 (no year 0 in historical chronology).
 */
export function extractYearFromWikidataTime(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^([+-]?)(\d{1,6})(?:-|$)/);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const absYear = parseInt(match[2], 10);
  if (!Number.isFinite(absYear) || absYear === 0) return null;
  const year = sign * absYear;
  if (year < -1500 || year > 2100) return null;
  return year;
}

/**
 * Approximate Solar Hijri year from a post-1800 Gregorian year, formatted with Persian digits.
 */
export function gregorianToSolarYear(gy) {
  if (!Number.isInteger(gy)) return null;
  if (gy <= 0) {
    return `${toPersianDigits(Math.abs(gy))} ق.م.`;
  }
  if (gy < 622) return toPersianDigits(gy);
  return toPersianDigits(gy - 621);
}

function formatPersonYear(gy, isIranian) {
  if (!Number.isInteger(gy) || gy === 0) return null;
  if (gy < 0) {
    return `${toPersianDigits(Math.abs(gy))} ق.م.`;
  }
  if (isIranian && gy >= 1800) {
    return gregorianToSolarYear(gy);
  }
  return String(gy);
}

export function getClaimEntityIds(entity, propId) {
  const claims = entity?.claims?.[propId];
  if (!Array.isArray(claims)) return [];
  const ids = [];
  for (const claim of claims) {
    const qid = claim?.mainsnak?.datavalue?.value?.id;
    if (typeof qid === 'string' && /^Q\d+$/.test(qid)) {
      ids.push(qid);
    }
  }
  return ids;
}

export function getClaimTimes(entity, propId) {
  const claims = entity?.claims?.[propId];
  if (!Array.isArray(claims)) return [];
  const years = [];
  for (const claim of claims) {
    const timeVal = claim?.mainsnak?.datavalue?.value?.time;
    const yr = extractYearFromWikidataTime(timeVal);
    if (yr !== null) {
      years.push(yr);
    }
  }
  return years;
}

export function getClaimStrings(entity, propId) {
  const claims = entity?.claims?.[propId];
  if (!Array.isArray(claims)) return [];
  const out = [];
  for (const claim of claims) {
    const val = claim?.mainsnak?.datavalue?.value;
    if (typeof val === 'string' && val.trim()) {
      out.push(val.trim());
    } else if (val && typeof val === 'object' && typeof val.text === 'string' && val.text.trim()) {
      out.push(val.text.trim());
    }
  }
  return out;
}

export function isValidHumanDramaPerson(entity) {
  if (!entity || typeof entity !== 'object') return false;
  const instances = getClaimEntityIds(entity, 'P31');
  if (!instances.includes('Q5')) return false;

  const occupations = getClaimEntityIds(entity, 'P106');
  if (occupations.some((qid) => DRAMA_OCCUPATION_QIDS.has(qid))) {
    return true;
  }

  const descEn = String(entity?.descriptions?.en?.value || '').toLowerCase();
  const descFa = normalizeFarsiKey(entity?.descriptions?.fa?.value || '');
  return DRAMA_DESCRIPTION_KEYWORDS.some(
    (kw) => descEn.includes(kw) || (descFa && descFa.includes(normalizeFarsiKey(kw)))
  );
}

export function personEntityMatchesTarget(entity, personName, latinName) {
  const faCandidates = new Set();
  if (entity?.labels?.fa?.value) faCandidates.add(normalizeFarsiKey(entity.labels.fa.value));
  for (const a of entity?.aliases?.fa || []) {
    if (a?.value) faCandidates.add(normalizeFarsiKey(a.value));
  }

  const targetFaNorm = normalizeFarsiKey(personName);
  const faTokens = targetFaNorm.split(/\s+/).filter((t) => t.length >= 2);
  const firstFaToken = faTokens[0] || '';
  const lastFaToken = faTokens[faTokens.length - 1] || '';

  for (const cand of faCandidates) {
    if (!cand) continue;
    if (cand === targetFaNorm) return true;
    const candTokens = new Set(cand.split(/\s+/).filter(Boolean));
    if (faTokens.length >= 2) {
      if (candTokens.has(firstFaToken) && candTokens.has(lastFaToken)) return true;
    } else if (faTokens.length === 1) {
      if (candTokens.has(firstFaToken)) return true;
    }
  }

  if (latinName) {
    const normalizeLat = (s) =>
      String(s)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z\s'-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const targetLat = normalizeLat(latinName);
    const latTokens = targetLat.split(/[\s-]+/).filter((t) => t.length >= 2);
    const firstLatToken = latTokens[0] || '';
    const lastLatToken = latTokens[latTokens.length - 1] || '';

    const matchLatCandidate = (val) => {
      if (!val) return false;
      if (val === targetLat) return true;
      const candTokens = new Set(val.split(/[\s-]+/).filter(Boolean));
      if (latTokens.length >= 2) {
        return candTokens.has(firstLatToken) && candTokens.has(lastLatToken);
      }
      if (latTokens.length === 1) {
        return candTokens.has(firstLatToken);
      }
      return false;
    };

    const enLabel = normalizeLat(entity?.labels?.en?.value || '');
    if (matchLatCandidate(enLabel)) return true;

    for (const aliasList of Object.values(entity?.aliases || {})) {
      for (const a of aliasList || []) {
        if (matchLatCandidate(normalizeLat(a?.value || ''))) return true;
      }
    }
  }

  return false;
}

function buildWikipediaUrl(sitelink, lang) {
  const title = sitelink?.title;
  if (!title || typeof title !== 'string') return null;
  const slug = title.trim().replace(/\s+/g, '_');
  return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(slug)}`;
}

function cleanBioExtract(extract, maxChars = 320) {
  if (!extract || typeof extract !== 'string') return null;
  const normalized = extract.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;
  if (normalized.length <= maxChars) return normalized;

  // Prefer breaking cleanly at a Persian/standard sentence boundary within maxChars
  const candidate = normalized.slice(0, maxChars + 1);
  const sentenceEnd = Math.max(
    candidate.lastIndexOf('۔'),
    candidate.lastIndexOf('.'),
    candidate.lastIndexOf('؛')
  );
  if (sentenceEnd >= Math.floor(maxChars * 0.45)) {
    return candidate.slice(0, sentenceEnd + 1).trim();
  }
  const lastSpace = candidate.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxChars * 0.5) ? candidate.slice(0, lastSpace) : candidate.slice(0, maxChars);
  return `${cut.trim()}…`;
}

export function parseWikidataPerson(
  entity,
  { personName, role, existingLatinName = null, countryLabelsFa = {}, faSummary = null } = {}
) {
  const countryQids = getClaimEntityIds(entity, 'P27');
  const isIranian =
    countryQids.some((q) => IRAN_NATIONALITY_QIDS.has(q)) ||
    normalizeFarsiKey(countryLabelsFa?.[countryQids[0]] || '').includes('ایران');

  const birthYears = getClaimTimes(entity, 'P569');
  const deathYears = getClaimTimes(entity, 'P570');
  const birthYear = birthYears.length > 0 ? formatPersonYear(birthYears[0], isIranian) : null;
  const deathYear = deathYears.length > 0 ? formatPersonYear(deathYears[0], isIranian) : null;

  const nationalities = countryQids
    .map((qid) => countryLabelsFa[qid])
    .filter((label) => typeof label === 'string' && label.trim());
  const nationality = nationalities.length > 0 ? [...new Set(nationalities)].join('، ') : null;

  const latinLabel =
    entity?.labels?.en?.value?.trim() ||
    entity?.labels?.fr?.value?.trim() ||
    entity?.labels?.de?.value?.trim() ||
    (typeof existingLatinName === 'string' && existingLatinName.trim() ? existingLatinName.trim() : null);

  const faUrl = buildWikipediaUrl(entity?.sitelinks?.fawiki, 'fa');
  const enUrl = buildWikipediaUrl(entity?.sitelinks?.enwiki, 'en');
  const wikipediaUrl = faUrl || enUrl || null;

  const rawWebsites = getClaimStrings(entity, 'P856');
  const websiteUrl = rawWebsites.find((u) => HTTP_URL_REGEX.test(u)) || null;

  const bio = cleanBioExtract(faSummary?.extract || '');

  return {
    person_name: personName,
    role,
    wikidata_id: entity.id,
    latin_name: latinLabel || null,
    birth_year: birthYear,
    death_year: deathYear,
    nationality,
    wikipedia_url: wikipediaUrl,
    website_url: websiteUrl,
    bio,
  };
}

function extractNameSurnames(raw, isLatin) {
  if (!raw || typeof raw !== 'string') return [];
  if (isLatin) {
    const cleaned = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const tokens = cleaned.split(/[\s-]+/).filter((t) => t.length >= 2);
    if (tokens.length === 0) return [];
    const out = [tokens[tokens.length - 1]];
    if (tokens.length >= 2) out.push(tokens[tokens.length - 2]);
    return out;
  }

  const cleanedFa = normalizeFarsiKey(raw);
  const tokens = cleanedFa.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];
  return [tokens[tokens.length - 1]];
}

export function isValidPlayWork(entity, { playwrightLatin = [], playwrightFa = [], authorLabels = [] } = {}) {
  if (!entity || typeof entity !== 'object') {
    return { valid: false, author_verified: false };
  }

  const instances = getClaimEntityIds(entity, 'P31');
  if (instances.some((q) => WORK_REJECTED_INSTANCE_QIDS.has(q))) {
    return { valid: false, author_verified: false };
  }

  const hasAcceptedInstance = instances.some((q) => WORK_ACCEPTED_INSTANCE_QIDS.has(q));
  const hasOnlyFilmInstance =
    instances.length > 0 && instances.every((q) => FILM_ONLY_QIDS.has(q));

  if (hasOnlyFilmInstance) {
    return { valid: false, author_verified: false };
  }

  const descEn = String(entity?.descriptions?.en?.value || '').toLowerCase();
  const descFa = normalizeFarsiKey(entity?.descriptions?.fa?.value || '');
  const descMentionsDrama =
    /\b(play|tragedy|comedy|drama|theatrical work|stage play|libretto)\b/.test(descEn) ||
    descFa.includes('نمایشنامه') ||
    descFa.includes('تراژدی') ||
    descFa.includes('کمدی');

  if (!hasAcceptedInstance && !descMentionsDrama) {
    return { valid: false, author_verified: false };
  }

  const normalizeLatName = (raw) =>
    String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const authorMatches = (candidate, target, isLatin) => {
    const cClean = isLatin ? normalizeLatName(candidate) : normalizeFarsiKey(candidate);
    const tClean = isLatin ? normalizeLatName(target) : normalizeFarsiKey(target);
    if (!cClean || !tClean) return false;
    if (cClean === tClean) return true;

    const splitPattern = isLatin ? /[\s-]+/ : /\s+/;
    const cTokens = cClean.split(splitPattern).filter((t) => t.length >= 1);
    const tTokens = tClean.split(splitPattern).filter((t) => t.length >= 1);
    if (cTokens.length === 0 || tTokens.length === 0) return false;

    if (tTokens.length === 1 && cTokens.length === 1) {
      return cTokens[0] === tTokens[0];
    }

    const cLast = cTokens[cTokens.length - 1];
    const tLast = tTokens[tTokens.length - 1];
    if (cLast.length >= 2 && cLast === tLast) {
      // Multi-word names require first-name match or matching first initial to prevent common-surname collisions
      if (tTokens.length >= 2 && cTokens.length >= 2) {
        return cTokens[0] === tTokens[0] || cTokens[0][0] === tTokens[0][0];
      }
      return true;
    }

    // Also allow hyphenated/two-token surname extraction fallback only when first initial matches
    const cSurnames = extractNameSurnames(candidate, isLatin);
    const tSurnames = extractNameSurnames(target, isLatin);
    if (tTokens.length >= 2 && cTokens.length >= 2 && cTokens[0][0] === tTokens[0][0]) {
      return cSurnames.some((s) => tSurnames.includes(s));
    }
    return false;
  };

  let authorVerified = false;
  if (Array.isArray(authorLabels) && authorLabels.length > 0) {
    for (const labelObj of authorLabels) {
      const enVal = typeof labelObj === 'string' ? labelObj : labelObj?.en || '';
      const faVal = typeof labelObj === 'string' ? '' : labelObj?.fa || '';
      if (
        (enVal && (playwrightLatin || []).some((t) => authorMatches(enVal, t, true))) ||
        (faVal && (playwrightFa || []).some((t) => authorMatches(faVal, t, false)))
      ) {
        authorVerified = true;
        break;
      }
    }
  }

  return {
    valid: true,
    author_verified: authorVerified,
  };
}

export function parseWikidataWork(entity, { work, authorVerified = false } = {}) {
  const sourceLang = (work?.source_language || '').trim().toLowerCase();
  const titlesFromP1476 = getClaimStrings(entity, 'P1476');
  const labelInSourceLang = sourceLang ? entity?.labels?.[sourceLang]?.value?.trim() : null;
  const labelEn = entity?.labels?.en?.value?.trim() || null;

  const originalTitle =
    titlesFromP1476[0] ||
    labelInSourceLang ||
    (sourceLang === 'en' ? labelEn : null) ||
    null;

  const inceptionYears = getClaimTimes(entity, 'P571');
  const premiereYears = getClaimTimes(entity, 'P1191');
  const pubYears = getClaimTimes(entity, 'P577');
  const candidateYears = [...inceptionYears, ...premiereYears, ...pubYears].filter(
    (yr) => Number.isInteger(yr) && yr !== 0 && yr >= -1000 && yr <= 2100
  );
  const earliestGreg = candidateYears.length > 0 ? Math.min(...candidateYears) : null;

  let writtenYear = null;
  let writtenYearCalendar = null;
  if (earliestGreg !== null) {
    if (sourceLang === 'fa' && earliestGreg >= 1800) {
      writtenYear = earliestGreg - 621;
      writtenYearCalendar = 'solar';
    } else {
      writtenYear = earliestGreg;
      writtenYearCalendar = 'gregorian';
    }
  }

  return {
    wikidata_id: entity.id,
    author_verified: Boolean(authorVerified),
    original_title: originalTitle,
    title_en: labelEn,
    written_year: writtenYear,
    written_year_calendar: writtenYearCalendar,
    wikipedia_url_fa: buildWikipediaUrl(entity?.sitelinks?.fawiki, 'fa'),
    wikipedia_url_en: buildWikipediaUrl(entity?.sitelinks?.enwiki, 'en'),
  };
}

/**
 * Emit transactional idempotent PostgreSQL UPSERT statements for approved person_profiles.
 * Strictly preserves any already-filled columns via COALESCE(NULLIF(BTRIM(...), ''), EXCLUDED....).
 */
export function buildPeopleEnrichmentSql(approvedPeople) {
  const lines = [
    '-- Auto-generated non-destructive Wikidata/Wikipedia person_profiles enrichment.',
    '-- Strictly inserts new profiles or fills only NULL/blank fields on existing rows.',
    'BEGIN;',
    '',
  ];

  let statementCount = 0;

  for (const item of approvedPeople || []) {
    if (!item || item.approved !== true) continue;
    const role = item.role;
    if (role !== 'playwright' && role !== 'translator' && role !== 'director') continue;
    if (typeof item.person_name !== 'string' || !item.person_name.trim()) continue;

    const e = item.enrichment || {};
    const bioVal = typeof e.bio === 'string' && e.bio.trim() ? e.bio.trim() : null;
    const birthVal = typeof e.birth_year === 'string' && e.birth_year.trim() ? e.birth_year.trim() : null;
    const deathVal = typeof e.death_year === 'string' && e.death_year.trim() ? e.death_year.trim() : null;
    const natVal = typeof e.nationality === 'string' && e.nationality.trim() ? e.nationality.trim() : null;
    const latinVal = typeof e.latin_name === 'string' && e.latin_name.trim() ? e.latin_name.trim() : null;
    const wikiVal =
      typeof e.wikipedia_url === 'string' && HTTP_URL_REGEX.test(e.wikipedia_url.trim())
        ? e.wikipedia_url.trim()
        : null;
    const webVal =
      typeof e.website_url === 'string' && HTTP_URL_REGEX.test(e.website_url.trim())
        ? e.website_url.trim()
        : null;

    if (!bioVal && !birthVal && !deathVal && !natVal && !latinVal && !wikiVal && !webVal) {
      continue;
    }

    const nameLit = sqlLiteral(item.person_name.trim());
    const safeComment = item.person_name.replace(/[\r\n]+/g, ' ');
    lines.push(`-- ${safeComment} (${role}${e.wikidata_id ? ` | ${e.wikidata_id}` : ''})`);
    lines.push(
      `INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)`
    );
    lines.push(
      `VALUES (${nameLit}, public.normalize_farsi_text(${nameLit}), ${sqlLiteral(role)}, ${sqlLiteral(bioVal)}, ${sqlLiteral(birthVal)}, ${sqlLiteral(deathVal)}, ${sqlLiteral(natVal)}, ${sqlLiteral(latinVal)}, ${sqlLiteral(wikiVal)}, ${sqlLiteral(webVal)})`
    );
    lines.push(`ON CONFLICT (person_name_norm, role) DO UPDATE SET`);
    lines.push(
      `  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),`
    );
    lines.push(
      `  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),`
    );
    lines.push(
      `  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),`
    );
    lines.push(
      `  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),`
    );
    lines.push(
      `  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),`
    );
    lines.push(
      `  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),`
    );
    lines.push(
      `  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),`
    );
    lines.push(`  updated_at = now();`);
    lines.push('');
    statementCount++;
  }

  lines.push('COMMIT;');
  lines.push('');

  return { sql: lines.join('\n'), statementCount };
}

/**
 * Emit transactional idempotent PostgreSQL UPDATE statements for public.works
 * and INSERT statements for Wikipedia external_references on linked farsi_editions.
 */
export function buildWorksEnrichmentSql(approvedWorks) {
  const lines = [
    '-- Auto-generated non-destructive Wikidata/Wikipedia works enrichment.',
    '-- Strictly updates NULL/blank fields on existing works and inserts missing Wikipedia links.',
    'BEGIN;',
    '',
  ];

  let statementCount = 0;

  for (const item of approvedWorks || []) {
    if (!item || item.approved !== true) continue;
    if (!item.work_id || !UUID_REGEX.test(item.work_id)) continue;

    const e = item.enrichment || {};
    const assignments = [];

    if (typeof e.original_title === 'string' && e.original_title.trim()) {
      assignments.push(
        `original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN ${sqlLiteral(e.original_title.trim())} ELSE original_title END`
      );
    }
    if (typeof e.title_en === 'string' && e.title_en.trim()) {
      assignments.push(
        `title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN ${sqlLiteral(e.title_en.trim())} ELSE title_en END`
      );
    }

    const validYear =
      Number.isInteger(e.written_year) &&
      e.written_year !== 0 &&
      e.written_year >= -1000 &&
      e.written_year <= 2100;
    const validCalendar =
      e.written_year_calendar === 'solar' || e.written_year_calendar === 'gregorian';

    if (validYear) {
      assignments.push(`written_year = COALESCE(written_year, ${e.written_year})`);
      if (validCalendar) {
        assignments.push(
          `written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN ${sqlLiteral(e.written_year_calendar)} ELSE written_year_calendar END`
        );
      }
    } else if (validCalendar) {
      assignments.push(
        `written_year_calendar = CASE WHEN written_year IS NOT NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN ${sqlLiteral(e.written_year_calendar)} ELSE written_year_calendar END`
      );
    }

    if (assignments.length > 0) {
      const safeComment = String(item.title_fa || item.work_id).replace(/[\r\n]+/g, ' ');
      lines.push(`-- ${safeComment}${e.wikidata_id ? ` (${e.wikidata_id})` : ''}`);
      lines.push(`UPDATE public.works`);
      lines.push(`SET ${assignments.join(',\n    ')}`);
      lines.push(`WHERE id = ${sqlLiteral(item.work_id)};`);
      lines.push('');
      statementCount++;
    }

    const wikiLinks = [];
    if (typeof e.wikipedia_url_fa === 'string' && HTTP_URL_REGEX.test(e.wikipedia_url_fa.trim())) {
      wikiLinks.push({ url: e.wikipedia_url_fa.trim(), title: 'ویکی‌پدیا (فارسی)' });
    } else if (typeof e.wikipedia_url_en === 'string' && HTTP_URL_REGEX.test(e.wikipedia_url_en.trim())) {
      wikiLinks.push({ url: e.wikipedia_url_en.trim(), title: 'Wikipedia' });
    }

    const editionIds = Array.isArray(item.edition_ids)
      ? item.edition_ids.filter((id) => typeof id === 'string' && UUID_REGEX.test(id))
      : [];

    for (const editionId of editionIds) {
      for (const link of wikiLinks) {
        const edLit = sqlLiteral(editionId);
        const urlLit = sqlLiteral(link.url);
        const titleLit = sqlLiteral(link.title);
        lines.push(`INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)`);
        lines.push(`SELECT ${edLit}, ${urlLit}, 'article', ${titleLit}`);
        lines.push(`WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = ${edLit})`);
        lines.push(
          `  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = ${edLit} AND url = ${urlLit});`
        );
        lines.push('');
        statementCount++;
      }
    }
  }

  lines.push('COMMIT;');
  lines.push('');

  return { sql: lines.join('\n'), statementCount };
}
