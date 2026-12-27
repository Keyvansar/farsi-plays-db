#!/usr/bin/env node
/**
 * Phase C CLI: Concord Theatricals (incl. Dramatists Play Service, Samuel French, Playscripts)
 * theatrical metrics backfill.
 *
 * Dynamically discovers Concord's public Algolia search config from concordtheatricals.com
 * and queries `production_us_products_perform` JSON directly (dramatists.com now redirects
 * to Concord and its catalog lives inside the same index).
 *
 * Generates fill-empty-only idempotent SQL for:
 *   - farsi_editions.cast_men / cast_women / cast_nonspecific / cast_total (only when all 4 are NULL)
 *   - farsi_editions.duration_minutes (only when NULL and exact/narrow approximation)
 *   - external_references (verified Concord / DPS / Samuel French / Playscripts pages)
 *
 * Usage:
 *   node scripts/phaseC-enrich.mjs run [--limit 20] [--offset 0] [--delay 350] [--retries 2] [--debug] [--include-complete] [--retry-from backups/phasec.json] [--out backups/phasec.json] [--sql backups/phasec.sql] [--cache backups/phasec-cache.json] [--no-cache]
 *   node scripts/phaseC-enrich.mjs apply [--in backups/phasec.json] [--sql backups/phasec.sql]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildPhaseCSql,
  canReusePhaseCCacheEntry,
  CONCORD_BASE_URL,
  extractConcordAlgoliaConfig,
  extractConcordAlgoliaHit,
} from './lib/phaseCEnricher.mjs';

const USER_AGENT =
  'Mozilla/5.0 (compatible; FarsiPlaysDB/1.0; +https://farsiplays.netlify.app; theatrical-metadata-enrichment)';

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
  const args = {
    cmd: argv[0] || 'run',
    limit: 0,
    offset: 0,
    delay: 350,
    retries: 2,
    out: 'backups/phasec.json',
    sql: 'backups/phasec.sql',
    in: 'backups/phasec.json',
    cache: 'backups/phasec-cache.json',
    noCache: false,
    debug: false,
    includeComplete: false,
    retryFrom: '',
  };

  for (let i = 1; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--no-cache') {
      args.noCache = true;
      continue;
    }
    if (flag === '--debug') {
      args.debug = true;
      continue;
    }
    if (flag === '--include-complete') {
      args.includeComplete = true;
      continue;
    }
    if (
      flag === '--limit' ||
      flag === '--offset' ||
      flag === '--delay' ||
      flag === '--retries' ||
      flag === '--source' ||
      flag === '--out' ||
      flag === '--sql' ||
      flag === '--in' ||
      flag === '--cache' ||
      flag === '--retry-from'
    ) {
      const value = argv[++i];
      if (!value || value.startsWith('--')) {
        throw new Error(`Missing value for flag ${flag}`);
      }
      if (flag === '--limit') args.limit = Math.max(0, Number(value) || 0);
      else if (flag === '--offset') args.offset = Math.max(0, Number(value) || 0);
      else if (flag === '--delay') args.delay = Math.max(100, Number(value) || 350);
      else if (flag === '--retries') args.retries = Math.max(0, Math.min(5, Number(value) || 0));
      else if (flag === '--out') args.out = value;
      else if (flag === '--sql') args.sql = value;
      else if (flag === '--in') args.in = value;
      else if (flag === '--cache') args.cache = value;
      else if (flag === '--retry-from') args.retryFrom = value;
    }
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function formatError(err) {
  if (!err) return 'unknown_error';
  const cause = err.cause?.code || err.cause?.message;
  return cause ? `${err.message} (${cause})` : err.message || String(err);
}

function createDebugger(enabled) {
  return {
    log(msg) {
      if (enabled) console.log(`[debug:concord] ${msg}`);
    },
  };
}

async function fetchWithRetry(url, init = {}, maxRetries = 2) {
  let lastErr = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504) {
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        if (attempt < maxRetries) {
          await sleep(1000 * (attempt + 1));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await sleep(800 * (attempt + 1));
      }
    }
  }
  throw lastErr || new Error(`Failed to fetch ${url}`);
}

async function discoverConcordAlgoliaConfig(retries, debug) {
  const res = await fetchWithRetry(
    `${CONCORD_BASE_URL}/search`,
    {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    },
    retries
  );
  if (!res.ok) {
    throw new Error(`Failed to load Concord search page to discover Algolia config: HTTP ${res.status}`);
  }
  const html = await res.text();
  const cfg = extractConcordAlgoliaConfig(html);
  if (!cfg) {
    throw new Error('Could not find algoliaAppId/algoliaSearchKey in Concord HTML');
  }
  debug.log(`discovered Algolia index=${cfg.indexProducts} appId=${cfg.appId}`);
  return cfg;
}

async function queryAlgolia(cfg, query, retries, debug) {
  const hosts = [
    `https://${cfg.appId}-dsn.algolia.net`,
    `https://${cfg.appId}.algolianet.com`,
  ];
  let lastError = null;
  for (const host of hosts) {
    const url = `${host}/1/indexes/${encodeURIComponent(cfg.indexProducts)}/query`;
    const res = await fetchWithRetry(
      url,
      {
        method: 'POST',
        headers: {
          'X-Algolia-Application-Id': cfg.appId,
          'X-Algolia-API-Key': cfg.searchKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: CONCORD_BASE_URL,
          Referer: `${CONCORD_BASE_URL}/search`,
          'User-Agent': USER_AGENT,
        },
        body: JSON.stringify({ query, hitsPerPage: 8 }),
      },
      retries
    );
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data?.hits) ? data.hits : [];
    }
    const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (debug) debug.log(`Algolia ${res.status} on ${host}: ${body || '(empty body)'}`);
    lastError = new Error(`Algolia HTTP ${res.status} for query "${query}"${body ? ` — ${body}` : ''}`);
    // Do not retry alternate host on 400; only retry on 403/network-level issues
    if (res.status !== 403) break;
  }
  throw lastError || new Error(`Algolia request failed for query "${query}"`);
}

function loadCache(cachePath, disabled) {
  if (disabled || !cachePath || !fs.existsSync(cachePath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cachePath, cache, disabled) {
  if (disabled || !cachePath) return;
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
}

function buildSupabaseHeaders(key) {
  const headers = { apikey: key };
  if (!key.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function fetchTargetWorks(supabaseUrl, key, includeComplete) {
  const headers = buildSupabaseHeaders(key);
  const works = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const url = `${supabaseUrl}/rest/v1/works?select=id,title_en,original_title,playwright_latin,source_language&limit=${pageSize}&offset=${offset}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Failed to fetch works: ${res.status} ${await res.text()}`);
    const batch = await res.json();
    works.push(...batch);
    if (batch.length < pageSize) break;
  }

  const editionsByWork = new Map();
  for (let offset = 0; ; offset += pageSize) {
    const url = `${supabaseUrl}/rest/v1/farsi_editions?select=id,work_id,title_fa,cast_men,cast_women,cast_nonspecific,cast_total,duration_minutes&limit=${pageSize}&offset=${offset}`;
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
    .filter((w) => w.editions.length > 0)
    .filter((w) => {
      if (includeComplete) return true;
      return w.editions.some((e) => {
        const missingCast =
          e.cast_total === null &&
          e.cast_men === null &&
          e.cast_women === null &&
          e.cast_nonspecific === null;
        const missingDuration = e.duration_minutes === null;
        return missingCast || missingDuration;
      });
    });
}

function loadRetryFilterIds(retryFromPath) {
  if (!retryFromPath) return null;
  const full = path.resolve(process.cwd(), retryFromPath);
  if (!fs.existsSync(full)) throw new Error(`Retry file not found: ${retryFromPath}`);
  const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  const ids = new Set();
  for (const item of items) {
    if (!item?.work_id) continue;
    const hasError = Array.isArray(item.errors) && item.errors.length > 0;
    const notFound = !item.approved;
    if (hasError || notFound) ids.add(item.work_id);
  }
  return ids;
}

function scoreMatch(match) {
  let score = 0;
  if (match.cast_men !== null && match.cast_women !== null) score += 4;
  else if (match.cast_total !== null) score += 2;
  if (match.duration_minutes !== null) score += 2;
  else if (match.duration_raw) score += 1;
  if (/dramatists play service|samuel french/i.test(match.imprint || '')) score += 1;
  return score;
}

function buildSearchQueries(targetTitle, targetAuthors) {
  const queries = [];
  const seen = new Set();
  const push = (q) => {
    const clean = String(q || '').replace(/\s+/g, ' ').trim();
    if (!clean || seen.has(clean.toLowerCase())) return;
    seen.add(clean.toLowerCase());
    queries.push(clean);
  };

  push(targetTitle);
  const stripped = targetTitle.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (stripped && stripped !== targetTitle) push(stripped);

  const firstAuthor = targetAuthors[0] || '';
  const authorParts = firstAuthor.split(/\s+/).filter(Boolean);
  const surname = authorParts[authorParts.length - 1] || '';
  if (surname.length >= 3) push(`${stripped || targetTitle} ${surname}`);

  return queries;
}

async function enrichWork(work, cfg, opts) {
  const targetTitle = (work.title_en || work.original_title || '').trim();
  const targetAuthors = Array.isArray(work.playwright_latin)
    ? work.playwright_latin.filter(Boolean)
    : work.playwright_latin
      ? [work.playwright_latin]
      : [];

  const queries = buildSearchQueries(targetTitle, targetAuthors);
  const verifiedMatches = [];
  const seenUrls = new Set();
  const errors = [];

  for (let i = 0; i < queries.length; i++) {
    const q = queries[i];
    if (i > 0) await sleep(opts.delayMs);
    try {
      const hits = await queryAlgolia(cfg, q, opts.retries, opts.debug);
      opts.debug.log(`query "${q}" -> ${hits.length} hit(s)`);
      for (const hit of hits) {
        const parsed = extractConcordAlgoliaHit(hit, {
          targetTitle,
          targetAuthors,
        });
        if (!parsed) continue;
        const key = parsed.url || parsed.title;
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        verifiedMatches.push(parsed);
      }
      if (verifiedMatches.length > 0) break;
    } catch (err) {
      errors.push(`concord_algolia: ${formatError(err)}`);
      opts.debug.log(`FAILED "${q}": ${formatError(err)}`);
      break;
    }
  }

  verifiedMatches.sort((a, b) => scoreMatch(b) - scoreMatch(a));
  const best = verifiedMatches[0] || null;

  if (best) {
    opts.debug.log(
      `MATCH "${targetTitle}" -> "${best.title}" [${best.imprint}] cast=${best.cast_total} (${best.cast_men}M/${best.cast_women}W/${best.cast_nonspecific}X) dur=${best.duration_minutes ?? best.duration_raw ?? 'null'}`
    );
  } else {
    opts.debug.log(`no verified match for "${targetTitle}" (authors: ${targetAuthors.join(', ') || 'none'})`);
  }

  const references = best?.url
    ? [
        {
          ref_type: 'article',
          title: `${best.title} (${best.imprint || 'Concord Theatricals'})`,
          url: best.url,
        },
      ]
    : [];

  const isAuthorVerified = Boolean(
    best && (best.verification === 'author_verified' || best.verification === 'author_text_verified')
  );
  const approved = isAuthorVerified;
  const needs_review = Boolean(best && !isAuthorVerified);

  return {
    approved,
    needs_review,
    verification: best?.verification || null,
    manual_review: null,
    work_id: work.id,
    edition_ids: work.editions.map((e) => e.id),
    title_fa: work.editions[0]?.title_fa || null,
    title_en: targetTitle,
    playwright_latin: targetAuthors,
    sources_matched: best ? ['concord'] : [],
    imprint: best?.imprint || null,
    matched_title: best?.title || null,
    cast_men: best?.cast_men ?? null,
    cast_women: best?.cast_women ?? null,
    cast_nonspecific: best?.cast_nonspecific ?? null,
    cast_total: best?.cast_total ?? null,
    cast_raw: best?.cast_raw ?? null,
    duration_minutes: best?.duration_minutes ?? null,
    duration_raw: best?.duration_raw ?? null,
    references,
    errors,
  };
}

function summarize(items) {
  let approved = 0;
  let needsReview = 0;
  let withCast = 0;
  let withDuration = 0;
  let refsOnly = 0;
  let notFound = 0;
  let fetchErrors = 0;

  for (const item of items) {
    if (Array.isArray(item.errors) && item.errors.length > 0) fetchErrors += 1;
    if (!item.approved) {
      if (item.needs_review) needsReview += 1;
      else notFound += 1;
      continue;
    }
    approved += 1;
    if (item.cast_total !== null) withCast += 1;
    if (item.duration_minutes !== null) withDuration += 1;
    if (item.cast_total === null && item.duration_minutes === null) refsOnly += 1;
  }

  return {
    approved,
    needs_review: needsReview,
    with_cast: withCast,
    with_duration: withDuration,
    refs_only: refsOnly,
    not_found: notFound,
    fetch_errors: fetchErrors,
  };
}

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));

  if (args.cmd === 'apply') {
    const data = JSON.parse(fs.readFileSync(args.in, 'utf8'));
    const items = Array.isArray(data.items) ? data.items : [];
    const result = buildPhaseCSql(items);
    fs.mkdirSync(path.dirname(args.sql), { recursive: true });
    fs.writeFileSync(args.sql, result.sql, 'utf8');
    console.log(
      `Generated ${args.sql}: ${result.statementCount} statements (${result.castUpdates} cast updates, ${result.durationUpdates} duration updates, ${result.externalRefsInserts} refs, ${result.manualReviewAuditInserts} review-audit, ${result.manualApprovedCount} manual-review, ${result.skippedUnverifiedCount} skipped-unverified)`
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

  const debug = createDebugger(args.debug);
  const algoliaCfg = await discoverConcordAlgoliaConfig(args.retries, debug);
  const retryIds = loadRetryFilterIds(args.retryFrom);
  if (retryIds) {
    console.log(`Retry filter loaded ${retryIds.size} work(s) from ${args.retryFrom} (errors + not_found).`);
  }

  console.log('Fetching target works with Latin/English titles...');
  let allTargets = await fetchTargetWorks(supabaseUrl, supabaseKey, args.includeComplete);
  if (retryIds) {
    allTargets = allTargets.filter((w) => retryIds.has(w.id));
  }

  const sliced = allTargets.slice(args.offset);
  const targets = args.limit > 0 ? sliced.slice(0, args.limit) : sliced;
  console.log(
    `Loaded ${allTargets.length} candidate work(s); processing ${targets.length} via Concord Algolia (${algoliaCfg.indexProducts}, delay=${args.delay}ms, retries=${args.retries})...`
  );

  const cache = loadCache(args.cache, args.noCache);
  const cacheKeyPrefix = 'concord-algolia:';
  const items = [];
  let cacheHits = 0;

  for (let i = 0; i < targets.length; i++) {
    const work = targets[i];
    const cacheKey = `${cacheKeyPrefix}${work.id}`;
    const forceBypass = Boolean(retryIds && retryIds.has(work.id));
    let rec;
    if (canReusePhaseCCacheEntry(cache[cacheKey], work, { noCache: args.noCache, forceBypass })) {
      rec = { ...cache[cacheKey], edition_ids: work.editions.map((e) => e.id) };
      cacheHits += 1;
    } else {
      rec = await enrichWork(work, algoliaCfg, {
        delayMs: args.delay,
        retries: args.retries,
        debug,
      });
      if (!args.noCache && rec.errors.length === 0 && !rec.needs_review) {
        cache[cacheKey] = rec;
      }
      await sleep(args.delay);
    }

    items.push(rec);

    if ((i + 1) % 25 === 0 || i + 1 === targets.length) {
      const s = summarize(items);
      console.log(
        `Progress: ${i + 1}/${targets.length} | approved=${s.approved} | needs_review=${s.needs_review} | cast=${s.with_cast} | duration=${s.with_duration} | cache_hits=${cacheHits} | errors=${s.fetch_errors}`
      );
      saveCache(args.cache, cache, args.noCache);
    }
  }

  saveCache(args.cache, cache, args.noCache);

  const summary = summarize(items);
  fs.mkdirSync(path.dirname(args.out), { recursive: true });
  fs.writeFileSync(
    args.out,
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        source: 'concord_algolia',
        index: algoliaCfg.indexProducts,
        total_candidates: allTargets.length,
        processed_count: targets.length,
        summary,
        items,
      },
      null,
      2
    ),
    'utf8'
  );

  const sqlRes = buildPhaseCSql(items);
  fs.mkdirSync(path.dirname(args.sql), { recursive: true });
  fs.writeFileSync(args.sql, sqlRes.sql, 'utf8');

  console.log(`Saved report to ${args.out}`);
  console.log('Summary:', JSON.stringify(summary, null, 2));
  console.log(
    `SQL: ${args.sql} (${sqlRes.statementCount} statements: ${sqlRes.castUpdates} cast updates, ${sqlRes.durationUpdates} duration updates, ${sqlRes.externalRefsInserts} refs, ${sqlRes.manualReviewAuditInserts} review-audit, ${sqlRes.manualApprovedCount} manual-review, ${sqlRes.skippedUnverifiedCount} skipped-unverified)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
