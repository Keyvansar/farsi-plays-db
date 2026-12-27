/**
 * Pure matching, deduplication, near-match collision detection, SQL generation,
 * and report builder for the bulk catalog import pipeline (`scripts/imports/`).
 *
 * Contract (`docs/data-import-pipeline.md`):
 *   - Idempotent upserts matched by canonical normalized keys (never hardcoded UUIDs)
 *   - Dry-run default (no DB mutations inside this module)
 *   - Provenance tracking (batch_id, source_name, source_url, imported_at)
 *   - Duplicate detection with pg_trgm similarity >= 0.7 flagged for review
 *   - Fill-empty-only COALESCE updates by default; explicit allowlist for overwrites
 *   - Structured JSON + Markdown reports
 */

import {
  canonicalizePublisher,
  normalizeFarsi,
  normalizeFarsiSearchKey,
  normalizeIsbn,
  normalizeLatinKey,
  normalizePublisherKey,
  trigramSimilarity,
} from './normalize.mjs';

export const OVERWRITABLE_FIELDS_ALLOWLIST = new Set([
  'synopsis',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
  'page_count',
  'publication_year_solar',
  'isbn',
  'written_year',
  'written_year_calendar',
  'original_title',
  'title_en',
  'playwright_latin',
  'translator_latin',
  'bio',
  'birth_year',
  'death_year',
  'nationality',
  'latin_name',
  'wikipedia_url',
  'website_url',
  'awards',
  'description',
  'city',
  'founded_year',
]);

const EDITION_BIBLIO_FIELDS = new Set([
  'isbn',
  'page_count',
  'publication_year_solar',
]);

const EDITION_ENRICHMENT_FIELDS = [
  'synopsis',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
  'page_count',
  'publication_year_solar',
  'isbn',
  'translator_latin',
];

const WORK_ENRICHMENT_FIELDS = [
  'written_year',
  'written_year_calendar',
  'original_title',
  'title_en',
  'playwright_latin',
];

/** Safely format a SQL literal value (never interpolates raw unescaped text). */
export function sqlLiteral(val) {
  if (val === undefined || val === null) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) throw new Error(`Invalid SQL number: ${val}`);
    return String(val);
  }
  const str = String(val).replace(/\0/g, '');
  return `'${str.replace(/'/g, "''")}'`;
}

export function sqlTextArray(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return 'ARRAY[]::text[]';
  return `ARRAY[${arr.map((v) => sqlLiteral(v)).join(', ')}]::text[]`;
}

export function sqlJsonb(val) {
  return `${sqlLiteral(JSON.stringify(val ?? []))}::jsonb`;
}

function sortedNormKey(arr, { latin = false } = {}) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return arr
    .map((v) => (latin ? normalizeLatinKey(v) : normalizeFarsiSearchKey(v)))
    .filter(Boolean)
    .sort()
    .join('|');
}

function hasOverlap(keysA, keysB) {
  if (!keysA.length || !keysB.length) return false;
  const setB = new Set(keysB);
  return keysA.some((k) => k && setB.has(k));
}

