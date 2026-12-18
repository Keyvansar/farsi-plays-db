#!/usr/bin/env node
/**
 * Local CLI to look up and verify Iranian first-print solar years (`publication_year_solar`)
 * from ketab.ir (POST /advanced-search with ArvanCloud + ASP.NET Core cookie/CSRF handling)
 * and the National Library of Iran OPAC (opac.nlai.ir).
 *
 * Subcommands:
 *   run   [--limit N] [--offset N] [--missing-only] [--source ketab|nlai|both]
 *         [--delay MS] [--isbn-only] [--in-json <path>] [--out backups/first-print.json]
 *   apply [--in backups/first-print.json] [--out-sql backups/first-print.sql]
 *         [--fill-only] [--execute]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildFirstPrintSql,
  buildManualSearchUrls,
  evaluateFirstPrintCandidate,
  matchConfidence,
  normalizeIsbn,
  normalizePersianText,
  parseKetabAdvancedSearchCards,
  parseNlaiFullView,
  parseNlaiSearchResults,
} from './firstPrintFinder.mjs';

const DEFAULT_OUT_JSON = 'backups/first-print.json';
const DEFAULT_OUT_SQL = 'backups/first-print.sql';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FETCH_TIMEOUT_MS = 20_000;
const KETAB_ADV_URL = 'https://ketab.ir/advanced-search';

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
First-Print Solar Year Lookup CLI (ketab.ir + NLAI OPAC)

Usage:
  node scripts/first-print-enrich.mjs run [options]
    --limit N                 Max editions to process
    --offset N                Start offset (default: 0)
    --missing-only            Only check editions where publication_year_solar IS NULL
    --source ketab|nlai|both  Which source(s) to query (default: ketab; use both inside Iran)
    --delay MS                Delay between HTTP requests in ms (default: 900)
    --isbn-only               Skip editions without an ISBN
    --in-json <path>          Read edition rows from a local JSON file instead of Supabase
    --out <path>              Output report JSON (default: ${DEFAULT_OUT_JSON})

  node scripts/first-print-enrich.mjs apply [options]
    --in <path>               Input report JSON (default: ${DEFAULT_OUT_JSON})
    --out-sql <path>          Write guarded transactional SQL file (default: ${DEFAULT_OUT_SQL})
    --fill-only               Only fill NULL publication_year_solar (do not replace later years)
    --execute                 Apply approved updates directly via Supabase service key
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
        'id,work_id,book_id,title_fa,publisher,isbn,publication_year_solar,translator_fa,is_in_collection,works(playwright_fa),books(title_fa,is_collection,publisher,isbn)',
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
        book_title_fa: r.books?.title_fa || '',
        book_is_collection: Boolean(r.books?.is_collection || r.is_in_collection),
        book_publisher: r.books?.publisher || '',
        book_isbn: r.books?.isbn || '',
        publisher: r.publisher || r.books?.publisher || '',
        isbn: r.isbn || r.books?.isbn || '',
        publication_year_solar: r.publication_year_solar ?? null,
        translator_fa: Array.isArray(r.translator_fa) ? r.translator_fa : [],
        playwright_fa: Array.isArray(r.works?.playwright_fa) ? r.works.playwright_fa : [],
      }))
    );
    if (batch.length < pageSize) break;
  }

  return rows;
}

/**
 * Minimal in-memory cookie jar that survives ArvanCloud 307 cookie redirects
 * and ASP.NET Core antiforgery cookies without external dependencies.
 */
