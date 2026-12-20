#!/usr/bin/env node
/**
 * Local CLI to look up and verify Iranian first-print solar years (`publication_year_solar`)
 * from ketab.ir, Gisoom (gisoom.com), and the National Library of Iran OPAC (opac.nlai.ir).
 *
 * Subcommands:
 *   run   [--limit N] [--offset N] [--missing-only] [--source ketab|gisoom|nlai|both|all|ketab,gisoom]
 *         [--delay MS] [--retries N] [--isbn-only] [--in-json <path>] [--retry-from <report.json>]
 *         [--include-reprints] [--debug] [--debug-nlai] [--debug-dir backups/debug]
 *         [--out backups/first-print.json]
 *   apply [--in backups/first-print.json] [--out-sql backups/first-print.sql]
 *         [--fill-only] [--execute]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildFirstPrintSql,
  buildGisoomAjaxBody,
  buildManualSearchUrls,
  evaluateFirstPrintCandidate,
  matchConfidence,
  normalizeIsbn,
  normalizePersianText,
  parseGisoomAjaxSearchResponse,
  parseGisoomBookDetail,
  parseKetabAdvancedSearchCards,
  parseKetabBookDetail,
  parseNlaiFullView,
  parseNlaiSearchResults,
  stripHtml,
} from './firstPrintFinder.mjs';

const DEFAULT_OUT_JSON = 'backups/first-print.json';
const DEFAULT_OUT_SQL = 'backups/first-print.sql';
const DEFAULT_DEBUG_DIR = 'backups/debug';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const FETCH_TIMEOUT_MS = 20_000;
const KETAB_ADV_URL = 'https://ketab.ir/advanced-search';
const GISOOM_SEARCH_URL = 'https://www.gisoom.com/search/book/?q=';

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

function parseSources(raw) {
  const token = String(raw || 'ketab').toLowerCase().trim();
  if (token === 'both') return new Set(['ketab', 'nlai']);
  if (token === 'all') return new Set(['ketab', 'gisoom', 'nlai']);
  const valid = new Set(['ketab', 'gisoom', 'nlai']);
  const chosen = new Set();
  for (const part of token.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (!valid.has(part)) {
      throw new Error(
        `Invalid --source value "${part}". Use ketab, gisoom, nlai, both, all, or comma-separated (e.g. ketab,gisoom).`
      );
    }
    chosen.add(part);
  }
  if (chosen.size === 0) {
    throw new Error('--source must specify at least one of: ketab, gisoom, nlai.');
  }
  return chosen;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 408 || status === 425 || status === 429 || (status >= 500 && status <= 599);
}

function isRetryableError(err) {
  if (!err) return false;
  const name = String(err.name || '');
  const code = String(err.cause?.code || err.code || '');
  const msg = String(err.message || '').toLowerCase();
  if (name === 'TimeoutError' || name === 'AbortError') return true;
  if (
    ['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'EAI_AGAIN', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT'].includes(
      code
    )
  ) {
    return true;
  }
  return /timeout|aborted|network|fetch failed|socket hang up|econnreset/.test(msg);
}

function formatError(err) {
  const code = err?.cause?.code || err?.code;
  return code ? `${err.message} (${code})` : err?.message || String(err);
}

function printHelp() {
  console.log(`
First-Print Solar Year Lookup CLI (ketab.ir + Gisoom + NLAI OPAC)

Usage:
  node scripts/first-print-enrich.mjs run [options]
    --limit N                  Max editions to process
    --offset N                 Start offset (default: 0)
    --missing-only             Only check editions where publication_year_solar IS NULL
    --source <list>            ketab | gisoom | nlai | both (ketab,nlai) | all (ketab,gisoom,nlai) | ketab,gisoom
                               (default: ketab)
    --delay MS                 Delay between HTTP requests in ms (default: 900)
    --retries N                Retries on timeout / 429 / 5xx errors (default: 2)
    --isbn-only                Skip editions without an ISBN
    --in-json <path>           Read edition rows from a local JSON file instead of Supabase
    --retry-from <report.json> Re-run only fetch errors and not_found rows from a prior report
    --include-reprints         With --retry-from, also re-check reprint_only rows
    --debug                    Log HTTP status, final URL, hit count, and save sample HTML for all sources
    --debug-nlai               Enable diagnostics & HTML capture specifically for opac.nlai.ir
    --debug-dir <path>         Directory for captured debug HTML (default: ${DEFAULT_DEBUG_DIR})
    --out <path>               Output report JSON (default: ${DEFAULT_OUT_JSON})

  node scripts/first-print-enrich.mjs apply [options]
    --in <path>                Input report JSON (default: ${DEFAULT_OUT_JSON})
    --out-sql <path>           Write guarded transactional SQL file (default: ${DEFAULT_OUT_SQL})
    --fill-only                Only fill NULL publication_year_solar (do not replace later years)
    --execute                  Apply approved updates directly via Supabase service key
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
        : 'Missing VITE_SUPABASE_URL or Supabase key in .env / .env.local (or pass --in-json / --retry-from).'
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

function createDebugSaver({ debugAll, debugNlai, debugDir }) {
  const counts = new Map();
  const MAX_SAVES_PER_SOURCE = 5;

  const isEnabled = (source) => debugAll || (debugNlai && source === 'nlai');

  return {
    isEnabled,
    log(source, message) {
      if (!isEnabled(source)) return;
      console.log(`[debug:${source}] ${message}`);
    },
    saveHtml(source, label, html, meta = {}) {
      if (!isEnabled(source)) return;
      const used = counts.get(source) || 0;
      if (used >= MAX_SAVES_PER_SOURCE) return;
      counts.set(source, used + 1);
      try {
        const absDir = path.resolve(process.cwd(), debugDir);
        fs.mkdirSync(absDir, { recursive: true });
        const safeLabel = String(label || 'page').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
        const fileName = `${source}-${used + 1}-${safeLabel}.html`;
        const metaHeader = `<!-- debug-meta: ${JSON.stringify(meta)} -->\n`;
        fs.writeFileSync(path.join(absDir, fileName), metaHeader + String(html || ''), 'utf8');
        console.log(`[debug:${source}] saved ${path.join(debugDir, fileName)} (${String(html || '').length} chars)`);
      } catch (err) {
        console.warn(`[debug:${source}] could not save HTML: ${formatError(err)}`);
      }
    },
    saveRaw(source, fileName, content) {
      if (!isEnabled(source)) return;
      try {
        const absDir = path.resolve(process.cwd(), debugDir);
        fs.mkdirSync(absDir, { recursive: true });
        const safeName = String(fileName || 'debug.txt').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60);
        const fullPath = path.join(absDir, safeName);
        fs.writeFileSync(fullPath, String(content || ''), 'utf8');
        console.log(`[debug:${source}] saved ${path.join(debugDir, safeName)} (${String(content || '').length} chars)`);
      } catch (err) {
        console.warn(`[debug:${source}] could not save file: ${formatError(err)}`);
      }
    },
  };
}

/**
 * Minimal in-memory cookie jar that survives ArvanCloud 307 cookie redirects
 * and ASP.NET Core antiforgery cookies without external dependencies.
 */
