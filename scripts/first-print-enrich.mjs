#!/usr/bin/env node
/**
 * Local CLI to look up and verify Iranian first-print solar years (`publication_year_solar`)
 * from the National Library of Iran OPAC (opac.nlai.ir) and ketab.ir.
 *
 * Subcommands:
 *   run   [--limit N] [--offset N] [--missing-only] [--source nlai|ketab|both]
 *         [--delay MS] [--isbn-only] [--in-json <path>] [--out backups/first-print.json]
 *   apply [--in backups/first-print.json] [--out-sql backups/first-print.sql]
 *         [--fill-only] [--execute]
 *
 * Safety:
 *   - Default mode is read-only audit + JSON report (no DB writes).
 *   - Never treats a reprint ("چاپ دوم/سوم/...") as a first print.
 *   - `apply` generates a transactional SQL file with exact previous-value WHERE guards.
 *   - `--execute` requires SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in .env / .env.local.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildFirstPrintSql,
  buildManualSearchUrls,
  evaluateFirstPrintCandidate,
  normalizeIsbn,
  parseKetabBookDetail,
  parseKetabSearchResults,
  parseNlaiFullView,
  parseNlaiSearchResults,
} from './firstPrintFinder.mjs';

const DEFAULT_OUT_JSON = 'backups/first-print.json';
const DEFAULT_OUT_SQL = 'backups/first-print.sql';
const USER_AGENT =
  'Mozilla/5.0 (compatible; farsi-plays-db/0.1; bibliographic first-print lookup)';
const FETCH_TIMEOUT_MS = 12_000;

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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printHelp() {
  console.log(`
First-Print Solar Year Lookup CLI (NLAI OPAC + ketab.ir)

Usage:
  node scripts/first-print-enrich.mjs run [options]
    --limit N            Max editions to process
    --offset N           Start offset (default: 0)
    --missing-only       Only check editions where publication_year_solar IS NULL
    --source both|nlai|ketab  Which source(s) to query (default: both)
    --delay MS           Delay between HTTP requests in ms (default: 800)
    --isbn-only          Skip editions without an ISBN
    --in-json <path>     Read edition rows from a local JSON file instead of Supabase
    --out <path>         Output report JSON (default: ${DEFAULT_OUT_JSON})

  node scripts/first-print-enrich.mjs apply [options]
    --in <path>          Input report JSON (default: ${DEFAULT_OUT_JSON})
    --out-sql <path>     Write guarded transactional SQL file (default: ${DEFAULT_OUT_SQL})
    --fill-only          Only fill NULL publication_year_solar (do not replace later years)
    --execute            Apply approved updates directly via Supabase service key
`);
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
        : 'Missing VITE_SUPABASE_URL or Supabase key in .env / .env.local (or pass --in-json <path>).'
    );
  }
  return { url, key };
}

async function fetchSupabaseEditions({ missingOnly, isbnOnly }) {
  const { url, key } = getSupabaseCreds();
  const headers = buildServiceHeaders(key);
  const pageSize = 1000;
  const rows = [];

  for (let from = 0; ; from += pageSize) {
    const query = new URLSearchParams({
      select:
        'id,work_id,book_id,title_fa,publisher,isbn,publication_year_solar,works(playwright_fa)',
      order: 'created_at.asc',
    });
    if (missingOnly) query.set('publication_year_solar', 'is.null');
    if (isbnOnly) query.set('isbn', 'not.is.null');

    const res = await fetch(`${url}/rest/v1/farsi_editions?${query.toString()}`, {
      headers: {
        ...headers,
        Range: `${from}-${from + pageSize - 1}`,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const batch = await res.json();
    rows.push(
      ...batch.map((r) => ({
        edition_id: r.id,
        work_id: r.work_id,
        book_id: r.book_id || null,
        title_fa: r.title_fa || '',
        publisher: r.publisher || '',
        isbn: r.isbn || '',
        publication_year_solar: r.publication_year_solar ?? null,
        playwright_fa: Array.isArray(r.works?.playwright_fa) ? r.works.playwright_fa : [],
      }))
    );
    if (batch.length < pageSize) break;
  }

  return rows;
}

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'fa,en;q=0.8',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return await res.text();
}

async function lookupNlai(target, delayMs) {
  const { nlai_search_url } = buildManualSearchUrls(target);
  const candidates = [];
  const errors = [];
  try {
    const html = await fetchHtml(nlai_search_url);
    const hits = parseNlaiSearchResults(html, 3);
    for (const hit of hits) {
      await sleep(delayMs);
      try {
        const detailHtml = await fetchHtml(hit.url);
        const parsed = parseNlaiFullView(detailHtml, hit.url);
        if (parsed) candidates.push(parsed);
      } catch (err) {
        errors.push(`nlai_detail: ${err.message}`);
      }
    }
  } catch (err) {
    errors.push(`nlai_search: ${err.message}`);
  }
  return { candidates, errors };
}

async function lookupKetab(target, delayMs) {
  const cleanIsbn = normalizeIsbn(target.isbn);
  const searchUrls = [
    `https://ketab.ir/search?q=${encodeURIComponent(cleanIsbn || target.title_fa || '')}`,
  ];
  if (cleanIsbn) {
    searchUrls.push(`https://db.ketab.ir/modules/Search/Default.aspx?q=${encodeURIComponent(cleanIsbn)}`);
  }

  const candidates = [];
  const errors = [];
  for (const sUrl of searchUrls) {
    try {
      const html = await fetchHtml(sUrl);
      const hits = parseKetabSearchResults(html, 3);
      for (const hit of hits) {
        await sleep(delayMs);
        try {
          const detailHtml = await fetchHtml(hit.url);
          const parsed = parseKetabBookDetail(detailHtml, hit.url);
          if (parsed) candidates.push(parsed);
        } catch (err) {
          errors.push(`ketab_detail: ${err.message}`);
        }
      }
      if (candidates.length > 0) break;
    } catch (err) {
      errors.push(`ketab_search(${sUrl}): ${err.message}`);
    }
  }
  return { candidates, errors };
}

function writeReport(outPath, payload) {
  const abs = path.resolve(process.cwd(), outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify(payload, null, 2), 'utf8');
}

async function runCommand(flags) {
  const source = String(flags.source || 'both').toLowerCase();
  if (!['both', 'nlai', 'ketab'].includes(source)) {
    throw new Error('--source must be one of: both, nlai, ketab');
  }
  const delayMs = flags.delay != null ? Number(flags.delay) : 800;
  const offset = flags.offset != null ? Number(flags.offset) : 0;
  const limit = flags.limit != null ? Number(flags.limit) : null;
  const missingOnly = Boolean(flags['missing-only']);
  const isbnOnly = Boolean(flags['isbn-only']);
  const outPath = typeof flags.out === 'string' ? flags.out : DEFAULT_OUT_JSON;

  let editions;
  if (typeof flags['in-json'] === 'string') {
    const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), flags['in-json']), 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.items || raw.editions || [];
    editions = list
      .map((r) => ({
        edition_id: r.edition_id || r.id,
        work_id: r.work_id || null,
        book_id: r.book_id || null,
        title_fa: r.title_fa || '',
        publisher: r.publisher || '',
        isbn: r.isbn || '',
        publication_year_solar: r.publication_year_solar ?? null,
        playwright_fa: Array.isArray(r.playwright_fa) ? r.playwright_fa : [],
      }))
      .filter((r) => (!missingOnly || r.publication_year_solar == null) && (!isbnOnly || Boolean(normalizeIsbn(r.isbn))));
  } else {
    editions = await fetchSupabaseEditions({ missingOnly, isbnOnly });
  }

  const slice = editions.slice(offset, limit != null ? offset + limit : undefined);
  console.log(
    `Loaded ${editions.length} candidate edition(s); processing ${slice.length} (source=${source}, delay=${delayMs}ms)...`
  );

  const items = [];
  const summary = {
    fill_missing: 0,
    earlier_first_print: 0,
    match: 0,
    needs_review: 0,
    reprint_only: 0,
    not_found: 0,
  };

  for (let i = 0; i < slice.length; i++) {
    const target = slice[i];
    const manualUrls = buildManualSearchUrls(target);
    const allCandidates = [];
    const errors = [];

    if (source === 'both' || source === 'nlai') {
      const res = await lookupNlai(target, delayMs);
      allCandidates.push(...res.candidates);
      errors.push(...res.errors);
    }
    if (source === 'both' || source === 'ketab') {
      if (source === 'both') await sleep(delayMs);
      const res = await lookupKetab(target, delayMs);
      allCandidates.push(...res.candidates);
      errors.push(...res.errors);
    }

    const evaluation = evaluateFirstPrintCandidate(target, allCandidates);
    summary[evaluation.status] = (summary[evaluation.status] || 0) + 1;

    items.push({
      edition_id: target.edition_id,
      work_id: target.work_id,
      book_id: target.book_id,
      title_fa: target.title_fa,
      publisher: target.publisher,
      isbn: target.isbn,
      playwright_fa: target.playwright_fa,
      ...evaluation,
      ...manualUrls,
      errors,
    });

    if ((i + 1) % 25 === 0 || i + 1 === slice.length) {
      writeReport(outPath, {
        generated_at: new Date().toISOString(),
        source,
        total_candidates: editions.length,
        processed_count: items.length,
        approved_count: items.filter((x) => x.approved).length,
        summary,
        items,
      });
      console.log(`Progress: ${i + 1}/${slice.length} | approved=${items.filter((x) => x.approved).length}`);
    }

    if (i + 1 < slice.length) await sleep(delayMs);
  }

  console.log(`Saved report to ${outPath}`);
  console.log('Summary:', summary);
}

async function applyCommand(flags) {
  const inPath = typeof flags.in === 'string' ? flags.in : DEFAULT_OUT_JSON;
  const outSql = typeof flags['out-sql'] === 'string' ? flags['out-sql'] : DEFAULT_OUT_SQL;
  const fillOnly = Boolean(flags['fill-only']);
  const execute = Boolean(flags.execute);

  const absIn = path.resolve(process.cwd(), inPath);
  if (!fs.existsSync(absIn)) {
    throw new Error(`Input report not found: ${absIn}`);
  }
  const report = JSON.parse(fs.readFileSync(absIn, 'utf8'));
  const items = Array.isArray(report.items) ? report.items : [];
  const { sql, editionsUpdated, booksUpdated } = buildFirstPrintSql(items, { fillOnly });

  const absSql = path.resolve(process.cwd(), outSql);
  fs.mkdirSync(path.dirname(absSql), { recursive: true });
  fs.writeFileSync(absSql, sql, 'utf8');
  console.log(`Wrote SQL to ${outSql}: ${editionsUpdated} farsi_editions update(s), ${booksUpdated} books update(s).`);

  if (!execute) {
    console.log('Dry-run complete (review the SQL file before running in Supabase SQL Editor, or re-run with --execute).');
    return;
  }

  const { url, key } = getSupabaseCreds({ requireService: true });
  const headers = buildServiceHeaders(key, { 'Content-Type': 'application/json', Prefer: 'return=minimal' });

  let applied = 0;
  for (const item of items) {
    if (!item?.approved) continue;
    if (fillOnly && item.current_year_solar != null) continue;
    const filter =
      item.current_year_solar == null
        ? 'publication_year_solar=is.null'
        : `publication_year_solar=eq.${item.current_year_solar}`;

    const edRes = await fetch(
      `${url}/rest/v1/farsi_editions?id=eq.${item.edition_id}&${filter}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ publication_year_solar: item.proposed_year_solar }),
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!edRes.ok) {
      console.error(`Failed edition ${item.edition_id}: HTTP ${edRes.status}`);
      continue;
    }
    if (item.book_id) {
      await fetch(`${url}/rest/v1/books?id=eq.${item.book_id}&${filter}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ publication_year_solar: item.proposed_year_solar }),
        signal: AbortSignal.timeout(15_000),
      });
    }
    applied++;
  }
  console.log(`Applied ${applied} guarded first-print update(s).`);
}

loadEnvFiles();
const { command, flags } = parseArgs(process.argv.slice(2));

if (!command || command === '--help' || command === '-h') {
  printHelp();
} else if (command === 'run') {
  await runCommand(flags);
} else if (command === 'apply') {
  await applyCommand(flags);
} else {
  printHelp();
  process.exitCode = 1;
}
