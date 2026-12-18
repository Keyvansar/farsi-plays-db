#!/usr/bin/env node
/**
 * Local Phase-1 Wikidata + Wikipedia enrichment CLI for farsi-plays-db.
 *
 * Strictly enriches EXISTING works & editions and populates/backfills missing fields
 * on person_profiles (NEVER overwrites non-empty columns and NEVER inserts new works/editions).
 *
 * Subcommands:
 *   people [--limit N] [--out backups/wikidata-people.json] [--roles playwright,translator] [--force]
 *   works  [--limit N] [--out backups/wikidata-works.json]  [--force]
 *   apply  --type people|works [--in <path>] [--out-sql <path>] [--execute]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildPeopleEnrichmentSql,
  buildWorksEnrichmentSql,
  getClaimEntityIds,
  isValidHumanDramaPerson,
  isValidPlayWork,
  normalizeFarsiKey,
  parseWikidataPerson,
  parseWikidataWork,
  personEntityMatchesTarget,
} from './wikidataEnricher.mjs';

const DEFAULT_PEOPLE_OUT = 'backups/wikidata-people.json';
const DEFAULT_WORKS_OUT = 'backups/wikidata-works.json';
const USER_AGENT =
  'farsi-plays-db/0.1 (https://github.com/Keyvansar/farsi-plays-db; research catalog)';
const SEARCH_DELAY_MS = 150;
const ENTITY_BATCH_SIZE = 40;

function loadEnvFiles() {
  for (const filename of ['.env', '.env.local']) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = trimmed.match(/^([^=]+)=(.*)$/);
      if (!match) continue;
      const key = match[1].trim();
      const val = match[2].trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    }
  }
  return { command, flags };
}

function printHelp() {
  console.log(`
Wikidata + Wikipedia Enrichment CLI (farsi-plays-db)

Usage:
  node scripts/wikidata-enrich.mjs people [--limit N] [--out backups/wikidata-people.json] [--roles playwright,translator] [--force]
  node scripts/wikidata-enrich.mjs works  [--limit N] [--out backups/wikidata-works.json]  [--force]
  node scripts/wikidata-enrich.mjs apply  --type people|works [--in <path>] [--out-sql <path>] [--execute]

Safety guarantees:
  - Strictly fill-empty-only: never overwrites non-empty bio, year, title, or profile fields.
  - Works auto-approve ONLY when Wikidata P50 author surname matches the DB playwright.
  - "apply" runs in dry-run preview mode unless --out-sql or --execute is passed.
`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildServiceHeaders(serviceKey, extra = {}) {
  const headers = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

function getSupabaseCreds({ requireService = false } = {}) {
  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = requireService ? serviceKey : serviceKey || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      requireService
        ? 'Both VITE_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required for --execute.'
        : 'Missing VITE_SUPABASE_URL or Supabase key in .env / .env.local.'
    );
  }
  return { url, key };
}

async function fetchSupabasePaginated(table, select) {
  const { url, key } = getSupabaseCreds();
  const headers = buildServiceHeaders(key);
  const pageSize = 1000;
  const rows = [];
  const encodedSelect = encodeURIComponent(select);

  for (let offset = 0; ; offset += pageSize) {
    const res = await fetch(
      `${url}/rest/v1/${table}?select=${encodedSelect}&limit=${pageSize}&offset=${offset}`,
      { headers }
    );
    if (!res.ok) {
      throw new Error(`Supabase fetch ${table} failed (${res.status}): ${await res.text()}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }

  return rows;
}

async function fetchJsonWithRetry(url, { retries = 2 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
      });
      if (res.status === 429 || res.status === 503 || res.status >= 500) {
        if (attempt < retries) {
          await sleep(800 * (attempt + 1));
          continue;
        }
      }
      if (!res.ok) {
        return { ok: false, status: res.status, data: null };
      }
      const data = await res.json();
      return { ok: true, status: res.status, data };
    } catch (err) {
      if (attempt >= retries) {
        return { ok: false, status: 0, error: err.message, data: null };
      }
      await sleep(800 * (attempt + 1));
    }
  }
  return { ok: false, status: 0, data: null };
}

async function searchWikidata(query, language = 'en', limit = 6) {
  if (!query || !query.trim()) return [];
  const params = new URLSearchParams({
    action: 'wbsearchentities',
    search: query.trim(),
    language,
    uselang: language,
    type: 'item',
    format: 'json',
    limit: String(limit),
  });
  await sleep(SEARCH_DELAY_MS);
  const res = await fetchJsonWithRetry(`https://www.wikidata.org/w/api.php?${params.toString()}`);
  if (!res.ok || !Array.isArray(res.data?.search)) return [];
  return res.data.search.map((hit) => hit.id).filter((id) => /^Q\d+$/.test(id));
}

async function fetchWikidataEntities(qids, { props = 'labels|descriptions|claims|sitelinks', languages = null } = {}) {
  const uniqueIds = [...new Set(qids.filter((q) => /^Q\d+$/.test(q)))];
  const entityMap = new Map();

  for (let i = 0; i < uniqueIds.length; i += ENTITY_BATCH_SIZE) {
    const chunk = uniqueIds.slice(i, i + ENTITY_BATCH_SIZE);
    const params = new URLSearchParams({
      action: 'wbgetentities',
      ids: chunk.join('|'),
      props,
      format: 'json',
    });
    if (languages) {
      params.set('languages', languages);
    }
    await sleep(SEARCH_DELAY_MS);
    const res = await fetchJsonWithRetry(`https://www.wikidata.org/w/api.php?${params.toString()}`);
    if (res.ok && res.data?.entities) {
      for (const [qid, entity] of Object.entries(res.data.entities)) {
        if (entity && !entity.missing) {
          entityMap.set(qid, entity);
        }
      }
    }
  }

  return entityMap;
}

async function fetchFaWikipediaSummary(title) {
  if (!title || !title.trim()) return null;
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, '_'));
  await sleep(SEARCH_DELAY_MS);
  const res = await fetchJsonWithRetry(`https://fa.wikipedia.org/api/rest_v1/page/summary/${slug}`);
  if (!res.ok || !res.data || res.data.type === 'disambiguation') return null;
  return res.data;
}

function personNeedsEnrichment(existingProfile) {
  if (!existingProfile) return true;
  const missingBio = !existingProfile.bio || !existingProfile.bio.trim();
  const missingBirth = !existingProfile.birth_year || !existingProfile.birth_year.trim();
  const missingNat = !existingProfile.nationality || !existingProfile.nationality.trim();
  const missingWiki = !existingProfile.wikipedia_url || !existingProfile.wikipedia_url.trim();
  const missingLatin = !existingProfile.latin_name || !existingProfile.latin_name.trim();
  return missingBio || missingBirth || missingNat || missingWiki || missingLatin;
}

function readCheckpoint(outPath, force) {
  if (force || !fs.existsSync(outPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(outPath, 'utf8'));
  } catch {
    return null;
  }
}

function writeCheckpoint(outPath, payload) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
}

async function runPeople(flags) {
  const outPath = path.resolve(process.cwd(), flags.out || DEFAULT_PEOPLE_OUT);
  const limit = flags.limit ? Math.max(1, parseInt(flags.limit, 10) || 0) : null;
  const force = Boolean(flags.force);
  const rolesFilter =
    typeof flags.roles === 'string'
      ? new Set(
          flags.roles
            .split(',')
            .map((r) => r.trim())
            .filter((r) => r === 'playwright' || r === 'translator' || r === 'director')
        )
      : new Set(['playwright', 'translator']);

  console.log('Fetching works, editions, and existing person_profiles from Supabase...');
  const [works, editions, existingProfiles] = await Promise.all([
    fetchSupabasePaginated('works', 'id,playwright_fa,playwright_latin,source_language'),
    fetchSupabasePaginated('farsi_editions', 'id,translator_fa,translator_latin'),
    fetchSupabasePaginated(
      'person_profiles',
      'person_name,person_name_norm,role,bio,birth_year,death_year,nationality,latin_name,wikipedia_url,website_url'
    ),
  ]);

  const profileMap = new Map();
  for (const p of existingProfiles) {
    profileMap.set(`${normalizeFarsiKey(p.person_name_norm || p.person_name)}::${p.role}`, p);
  }

  const tally = new Map();
  const addPerson = (name, latinName, role) => {
    if (!rolesFilter.has(role)) return;
    if (!name || typeof name !== 'string') return;
    const norm = normalizeFarsiKey(name);
    if (!norm) return;
    const key = `${norm}::${role}`;
    const current = tally.get(key);
    if (current) {
      current.count++;
      if (!current.latin_name && latinName) current.latin_name = latinName;
    } else {
      tally.set(key, {
        key,
        person_name: name.trim(),
        person_name_norm: norm,
        role,
        latin_name: latinName || null,
        count: 1,
      });
    }
  };

  for (const w of works) {
    const names = Array.isArray(w.playwright_fa) ? w.playwright_fa : [];
    const latins = Array.isArray(w.playwright_latin) ? w.playwright_latin : [];
    names.forEach((name, idx) => addPerson(name, latins[idx] || null, 'playwright'));
  }

  for (const ed of editions) {
    const names = Array.isArray(ed.translator_fa) ? ed.translator_fa : [];
    const latins = Array.isArray(ed.translator_latin) ? ed.translator_latin : [];
    names.forEach((name, idx) => addPerson(name, latins[idx] || null, 'translator'));
  }

  if (rolesFilter.has('director')) {
    const productions = await fetchSupabasePaginated('productions', 'id,director_fa');
    for (const prod of productions) {
      const names = Array.isArray(prod.director_fa) ? prod.director_fa : [];
      names.forEach((name) => addPerson(name, null, 'director'));
    }
  }

  const candidates = [...tally.values()]
    .filter((person) => personNeedsEnrichment(profileMap.get(person.key)))
    .sort((a, b) => b.count - a.count);

  const prevWorkbook = readCheckpoint(outPath, force);
  const existingItems = Array.isArray(prevWorkbook?.items) ? prevWorkbook.items : [];
  const processedKeys = new Set(existingItems.map((it) => `${it.person_name_norm}::${it.role}`));

  const pending = candidates.filter((p) => !processedKeys.has(p.key));
  const batch = limit ? pending.slice(0, limit) : pending;

  console.log(
    `Found ${tally.size} unique people (${candidates.length} needing enrichment, ${processedKeys.size} already in checkpoint). Processing ${batch.length}...`
  );

  const searchResults = [];
  const allCandidateQids = new Set();

  for (let i = 0; i < batch.length; i++) {
    const person = batch[i];
    let qids = [];
    if (person.latin_name) {
      qids = await searchWikidata(person.latin_name, 'en', 5);
    }
    if (qids.length === 0) {
      qids = await searchWikidata(person.person_name, 'fa', 5);
    }
    searchResults.push({ person, qids });
    for (const q of qids) allCandidateQids.add(q);
    if ((i + 1) % 25 === 0 || i + 1 === batch.length) {
      console.log(`  Searched ${i + 1}/${batch.length} people...`);
    }
  }

  console.log(`Fetching ${allCandidateQids.size} Wikidata candidate entities in batches...`);
  const entityMap = await fetchWikidataEntities([...allCandidateQids], {
    props: 'labels|aliases|descriptions|claims|sitelinks',
    languages: 'en|fa|fr|de',
  });

  // Collect best entity per person and all P27 nationality QIDs
  const matchedEntries = [];
  const countryQids = new Set();

  for (const { person, qids } of searchResults) {
    let matched = null;
    for (const qid of qids) {
      const entity = entityMap.get(qid);
      if (!entity) continue;
      if (!isValidHumanDramaPerson(entity)) continue;
      if (!personEntityMatchesTarget(entity, person.person_name, person.latin_name)) continue;
      matched = entity;
      break;
    }

    if (matched) {
      for (const cQid of getClaimEntityIds(matched, 'P27')) {
        countryQids.add(cQid);
      }
    }
    matchedEntries.push({ person, matched });
  }

  console.log(`Resolving ${countryQids.size} nationality labels in Persian...`);
  const countryEntities = await fetchWikidataEntities([...countryQids], {
    props: 'labels',
    languages: 'fa',
  });
  const countryLabelsFa = {};
  for (const [qid, ent] of countryEntities.entries()) {
    const labelFa = ent?.labels?.fa?.value;
    if (labelFa) countryLabelsFa[qid] = labelFa;
  }

  console.log('Fetching Persian Wikipedia summaries & saving workbook...');
  const newItems = [];
  for (const { person, matched } of matchedEntries) {
    const existing = profileMap.get(person.key) || null;
    if (!matched) {
      newItems.push({
        approved: false,
        status: 'unmatched',
        person_name: person.person_name,
        person_name_norm: person.person_name_norm,
        role: person.role,
        credits_count: person.count,
        enrichment: null,
      });
      continue;
    }

    const faTitle = matched?.sitelinks?.fawiki?.title || null;
    const faSummary = faTitle ? await fetchFaWikipediaSummary(faTitle) : null;
    const parsed = parseWikidataPerson(matched, {
      personName: person.person_name,
      role: person.role,
      existingLatinName: person.latin_name,
      countryLabelsFa,
      faSummary,
    });

    const filteredEnrichment = {
      wikidata_id: parsed.wikidata_id,
      bio: !existing?.bio?.trim() ? parsed.bio : null,
      birth_year: !existing?.birth_year?.trim() ? parsed.birth_year : null,
      death_year: !existing?.death_year?.trim() ? parsed.death_year : null,
      nationality: !existing?.nationality?.trim() ? parsed.nationality : null,
      latin_name: !existing?.latin_name?.trim() ? parsed.latin_name : null,
      wikipedia_url: !existing?.wikipedia_url?.trim() ? parsed.wikipedia_url : null,
      website_url: !existing?.website_url?.trim() ? parsed.website_url : null,
    };

    const filledFields = [
      'bio',
      'birth_year',
      'death_year',
      'nationality',
      'latin_name',
      'wikipedia_url',
      'website_url',
    ].filter((f) => Boolean(filteredEnrichment[f]));

    newItems.push({
      approved: filledFields.length > 0,
      status: filledFields.length > 0 ? 'matched' : 'no_new_fields',
      person_name: person.person_name,
      person_name_norm: person.person_name_norm,
      role: person.role,
      credits_count: person.count,
      filled_fields: filledFields,
      enrichment: filteredEnrichment,
    });
  }

  const allItems = [...existingItems, ...newItems];
  const matchedCount = allItems.filter((it) => it.status === 'matched').length;
  const approvedCount = allItems.filter((it) => it.approved === true).length;

  writeCheckpoint(outPath, {
    generated_at: new Date().toISOString(),
    total_unique_people_needing_enrichment: candidates.length,
    processed_count: allItems.length,
    matched_count: matchedCount,
    approved_count: approvedCount,
    items: allItems,
  });

  console.log(
    `Done. Processed ${newItems.length} new people (total in workbook: ${allItems.length}, matched with new fields: ${approvedCount}). Wrote ${outPath}`
  );
}

async function runWorks(flags) {
  const outPath = path.resolve(process.cwd(), flags.out || DEFAULT_WORKS_OUT);
  const limit = flags.limit ? Math.max(1, parseInt(flags.limit, 10) || 0) : null;
  const force = Boolean(flags.force);

  console.log('Fetching works, editions, and external_references from Supabase...');
  const [works, editions, extRefs] = await Promise.all([
    fetchSupabasePaginated(
      'works',
      'id,original_title,title_en,source_language,playwright_fa,playwright_latin,written_year,written_year_calendar'
    ),
    fetchSupabasePaginated('farsi_editions', 'id,work_id,title_fa'),
    fetchSupabasePaginated('external_references', 'farsi_edition_id,url'),
  ]);

  const editionsByWork = new Map();
  for (const ed of editions) {
    const list = editionsByWork.get(ed.work_id) || [];
    list.push(ed);
    editionsByWork.set(ed.work_id, list);
  }

  const existingWikiEditions = new Set();
  for (const ref of extRefs) {
    if (typeof ref.url === 'string' && ref.url.includes('wikipedia.org')) {
      existingWikiEditions.add(ref.farsi_edition_id);
    }
  }

  const candidates = [];
  for (const w of works) {
    const workEditions = editionsByWork.get(w.id) || [];
    const edWithoutWiki = workEditions.filter((ed) => !existingWikiEditions.has(ed.id));
    const missingWrittenYear = w.written_year == null;
    const missingOrigTitle = !w.original_title || !w.original_title.trim();
    const missingTitleEn = !w.title_en || !w.title_en.trim();
    const missingWiki = edWithoutWiki.length > 0;

    if (!missingWrittenYear && !missingOrigTitle && !missingTitleEn && !missingWiki) {
      continue;
    }

    const searchPriority =
      (w.title_en ? 2 : 0) + (w.original_title ? 2 : 0) + (w.playwright_latin?.length ? 1 : 0);

    candidates.push({
      work: w,
      editions: workEditions,
      editionsMissingWiki: edWithoutWiki.map((e) => e.id),
      title_fa: workEditions[0]?.title_fa || w.original_title || w.title_en || w.id,
      searchPriority,
    });
  }

  candidates.sort((a, b) => b.searchPriority - a.searchPriority);

  const prevWorkbook = readCheckpoint(outPath, force);
  const existingItems = Array.isArray(prevWorkbook?.items) ? prevWorkbook.items : [];
  const processedWorkIds = new Set(existingItems.map((it) => it.work_id));

  const pending = candidates.filter((c) => !processedWorkIds.has(c.work.id));
  const batch = limit ? pending.slice(0, limit) : pending;

  console.log(
    `Found ${candidates.length} works missing metadata/Wiki links (${processedWorkIds.size} already in checkpoint). Processing ${batch.length}...`
  );

  const searchResults = [];
  const allWorkQids = new Set();

  for (let i = 0; i < batch.length; i++) {
    const item = batch[i];
    const w = item.work;
    let qids = [];

    if (w.title_en?.trim()) {
      qids = await searchWikidata(w.title_en, 'en', 8);
    }
    if (qids.length === 0 && w.original_title?.trim()) {
      const lang = w.source_language || 'en';
      qids = await searchWikidata(w.original_title, lang, 8);
    }
    if (qids.length === 0 && item.title_fa?.trim()) {
      qids = await searchWikidata(item.title_fa, 'fa', 8);
    }

    searchResults.push({ item, qids });
    for (const q of qids) allWorkQids.add(q);

    if ((i + 1) % 25 === 0 || i + 1 === batch.length) {
      console.log(`  Searched ${i + 1}/${batch.length} works...`);
    }
  }

  console.log(`Fetching ${allWorkQids.size} work candidate entities...`);
  const workEntities = await fetchWikidataEntities([...allWorkQids], {
    props: 'labels|descriptions|claims|sitelinks',
  });

  // Batch fetch all P50 author entities across all valid candidates so surname check is accurate
  const authorQids = new Set();
  for (const entity of workEntities.values()) {
    for (const aQid of getClaimEntityIds(entity, 'P50')) {
      authorQids.add(aQid);
    }
  }

  console.log(`Fetching ${authorQids.size} P50 author labels for verification...`);
  const authorEntities = await fetchWikidataEntities([...authorQids], {
    props: 'labels',
    languages: 'en|fa',
  });

  const newItems = [];
  for (const { item, qids } of searchResults) {
    const w = item.work;
    let verifiedCandidate = null;
    let fallbackCandidate = null;

    for (const qid of qids) {
      const entity = workEntities.get(qid);
      if (!entity) continue;

      const p50Ids = getClaimEntityIds(entity, 'P50');
      const authorLabels = p50Ids.map((aq) => {
        const ae = authorEntities.get(aq);
        return {
          en: ae?.labels?.en?.value || '',
          fa: ae?.labels?.fa?.value || '',
        };
      });

      const check = isValidPlayWork(entity, {
        playwrightLatin: w.playwright_latin || [],
        playwrightFa: w.playwright_fa || [],
        authorLabels,
      });

      if (!check.valid) continue;
      if (check.author_verified) {
        verifiedCandidate = { entity, authorVerified: true };
        break;
      }
      if (!fallbackCandidate) {
        fallbackCandidate = { entity, authorVerified: false };
      }
    }

    const chosen = verifiedCandidate || fallbackCandidate;
    if (!chosen) {
      newItems.push({
        approved: false,
        author_verified: false,
        status: 'unmatched',
        work_id: w.id,
        edition_ids: item.editionsMissingWiki,
        title_fa: item.title_fa,
        playwright_fa: w.playwright_fa || [],
        playwright_latin: w.playwright_latin || [],
        enrichment: null,
      });
      continue;
    }

    const parsed = parseWikidataWork(chosen.entity, {
      work: w,
      authorVerified: chosen.authorVerified,
    });

    const filteredEnrichment = {
      wikidata_id: parsed.wikidata_id,
      original_title: !w.original_title?.trim() ? parsed.original_title : null,
      title_en: !w.title_en?.trim() ? parsed.title_en : null,
      written_year: w.written_year == null ? parsed.written_year : null,
      written_year_calendar:
        w.written_year == null && parsed.written_year != null ? parsed.written_year_calendar : null,
      wikipedia_url_fa: item.editionsMissingWiki.length > 0 ? parsed.wikipedia_url_fa : null,
      wikipedia_url_en: item.editionsMissingWiki.length > 0 ? parsed.wikipedia_url_en : null,
    };

    const filledFields = [];
    if (filteredEnrichment.original_title) filledFields.push('original_title');
    if (filteredEnrichment.title_en) filledFields.push('title_en');
    if (filteredEnrichment.written_year != null) filledFields.push('written_year');
    if (filteredEnrichment.wikipedia_url_fa || filteredEnrichment.wikipedia_url_en) {
      filledFields.push('wikipedia_url');
    }

    newItems.push({
      approved: Boolean(chosen.authorVerified && filledFields.length > 0),
      author_verified: chosen.authorVerified,
      status: filledFields.length > 0 ? 'matched' : 'no_new_fields',
      work_id: w.id,
      edition_ids: item.editionsMissingWiki,
      title_fa: item.title_fa,
      db_original_title: w.original_title || null,
      db_title_en: w.title_en || null,
      playwright_fa: w.playwright_fa || [],
      playwright_latin: w.playwright_latin || [],
      filled_fields: filledFields,
      enrichment: filteredEnrichment,
    });
  }

  const allItems = [...existingItems, ...newItems];
  const verifiedCount = allItems.filter((it) => it.author_verified === true).length;
  const approvedCount = allItems.filter((it) => it.approved === true).length;

  writeCheckpoint(outPath, {
    generated_at: new Date().toISOString(),
    total_works_needing_enrichment: candidates.length,
    processed_count: allItems.length,
    author_verified_count: verifiedCount,
    approved_count: approvedCount,
    items: allItems,
  });

  console.log(
    `Done. Processed ${newItems.length} works (total in workbook: ${allItems.length}, author-verified & approved: ${approvedCount}). Wrote ${outPath}`
  );
}

async function executePeopleApply(approvedItems) {
  const { url, key } = getSupabaseCreds({ requireService: true });
  const headers = buildServiceHeaders(key, {
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  });
  const readHeaders = buildServiceHeaders(key);

  let applied = 0;
  for (const item of approvedItems) {
    const e = item.enrichment || {};
    const normName = item.person_name_norm || normalizeFarsiKey(item.person_name);
    const existingRes = await fetch(
      `${url}/rest/v1/person_profiles?person_name_norm=eq.${encodeURIComponent(normName)}&role=eq.${encodeURIComponent(item.role)}&select=id,bio,birth_year,death_year,nationality,latin_name,wikipedia_url,website_url`,
      { headers: readHeaders }
    );
    if (!existingRes.ok) {
      console.error(`Lookup failed for ${item.person_name}: ${existingRes.status}`);
      continue;
    }
    const existingRows = await existingRes.json();
    const existing = existingRows[0] || null;

    if (!existing) {
      const insertBody = {
        person_name: item.person_name,
        person_name_norm: item.person_name_norm || normalizeFarsiKey(item.person_name),
        role: item.role,
        bio: e.bio || null,
        birth_year: e.birth_year || null,
        death_year: e.death_year || null,
        nationality: e.nationality || null,
        latin_name: e.latin_name || null,
        wikipedia_url: e.wikipedia_url || null,
        website_url: e.website_url || null,
      };
      const ins = await fetch(`${url}/rest/v1/person_profiles`, {
        method: 'POST',
        headers,
        body: JSON.stringify(insertBody),
      });
      if (!ins.ok) {
        console.error(`Insert failed for ${item.person_name}: ${await ins.text()}`);
        continue;
      }
      applied++;
      continue;
    }

    const patch = {};
    for (const col of ['bio', 'birth_year', 'death_year', 'nationality', 'latin_name', 'wikipedia_url', 'website_url']) {
      if ((!existing[col] || !String(existing[col]).trim()) && e[col] && String(e[col]).trim()) {
        patch[col] = String(e[col]).trim();
      }
    }
    if (Object.keys(patch).length > 0) {
      const upd = await fetch(`${url}/rest/v1/person_profiles?id=eq.${encodeURIComponent(existing.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (!upd.ok) {
        console.error(`Update failed for ${item.person_name}: ${await upd.text()}`);
        continue;
      }
      applied++;
    }
  }
  console.log(`Applied person_profiles updates/inserts for ${applied} people.`);
}

async function executeWorksApply(approvedItems) {
  const { url, key } = getSupabaseCreds({ requireService: true });
  const headers = buildServiceHeaders(key, {
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  });
  const readHeaders = buildServiceHeaders(key);

  let updatedWorks = 0;
  let insertedRefs = 0;

  for (const item of approvedItems) {
    const e = item.enrichment || {};
    const liveRes = await fetch(
      `${url}/rest/v1/works?id=eq.${encodeURIComponent(item.work_id)}&select=id,original_title,title_en,written_year,written_year_calendar`,
      { headers: readHeaders }
    );
    if (!liveRes.ok) {
      console.error(`Lookup failed for work ${item.work_id}: ${liveRes.status}`);
      continue;
    }
    const [liveWork] = await liveRes.json();
    if (!liveWork) continue;

    const patch = {};
    if ((!liveWork.original_title || !liveWork.original_title.trim()) && e.original_title?.trim()) {
      patch.original_title = e.original_title.trim();
    }
    if ((!liveWork.title_en || !liveWork.title_en.trim()) && e.title_en?.trim()) {
      patch.title_en = e.title_en.trim();
    }
    if (
      liveWork.written_year == null &&
      Number.isInteger(e.written_year) &&
      e.written_year !== 0 &&
      e.written_year >= -1000 &&
      e.written_year <= 2100
    ) {
      patch.written_year = e.written_year;
      if (e.written_year_calendar === 'solar' || e.written_year_calendar === 'gregorian') {
        patch.written_year_calendar = e.written_year_calendar;
      }
    }

    if (Object.keys(patch).length > 0) {
      const upd = await fetch(`${url}/rest/v1/works?id=eq.${encodeURIComponent(item.work_id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (!upd.ok) {
        console.error(`Update failed for work ${item.work_id}: ${await upd.text()}`);
      } else {
        updatedWorks++;
      }
    }

    const wikiUrl = e.wikipedia_url_fa || e.wikipedia_url_en;
    const wikiTitle = e.wikipedia_url_fa ? 'ویکی‌پدیا (فارسی)' : 'Wikipedia';
    if (wikiUrl && /^https?:\/\//.test(wikiUrl)) {
      for (const edId of item.edition_ids || []) {
        const refCheck = await fetch(
          `${url}/rest/v1/external_references?farsi_edition_id=eq.${encodeURIComponent(edId)}&url=eq.${encodeURIComponent(wikiUrl)}&select=id`,
          { headers: readHeaders }
        );
        if (!refCheck.ok) continue;
        const existingRefs = await refCheck.json();
        if (Array.isArray(existingRefs) && existingRefs.length === 0) {
          const insRef = await fetch(`${url}/rest/v1/external_references`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              farsi_edition_id: edId,
              url: wikiUrl,
              ref_type: 'article',
              title: wikiTitle,
            }),
          });
          if (insRef.ok) insertedRefs++;
        }
      }
    }
  }

  console.log(`Updated ${updatedWorks} works and inserted ${insertedRefs} Wikipedia external_references.`);
}

async function runApply(flags) {
  const type = flags.type;
  if (type !== 'people' && type !== 'works') {
    throw new Error('Missing or invalid --type. Pass --type people or --type works.');
  }

  const defaultIn = type === 'people' ? DEFAULT_PEOPLE_OUT : DEFAULT_WORKS_OUT;
  const inPath = path.resolve(process.cwd(), flags.in || defaultIn);
  if (!fs.existsSync(inPath)) {
    throw new Error(`Workbook not found: ${inPath}`);
  }

  const workbook = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  const approvedItems = (workbook.items || []).filter((it) => it.approved === true);

  const outSqlPath =
    typeof flags['out-sql'] === 'string' && flags['out-sql'].trim()
      ? path.resolve(process.cwd(), flags['out-sql'].trim())
      : null;

  if (outSqlPath) {
    const { sql, statementCount } =
      type === 'people'
        ? buildPeopleEnrichmentSql(approvedItems)
        : buildWorksEnrichmentSql(approvedItems);
    fs.mkdirSync(path.dirname(outSqlPath), { recursive: true });
    fs.writeFileSync(outSqlPath, sql, 'utf8');
    console.log(
      `Generated idempotent ${type} SQL (${statementCount} statements) at ${outSqlPath}`
    );
    if (!flags.execute) return;
  }

  if (!flags.execute) {
    console.log(`[DRY RUN] ${approvedItems.length} approved ${type} items ready:`);
    for (const item of approvedItems.slice(0, 15)) {
      console.log(
        `  - ${type === 'people' ? `${item.person_name} (${item.role})` : item.title_fa}: fields=[${(item.filled_fields || []).join(', ')}]`
      );
    }
    if (approvedItems.length > 15) {
      console.log(`  ... and ${approvedItems.length - 15} more.`);
    }
    console.log('Re-run with --out-sql <path> or --execute to apply.');
    return;
  }

  if (type === 'people') {
    await executePeopleApply(approvedItems);
  } else {
    await executeWorksApply(approvedItems);
  }
}

async function main() {
  loadEnvFiles();
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (!command || command === '--help' || command === '-h' || flags.help) {
    printHelp();
    return;
  }

  if (command === 'people') {
    await runPeople(flags);
  } else if (command === 'works') {
    await runWorks(flags);
  } else if (command === 'apply') {
    await runApply(flags);
  } else {
    console.error(`Unknown subcommand: ${command}`);
    printHelp();
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exitCode = 1;
});