function createCookieJar(maxRetries = 2) {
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

  async function fetchOnce(url, options = {}, maxRedirects = 5) {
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
        if (!loc) return { res, finalUrl: currentUrl };
        currentUrl = new URL(loc, currentUrl).toString();
        if (res.status === 303) {
          currentOpts = { method: 'GET', headers: currentOpts.headers };
        }
        continue;
      }
      return { res, finalUrl: currentUrl };
    }
    throw new Error(`Too many redirects for ${url}`);
  }

  async function fetchWithCookies(url, options = {}, retries = maxRetries) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const outcome = await fetchOnce(url, options);
        if (isRetryableStatus(outcome.res.status) && attempt < retries) {
          await sleep(1000 * Math.pow(2, attempt));
          continue;
        }
        return outcome;
      } catch (err) {
        lastErr = err;
        if (attempt < retries && isRetryableError(err)) {
          await sleep(1000 * Math.pow(2, attempt));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }

  return { fetchWithCookies };
}

/**
 * Reusable ketab.ir session manager holding ArvanCloud cookies + ASP.NET Core CSRF token,
 * plus optional detail-page lookup via parseKetabBookDetail when search cards omit print/year data.
 */
function createKetabClient(delayMs, maxRetries, debug) {
  const { fetchWithCookies } = createCookieJar(maxRetries);
  let csrfToken = '';
  let defaultDateTo = '1405/12/29';
  let initialized = false;

  async function initSession() {
    const { res } = await fetchWithCookies(KETAB_ADV_URL, {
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

    const { res, finalUrl } = await fetchWithCookies(KETAB_ADV_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: KETAB_ADV_URL,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
      body: body.toString(),
    });

    if (res.status === 400) {
      initialized = false;
      await sleep(delayMs);
      await initSession();
      body.set('__RequestVerificationToken', csrfToken);
      const { res: retryRes } = await fetchWithCookies(KETAB_ADV_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Referer: KETAB_ADV_URL,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
        body: body.toString(),
      });
      if (!retryRes.ok) throw new Error(`HTTP ${retryRes.status} on ketab.ir retry`);
      return parseKetabAdvancedSearchCards(await retryRes.text());
    }

    if (!res.ok) throw new Error(`HTTP ${res.status} on ketab.ir/advanced-search`);
    const html = await res.text();
    const cards = parseKetabAdvancedSearchCards(html);
    if (cards.length === 0) {
      debug.log('ketab', `0 cards for title="${title}" pub="${publisher}" status=${res.status} url=${finalUrl} len=${html.length}`);
      debug.saveHtml('ketab', 'search_0_cards', html, { title, publisher, authorLastName, firstPrintOnly, finalUrl, status: res.status });
    }
    return cards;
  }

  async function enrichMissingDetail(target, card, errors) {
    if (!card?.url || card.is_first_print || card.print_number >= 2) return card;
    try {
      await sleep(delayMs);
      const { res } = await fetchWithCookies(card.url, {
        headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
      });
      if (!res.ok) {
        errors.push(`ketab_detail: HTTP ${res.status} for ${card.url}`);
        return card;
      }
      const parsed = parseKetabBookDetail(await res.text(), card.url);
      if (parsed) {
        debug.log(
          'ketab',
          `detail parsed ${card.url}: year=${parsed.first_print_year ?? 'null'} isbn=${parsed.isbn || 'none'} note=${parsed.note}`
        );
        return {
          ...card,
          isbn: parsed.isbn || card.isbn,
          first_print_year: parsed.first_print_year ?? card.first_print_year,
          is_first_print: parsed.is_first_print || card.is_first_print,
          print_number: parsed.print_number ?? card.print_number,
          later_years: parsed.later_years?.length ? parsed.later_years : card.later_years,
          note: parsed.first_print_year ? `detail:${parsed.note}` : card.note,
        };
      }
    } catch (err) {
      errors.push(`ketab_detail: ${formatError(err)}`);
    }
    return card;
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
          errors.push(`ketab: ${formatError(err)}`);
        }
      };

      if (pubClean) {
        await safeSearch({ title, publisher: pubClean, authorLastName, firstPrintOnly: true });
      }
      if (pubClean && !hasMatchedFirstPrint()) {
        await sleep(delayMs);
        await safeSearch({ title, publisher: pubClean, authorLastName, firstPrintOnly: false });
      }
      const leadTitle = title.split(/[:：—–(]/)[0].trim();
      if (!hasAnyUsableMatch() && leadTitle && leadTitle.length >= 3 && leadTitle !== title) {
        if (pubClean) await sleep(delayMs);
        await safeSearch({ title: leadTitle, publisher: pubClean, authorLastName, firstPrintOnly: true });
        if (pubClean && !hasMatchedFirstPrint()) {
          await sleep(delayMs);
          await safeSearch({ title: leadTitle, publisher: pubClean, authorLastName, firstPrintOnly: false });
        }
      }
      if (!hasAnyUsableMatch() && authorLastName) {
        if (pubClean) await sleep(delayMs);
        await safeSearch({ title: leadTitle || title, publisher: '', authorLastName, firstPrintOnly: true });
      } else if (!pubClean && !authorLastName) {
        await safeSearch({ title, publisher: '', authorLastName: '', firstPrintOnly: true });
      }

      const ellipsisCleanTitle = title.replace(/\.{2,}|…+/g, ' ').replace(/\s+/g, ' ').trim();
      if (
        !hasAnyUsableMatch() &&
        ellipsisCleanTitle &&
        ellipsisCleanTitle.length >= 3 &&
        ellipsisCleanTitle !== title &&
        ellipsisCleanTitle !== leadTitle
      ) {
        await sleep(delayMs);
        await safeSearch({ title: ellipsisCleanTitle, publisher: pubClean, authorLastName, firstPrintOnly: true });
        if (!hasAnyUsableMatch() && pubClean) {
          await sleep(delayMs);
          await safeSearch({ title: ellipsisCleanTitle, publisher: '', authorLastName, firstPrintOnly: true });
        }
      }
      if (!hasAnyUsableMatch() && authorLastName) {
        await sleep(delayMs);
        await safeSearch({
          title: ellipsisCleanTitle || leadTitle || title,
          publisher: '',
          authorLastName: '',
          firstPrintOnly: true,
        });
      }

      // Deduplicate by book URL
      const seen = new Set();
      const uniq = [];
      for (const c of candidates) {
        if (seen.has(c.url)) continue;
        seen.add(c.url);
        uniq.push(c);
      }

      // If no card has a verified first-print year yet, inspect up to 2 matching book detail pages
      if (!uniq.some((c) => c.is_first_print && matchConfidence(target, c) !== 'low')) {
        let inspected = 0;
        for (let i = 0; i < uniq.length && inspected < 2; i++) {
          const conf = matchConfidence(target, uniq[i]);
          if (conf !== 'low' && conf !== 'isbn_mismatch' && !uniq[i].is_first_print && !(uniq[i].print_number >= 2)) {
            uniq[i] = await enrichMissingDetail(target, uniq[i], errors);
            inspected++;
          }
        }
      }

      return { candidates: uniq, errors };
    },
  };
}

