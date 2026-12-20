#!/usr/bin/env node
/**
 * Phase C CLI: Concord Theatricals & Dramatists Play Service Theatrical Metrics Backfill
 * Queries Concord Theatricals and/or Dramatists Play Service for works with Latin/English titles
 * that still have missing cast_total or duration_minutes, generating fill-empty-only idempotent SQL for:
 *   - farsi_editions.cast_men / cast_women / cast_nonspecific / cast_total (only when all 4 are NULL)
 *   - farsi_editions.duration_minutes (only when NULL)
 *   - external_references (verified Concord / DPS show pages)
 *
 * Usage:
 *   node scripts/phaseC-enrich.mjs run [--limit 20] [--offset 0] [--source concord,dps] [--delay 800] [--retries 2] [--debug] [--include-complete] [--retry-from backups/phasec.json] [--out backups/phasec.json] [--sql backups/phasec.sql] [--cache backups/phasec-cache.json] [--no-cache]
 *   node scripts/phaseC-enrich.mjs apply [--in backups/phasec.json] [--sql backups/phasec.sql]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildConcordSearchUrl,
  buildDpsSearchUrl,
  buildPhaseCSql,
  extractConcordSearchResults,
  extractConcordShowMetadata,
  extractDpsPlayMetadata,
  extractDpsSearchResults,
  stripHtml,
} from './phaseCEnricher.mjs';

const USER_AGENT =
  'Mozilla/5.0 (compatible; FarsiPlaysDB/1.0; +https://farsiplays.netlify.app; theatrical-metadata-enrichment)';
const VALID_SOURCES = new Set(['concord', 'dps']);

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

function parseSources(raw) {
  if (!raw || raw === 'all') return ['concord', 'dps'];
  const list = String(raw)
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const valid = [...new Set(list.filter((s) => VALID_SOURCES.has(s)))];
  if (valid.length === 0) {
    throw new Error(`Invalid --source "${raw}". Expected concord, dps, or concord,dps`);
  }
  return valid;
}

function parseArgs(argv) {
  const args = {
    cmd: argv[0] || 'run',
    limit: 0,
    offset: 0,
    delay: 800,
    retries: 2,
    sources: ['concord', 'dps'],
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
      else if (flag === '--delay') args.delay = Math.max(150, Number(value) || 800);
      else if (flag === '--retries') args.retries = Math.max(0, Math.min(5, Number(value) || 0));
      else if (flag === '--source') args.sources = parseSources(value);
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
  const counts = { concord: 0, dps: 0 };
  const dir = path.resolve(process.cwd(), 'backups', 'debug');

  function ensureDir() {
    if (enabled) fs.mkdirSync(dir, { recursive: true });
  }

  return {
    log(source, msg) {
      if (enabled) console.log(`[debug:${source}] ${msg}`);
    },
    saveHtml(source, label, html, meta = {}) {
      if (!enabled) return;
      counts[source] = (counts[source] || 0) + 1;
      if (counts[source] > 6) return;
      ensureDir();
      const safeLabel = String(label).replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40);
      const file = path.join(dir, `${source}-${counts[source]}-${safeLabel}.html`);
      const header = `<!-- url: ${meta.url || ''} | status: ${meta.status ?? ''} | len: ${String(html || '').length} -->\n`;
      fs.writeFileSync(file, header + String(html || ''), 'utf8');
      console.log(`[debug:${source}] saved ${path.relative(process.cwd(), file)} (${String(html || '').length} chars)`);
    },
  };
}

function detectBlockPage(status, html) {
  if (status === 403 || status === 503) {
    if (/cloudflare|cf-challenge|just a moment|attention required/i.test(html)) return 'cloudflare_challenge';
  }
  if (/just a moment\.\.\.|checking your browser before accessing/i.test(html)) return 'cloudflare_challenge';
  return null;
}

async function fetchHtmlWithRetry(url, maxRetries = 2) {
  let lastErr = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(15000),
      });
      const html = await res.text();
      if (res.status === 429 || res.status === 502 || res.status === 504) {
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        if (attempt < maxRetries) {
          await sleep(1200 * (attempt + 1));
          continue;
        }
      }
      return { res, html, finalUrl: res.url || url };
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await sleep(900 * (attempt + 1));
      }
    }
  }
  throw lastErr || new Error(`Failed to fetch ${url}`);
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

async function lookupFromSource(source, targetTitle, targetAuthors, opts) {
  const { delayMs, retries, debug } = opts;
  const isConcord = source === 'concord';
  const searchUrl = isConcord ? buildConcordSearchUrl(targetTitle) : buildDpsSearchUrl(targetTitle);
  const errors = [];

  try {
    const { res, html, finalUrl } = await fetchHtmlWithRetry(searchUrl, retries);
    const blocked = detectBlockPage(res.status, html);
    if (blocked) {
      debug.log(source, `BLOCKED (${blocked}) HTTP ${res.status} on ${searchUrl}`);
      debug.saveHtml(source, `blocked_${res.status}`, html, { url: finalUrl, status: res.status });
      return { match: null, errors: [`${source}_search: ${blocked} (HTTP ${res.status})`] };
    }
    if (!res.ok) {
      debug.log(source, `search HTTP ${res.status} for "${targetTitle}"`);
      debug.saveHtml(source, `search_http_${res.status}`, html, { url: finalUrl, status: res.status });
      return { match: null, errors: [`${source}_search: HTTP ${res.status}`] };
    }

    const candidates = isConcord
      ? extractConcordSearchResults(html, 3)
      : extractDpsSearchResults(html, 3);
    debug.log(source, `search "${targetTitle}" -> HTTP ${res.status} len=${html.length} hits=${candidates.length}`);

    if (candidates.length === 0) {
      debug.saveHtml(source, 'search_0_hits', html, { url: finalUrl, status: res.status });
      if (debug) {
        debug.log(source, `0-hit snippet: ${stripHtml(html).slice(0, 140)}`);
      }
      return { match: null, errors };
    }

    for (const candidate of candidates) {
      await sleep(delayMs);
      const detail = await fetchHtmlWithRetry(candidate.url, retries);
      const detailBlocked = detectBlockPage(detail.res.status, detail.html);
      if (detailBlocked) {
        debug.log(source, `detail BLOCKED (${detailBlocked}) HTTP ${detail.res.status} for ${candidate.url}`);
        debug.saveHtml(source, `detail_blocked_${detail.res.status}`, detail.html, {
          url: detail.finalUrl,
          status: detail.res.status,
        });
        errors.push(`${source}_detail: ${detailBlocked} (HTTP ${detail.res.status})`);
        break;
      }
      if (!detail.res.ok) {
        errors.push(`${source}_detail: HTTP ${detail.res.status} for ${candidate.url}`);
        continue;
      }
      const parsed = isConcord
        ? extractConcordShowMetadata(detail.html, detail.finalUrl, { targetTitle, targetAuthors })
        : extractDpsPlayMetadata(detail.html, detail.finalUrl, { targetTitle, targetAuthors });
      debug.log(
        source,
        `detail ${candidate.url} -> ${parsed ? `MATCH cast=${parsed.cast_total} dur=${parsed.duration_minutes} (${parsed.verification})` : 'rejected (title/author mismatch)'}`
      );
      if (parsed) {
        if (parsed.cast_total === null && parsed.duration_minutes === null) {
          debug.saveHtml(source, 'detail_no_metrics', detail.html, {
            url: detail.finalUrl,
            status: detail.res.status,
          });
        }
        return { match: parsed, errors };
      }
    }
  } catch (err) {
    errors.push(`${source}: ${formatError(err)}`);
    debug.log(source, `FAILED: ${formatError(err)}`);
  }

  return { match: null, errors };
}

function mergeMetrics(matches) {
  let cast = {
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    cast_raw: null,
  };
  let duration = { duration_minutes: null, duration_raw: null };
  const references = [];
  const sourcesMatched = [];

  for (const m of matches) {
    if (!m) continue;
    sourcesMatched.push(m.source);
    if (m.url) {
      references.push({
        ref_type: 'article',
        title: `${m.title} (${m.source === 'concord' ? 'Concord Theatricals' : 'Dramatists Play Service'})`,
        url: m.url,
      });
    }
    if (m.cast_total !== null) {
      const hasNewBreakdown = m.cast_men !== null && m.cast_women !== null;
      const hasOldBreakdown = cast.cast_men !== null && cast.cast_women !== null;
      if (cast.cast_total === null || (!hasOldBreakdown && hasNewBreakdown)) {
        cast = {
          cast_men: m.cast_men,
          cast_women: m.cast_women,
          cast_nonspecific: m.cast_nonspecific,
          cast_total: m.cast_total,
          cast_raw: m.cast_raw,
        };
      }
    }
    if (duration.duration_minutes === null && m.duration_minutes !== null) {
      duration = {
        duration_minutes: m.duration_minutes,
        duration_raw: m.duration_raw,
      };
    }
  }

  return { ...cast, ...duration, references, sources_matched: [...new Set(sourcesMatched)] };
}

async function enrichWork(work, opts) {
  const targetTitle = (work.title_en || work.original_title || '').trim();
  const targetAuthors = Array.isArray(work.playwright_latin)
    ? work.playwright_latin.filter(Boolean)
    : work.playwright_latin
      ? [work.playwright_latin]
      : [];

  const matches = [];
  const errors = [];

  for (let i = 0; i < opts.sources.length; i++) {
    const source = opts.sources[i];
    if (i > 0) await sleep(opts.delayMs);
    const { match, errors: srcErrors } = await lookupFromSource(source, targetTitle, targetAuthors, opts);
    errors.push(...srcErrors);
    if (match) matches.push(match);
    // Skip secondary source if we already have BOTH a full cast breakdown and duration
    const merged = mergeMetrics(matches);
    const hasComplete =
      merged.cast_total !== null &&
      merged.cast_men !== null &&
      merged.duration_minutes !== null;
    if (hasComplete) break;
  }

  const merged = mergeMetrics(matches);
  const hasMetrics = merged.cast_total !== null || merged.duration_minutes !== null;
  const approved = hasMetrics || merged.references.length > 0;

  return {
    approved,
    work_id: work.id,
    edition_ids: work.editions.map((e) => e.id),
    title_fa: work.editions[0]?.title_fa || null,
    title_en: targetTitle,
    playwright_latin: targetAuthors,
    sources_matched: merged.sources_matched,
    cast_men: merged.cast_men,
    cast_women: merged.cast_women,
    cast_nonspecific: merged.cast_nonspecific,
    cast_total: merged.cast_total,
    cast_raw: merged.cast_raw,
    duration_minutes: merged.duration_minutes,
    duration_raw: merged.duration_raw,
    references: merged.references,
    errors,
  };
}

function summarize(items) {
  let approved = 0;
  let withCast = 0;
  let withDuration = 0;
  let refsOnly = 0;
  let notFound = 0;
  let fetchErrors = 0;

  for (const item of items) {
    if (Array.isArray(item.errors) && item.errors.length > 0) fetchErrors += 1;
    if (!item.approved) {
      notFound += 1;
      continue;
    }
    approved += 1;
    if (item.cast_total !== null) withCast += 1;
    if (item.duration_minutes !== null) withDuration += 1;
    if (item.cast_total === null && item.duration_minutes === null) refsOnly += 1;
  }

  return { approved, with_cast: withCast, with_duration: withDuration, refs_only: refsOnly, not_found: notFound, fetch_errors: fetchErrors };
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
      `Generated ${args.sql}: ${result.statementCount} statements (${result.castUpdates} cast updates, ${result.durationUpdates} duration updates, ${result.externalRefsInserts} refs)`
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
    `Loaded ${allTargets.length} candidate work(s); processing ${targets.length} (source=${args.sources.join(',')}, delay=${args.delay}ms, retries=${args.retries})...`
  );

  const cache = loadCache(args.cache, args.noCache);
  const cacheKeyPrefix = `${args.sources.join(',')}:`;
  const items = [];
  let cacheHits = 0;

  for (let i = 0; i < targets.length; i++) {
    const work = targets[i];
    const cacheKey = `${cacheKeyPrefix}${work.id}`;
    let rec;
    if (!args.noCache && cache[cacheKey] && (!Array.isArray(cache[cacheKey].errors) || cache[cacheKey].errors.length === 0)) {
      rec = { ...cache[cacheKey], edition_ids: work.editions.map((e) => e.id) };
      cacheHits += 1;
    } else {
      rec = await enrichWork(work, {
        sources: args.sources,
        delayMs: args.delay,
        retries: args.retries,
        debug,
      });
      if (!args.noCache && rec.errors.length === 0) {
        cache[cacheKey] = rec;
      }
      await sleep(args.delay);
    }

    items.push(rec);

    if ((i + 1) % 10 === 0 || i + 1 === targets.length) {
      const s = summarize(items);
      console.log(
        `Progress: ${i + 1}/${targets.length} | approved=${s.approved} | cast=${s.with_cast} | duration=${s.with_duration} | cache_hits=${cacheHits} | errors=${s.fetch_errors}`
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
        sources: args.sources,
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
    `SQL: ${args.sql} (${sqlRes.statementCount} statements: ${sqlRes.castUpdates} cast updates, ${sqlRes.durationUpdates} duration updates, ${sqlRes.externalRefsInserts} refs)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