function createCookieJar() {
  const jar = new Map();

  function absorb(res) {
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie')]
        : [];
    for (const raw of setCookies) {
      const first = String(raw).split(';')[0];
      const eq = first.indexOf('=');
      if (eq <= 0) continue;
      const name = first.slice(0, eq).trim();
      const value = first.slice(eq + 1).trim();
      jar.set(name, value);
    }
  }

  function header() {
    if (jar.size === 0) return '';
    return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async function fetchWithCookies(url, options = {}, maxRedirects = 5) {
    let currentUrl = url;
    let currentOpts = { ...options };

    for (let hop = 0; hop <= maxRedirects; hop++) {
      const headers = new Headers(currentOpts.headers || {});
      if (!headers.has('User-Agent')) headers.set('User-Agent', USER_AGENT);
      if (!headers.has('Accept-Language')) headers.set('Accept-Language', 'fa,en;q=0.8');
      const cookieVal = header();
      if (cookieVal) headers.set('Cookie', cookieVal);

      const res = await fetch(currentUrl, {
        ...currentOpts,
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      absorb(res);

      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get('location');
        if (!loc) return res;
        currentUrl = new URL(loc, currentUrl).toString();
        if (res.status === 303) {
          currentOpts = { method: 'GET', headers: currentOpts.headers };
        }
        continue;
      }
      return res;
    }
    throw new Error(`Too many redirects for ${url}`);
  }

  return { fetchWithCookies };
}

/**
 * Reusable ketab.ir session manager holding ArvanCloud cookies + ASP.NET Core CSRF token.
 */
function createKetabClient(delayMs) {
  const { fetchWithCookies } = createCookieJar();
  let csrfToken = '';
  let defaultDateTo = '1405/12/29';
  let initialized = false;

  async function initSession() {
    const res = await fetchWithCookies(KETAB_ADV_URL, {
      headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
    });
    if (!res.ok) throw new Error(`ketab.ir session init failed (HTTP ${res.status})`);
    const html = await res.text();
    const match = html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/i);
    if (!match) throw new Error('ketab.ir __RequestVerificationToken not found on /advanced-search');
    csrfToken = match[1];
    const dateToMatch = html.match(/id="dateTo"[^>]*value="([^"]+)"/i);
    if (dateToMatch && /^\d{4}\/\d{2}\/\d{2}$/.test(dateToMatch[1])) {
      defaultDateTo = dateToMatch[1];
    }
    initialized = true;
  }

  async function postSearch({ title = '', publisher = '', authorLastName = '', firstPrintOnly = true }) {
    if (!initialized) await initSession();
    const body = new URLSearchParams({
      CurrentPage: '1',
      'Filter.SkipCount': '0',
      dateFrom: '1300/01/01',
      dateTo: defaultDateTo,
      'Filter.BookTitle': title,
      'Filter.PublisherTitle': publisher,
      MaxResultCount: '10',
      __RequestVerificationToken: csrfToken,
    });
    if (authorLastName) body.set('Filter.AuthorLastName', authorLastName);
    if (firstPrintOnly) body.set('Filter.MaxVersionNumber', '1');

    const res = await fetchWithCookies(KETAB_ADV_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: KETAB_ADV_URL,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
      body: body.toString(),
    });

    if (res.status === 400) {
      // Refresh expired antiforgery token once and retry
      initialized = false;
      await sleep(delayMs);
      await initSession();
      body.set('__RequestVerificationToken', csrfToken);
      const retry = await fetchWithCookies(KETAB_ADV_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: KETAB_ADV_URL,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        body: body.toString(),
      });
      if (!retry.ok) throw new Error(`HTTP ${retry.status} on ketab.ir retry`);
      return parseKetabAdvancedSearchCards(await retry.text());
    }

    if (!res.ok) throw new Error(`HTTP ${res.status} on ketab.ir/advanced-search`);
    return parseKetabAdvancedSearchCards(await res.text());
  }

  return {
    async lookup(target) {
      const candidates = [];
      const errors = [];
      const title = String(target.title_fa || '').trim();
      const pubClean = normalizePersianText(target.publisher || '');
      const authorsList = Array.isArray(target.playwright_fa) ? target.playwright_fa.filter(Boolean) : [];
      const primaryAuthor = authorsList.length === 1 ? authorsList[0] : '';
      const authorTokens = normalizePersianText(primaryAuthor).split(' ').filter((t) => t.length >= 2);
      const authorLastName = authorTokens.length > 0 ? authorTokens[authorTokens.length - 1] : '';
      if (!title) return { candidates, errors };

      const hasMatchedFirstPrint = () =>
        candidates.some((c) => {
          if (!c.is_first_print) return false;
          const conf = matchConfidence(target, c);
          return conf === 'exact_isbn' || conf === 'title_author_publisher' || conf === 'title_publisher';
        });

      const hasAnyUsableMatch = () =>
        candidates.some((c) => {
          const conf = matchConfidence(target, c);
          return conf !== 'low' && conf !== 'isbn_mismatch';
        });

      const safeSearch = async (params) => {
        try {
          const cards = await postSearch(params);
          candidates.push(...cards);
        } catch (err) {
          errors.push(`ketab: ${err.cause?.code ? `${err.message} (${err.cause.code})` : err.message}`);
        }
      };

      // 1. Narrow query: title + publisher + author last name + first print only
      if (pubClean) {
        await safeSearch({ title, publisher: pubClean, authorLastName, firstPrintOnly: true });
      }
      // 2. If no verified first-print hit with publisher yet, query reprints too (detects reprint_only like مرگ یزدگرد)
      if (pubClean && !hasMatchedFirstPrint()) {
        await sleep(delayMs);
        await safeSearch({ title, publisher: pubClean, authorLastName, firstPrintOnly: false });
      }
      // 3. If a book title contains a subtitle or colon (e.g., "عنوان: زیرعنوان"), try the lead segment
      const leadTitle = title.split(/[:：—–(]/)[0].trim();
      if (!hasAnyUsableMatch() && leadTitle && leadTitle.length >= 3 && leadTitle !== title) {
        if (pubClean) await sleep(delayMs);
        await safeSearch({ title: leadTitle, publisher: pubClean, authorLastName, firstPrintOnly: true });
        if (pubClean && !hasMatchedFirstPrint()) {
          await sleep(delayMs);
          await safeSearch({ title: leadTitle, publisher: pubClean, authorLastName, firstPrintOnly: false });
        }
      }
      // 4. Fallback without publisher only if we have authorLastName (avoids Kestrel HTTP/1.1 0 on bare common titles)
      if (!hasAnyUsableMatch() && authorLastName) {
        if (pubClean) await sleep(delayMs);
        await safeSearch({ title: leadTitle || title, publisher: '', authorLastName, firstPrintOnly: true });
      } else if (!pubClean && !authorLastName) {
        await safeSearch({ title, publisher: '', authorLastName: '', firstPrintOnly: true });
      }

      // Deduplicate by book URL
      const seen = new Set();
      const uniq = [];
      for (const c of candidates) {
        if (seen.has(c.url)) continue;
        seen.add(c.url);
        uniq.push(c);
      }
      return { candidates: uniq, errors };
    },
  };
}