const GISOOM_AJAX_FALLBACK_URL = 'https://www.gisoom.com/ajax/';

/**
 * Gisoom (gisoom.com) bibliographic lookup client.
 * Warms session cookies on /search/book/?q=..., then posts the exact AJAX form payload
 * used by /js/search/page.js loadpage() (with recent=0 to search all editions, falling back to recent=1 if empty).
 * Merges /book/<gid>/<slug>/ detail metadata over AJAX fields when needed.
 */
function createGisoomClient(delayMs, maxRetries, debug) {
  const { fetchWithCookies } = createCookieJar(maxRetries);
  let sessionWarmed = false;
  let mainScriptPath = '/js/main.js';
  let preferredEndpoint = null; // 'page' | 'ajax'
  let capturedDebugMainJs = false;
  let capturedDebugAjaxResp = false;

  async function captureMainScriptOnce() {
    if (capturedDebugMainJs || !debug.isEnabled('gisoom')) return;
    capturedDebugMainJs = true;
    const scriptUrl = new URL(mainScriptPath.replace(/&amp;/gi, '&'), 'https://www.gisoom.com').toString();
    try {
      const { res } = await fetchWithCookies(scriptUrl, {
        headers: { Accept: 'application/javascript,text/javascript,*/*;q=0.8' },
      });
      if (!res.ok) {
        debug.log('gisoom', `could not fetch main script ${scriptUrl} (HTTP ${res.status})`);
        return;
      }
      const js = await res.text();
      debug.saveRaw('gisoom', 'gisoom-main.js', `/* source: ${scriptUrl} */\n${js}`);
    } catch (err) {
      debug.log('gisoom', `main script fetch failed: ${formatError(err)}`);
    }
  }

  async function warmSession(seedQuery) {
    if (sessionWarmed) return;
    const url = `${GISOOM_SEARCH_URL}${encodeURIComponent(seedQuery || 'نمایشنامه')}`;
    const { res, finalUrl } = await fetchWithCookies(url, {
      headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
    });
    const html = await res.text();
    const mainMatch = html.match(/<script[^>]+src=["']([^"']*\/js\/main\.js[^"']*)["']/i);
    if (mainMatch) mainScriptPath = mainMatch[1];
    debug.log('gisoom', `warm GET -> HTTP ${res.status} final=${finalUrl} len=${html.length}`);
    sessionWarmed = true;
  }

  function looksLikeValidAjaxPayload(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return false;
    if (/class=["'][^"']*searchresult[^"']*["']/i.test(trimmed)) return true;
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) return true;
    return false;
  }

  async function postAjax(endpointUrl, query, searchType, recent) {
    const body = buildGisoomAjaxBody({ query, searchType, recent, page: 0, act: 'seturl' });
    const referer = `${GISOOM_SEARCH_URL}${encodeURIComponent(query)}`;
    const { res, finalUrl } = await fetchWithCookies(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Origin: 'https://www.gisoom.com',
        Referer: referer,
        Accept: 'text/html,application/json,text/javascript,*/*;q=0.01',
      },
      body,
    });
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    const validShape = res.ok && looksLikeValidAjaxPayload(text);
    const hits = res.ok ? parseGisoomAjaxSearchResponse(text, 3) : [];
    debug.log(
      'gisoom',
      `ajax(${searchType}, recent=${recent}) ${endpointUrl} -> HTTP ${res.status} final=${finalUrl} type=${contentType} len=${text.length} valid=${validShape} hits=${hits.length}`
    );
    return { res, text, hits, validShape, contentType, finalUrl };
  }

  async function ajaxSearch(query, searchType, recent = 0) {
    await warmSession(query);
    const pageUrl = `${GISOOM_SEARCH_URL}${encodeURIComponent(query)}`;
    const endpoints =
      preferredEndpoint === 'ajax'
        ? [{ key: 'ajax', url: GISOOM_AJAX_FALLBACK_URL }]
        : preferredEndpoint === 'page'
          ? [{ key: 'page', url: pageUrl }]
          : [
              { key: 'page', url: pageUrl },
              { key: 'ajax', url: GISOOM_AJAX_FALLBACK_URL },
            ];

    let lastOutcome = null;
    for (let i = 0; i < endpoints.length; i++) {
      const ep = endpoints[i];
      if (i > 0) await sleep(delayMs);
      const outcome = await postAjax(ep.url, query, searchType, recent);
      lastOutcome = outcome;

      if (outcome.validShape || outcome.hits.length > 0) {
        preferredEndpoint = ep.key;
        return { hits: outcome.hits, validShape: outcome.validShape };
      }
      if (!outcome.res.ok && i === endpoints.length - 1) {
        debug.saveRaw(
          'gisoom',
          `gisoom-ajax-http-${outcome.res.status}.txt`,
          `/* url: ${ep.url} final: ${outcome.finalUrl} status: ${outcome.res.status} type: ${outcome.contentType} */\n${outcome.text}`
        );
        throw new Error(`HTTP ${outcome.res.status} on gisoom.com AJAX search`);
      }
    }

    if (lastOutcome && !lastOutcome.validShape) {
      const snippet = stripHtml(lastOutcome.text).slice(0, 180);
      debug.log('gisoom', `AJAX response lacked .searchresult JSON; snippet: ${snippet}`);
      if (!capturedDebugAjaxResp) {
        capturedDebugAjaxResp = true;
        debug.saveRaw(
          'gisoom',
          'gisoom-ajax-response.txt',
          `/* query: ${query} searchType: ${searchType} status: ${lastOutcome.res.status} type: ${lastOutcome.contentType} */\n${lastOutcome.text}`
        );
        await captureMainScriptOnce();
      }
    }

    return { hits: lastOutcome?.hits || [], validShape: Boolean(lastOutcome?.validShape) };
  }

  function mergeDetailOverAjax(ajaxHit, detail) {
    if (!detail) return ajaxHit;
    if (!ajaxHit || !ajaxHit.source) return detail;
    return {
      ...ajaxHit,
      title: detail.title || ajaxHit.title,
      author: detail.author || ajaxHit.author,
      publisher: detail.publisher || ajaxHit.publisher,
      isbn: detail.isbn || ajaxHit.isbn,
      first_print_year: detail.first_print_year ?? ajaxHit.first_print_year,
      is_first_print: Boolean(detail.is_first_print || ajaxHit.is_first_print),
      print_number: detail.print_number ?? ajaxHit.print_number,
      later_years:
        Array.isArray(detail.later_years) && detail.later_years.length > 0
          ? [...new Set([...(ajaxHit.later_years || []), ...detail.later_years])]
          : ajaxHit.later_years || [],
      note: detail.first_print_year != null ? detail.note : ajaxHit.note,
    };
  }

  return {
    async lookup(target) {
      const candidates = [];
      const errors = [];
      const cleanIsbn = normalizeIsbn(target.isbn);
      const title = String(target.title_fa || '').trim();
      if (!cleanIsbn && !title) return { candidates, errors };

      let hits = [];
      let didQuery = false;
      const trySearch = async (query, searchType, recent = 0) => {
        if (!query) return { hits: [], validShape: false };
        if (didQuery) await sleep(delayMs);
        didQuery = true;
        return ajaxSearch(query, searchType, recent);
      };

      try {
        if (cleanIsbn) {
          const out = await trySearch(cleanIsbn, 'isbn', 0);
          hits = out.hits;
        }
        if (hits.length === 0 && title) {
          const out = await trySearch(title, 'name', 0);
          hits = out.hits;
          if (hits.length === 0 && out.validShape) {
            const kwOut = await trySearch(title, 'keyword', 0);
            hits = kwOut.hits;
          }
          const ellipsisCleanTitle = title.replace(/\.{2,}|…+/g, ' ').replace(/\s+/g, ' ').trim();
          if (hits.length === 0 && out.validShape && ellipsisCleanTitle && ellipsisCleanTitle !== title) {
            const cleanOut = await trySearch(ellipsisCleanTitle, 'keyword', 0);
            hits = cleanOut.hits;
          }
          // Fall back once to recent=1 only if recent=0 responded with valid empty .searchresult
          if (hits.length === 0 && out.validShape) {
            const recentOut = await trySearch(title, 'keyword', 1);
            hits = recentOut.hits;
          }
        }
      } catch (err) {
        errors.push(`gisoom_search: ${formatError(err)}`);
        return { candidates, errors };
      }

      for (const hit of hits) {
        const needsDetail = !hit.source || !hit.isbn || !hit.is_first_print;
        if (!needsDetail) {
          candidates.push(hit);
          continue;
        }
        await sleep(delayMs);
        try {
          const { res, finalUrl } = await fetchWithCookies(hit.url, {
            headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
          });
          const html = await res.text();
          if (!res.ok) {
            errors.push(`gisoom_detail: HTTP ${res.status} for ${hit.url}`);
            debug.saveHtml('gisoom', `detail_http_${res.status}`, html, { url: hit.url, finalUrl, status: res.status });
            if (hit.source) candidates.push(hit);
            continue;
          }
          const parsed = parseGisoomBookDetail(html, hit.url);
          if (parsed) {
            candidates.push(mergeDetailOverAjax(hit, parsed));
          } else {
            debug.log('gisoom', `detail unparsed: ${hit.url} len=${html.length}`);
            debug.saveHtml('gisoom', 'detail_unparsed', html, { url: hit.url, finalUrl, status: res.status });
            if (hit.source) candidates.push(hit);
          }
        } catch (err) {
          errors.push(`gisoom_detail: ${formatError(err)}`);
          if (hit.source) candidates.push(hit);
        }
      }

      return { candidates, errors };
    },
  };
}