function isEmpty(val) {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function valuesEqual(a, b) {
  if (isEmpty(a) && isEmpty(b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    const arrA = Array.isArray(a) ? a : [];
    const arrB = Array.isArray(b) ? b : [];
    return arrA.length === arrB.length && arrA.every((v, i) => String(v) === String(arrB[i]));
  }
  return String(a) === String(b);
}

/** Build normalized in-memory lookup indexes from a live/test catalog snapshot. */
function buildSnapshotIndex(snapshot) {
  const works = snapshot.works || [];
  const books = snapshot.books || [];
  const editions = snapshot.farsi_editions || snapshot.editions || [];
  const taxonomy = snapshot.taxonomy || [];
  const editionTags = snapshot.edition_tags || [];
  const externalRefs = snapshot.external_references || [];
  const personProfiles = snapshot.person_profiles || [];
  const publisherProfiles = snapshot.publisher_profiles || [];
  const productions = snapshot.productions || [];

  const workById = new Map();
  const workMeta = [];
  const editionsByWorkId = new Map();

  for (const w of works) {
    workById.set(w.id, w);
    editionsByWorkId.set(w.id, []);
  }

  const editionById = new Map();
  const editionsByIsbn = new Map();
  const editionTagSet = new Map();
  const editionRefUrls = new Map();

  for (const e of editions) {
    editionById.set(e.id, e);
    if (e.work_id && editionsByWorkId.has(e.work_id)) {
      editionsByWorkId.get(e.work_id).push(e);
    }
    const isbn = normalizeIsbn(e.isbn);
    if (isbn) {
      if (!editionsByIsbn.has(isbn)) editionsByIsbn.set(isbn, []);
      editionsByIsbn.get(isbn).push(e);
    }
  }

  for (const w of works) {
    const wEds = editionsByWorkId.get(w.id) || [];
    const titleKeys = new Set();
    const displayTitles = new Set();
    for (const e of wEds) {
      const k = normalizeFarsiSearchKey(e.title_fa);
      if (k) titleKeys.add(k);
      if (e.title_fa) displayTitles.add(e.title_fa);
    }
    for (const alt of w.alternative_titles || []) {
      const k = normalizeFarsiSearchKey(alt);
      if (k) titleKeys.add(k);
      if (alt) displayTitles.add(alt);
    }
    const origKey = normalizeLatinKey(w.original_title);
    const enKey = normalizeLatinKey(w.title_en);
    const pwFaKeys = (w.playwright_fa || []).map(normalizeFarsiSearchKey).filter(Boolean);
    const pwLatKeys = (w.playwright_latin || []).map(normalizeLatinKey).filter(Boolean);
    workMeta.push({
      work: w,
      editions: wEds,
      titleKeys,
      displayTitles: [...displayTitles],
      origKey,
      enKey,
      pwFaKeys,
      pwLatKeys,
    });
  }

  const bookByIsbn = new Map();
  const bookByTitlePub = new Map();
  for (const b of books) {
    const isbn = normalizeIsbn(b.isbn);
    if (isbn && !bookByIsbn.has(isbn)) bookByIsbn.set(isbn, b);
    const tpKey = `${normalizeFarsiSearchKey(b.title_fa)}||${normalizePublisherKey(b.publisher)}||${b.publication_status || 'published'}`;
    if (tpKey !== '||||published' && !bookByTitlePub.has(tpKey)) bookByTitlePub.set(tpKey, b);
  }

  const approvedTagByKey = new Map();
  for (const t of taxonomy) {
    if (!t.is_approved) continue;
    const key = normalizeFarsiSearchKey(t.label_fa);
    if (key) approvedTagByKey.set(key, t);
  }

  for (const et of editionTags) {
    if (!editionTagSet.has(et.farsi_edition_id)) editionTagSet.set(et.farsi_edition_id, new Set());
    editionTagSet.get(et.farsi_edition_id).add(et.taxonomy_id);
  }

  for (const r of externalRefs) {
    if (!editionRefUrls.has(r.farsi_edition_id)) editionRefUrls.set(r.farsi_edition_id, new Set());
    editionRefUrls.get(r.farsi_edition_id).add(String(r.url || '').trim());
  }

  const personByKey = new Map();
  for (const p of personProfiles) {
    const norm = normalizeFarsi(p.person_name_norm || p.person_name);
    personByKey.set(`${norm}||${p.role}`, p);
  }

  const publisherByNorm = new Map();
  for (const pub of publisherProfiles) {
    const norm = normalizeFarsi(pub.publisher_name_norm || canonicalizePublisher(pub.publisher_name));
    publisherByNorm.set(norm, pub);
  }

  const prodKeys = new Set();
  for (const pr of productions) {
    const dirKey = sortedNormKey(pr.director_fa);
    const venueKey = normalizeFarsiSearchKey(pr.venue);
    const cityKey = normalizeFarsiSearchKey(pr.city);
    prodKeys.add(`${pr.farsi_edition_id}||${dirKey}||${pr.year_solar ?? ''}||${venueKey}||${cityKey}`);
  }

  return {
    workById,
    workMeta,
    editionsByWorkId,
    editionById,
    editionsByIsbn,
    bookByIsbn,
    bookByTitlePub,
    approvedTagByKey,
    editionTagSet,
    editionRefUrls,
    personByKey,
    publisherByNorm,
    prodKeys,
  };
}

/**
 * Find exact matching work or return ambiguous near-matches (pg_trgm similarity >= threshold).
 */
function resolveWork(match, index, nearMatchThreshold, acceptDistinct = false) {
  const titleKey = normalizeFarsiSearchKey(match.title_fa);
  const origKey = normalizeLatinKey(match.original_title);
  const enKey = normalizeLatinKey(match.title_en);
  const pwFaKeys = (match.playwright_fa || []).map(normalizeFarsiSearchKey).filter(Boolean);
  const pwLatKeys = (match.playwright_latin || []).map(normalizeLatinKey).filter(Boolean);

  // 1. Exact ISBN match (if edition has same title_fa or single-play ISBN)
  const isbn = normalizeIsbn(match.isbn);
  if (isbn && index.editionsByIsbn.has(isbn)) {
    const isbnEds = index.editionsByIsbn.get(isbn);
    const titleMatched = isbnEds.find((e) => normalizeFarsiSearchKey(e.title_fa) === titleKey);
    const singleMatched = isbnEds.length === 1 && !isbnEds[0].is_in_collection ? isbnEds[0] : null;
    const picked = titleMatched || singleMatched;
    if (picked) {
      const work = index.workById.get(picked.work_id);
      if (work) return { status: 'matched', work, matchedVia: 'isbn' };
    }
  }

  // 2. Exact normalized original_title / title_en + overlapping playwright
  if (origKey || enKey) {
    for (const wm of index.workMeta) {
      const titleHit =
        (origKey && (wm.origKey === origKey || wm.enKey === origKey)) ||
        (enKey && (wm.enKey === enKey || wm.origKey === enKey));
      if (!titleHit) continue;
      if (hasOverlap(pwFaKeys, wm.pwFaKeys) || hasOverlap(pwLatKeys, wm.pwLatKeys)) {
        return { status: 'matched', work: wm.work, matchedVia: 'original_title_and_playwright' };
      }
    }
  }

  // 3. Exact normalized Persian title + overlapping playwright
  if (titleKey) {
    for (const wm of index.workMeta) {
      if (!wm.titleKeys.has(titleKey)) continue;
      if (hasOverlap(pwFaKeys, wm.pwFaKeys) || hasOverlap(pwLatKeys, wm.pwLatKeys)) {
        return { status: 'matched', work: wm.work, matchedVia: 'title_fa_and_playwright' };
      }
    }
  }

  // 4. Near-duplicate detection (pg_trgm similarity >= threshold)
  const candidates = [];
  for (const wm of index.workMeta) {
    const sharesPlaywright =
      hasOverlap(pwFaKeys, wm.pwFaKeys) ||
      hasOverlap(pwLatKeys, wm.pwLatKeys) ||
      wm.pwFaKeys.some((pk) => pwFaKeys.some((ik) => trigramSimilarity(ik, pk) >= 0.8));

    let bestSim = 0;
    let matchedTitle = '';
    for (const dt of wm.displayTitles) {
      const s = trigramSimilarity(match.title_fa, dt);
      if (s > bestSim) {
        bestSim = s;
        matchedTitle = dt;
      }
    }
    if (match.original_title && wm.work.original_title) {
      const s = trigramSimilarity(match.original_title, wm.work.original_title);
      if (s > bestSim) {
        bestSim = s;
        matchedTitle = wm.work.original_title;
      }
    }
    if (match.title_en && wm.work.title_en) {
      const s = trigramSimilarity(match.title_en, wm.work.title_en);
      if (s > bestSim) {
        bestSim = s;
        matchedTitle = wm.work.title_en;
      }
    }

    if ((sharesPlaywright && bestSim >= nearMatchThreshold) || bestSim >= 0.85) {
      candidates.push({
        work_id: wm.work.id,
        title: matchedTitle || wm.work.original_title || wm.work.title_en || '',
        playwright_fa: wm.work.playwright_fa || [],
        similarity: Number(bestSim.toFixed(3)),
        shares_playwright: sharesPlaywright,
        reason: sharesPlaywright ? 'same_playwright_near_title' : 'very_high_title_similarity',
      });
    }
  }

  candidates.sort((a, b) => b.similarity - a.similarity);
  // `acceptDistinct` (CLI --accept-distinct): the batch's near-matches were human-reviewed as
  // verified-distinct homonyms/sequels, so fall through to insertion instead of routing to review.
  if (candidates.length > 0 && !acceptDistinct) {
    return { status: 'ambiguous', candidates: candidates.slice(0, 5) };
  }

  return { status: 'not_found' };
}

function resolveEditionsForWork(work, match, index) {
  const candidates = index.editionsByWorkId.get(work.id) || [];
  if (candidates.length === 0) return [];

  const isbn = normalizeIsbn(match.isbn);
  if (isbn) {
    const byIsbn = candidates.filter((e) => normalizeIsbn(e.isbn) === isbn);
    if (byIsbn.length > 0) return byIsbn;
  }

  const titleKey = normalizeFarsiSearchKey(match.title_fa);
  const pubKey = normalizePublisherKey(match.publisher);
  const trKey = sortedNormKey(match.translator_fa);

  let filtered = candidates;
  if (pubKey) {
    const pubHits = filtered.filter((e) => normalizePublisherKey(e.publisher) === pubKey);
    if (pubHits.length > 0) filtered = pubHits;
    else return [];
  }
  if (trKey) {
    const trHits = filtered.filter((e) => sortedNormKey(e.translator_fa) === trKey);
    if (trHits.length > 0) filtered = trHits;
    else return [];
  }
  if (titleKey && !pubKey && !trKey && filtered.length > 1) {
    const exactTitle = filtered.filter((e) => normalizeFarsiSearchKey(e.title_fa) === titleKey);
    if (exactTitle.length > 0) filtered = exactTitle;
  }
  return filtered;
}

/** Build a PostgreSQL WHERE predicate locating a work purely by normalized keys. */
export function sqlWorkLocator(match) {
  const clauses = [];
  const origKey = normalizeLatinKey(match.original_title);
  const enKey = normalizeLatinKey(match.title_en);
  const origRaw = String(match.original_title || '').trim().toLowerCase();
  const enRaw = String(match.title_en || '').trim().toLowerCase();
  const titleKey = normalizeFarsiSearchKey(match.title_fa);
  const pwFaKeys = (match.playwright_fa || []).map(normalizeFarsiSearchKey).filter(Boolean);
  const pwLatKeys = (match.playwright_latin || []).map(normalizeLatinKey).filter(Boolean);
  const pwLatRaw = (match.playwright_latin || [])
    .map((p) => String(p || '').trim().toLowerCase())
    .filter(Boolean);

  const pwParts = [];
  if (pwFaKeys.length > 0) {
    pwParts.push(
      `EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_fa, ARRAY[]::text[])) p WHERE public.normalize_farsi_search_key(p) IN (${pwFaKeys.map(sqlLiteral).join(', ')}))`
    );
  }
  if (pwLatKeys.length > 0 || pwLatRaw.length > 0) {
    const latPreds = [];
    if (pwLatKeys.length > 0) {
      latPreds.push(
        `btrim(lower(regexp_replace(p, '[^a-zA-Z0-9]+', ' ', 'g'))) IN (${pwLatKeys.map(sqlLiteral).join(', ')})`
      );
    }
    if (pwLatRaw.length > 0) {
      latPreds.push(`lower(btrim(p)) IN (${pwLatRaw.map(sqlLiteral).join(', ')})`);
    }
    pwParts.push(
      `EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, ARRAY[]::text[])) p WHERE ${latPreds.join(' OR ')})`
    );
  }
  const pwClause = pwParts.length > 0 ? `(${pwParts.join(' OR ')})` : 'TRUE';

  const latinKeys = [...new Set([origKey, enKey].filter(Boolean))];
  const latinRaws = [...new Set([origRaw, enRaw].filter(Boolean))];
  const titlePreds = [];
  if (latinKeys.length > 0) {
    const keyList = latinKeys.map(sqlLiteral).join(', ');
    titlePreds.push(
      `btrim(lower(regexp_replace(COALESCE(w.original_title, ''), '[^a-zA-Z0-9]+', ' ', 'g'))) IN (${keyList})`,
      `btrim(lower(regexp_replace(COALESCE(w.title_en, ''), '[^a-zA-Z0-9]+', ' ', 'g'))) IN (${keyList})`
    );
  }
  if (latinRaws.length > 0) {
    const rawList = latinRaws.map(sqlLiteral).join(', ');
    titlePreds.push(
      `lower(btrim(COALESCE(w.original_title, ''))) IN (${rawList})`,
      `lower(btrim(COALESCE(w.title_en, ''))) IN (${rawList})`
    );
  }
  if (titlePreds.length > 0) {
    clauses.push(`((${titlePreds.join(' OR ')}) AND ${pwClause})`);
  }
  if (titleKey) {
    clauses.push(
      `((EXISTS (SELECT 1 FROM public.farsi_editions fe2 WHERE fe2.work_id = w.id AND public.normalize_farsi_search_key(fe2.title_fa) = ${sqlLiteral(titleKey)}) ` +
        `OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.alternative_titles, ARRAY[]::text[])) a WHERE public.normalize_farsi_search_key(a) = ${sqlLiteral(titleKey)})) AND ${pwClause})`
    );
  }
  return clauses.length > 0 ? `(${clauses.join(' OR ')})` : 'FALSE';
}

/** Build a PostgreSQL WHERE predicate locating edition(s) purely by normalized keys. */
function sqlEditionLocator(match, alias = 'fe', { workScope = false } = {}) {
  if (workScope) {
    return `${alias}.work_id IN (SELECT w.id FROM public.works w WHERE ${sqlWorkLocator(match)})`;
  }
  const parts = [`${alias}.work_id IN (SELECT w.id FROM public.works w WHERE ${sqlWorkLocator(match)})`];
  const isbn = normalizeIsbn(match.isbn);
  const pubKey = normalizePublisherKey(match.publisher);
  const trKeys = (match.translator_fa || []).map(normalizeFarsiSearchKey).filter(Boolean).sort();
  const titleKey = normalizeFarsiSearchKey(match.title_fa);

  if (isbn) {
    parts.push(`regexp_replace(upper(COALESCE(${alias}.isbn, '')), '[^0-9X]', '', 'g') = ${sqlLiteral(isbn)}`);
  } else {
    if (pubKey) {
      parts.push(`public.normalize_publisher_key(${alias}.publisher) = ${sqlLiteral(pubKey)}`);
    }
    if (trKeys.length > 0) {
      parts.push(
        `COALESCE((SELECT string_agg(public.normalize_farsi_search_key(t), '|' ORDER BY public.normalize_farsi_search_key(t)) FROM unnest(COALESCE(${alias}.translator_fa, ARRAY[]::text[])) t WHERE public.normalize_farsi_search_key(t) IS NOT NULL), '') = ${sqlLiteral(trKeys.join('|'))}`
      );
    }
    if (titleKey && !pubKey && trKeys.length === 0) {
      parts.push(`public.normalize_farsi_search_key(${alias}.title_fa) = ${sqlLiteral(titleKey)}`);
    }
  }

  return parts.join(' AND ');
}

function buildUpdateSetClause(updates, overwriteSet) {
  const assigns = [];
  for (const [col, info] of Object.entries(updates)) {
    const canOverwrite = overwriteSet.has(col);
    if (info.type === 'array') {
      assigns.push(
        canOverwrite
          ? `${col} = ${sqlTextArray(info.value)}`
          : `${col} = CASE WHEN COALESCE(array_length(${col}, 1), 0) = 0 THEN ${sqlTextArray(info.value)} ELSE ${col} END`
      );
    } else if (info.type === 'text') {
      assigns.push(
        canOverwrite
          ? `${col} = ${sqlLiteral(info.value)}`
          : `${col} = COALESCE(NULLIF(${col}, ''), ${sqlLiteral(info.value)})`
      );
    } else {
      assigns.push(
        canOverwrite
          ? `${col} = ${sqlLiteral(info.value)}`
          : `${col} = COALESCE(${col}, ${sqlLiteral(info.value)})`
      );
    }
  }
  return assigns.join(', ');
}

function fieldType(col) {
  if (col === 'playwright_latin' || col === 'translator_latin' || col === 'aliases') return 'array';
  if (
    col === 'synopsis' || col === 'isbn' || col === 'original_title' || col === 'title_en' ||
    col === 'written_year_calendar' || col === 'bio' || col === 'birth_year' || col === 'death_year' ||
    col === 'nationality' || col === 'latin_name' || col === 'wikipedia_url' || col === 'website_url' ||
    col === 'awards' || col === 'description' || col === 'city' || col === 'founded_year'
  ) {
    return 'text';
  }
  return 'scalar';
}

function buildMarkdownReport(manifest, summary, flaggedAmbiguous, warnings, overwriteAudit) {
  const lines = [
    `# Catalog Import Report — \`${summary.batch_id}\``,
    '',
    `- **Source:** ${summary.source_name}${summary.source_url ? ` (${summary.source_url})` : ''}`,
    `- **Mode:** \`${summary.mode}\``,
    `- **Timestamp:** ${summary.imported_at}`,
    `- **Input SHA-256:** \`${manifest.input_sha256 || 'n/a'}\``,
    `- **Overwrite Allowlist:** ${manifest.overwrite_fields.length > 0 ? manifest.overwrite_fields.map((f) => `\`${f}\``).join(', ') : '_none (fill-empty-only COALESCE)_'}`,
    '',
    '## Summary',
    '',
    '| Metric | Count |',
    '| :--- | ---: |',
    `| Inserted works | ${summary.inserted_works} |`,
    `| Inserted books | ${summary.inserted_books} |`,
    `| Inserted editions | ${summary.inserted_editions} |`,
    `| Enriched works | ${summary.enriched_works} |`,
    `| Enriched editions | ${summary.enriched_editions} |`,
    `| Inserted taxonomy tags | ${summary.inserted_tags} |`,
    `| Inserted external refs | ${summary.inserted_external_refs} |`,
    `| Upserted person profiles | ${summary.upserted_people} |`,
    `| Upserted publisher profiles | ${summary.upserted_publishers} |`,
    `| Inserted productions | ${summary.inserted_productions} |`,
    `| Skipped duplicates | ${summary.skipped_duplicates} |`,
    `| Skipped no-ops | ${summary.skipped_noop} |`,
    ...(summary.rejected_non_farsi > 0 ? [`| Rejected non-Farsi/translated | ${summary.rejected_non_farsi} |`] : []),
    `| Flagged ambiguous (review) | ${summary.flagged_ambiguous} |`,
    `| Overwritten fields | ${summary.overwritten_field_count} |`,
    `| Warnings | ${summary.warning_count} |`,
    '',
  ];

  if (flaggedAmbiguous.length > 0) {
    lines.push('## Ambiguous Near-Matches (Human Review Required)', '');
    for (const item of flaggedAmbiguous) {
      const top = item.candidates?.[0];
      lines.push(
        `- **${item.record_type}** \`${item.incoming_title}\` (${item.reason})${top ? ` — top match: \`${top.title}\` (similarity=${top.similarity})` : ''}`
      );
    }
    lines.push('');
  }

  if (overwriteAudit.length > 0) {
    lines.push('## Overwritten Non-Null Fields Audit', '');
    for (const entry of overwriteAudit) {
      lines.push(`- \`${entry.table}.${entry.field}\` on \`${entry.key}\`: \`${entry.previous}\` -> \`${entry.incoming}\``);
    }
    lines.push('');
  }

  if (warnings.length > 0) {
    lines.push('## Warnings', '');
    for (const w of warnings) {
      lines.push(`- ${w}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Plan an idempotent bulk import/enrichment batch against a catalog snapshot.
 * Zero I/O — returns `{ summary, manifest, sql, statementCount, flaggedAmbiguous, warnings, overwriteAudit, markdownReport }`.
 */
export function planImportBatch(batch, snapshot, options = {}) {
  const overwriteFields = (options.overwriteFields || []).map((f) => f.trim()).filter(Boolean);
  for (const f of overwriteFields) {
    if (!OVERWRITABLE_FIELDS_ALLOWLIST.has(f)) {
      throw new Error(`Field "${f}" is not in OVERWRITABLE_FIELDS_ALLOWLIST`);
    }
  }
  const overwriteSet = new Set(overwriteFields);
  const nearMatchThreshold =
    typeof options.nearMatchThreshold === 'number' ? options.nearMatchThreshold : 0.7;
  const farsiOnlyProductions = Boolean(options.farsiOnlyProductions);
  const acceptDistinct = Boolean(options.acceptDistinct);
  const importedAt = options.importedAt || new Date().toISOString();
  const mode = options.mode || 'dry-run';

  const index = buildSnapshotIndex(snapshot);

  const summary = {
    batch_id: batch.batch_id,
    source_name: batch.source_name,
    source_url: batch.source_url || null,
    imported_at: importedAt,
    mode,
    inserted_works: 0,
    inserted_books: 0,
    inserted_editions: 0,
    enriched_works: 0,
    enriched_editions: 0,
    inserted_tags: 0,
    inserted_external_refs: 0,
    upserted_people: 0,
    upserted_publishers: 0,
    inserted_productions: 0,
    skipped_duplicates: 0,
    skipped_noop: 0,
    rejected_non_farsi: 0,
    flagged_ambiguous: 0,
    overwritten_field_count: 0,
    warning_count: 0,
  };

  const flaggedAmbiguous = [];
  const warnings = [];
  const overwriteAudit = [];
  const sqlStatements = [];

  function collectUpdates(table, keyLabel, existingObj, incomingObj, allowedCols) {
    const updates = {};
    for (const col of allowedCols) {
      const incoming = incomingObj[col];
      if (isEmpty(incoming)) continue;
      const existing = existingObj ? existingObj[col] : undefined;
      if (isEmpty(existing)) {
        updates[col] = { value: incoming, type: fieldType(col) };
      } else if (overwriteSet.has(col) && !valuesEqual(existing, incoming)) {
        updates[col] = { value: incoming, type: fieldType(col) };
        overwriteAudit.push({
          table,
          key: keyLabel,
          field: col,
          previous: existing,
          incoming,
        });
        summary.overwritten_field_count++;
      }
    }
    return updates;
  }

  function appendTagsAndRefsSql(match, targetEditions, tags, refs, sourceUrl, { workScope = false } = {}) {
    const allRefs = [...(refs || [])];
    if (sourceUrl && !allRefs.some((r) => r.url === sourceUrl)) {
      allRefs.push({ url: sourceUrl, ref_type: 'other', title: batch.source_name.slice(0, 120) });
    }

    const editionWhere = sqlEditionLocator(match, 'fe', { workScope });

    // Tags (strictly approved taxonomy only)
    for (const rawTag of tags || []) {
      const tagKey = normalizeFarsiSearchKey(rawTag);
      const tax = index.approvedTagByKey.get(tagKey);
      if (!tax) {
        warnings.push(`Unapproved or unknown taxonomy tag "${rawTag}" on "${match.title_fa}" skipped.`);
        continue;
      }
      const needsInsert = targetEditions.some((ed) => !(index.editionTagSet.get(ed.id)?.has(tax.id)));
      if (!needsInsert) {
        summary.skipped_duplicates++;
        continue;
      }
      sqlStatements.push(
        `INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id) ` +
          `SELECT fe.id, t.id FROM public.farsi_editions fe ` +
          `JOIN public.taxonomy t ON t.is_approved = TRUE AND public.normalize_farsi_search_key(t.label_fa) = ${sqlLiteral(tagKey)} ` +
          `WHERE ${editionWhere} ` +
          `ON CONFLICT (farsi_edition_id, taxonomy_id) DO NOTHING;`
      );
      for (const ed of targetEditions) {
        if (!index.editionTagSet.has(ed.id)) index.editionTagSet.set(ed.id, new Set());
        if (!index.editionTagSet.get(ed.id).has(tax.id)) {
          index.editionTagSet.get(ed.id).add(tax.id);
          summary.inserted_tags++;
        }
      }
    }

    // External references (deduped by edition + exact url)
    for (const ref of allRefs) {
      const url = String(ref.url || '').trim();
      if (!url) continue;
      const needsInsert = targetEditions.some((ed) => !(index.editionRefUrls.get(ed.id)?.has(url)));
      if (!needsInsert) {
        summary.skipped_duplicates++;
        continue;
      }
      sqlStatements.push(
        `INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title) ` +
          `SELECT fe.id, ${sqlLiteral(url)}, ${sqlLiteral(ref.ref_type || 'other')}, ${sqlLiteral(ref.title ?? null)} ` +
          `FROM public.farsi_editions fe ` +
          `WHERE ${editionWhere} AND NOT EXISTS (` +
          `SELECT 1 FROM public.external_references er WHERE er.farsi_edition_id = fe.id AND er.url = ${sqlLiteral(url)}` +
          `);`
      );
      for (const ed of targetEditions) {
        if (!index.editionRefUrls.has(ed.id)) index.editionRefUrls.set(ed.id, new Set());
        if (!index.editionRefUrls.get(ed.id).has(url)) {
          index.editionRefUrls.get(ed.id).add(url);
          summary.inserted_external_refs++;
        }
      }
    }
  }

  // ── 1. Publisher Profiles ──────────────────────────────────────────────────
  for (const pub of batch.publisher_profiles || []) {
    const norm = canonicalizePublisher(pub.publisher_name);
    const existing = index.publisherByNorm.get(norm);
    const allowed = ['description', 'city', 'founded_year', 'website_url'];

    if (!existing) {
      sqlStatements.push(
        `INSERT INTO public.publisher_profiles (publisher_name, publisher_name_norm, description, city, founded_year, website_url) ` +
          `VALUES (${sqlLiteral(norm)}, ${sqlLiteral(norm)}, ${sqlLiteral(pub.description ?? null)}, ${sqlLiteral(pub.city ?? null)}, ${sqlLiteral(pub.founded_year ?? null)}, ${sqlLiteral(pub.website_url ?? null)}) ` +
          `ON CONFLICT (publisher_name_norm) DO UPDATE SET ` +
          `description = ${overwriteSet.has('description') ? 'COALESCE(EXCLUDED.description, public.publisher_profiles.description)' : "COALESCE(NULLIF(public.publisher_profiles.description, ''), EXCLUDED.description)"}, ` +
          `city = ${overwriteSet.has('city') ? 'COALESCE(EXCLUDED.city, public.publisher_profiles.city)' : "COALESCE(NULLIF(public.publisher_profiles.city, ''), EXCLUDED.city)"}, ` +
          `founded_year = ${overwriteSet.has('founded_year') ? 'COALESCE(EXCLUDED.founded_year, public.publisher_profiles.founded_year)' : "COALESCE(NULLIF(public.publisher_profiles.founded_year, ''), EXCLUDED.founded_year)"}, ` +
          `website_url = ${overwriteSet.has('website_url') ? 'COALESCE(EXCLUDED.website_url, public.publisher_profiles.website_url)' : "COALESCE(NULLIF(public.publisher_profiles.website_url, ''), EXCLUDED.website_url)"}, ` +
          `updated_at = now();`
      );
      index.publisherByNorm.set(norm, { ...pub, publisher_name: norm, publisher_name_norm: norm });
      summary.upserted_publishers++;
      continue;
    }

    const updates = collectUpdates('publisher_profiles', norm, existing, pub, allowed);
    if (Object.keys(updates).length === 0) {
      summary.skipped_noop++;
      continue;
    }
    sqlStatements.push(
      `UPDATE public.publisher_profiles SET ${buildUpdateSetClause(updates, overwriteSet)}, updated_at = now() ` +
        `WHERE publisher_name_norm = ${sqlLiteral(norm)};`
    );
    Object.assign(existing, Object.fromEntries(Object.entries(updates).map(([k, v]) => [k, v.value])));
    summary.upserted_publishers++;
  }

  // ── 2. Person Profiles ─────────────────────────────────────────────────────
  for (const person of batch.person_profiles || []) {
    const norm = normalizeFarsi(person.person_name);
    const key = `${norm}||${person.role}`;
    const existing = index.personByKey.get(key);
    const allowed = ['bio', 'birth_year', 'death_year', 'nationality', 'latin_name', 'wikipedia_url', 'website_url', 'awards', 'aliases'];

    if (!existing) {
      sqlStatements.push(
        `INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url, awards, aliases) ` +
          `VALUES (${sqlLiteral(norm)}, ${sqlLiteral(norm)}, ${sqlLiteral(person.role)}, ${sqlLiteral(person.bio ?? null)}, ${sqlLiteral(person.birth_year ?? null)}, ${sqlLiteral(person.death_year ?? null)}, ${sqlLiteral(person.nationality ?? null)}, ${sqlLiteral(person.latin_name ?? null)}, ${sqlLiteral(person.wikipedia_url ?? null)}, ${sqlLiteral(person.website_url ?? null)}, ${sqlLiteral(person.awards ?? null)}, ${sqlTextArray(person.aliases || [])}) ` +
          `ON CONFLICT (person_name_norm, role) DO UPDATE SET ` +
          `bio = ${overwriteSet.has('bio') ? 'COALESCE(EXCLUDED.bio, public.person_profiles.bio)' : "COALESCE(NULLIF(public.person_profiles.bio, ''), EXCLUDED.bio)"}, ` +
          `birth_year = ${overwriteSet.has('birth_year') ? 'COALESCE(EXCLUDED.birth_year, public.person_profiles.birth_year)' : "COALESCE(NULLIF(public.person_profiles.birth_year, ''), EXCLUDED.birth_year)"}, ` +
          `death_year = ${overwriteSet.has('death_year') ? 'COALESCE(EXCLUDED.death_year, public.person_profiles.death_year)' : "COALESCE(NULLIF(public.person_profiles.death_year, ''), EXCLUDED.death_year)"}, ` +
          `nationality = ${overwriteSet.has('nationality') ? 'COALESCE(EXCLUDED.nationality, public.person_profiles.nationality)' : "COALESCE(NULLIF(public.person_profiles.nationality, ''), EXCLUDED.nationality)"}, ` +
          `latin_name = ${overwriteSet.has('latin_name') ? 'COALESCE(EXCLUDED.latin_name, public.person_profiles.latin_name)' : "COALESCE(NULLIF(public.person_profiles.latin_name, ''), EXCLUDED.latin_name)"}, ` +
          `wikipedia_url = ${overwriteSet.has('wikipedia_url') ? 'COALESCE(EXCLUDED.wikipedia_url, public.person_profiles.wikipedia_url)' : "COALESCE(NULLIF(public.person_profiles.wikipedia_url, ''), EXCLUDED.wikipedia_url)"}, ` +
          `website_url = ${overwriteSet.has('website_url') ? 'COALESCE(EXCLUDED.website_url, public.person_profiles.website_url)' : "COALESCE(NULLIF(public.person_profiles.website_url, ''), EXCLUDED.website_url)"}, ` +
          `awards = ${overwriteSet.has('awards') ? 'COALESCE(EXCLUDED.awards, public.person_profiles.awards)' : "COALESCE(NULLIF(public.person_profiles.awards, ''), EXCLUDED.awards)"}, ` +
          `aliases = CASE WHEN COALESCE(array_length(public.person_profiles.aliases, 1), 0) = 0 THEN EXCLUDED.aliases ELSE public.person_profiles.aliases END, ` +
          `updated_at = now();`
      );
      index.personByKey.set(key, { ...person, person_name: norm, person_name_norm: norm });
      summary.upserted_people++;
      continue;
    }

    const updates = collectUpdates('person_profiles', `${norm} (${person.role})`, existing, person, allowed);
    if (Object.keys(updates).length === 0) {
      summary.skipped_noop++;
      continue;
    }
    sqlStatements.push(
      `UPDATE public.person_profiles SET ${buildUpdateSetClause(updates, overwriteSet)}, updated_at = now() ` +
        `WHERE person_name_norm = ${sqlLiteral(norm)} AND role = ${sqlLiteral(person.role)};`
    );
    Object.assign(existing, Object.fromEntries(Object.entries(updates).map(([k, v]) => [k, v.value])));
    summary.upserted_people++;
  }

  // ── 3. Edition Enrichments (existing works/editions) ───────────────────────
  for (const enr of batch.edition_enrichments || []) {
    const workRes = resolveWork(enr.match, index, nearMatchThreshold, acceptDistinct);
    if (workRes.status === 'ambiguous') {
      flaggedAmbiguous.push({
        record_type: 'edition_enrichment',
        incoming_title: enr.match.title_fa,
        playwright_fa: enr.match.playwright_fa,
        reason: 'near_match_work_requires_review',
        candidates: workRes.candidates,
      });
      summary.flagged_ambiguous++;
      continue;
    }
    if (workRes.status === 'not_found') {
      warnings.push(`edition_enrichment skipped: no matching work found for "${enr.match.title_fa}" (${enr.match.playwright_fa.join('، ')}).`);
      summary.skipped_noop++;
      continue;
    }

    const work = workRes.work;
    const matchedEds = resolveEditionsForWork(work, enr.match, index);
    if (matchedEds.length === 0) {
      warnings.push(`edition_enrichment skipped: work matched for "${enr.match.title_fa}", but no edition matched publisher/translator filter.`);
      summary.skipped_noop++;
      continue;
    }

    const hasBiblio = [...EDITION_BIBLIO_FIELDS].some((f) => !isEmpty(enr.fields[f]));
    const disambiguated = !isEmpty(enr.match.publisher) || !isEmpty(enr.match.translator_fa) || !isEmpty(enr.match.isbn);
    if (matchedEds.length > 1 && hasBiblio && !disambiguated) {
      flaggedAmbiguous.push({
        record_type: 'edition_enrichment',
        incoming_title: enr.match.title_fa,
        playwright_fa: enr.match.playwright_fa,
        reason: 'multiple_editions_for_edition_specific_fields',
        candidates: matchedEds.map((e) => ({
          edition_id: e.id,
          title: e.title_fa,
          publisher: e.publisher,
          translator_fa: e.translator_fa,
          similarity: 1,
        })),
      });
      summary.flagged_ambiguous++;
      continue;
    }

    let didAnything = false;

    // Work-level updates
    const workUpdates = collectUpdates('works', work.original_title || enr.match.title_fa, work, enr.fields, WORK_ENRICHMENT_FIELDS);
    if (Object.keys(workUpdates).length > 0) {
      sqlStatements.push(
        `UPDATE public.works w SET ${buildUpdateSetClause(workUpdates, overwriteSet)}, updated_at = now() ` +
          `WHERE ${sqlWorkLocator(enr.match)};`
      );
      Object.assign(work, Object.fromEntries(Object.entries(workUpdates).map(([k, v]) => [k, v.value])));
      summary.enriched_works++;
      didAnything = true;
    }

    // Edition-level updates
    const targetEds = enr.scope === 'work' ? index.editionsByWorkId.get(work.id) || matchedEds : matchedEds;
    const unionEdUpdates = {};
    let touchedEditionCount = 0;
    for (const ed of targetEds) {
      const edUpdates = collectUpdates('farsi_editions', `${ed.title_fa} [${ed.publisher || '?'}]`, ed, enr.fields, EDITION_ENRICHMENT_FIELDS);
      if (Object.keys(edUpdates).length > 0) {
        touchedEditionCount++;
        Object.assign(unionEdUpdates, edUpdates);
        Object.assign(ed, Object.fromEntries(Object.entries(edUpdates).map(([k, v]) => [k, v.value])));
      }
    }
    if (Object.keys(unionEdUpdates).length > 0) {
      const workScope = enr.scope === 'work';
      const locMatch = workScope
        ? { title_fa: enr.match.title_fa, playwright_fa: enr.match.playwright_fa, playwright_latin: enr.match.playwright_latin, original_title: enr.match.original_title, title_en: enr.match.title_en }
        : enr.match;
      sqlStatements.push(
        `UPDATE public.farsi_editions fe SET ${buildUpdateSetClause(unionEdUpdates, overwriteSet)}, updated_at = now() ` +
          `WHERE ${sqlEditionLocator(locMatch, 'fe', { workScope })};`
      );
      summary.enriched_editions += touchedEditionCount;
      didAnything = true;
    }

    const beforeTags = summary.inserted_tags;
    const beforeRefs = summary.inserted_external_refs;
    const workScope = enr.scope === 'work';
    appendTagsAndRefsSql(
      workScope
        ? { title_fa: enr.match.title_fa, playwright_fa: enr.match.playwright_fa, playwright_latin: enr.match.playwright_latin, original_title: enr.match.original_title, title_en: enr.match.title_en }
        : enr.match,
      targetEds,
      enr.fields.tags,
      enr.fields.external_references,
      enr.fields.source_url || batch.source_url,
      { workScope }
    );
    if (summary.inserted_tags > beforeTags || summary.inserted_external_refs > beforeRefs) {
      didAnything = true;
    }

    if (!didAnything) summary.skipped_noop++;
  }

  // ── 4. Full Catalog Entries (idempotent work + book + edition upserts) ─────
  for (const entry of batch.catalog_entries || []) {
    if (
      farsiOnlyProductions &&
      entry.publication_status === 'staged_unpublished' &&
      (entry.source_language !== 'fa' || (entry.translator_fa || []).length > 0)
    ) {
      warnings.push(
        `Rejected non-Farsi/translated staged_unpublished entry "${entry.title_fa}" ` +
          `(source_language=${entry.source_language}, translators=${(entry.translator_fa || []).length}).`
      );
      summary.rejected_non_farsi++;
      continue;
    }

    const match = {
      title_fa: entry.title_fa,
      playwright_fa: entry.playwright_fa,
      playwright_latin: entry.playwright_latin,
      publisher: entry.publisher,
      translator_fa: entry.translator_fa,
      isbn: entry.isbn,
      original_title: entry.original_title,
      title_en: entry.title_en,
    };

    const workRes = resolveWork(match, index, nearMatchThreshold, acceptDistinct);
    if (workRes.status === 'ambiguous') {
      flaggedAmbiguous.push({
        record_type: 'catalog_entry',
        incoming_title: entry.title_fa,
        playwright_fa: entry.playwright_fa,
        reason: 'near_match_work_requires_review',
        candidates: workRes.candidates,
      });
      summary.flagged_ambiguous++;
      continue;
    }

    const workExists = workRes.status === 'matched';
    const existingWork = workExists ? workRes.work : null;
    const existingEds = workExists ? resolveEditionsForWork(existingWork, match, index) : [];

    // Check if an exact matching edition already exists
    const pubKey = normalizePublisherKey(entry.publisher);
    const trKey = sortedNormKey(entry.translator_fa);
    const titleKey = normalizeFarsiSearchKey(entry.title_fa);
    const exactEd = existingEds.find(
      (e) =>
        normalizeFarsiSearchKey(e.title_fa) === titleKey &&
        normalizePublisherKey(e.publisher) === pubKey &&
        sortedNormKey(e.translator_fa) === trKey
    );

    if (workExists && exactEd) {
      // Enrich existing edition + work safely
      let didUpdate = false;
      const workUpdates = collectUpdates('works', existingWork.original_title || entry.title_fa, existingWork, entry, WORK_ENRICHMENT_FIELDS);
      if (Object.keys(workUpdates).length > 0) {
        sqlStatements.push(
          `UPDATE public.works w SET ${buildUpdateSetClause(workUpdates, overwriteSet)}, updated_at = now() ` +
            `WHERE ${sqlWorkLocator(match)};`
        );
        Object.assign(existingWork, Object.fromEntries(Object.entries(workUpdates).map(([k, v]) => [k, v.value])));
        summary.enriched_works++;
        didUpdate = true;
      }

      const edUpdates = collectUpdates('farsi_editions', `${exactEd.title_fa} [${exactEd.publisher || '?'}]`, exactEd, entry, EDITION_ENRICHMENT_FIELDS);
      if (Object.keys(edUpdates).length > 0) {
        sqlStatements.push(
          `UPDATE public.farsi_editions fe SET ${buildUpdateSetClause(edUpdates, overwriteSet)}, updated_at = now() ` +
            `WHERE ${sqlEditionLocator(match, 'fe')};`
        );
        Object.assign(exactEd, Object.fromEntries(Object.entries(edUpdates).map(([k, v]) => [k, v.value])));
        summary.enriched_editions++;
        didUpdate = true;
      }

      const beforeTags = summary.inserted_tags;
      const beforeRefs = summary.inserted_external_refs;
      appendTagsAndRefsSql(match, [exactEd], entry.tags, entry.external_references, entry.source_url || batch.source_url);
      if (summary.inserted_tags > beforeTags || summary.inserted_external_refs > beforeRefs) {
        didUpdate = true;
      }

      if (!didUpdate) summary.skipped_duplicates++;
      continue;
    }

    // Build idempotent DO $$ block inserting work (if absent), book (if absent), and edition (if absent)
    const bookTitle = entry.book_title_fa || entry.collection_title || entry.title_fa;
    const bookTitleKey = normalizeFarsiSearchKey(bookTitle);
    const isbnNorm = normalizeIsbn(entry.isbn);
    const bookKnown =
      (isbnNorm && index.bookByIsbn.has(isbnNorm)) ||
      index.bookByTitlePub.has(`${bookTitleKey}||${pubKey}||${entry.publication_status}`);

    const workLocator = sqlWorkLocator(match);
    const trKeysSorted = (entry.translator_fa || []).map(normalizeFarsiSearchKey).filter(Boolean).sort().join('|');
    const bookWhere = isbnNorm
      ? `regexp_replace(upper(COALESCE(b.isbn, '')), '[^0-9X]', '', 'g') = ${sqlLiteral(isbnNorm)}`
      : `(public.normalize_farsi_search_key(b.title_fa) = ${sqlLiteral(bookTitleKey)} AND COALESCE(public.normalize_publisher_key(b.publisher), '') = ${sqlLiteral(pubKey)} AND b.publication_status = ${sqlLiteral(entry.publication_status)})`;

    const allRefs = [...(entry.external_references || [])];
    const srcUrl = entry.source_url || batch.source_url;
    if (srcUrl && !allRefs.some((r) => r.url === srcUrl)) {
      allRefs.push({ url: srcUrl, ref_type: 'other', title: batch.source_name.slice(0, 120) });
    }

    const tagSqlLines = [];
    for (const rawTag of entry.tags || []) {
      const tk = normalizeFarsiSearchKey(rawTag);
      const tax = index.approvedTagByKey.get(tk);
      if (!tax) {
        warnings.push(`Unapproved or unknown taxonomy tag "${rawTag}" on "${entry.title_fa}" skipped.`);
        continue;
      }
      tagSqlLines.push(
        `  INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id) ` +
          `SELECT v_edition_id, t.id FROM public.taxonomy t ` +
          `WHERE t.is_approved = TRUE AND public.normalize_farsi_search_key(t.label_fa) = ${sqlLiteral(tk)} ` +
          `ON CONFLICT (farsi_edition_id, taxonomy_id) DO NOTHING;`
      );
      summary.inserted_tags++;
    }

    const refSqlLines = allRefs.map(
      (r) =>
        `  INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title) ` +
        `SELECT v_edition_id, ${sqlLiteral(r.url)}, ${sqlLiteral(r.ref_type || 'other')}, ${sqlLiteral(r.title ?? null)} ` +
        `WHERE NOT EXISTS (SELECT 1 FROM public.external_references er WHERE er.farsi_edition_id = v_edition_id AND er.url = ${sqlLiteral(r.url)});`
    );
    summary.inserted_external_refs += allRefs.length;

    const doBlock = [
      `DO $$`,
      `DECLARE`,
      `  v_work_id uuid;`,
      `  v_book_id uuid;`,
      `  v_edition_id uuid;`,
      `BEGIN`,
      `  SELECT w.id INTO v_work_id FROM public.works w WHERE ${workLocator} LIMIT 1;`,
      `  IF v_work_id IS NULL THEN`,
      `    INSERT INTO public.works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles, written_year, written_year_calendar)`,
      `    VALUES (${sqlLiteral(entry.original_title ?? null)}, ${sqlLiteral(entry.title_en ?? null)}, ${sqlLiteral(entry.source_language)}, ${sqlTextArray(entry.playwright_fa)}, ${sqlTextArray(entry.playwright_latin)}, ${sqlTextArray(entry.alternative_titles)}, ${sqlLiteral(entry.written_year ?? null)}, ${sqlLiteral(entry.written_year_calendar ?? null)})`,
      `    RETURNING id INTO v_work_id;`,
      `  END IF;`,
      ``,
      `  SELECT b.id INTO v_book_id FROM public.books b WHERE ${bookWhere} LIMIT 1;`,
      `  IF v_book_id IS NULL THEN`,
      `    INSERT INTO public.books (title_fa, publisher, isbn, publication_year_solar, publication_year_gregorian, total_page_count, is_collection, publication_status)`,
      `    VALUES (${sqlLiteral(bookTitle)}, ${sqlLiteral(entry.publisher ?? null)}, ${sqlLiteral(isbnNorm || null)}, ${sqlLiteral(entry.publication_year_solar ?? null)}, ${sqlLiteral(entry.publication_year_gregorian ?? null)}, ${sqlLiteral(entry.book_total_page_count ?? (entry.is_in_collection ? null : (entry.page_count ?? null)))}, ${sqlLiteral(Boolean(entry.is_in_collection))}, ${sqlLiteral(entry.publication_status)})`,
      `    RETURNING id INTO v_book_id;`,
      `  END IF;`,
      ``,
      `  SELECT fe.id INTO v_edition_id FROM public.farsi_editions fe`,
      `  WHERE fe.work_id = v_work_id`,
      `    AND public.normalize_farsi_search_key(fe.title_fa) = ${sqlLiteral(titleKey)}`,
      `    AND COALESCE(public.normalize_publisher_key(fe.publisher), '') = ${sqlLiteral(pubKey)}`,
      `    AND COALESCE((SELECT string_agg(public.normalize_farsi_search_key(t), '|' ORDER BY public.normalize_farsi_search_key(t)) FROM unnest(COALESCE(fe.translator_fa, ARRAY[]::text[])) t WHERE public.normalize_farsi_search_key(t) IS NOT NULL), '') = ${sqlLiteral(trKeysSorted)}`,
      `  LIMIT 1;`,
      `  IF v_edition_id IS NULL THEN`,
      `    INSERT INTO public.farsi_editions (work_id, book_id, title_fa, translator_fa, translator_latin, translated_from_language, publisher, publication_status, publication_year_solar, publication_year_gregorian, original_year, original_year_calendar, isbn, page_count, page_range, position_in_book, is_in_collection, collection_title, synopsis, cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups, is_verified)`,
      `    VALUES (v_work_id, v_book_id, ${sqlLiteral(entry.title_fa)}, ${sqlTextArray(entry.translator_fa)}, ${sqlTextArray(entry.translator_latin)}, ${sqlLiteral(entry.translated_from_language ?? null)}, ${sqlLiteral(entry.publisher ?? null)}, ${sqlLiteral(entry.publication_status)}, ${sqlLiteral(entry.publication_year_solar ?? null)}, ${sqlLiteral(entry.publication_year_gregorian ?? null)}, ${sqlLiteral(entry.written_year ?? null)}, ${sqlLiteral(entry.written_year_calendar ?? null)}, ${sqlLiteral(isbnNorm || null)}, ${sqlLiteral(entry.page_count ?? null)}, ${sqlLiteral(entry.page_range ?? null)}, ${sqlLiteral(entry.position_in_book ?? null)}, ${sqlLiteral(Boolean(entry.is_in_collection))}, ${sqlLiteral(entry.collection_title ?? null)}, ${sqlLiteral(entry.synopsis ?? null)}, ${sqlLiteral(entry.cast_men ?? null)}, ${sqlLiteral(entry.cast_women ?? null)}, ${sqlLiteral(entry.cast_nonspecific ?? null)}, ${sqlLiteral(entry.cast_total ?? null)}, ${sqlLiteral(entry.duration_minutes ?? null)}, ${sqlTextArray(entry.cast_age_groups)}, ${sqlLiteral(Boolean(entry.is_verified))})`,
      `    RETURNING id INTO v_edition_id;`,
      `  END IF;`,
      ...tagSqlLines,
      ...refSqlLines,
      `END $$;`,
    ].join('\n');

    sqlStatements.push(doBlock);

    // Update in-memory index so duplicates within the same batch deduplicate immediately
    const synthWorkId = existingWork?.id || `pending-work-${summary.inserted_works + 1}`;
    const synthEdId = `pending-ed-${summary.inserted_editions + 1}`;
    if (!workExists) {
      const wObj = {
        id: synthWorkId,
        original_title: entry.original_title ?? null,
        title_en: entry.title_en ?? null,
        source_language: entry.source_language,
        playwright_fa: entry.playwright_fa,
        playwright_latin: entry.playwright_latin,
        alternative_titles: entry.alternative_titles,
        written_year: entry.written_year ?? null,
        written_year_calendar: entry.written_year_calendar ?? null,
      };
      index.workById.set(synthWorkId, wObj);
      index.editionsByWorkId.set(synthWorkId, []);
      index.workMeta.push({
        work: wObj,
        editions: index.editionsByWorkId.get(synthWorkId),
        titleKeys: new Set([titleKey, ...(entry.alternative_titles || []).map(normalizeFarsiSearchKey).filter(Boolean)]),
        displayTitles: [entry.title_fa, ...(entry.alternative_titles || [])],
        origKey: normalizeLatinKey(entry.original_title),
        enKey: normalizeLatinKey(entry.title_en),
        pwFaKeys: entry.playwright_fa.map(normalizeFarsiSearchKey).filter(Boolean),
        pwLatKeys: (entry.playwright_latin || []).map(normalizeLatinKey).filter(Boolean),
      });
      summary.inserted_works++;
    }
    if (!bookKnown) {
      const bObj = {
        title_fa: bookTitle,
        publisher: entry.publisher ?? null,
        isbn: isbnNorm || null,
        publication_status: entry.publication_status,
      };
      if (isbnNorm) index.bookByIsbn.set(isbnNorm, bObj);
      if (bookTitleKey || pubKey) {
        index.bookByTitlePub.set(`${bookTitleKey}||${pubKey}||${entry.publication_status}`, bObj);
      }
      summary.inserted_books++;
    }
    const edObj = {
      id: synthEdId,
      work_id: synthWorkId,
      title_fa: entry.title_fa,
      publisher: entry.publisher ?? null,
      translator_fa: entry.translator_fa,
      translator_latin: entry.translator_latin,
      isbn: isbnNorm || null,
      publication_year_solar: entry.publication_year_solar ?? null,
      page_count: entry.page_count ?? null,
      synopsis: entry.synopsis ?? null,
      cast_men: entry.cast_men ?? null,
      cast_women: entry.cast_women ?? null,
      cast_nonspecific: entry.cast_nonspecific ?? null,
      cast_total: entry.cast_total ?? null,
      duration_minutes: entry.duration_minutes ?? null,
      is_in_collection: Boolean(entry.is_in_collection),
    };
    index.editionsByWorkId.get(synthWorkId).push(edObj);
    if (isbnNorm) {
      if (!index.editionsByIsbn.has(isbnNorm)) index.editionsByIsbn.set(isbnNorm, []);
      index.editionsByIsbn.get(isbnNorm).push(edObj);
    }
    index.editionTagSet.set(synthEdId, new Set());
    index.editionRefUrls.set(synthEdId, new Set(allRefs.map((r) => r.url)));
    summary.inserted_editions++;
  }

  // ── 5. Stage Productions ───────────────────────────────────────────────────
  for (const prod of batch.productions || []) {
    const workRes = resolveWork(prod.match, index, nearMatchThreshold, acceptDistinct);
    if (workRes.status === 'ambiguous') {
      flaggedAmbiguous.push({
        record_type: 'production',
        incoming_title: prod.match.title_fa,
        playwright_fa: prod.match.playwright_fa,
        reason: 'near_match_work_requires_review',
        candidates: workRes.candidates,
      });
      summary.flagged_ambiguous++;
      continue;
    }
    if (workRes.status === 'not_found') {
      warnings.push(`production skipped: no matching work found for "${prod.match.title_fa}".`);
      summary.skipped_noop++;
      continue;
    }
    const matchedEds = resolveEditionsForWork(workRes.work, prod.match, index);
    if (matchedEds.length === 0) {
      warnings.push(`production skipped: no matching edition found for "${prod.match.title_fa}".`);
      summary.skipped_noop++;
      continue;
    }
    const ed = matchedEds[0];
    if (
      farsiOnlyProductions &&
      (workRes.work.source_language !== 'fa' ||
        (ed.translator_fa || []).length > 0 ||
        (prod.match.translator_fa || []).length > 0)
    ) {
      warnings.push(
        `Rejected non-Farsi/translated production "${prod.match.title_fa}" ` +
          `(source_language=${workRes.work.source_language}, translators=${Math.max((ed.translator_fa || []).length, (prod.match.translator_fa || []).length)}).`
      );
      summary.rejected_non_farsi++;
      continue;
    }

    const dirKey = sortedNormKey(prod.director_fa);
    const venueKey = normalizeFarsiSearchKey(prod.venue);
    const cityKey = normalizeFarsiSearchKey(prod.city);
    const dedupeKey = `${ed.id}||${dirKey}||${prod.year_solar ?? ''}||${venueKey}||${cityKey}`;

    if (index.prodKeys.has(dedupeKey)) {
      summary.skipped_duplicates++;
      continue;
    }

    const edWhere = sqlEditionLocator(prod.match, 'fe');
    sqlStatements.push(
      `INSERT INTO public.productions (work_id, farsi_edition_id, director_fa, cast_fa, crew, venue, city, year_solar, year_gregorian, theater_group, festival, source_url, notes, is_premiere, is_verified) ` +
        `SELECT fe.work_id, fe.id, ${sqlTextArray(prod.director_fa)}, ${sqlTextArray(prod.cast_fa)}, ${sqlJsonb(prod.crew)}, ${sqlLiteral(prod.venue ?? null)}, ${sqlLiteral(prod.city ?? null)}, ${sqlLiteral(prod.year_solar ?? null)}, ${sqlLiteral(prod.year_gregorian ?? null)}, ${sqlLiteral(prod.theater_group ?? null)}, ${sqlLiteral(prod.festival ?? null)}, ${sqlLiteral(prod.source_url ?? batch.source_url ?? null)}, ${sqlLiteral(prod.notes ?? null)}, ${sqlLiteral(Boolean(prod.is_premiere))}, ${sqlLiteral(Boolean(prod.is_verified))} ` +
        `FROM public.farsi_editions fe ` +
        `WHERE ${edWhere} AND NOT EXISTS (` +
        `SELECT 1 FROM public.productions pr WHERE pr.farsi_edition_id = fe.id ` +
        `AND COALESCE((SELECT string_agg(public.normalize_farsi_search_key(d), '|' ORDER BY public.normalize_farsi_search_key(d)) FROM unnest(COALESCE(pr.director_fa, ARRAY[]::text[])) d), '') = ${sqlLiteral(dirKey)} ` +
        `AND pr.year_solar IS NOT DISTINCT FROM ${sqlLiteral(prod.year_solar ?? null)} ` +
        `AND COALESCE(public.normalize_farsi_search_key(pr.venue), '') = ${sqlLiteral(venueKey)} ` +
        `AND COALESCE(public.normalize_farsi_search_key(pr.city), '') = ${sqlLiteral(cityKey)}` +
        `) LIMIT 1;`
    );
    index.prodKeys.add(dedupeKey);
    summary.inserted_productions++;
  }

  summary.warning_count = warnings.length;

  const header = [
    '-- ==============================================================================',
    `-- Bulk Catalog Import SQL — batch_id: ${batch.batch_id}`,
    `-- Source: ${batch.source_name}${batch.source_url ? ` (${batch.source_url})` : ''}`,
    `-- Generated at: ${importedAt}`,
    `-- Mode: ${mode}`,
    `-- Overwrite allowlist: ${overwriteFields.length > 0 ? overwriteFields.join(', ') : '(none — COALESCE fill-empty-only)'}`,
    `-- Statements: ${sqlStatements.length}`,
    '-- ==============================================================================',
    '',
  ];

  const sql =
    sqlStatements.length > 0
      ? [...header, 'BEGIN;', '', ...sqlStatements, '', 'COMMIT;', ''].join('\n')
      : [...header, '-- No changes required (idempotent no-op).', ''].join('\n');

  const manifest = {
    batch_id: batch.batch_id,
    source_name: batch.source_name,
    source_url: batch.source_url || null,
    imported_at: importedAt,
    applied_at: null,
    mode,
    input_sha256: options.inputSha256 || null,
    overwrite_fields: overwriteFields,
    near_match_threshold: nearMatchThreshold,
    statement_count: sqlStatements.length,
    summary,
    overwritten_fields_audit: overwriteAudit,
  };

  const markdownReport = buildMarkdownReport(manifest, summary, flaggedAmbiguous, warnings, overwriteAudit);

  return {
    summary,
    manifest,
    sql,
    statements: sqlStatements,
    statementCount: sqlStatements.length,
    flaggedAmbiguous,
    warnings,
    overwriteAudit,
    markdownReport,
  };
}