function createNlaiClient(delayMs) {
  const { fetchWithCookies } = createCookieJar();
  return {
    async lookup(target) {
      const { nlai_search_url } = buildManualSearchUrls(target);
      const candidates = [];
      const errors = [];
      try {
        const res = await fetchWithCookies(nlai_search_url, {
          headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const hits = parseNlaiSearchResults(await res.text(), 3);
        for (const hit of hits) {
          await sleep(delayMs);
          try {
            const detailRes = await fetchWithCookies(hit.url, {
              headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
            });
            if (!detailRes.ok) continue;
            const parsed = parseNlaiFullView(await detailRes.text(), hit.url);
            if (parsed) candidates.push(parsed);
          } catch (err) {
            errors.push(`nlai_detail: ${err.message}`);
          }
        }
      } catch (err) {
        errors.push(`nlai_search: ${err.message}`);
      }
      return { candidates, errors };
    },
  };
}

function writeReport(outPath, payload) {
  const abs = path.resolve(process.cwd(), outPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify(payload, null, 2), 'utf8');
}

async function runCommand(flags) {
  const source = String(flags.source || 'ketab').toLowerCase();
  if (!['both', 'nlai', 'ketab'].includes(source)) {
    throw new Error('--source must be one of: ketab, nlai, both');
  }
  const delayMs = flags.delay != null ? Number(flags.delay) : 900;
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
        book_title_fa: r.book_title_fa || '',
        book_is_collection: Boolean(r.book_is_collection || r.is_in_collection),
        book_publisher: r.book_publisher || '',
        book_isbn: r.book_isbn || '',
        publisher: r.publisher || r.book_publisher || '',
        isbn: r.isbn || r.book_isbn || '',
        publication_year_solar: r.publication_year_solar ?? null,
        translator_fa: Array.isArray(r.translator_fa) ? r.translator_fa : [],
        playwright_fa: Array.isArray(r.playwright_fa) ? r.playwright_fa : [],
      }))
      .filter((r) => (!missingOnly || r.publication_year_solar == null) && (!isbnOnly || Boolean(normalizeIsbn(r.isbn))));
  } else {
    editions = await fetchSupabaseEditions({ missingOnly, isbnOnly });
  }

  // Count how many editions share each book_id so multi-play collections are detected even if book_is_collection is false
  const bookCounts = new Map();
  const bookAuthors = new Map();
  for (const ed of editions) {
    if (!ed.book_id) continue;
    bookCounts.set(ed.book_id, (bookCounts.get(ed.book_id) || 0) + 1);
    const set = bookAuthors.get(ed.book_id) || new Set();
    for (const a of ed.playwright_fa || []) {
      if (a) set.add(a);
    }
    bookAuthors.set(ed.book_id, set);
  }

  const slice = editions.slice(offset, limit != null ? offset + limit : undefined);
  console.log(
    `Loaded ${editions.length} candidate edition(s); processing ${slice.length} (source=${source}, delay=${delayMs}ms)...`
  );

  const ketabClient = source === 'ketab' || source === 'both' ? createKetabClient(delayMs) : null;
  const nlaiClient = source === 'nlai' || source === 'both' ? createNlaiClient(delayMs) : null;
  const bookLookupCache = new Map();
  let cacheHits = 0;

  const lookupSourceSet = async (queryTarget) => {
    const candidates = [];
    const errors = [];
    if (ketabClient) {
      const res = await ketabClient.lookup(queryTarget);
      candidates.push(...res.candidates);
      errors.push(...res.errors);
    }
    if (nlaiClient) {
      if (ketabClient) await sleep(delayMs);
      const res = await nlaiClient.lookup(queryTarget);
      candidates.push(...res.candidates);
      errors.push(...res.errors);
    }
    return { candidates, errors };
  };

  const items = [];
  const summary = {
    fill_missing: 0,
    earlier_first_print: 0,
    match: 0,
    needs_review: 0,
    reprint_only: 0,
    not_found: 0,
    fetch_errors: 0,
  };

  for (let i = 0; i < slice.length; i++) {
    const target = slice[i];
    const isCollection = Boolean(
      target.book_id && (target.book_is_collection || (bookCounts.get(target.book_id) || 0) > 1)
    );
    const hasDistinctBookTitle = Boolean(
      target.book_title_fa &&
        normalizePersianText(target.book_title_fa) !== normalizePersianText(target.title_fa)
    );
    const manualUrls = buildManualSearchUrls({
      title_fa: isCollection && target.book_title_fa ? target.book_title_fa : target.title_fa,
      isbn: target.isbn,
    });

    const allCandidates = [];
    const errors = [];
    let lookupMode = 'edition_title';
    let didNetworkCall = false;

    if (isCollection && target.book_id && target.book_title_fa) {
      if (bookLookupCache.has(target.book_id)) {
        const cached = bookLookupCache.get(target.book_id);
        allCandidates.push(...cached.candidates);
        errors.push(...cached.errors);
        lookupMode = 'book_title_cached';
        cacheHits++;
      } else {
        didNetworkCall = true;
        const bookAuthorsArr = [...(bookAuthors.get(target.book_id) || new Set())];
        const bookTarget = {
          ...target,
          title_fa: target.book_title_fa,
          publisher: target.book_publisher || target.publisher,
          isbn: target.book_isbn || target.isbn,
          playwright_fa: bookAuthorsArr.length > 0 ? bookAuthorsArr : target.playwright_fa,
        };
        const res = await lookupSourceSet(bookTarget);
        bookLookupCache.set(target.book_id, res);
        allCandidates.push(...res.candidates);
        errors.push(...res.errors);
        lookupMode = 'book_title';
      }

      // If the cached/fresh book-title lookup had no usable match, fall back once to searching by edition title
      const evalFromBook = evaluateFirstPrintCandidate(target, allCandidates);
      if (evalFromBook.status === 'not_found' && hasDistinctBookTitle) {
        if (didNetworkCall) await sleep(delayMs);
        didNetworkCall = true;
        const fallbackRes = await lookupSourceSet(target);
        allCandidates.push(...fallbackRes.candidates);
        errors.push(...fallbackRes.errors);
        lookupMode = 'book_title_fallback_edition';
      }
    } else {
      didNetworkCall = true;
      const res = await lookupSourceSet(target);
      allCandidates.push(...res.candidates);
      errors.push(...res.errors);
    }

    if (errors.length > 0) summary.fetch_errors++;

    // Deduplicate combined candidates by URL before evaluation
    const seenUrls = new Set();
    const uniqueCandidates = [];
    for (const c of allCandidates) {
      if (c?.url) {
        if (seenUrls.has(c.url)) continue;
        seenUrls.add(c.url);
      }
      uniqueCandidates.push(c);
    }

    const evaluation = evaluateFirstPrintCandidate(target, uniqueCandidates);
    summary[evaluation.status] = (summary[evaluation.status] || 0) + 1;

    items.push({
      edition_id: target.edition_id,
      work_id: target.work_id,
      book_id: target.book_id,
      title_fa: target.title_fa,
      book_title_fa: target.book_title_fa || null,
      book_is_collection: isCollection,
      lookup_mode: lookupMode,
      publisher: target.publisher,
      isbn: target.isbn,
      playwright_fa: target.playwright_fa,
      ...evaluation,
      ...manualUrls,
      errors,
    });

    if ((i + 1) % 10 === 0 || i + 1 === slice.length) {
      writeReport(outPath, {
        generated_at: new Date().toISOString(),
        source,
        total_candidates: editions.length,
        processed_count: items.length,
        approved_count: items.filter((x) => x.approved).length,
        book_cache_hits: cacheHits,
        summary,
        items,
      });
      console.log(
        `Progress: ${i + 1}/${slice.length} | approved=${items.filter((x) => x.approved).length} | match=${summary.match} | reprint_only=${summary.reprint_only} | cache_hits=${cacheHits} | errors=${summary.fetch_errors}`
      );
    }

    if (didNetworkCall && i + 1 < slice.length) await sleep(delayMs);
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