/**
 * National Library of Iran OPAC (opac.nlai.ir) client with full diagnostics and ISBN->title fallback.
 */
function createNlaiClient(delayMs, maxRetries, debug) {
  const { fetchWithCookies } = createCookieJar(maxRetries);

  async function searchUrl(url, label) {
    const { res, finalUrl } = await fetchWithCookies(url, {
      headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
    });
    const contentType = res.headers.get('content-type') || '';
    const html = await res.text();
    const hits = res.ok ? parseNlaiSearchResults(html, 3) : [];
    debug.log(
      'nlai',
      `search(${label}) -> HTTP ${res.status} final=${finalUrl} type=${contentType} len=${html.length} hits=${hits.length}`
    );
    if (!res.ok) {
      debug.saveHtml('nlai', `search_http_${res.status}`, html, { url, finalUrl, status: res.status, contentType });
      throw new Error(`HTTP ${res.status}`);
    }
    if (hits.length === 0) {
      debug.saveHtml('nlai', `search_0_hits_${label}`, html, { url, finalUrl, status: res.status, contentType });
      debug.log('nlai', `0-hit snippet: ${stripHtml(html).slice(0, 180)}`);
    }
    return hits;
  }

  return {
    async lookup(target) {
      const candidates = [];
      const errors = [];
      const cleanIsbn = normalizeIsbn(target.isbn);
      const title = String(target.title_fa || '').trim();

      try {
        const primary = buildManualSearchUrls({ title_fa: title, isbn: cleanIsbn }).nlai_search_url;
        let hits = await searchUrl(primary, cleanIsbn ? 'isbn' : 'title');

        // Fall back from ISBN search to title search when ISBN yields 0 results
        if (hits.length === 0 && cleanIsbn && title) {
          await sleep(delayMs);
          const titleOnlyUrl = buildManualSearchUrls({ title_fa: title, isbn: '' }).nlai_search_url;
          hits = await searchUrl(titleOnlyUrl, 'title_fallback');
        }

        for (const hit of hits) {
          await sleep(delayMs);
          try {
            const { res: detailRes, finalUrl } = await fetchWithCookies(hit.url, {
              headers: { Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
            });
            const detailHtml = await detailRes.text();
            if (!detailRes.ok) {
              errors.push(`nlai_detail: HTTP ${detailRes.status} for ${hit.url}`);
              debug.saveHtml('nlai', `detail_http_${detailRes.status}`, detailHtml, {
                url: hit.url,
                finalUrl,
                status: detailRes.status,
              });
              continue;
            }
            const parsed = parseNlaiFullView(detailHtml, hit.url);
            if (parsed) {
              candidates.push(parsed);
            } else {
              debug.log('nlai', `detail unparsed: ${hit.url} len=${detailHtml.length}`);
              debug.saveHtml('nlai', 'detail_unparsed', detailHtml, { url: hit.url, finalUrl });
            }
          } catch (err) {
            errors.push(`nlai_detail: ${formatError(err)}`);
          }
        }
      } catch (err) {
        const msg = formatError(err);
        debug.log('nlai', `search FAILED: ${msg}`);
        errors.push(`nlai_search: ${msg}`);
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

function normalizeEditionRow(r) {
  return {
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
    publication_year_solar:
      r.publication_year_solar !== undefined ? r.publication_year_solar : (r.current_year_solar ?? null),
    translator_fa: Array.isArray(r.translator_fa) ? r.translator_fa : [],
    playwright_fa: Array.isArray(r.playwright_fa) ? r.playwright_fa : [],
  };
}

async function runCommand(flags) {
  const sources = parseSources(flags.source);
  const sourceLabel = [...sources].join(',');
  const delayMs = flags.delay != null ? Number(flags.delay) : 900;
  const retries = flags.retries != null ? Math.max(0, Number(flags.retries)) : 2;
  const offset = flags.offset != null ? Number(flags.offset) : 0;
  const limit = flags.limit != null ? Number(flags.limit) : null;
  const missingOnly = Boolean(flags['missing-only']);
  const isbnOnly = Boolean(flags['isbn-only']);
  const includeReprints = Boolean(flags['include-reprints']);
  const outPath = typeof flags.out === 'string' ? flags.out : DEFAULT_OUT_JSON;
  const debug = createDebugSaver({
    debugAll: Boolean(flags.debug),
    debugNlai: Boolean(flags['debug-nlai']),
    debugDir: typeof flags['debug-dir'] === 'string' ? flags['debug-dir'] : DEFAULT_DEBUG_DIR,
  });

  let editions;
  if (typeof flags['retry-from'] === 'string') {
    const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), flags['retry-from']), 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.items || [];
    editions = list
      .filter((r) => {
        const hasErr = Array.isArray(r.errors) && r.errors.length > 0;
        const notFound = r.status === 'not_found';
        const isReprint = includeReprints && r.status === 'reprint_only';
        return hasErr || notFound || isReprint;
      })
      .map(normalizeEditionRow)
      .filter((r) => (!missingOnly || r.publication_year_solar == null) && (!isbnOnly || Boolean(normalizeIsbn(r.isbn))));
    console.log(
      `Retry filter loaded ${editions.length} record(s) from ${flags['retry-from']} (errors + not_found${
        includeReprints ? ' + reprint_only' : ''
      }).`
    );
  } else if (typeof flags['in-json'] === 'string') {
    const raw = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), flags['in-json']), 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.items || raw.editions || [];
    editions = list
      .map(normalizeEditionRow)
      .filter((r) => (!missingOnly || r.publication_year_solar == null) && (!isbnOnly || Boolean(normalizeIsbn(r.isbn))));
  } else {
    editions = await fetchSupabaseEditions({ missingOnly, isbnOnly });
  }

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
    `Loaded ${editions.length} candidate edition(s); processing ${slice.length} (source=${sourceLabel}, delay=${delayMs}ms, retries=${retries})...`
  );

  const ketabClient = sources.has('ketab') ? createKetabClient(delayMs, retries, debug) : null;
  const gisoomClient = sources.has('gisoom') ? createGisoomClient(delayMs, retries, debug) : null;
  const nlaiClient = sources.has('nlai') ? createNlaiClient(delayMs, retries, debug) : null;
  const bookLookupCache = new Map();
  let cacheHits = 0;

  const lookupSourceSet = async (queryTarget) => {
    const candidates = [];
    const errors = [];
    let calledAny = false;
    if (ketabClient) {
      const res = await ketabClient.lookup(queryTarget);
      candidates.push(...res.candidates);
      errors.push(...res.errors);
      calledAny = true;
    }
    if (gisoomClient) {
      if (calledAny) await sleep(delayMs);
      const res = await gisoomClient.lookup(queryTarget);
      candidates.push(...res.candidates);
      errors.push(...res.errors);
      calledAny = true;
    }
    if (nlaiClient) {
      if (calledAny) await sleep(delayMs);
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
        source: sourceLabel,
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
