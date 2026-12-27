#!/usr/bin/env node
/**
 * Phase B CLI: International Theatrical Metadata Backfill
 * Queries Open Library + Wikipedia EN for works with English/Latin titles
 * to generate fill-empty-only idempotent SQL for:
 *   - works.written_year & works.written_year_calendar
 *   - external_references (Open Library + author-verified Wikipedia EN article links)
 *
 * NOTE: Foreign Open Library page counts are NOT written to farsi_editions.page_count
 * (they are stored strictly as informational open_library_page_count_ref in JSON).
 *
 * Usage:
 *   node scripts/phaseB-enrich.mjs run [--limit 20] [--out backups/phaseb.json] [--sql backups/phaseb.sql]
 *   node scripts/phaseB-enrich.mjs apply [--in backups/phaseb.json] [--sql backups/phaseb.sql]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildPhaseBSql,
  extractOpenLibraryEnrichment,
  extractWikipediaEnEnrichment,
} from './lib/phaseBEnricher.mjs';

const USER_AGENT = 'FarsiPlaysDB/1.0 (https://farsiplays.netlify.app; metadata-enrichment)';
const REQUEST_DELAY_MS = 150;

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.resolve(process.cwd(), file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const args = { cmd: argv[0] || 'run', limit: 0, out: 'backups/phaseb.json', sql: 'backups/phaseb.sql', in: 'backups/phaseb.json' };
  for (let i = 1; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--limit' || flag === '--out' || flag === '--sql' || flag === '--in') {
      const value = argv[++i];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for flag ${flag}`);
      }
      if (flag === '--limit') args.limit = Math.max(0, Number(value) || 0);
      else if (flag === '--out') args.out = value;
      else if (flag === '--sql') args.sql = value;
      else if (flag === '--in') args.in = value;
    }
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJsonWithRetry(url, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status === 503) {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      if (attempt === retries) return null;
      await sleep(800 * (attempt + 1));
    }
  }
  return null;
}

function buildSupabaseHeaders(key) {
  const headers = { apikey: key };
  if (!key.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchTargetWorks(supabaseUrl, key) {
  const headers = buildSupabaseHeaders(key);
  const works = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const url = `${supabaseUrl}/rest/v1/works?select=id,title_en,original_title,playwright_latin,source_language,written_year&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Failed to fetch works: ${res.status} ${await res.text()}`);
    const batch = await res.json();
    works.push(...batch);
    if (batch.length < pageSize) break;
  }

  const editionsByWork = new Map();
  for (let offset = 0; ; offset += pageSize) {
    const url = `${supabaseUrl}/rest/v1/farsi_editions?select=id,work_id,title_fa,page_count,cast_total,duration_minutes&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Failed to fetch editions: ${res.status} ${await res.text()}`);
    const batch = await res.json();
    for (const ed of batch) {
      if (!ed.work_id) continue;
      if (!editionsByWork.has(ed.work_id)) editionsByWork.set(ed.work_id, []);
      editionsByWork.get(ed.work_id).push(ed);
    }
    if (batch.length < pageSize) break;
  }

  return works
    .filter((w) => w.title_en || w.original_title)
    .map((w) => ({
      ...w,
      editions: editionsByWork.get(w.id) || [],
    }))
    .filter((w) => w.editions.length > 0);
}

async function enrichWork(work) {
  const targetTitle = (work.title_en || work.original_title || '').trim();
  const targetAuthors = Array.isArray(work.playwright_latin)
    ? work.playwright_latin.filter(Boolean)
    : work.playwright_latin
      ? [work.playwright_latin]
      : [];

  const references = [];
  const sourceLang = (work.source_language || '').trim().toLowerCase();
  let open_library_first_publish_year_ref = null;
  let open_library_page_count_ref = null;
  let hasAuthorVerifiedMatch = false;
  let hasTitleOnlyMatch = false;

  // 1. Open Library Search
  const olParams = new URLSearchParams({ title: targetTitle, limit: '3' });
  if (targetAuthors[0]) olParams.set('author', targetAuthors[0]);
  const olData = await fetchJsonWithRetry(`https://openlibrary.org/search.json?${olParams.toString()}`);
  await sleep(REQUEST_DELAY_MS);

  if (olData?.docs?.length) {
    for (const doc of olData.docs) {
      const match = extractOpenLibraryEnrichment(doc, { targetTitle, targetAuthors });
      if (match) {
        if (match.verification === 'author_verified') {
          hasAuthorVerifiedMatch = true;
        } else {
          hasTitleOnlyMatch = true;
        }
        // Keep Open Library first_publish_year & page_count strictly informational —
        // first publication year is NOT reliably the play's writing year.
        if (match.first_publish_year) open_library_first_publish_year_ref = match.first_publish_year;
        if (match.page_count) open_library_page_count_ref = match.page_count;
        if (match.url) {
          references.push({
            ref_type: 'article',
            title: `${targetTitle} (Open Library)`,
            url: match.url,
          });
        }
        break;
      }
    }
  }

  // 2. Wikipedia EN REST summary (author-verified only when targetAuthors is available)
  const slug = encodeURIComponent(targetTitle.replace(/\s+/g, '_'));
  const wikiData = await fetchJsonWithRetry(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
  await sleep(REQUEST_DELAY_MS);

  if (wikiData) {
    const wikiMatch = extractWikipediaEnEnrichment(wikiData, { targetTitle, targetAuthors });
    if (wikiMatch) {
      if (wikiMatch.verification === 'author_verified') {
        hasAuthorVerifiedMatch = true;
      } else {
        hasTitleOnlyMatch = true;
      }
      if (wikiMatch.url) {
        references.push({
          ref_type: 'article',
          title: `${wikiMatch.title} (Wikipedia EN)`,
          url: wikiMatch.url,
        });
      }
    }
  }

  const verification = hasAuthorVerifiedMatch
    ? 'author_verified'
    : hasTitleOnlyMatch
      ? 'title_only'
      : null;
  const approved = Boolean(hasAuthorVerifiedMatch && references.length > 0);
  const needs_review = Boolean(!approved && (hasTitleOnlyMatch || open_library_first_publish_year_ref));

  return {
    approved,
    needs_review,
    verification,
    manual_review: null,
    work_id: work.id,
    edition_ids: work.editions.map((e) => e.id),
    title_fa: work.editions[0]?.title_fa || null,
    title_en: targetTitle,
    source_language: sourceLang || null,
    playwright_latin: targetAuthors,
    written_year: null,
    written_year_calendar: null,
    open_library_first_publish_year_ref,
    cast_total: null,
    duration_minutes: null,
    page_count: null,
    open_library_page_count_ref,
    references,
  };
}

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));

  if (args.cmd === 'apply') {
    const data = JSON.parse(fs.readFileSync(args.in, 'utf8'));
    const items = Array.isArray(data.items) ? data.items : [];
    const result = buildPhaseBSql(items);
    fs.mkdirSync(path.dirname(args.sql), { recursive: true });
    fs.writeFileSync(args.sql, result.sql, 'utf8');
    console.log(
      `Generated ${args.sql}: ${result.statementCount} statements (${result.worksUpdates} works, ${result.editionsUpdates} editions, ${result.externalRefsInserts} refs, ${result.manualReviewAuditInserts} review-audit, ${result.manualApprovedCount} manual-review, ${result.skippedUnverifiedCount} skipped-unverified)`
    );
    return;
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing VITE_SUPABASE_URL or Supabase key in environment');
  }

  console.log('Fetching target works with Latin/English titles...');
  const allTargets = await fetchTargetWorks(supabaseUrl, supabaseKey);
  const targets = args.limit > 0 ? allTargets.slice(0, args.limit) : allTargets;
  console.log(`Found ${allTargets.length} candidate works; processing ${targets.length}...`);

  const items = [];
  let approvedCount = 0;

  for (let i = 0; i < targets.length; i++) {
    const rec = await enrichWork(targets[i]);
    items.push(rec);
    if (rec.approved) approvedCount += 1;
    if ((i + 1) % 25 === 0 || i + 1 === targets.length) {
      console.log(`Progress: ${i + 1}/${targets.length} (approved: ${approvedCount})`);
    }
  }

  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(
    args.out,
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        total_candidates: allTargets.length,
        processed_count: targets.length,
        approved_count: approvedCount,
        items,
      },
      null,
      2
    ),
    'utf8'
  );

  const sqlRes = buildPhaseBSql(items);
  fs.mkdirSync(path.dirname(args.sql), { recursive: true });
  fs.writeFileSync(args.sql, sqlRes.sql, 'utf8');

  console.log(`Done. JSON: ${args.out}`);
  console.log(
    `SQL: ${args.sql} (${sqlRes.statementCount} statements: ${sqlRes.worksUpdates} works, ${sqlRes.editionsUpdates} editions, ${sqlRes.externalRefsInserts} refs, ${sqlRes.manualReviewAuditInserts} review-audit, ${sqlRes.manualApprovedCount} manual-review, ${sqlRes.skippedUnverifiedCount} skipped-unverified)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
