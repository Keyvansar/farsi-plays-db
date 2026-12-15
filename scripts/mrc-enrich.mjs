#!/usr/bin/env node
/**
 * Local 3-stage DramaOnline MARC (.mrc) enrichment CLI for farsi-plays-db.
 *
 * Strictly enriches EXISTING database records (never inserts new works or editions)
 * and NEVER overwrites non-empty fields.
 *
 * Subcommands:
 *   scan      --dir <path>
 *   match     --dir <path> --out <path> [--works-json <path>]
 *   translate --in <path>  --out <path> [--model gemini-2.5-flash] [--manual]
 *   apply     --in <path>  [--execute] [--out-sql <path>] [--include-doi]
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildEnrichmentSql,
  deduplicateMarcRecords,
  extractDramaOnlineRecord,
  matchMarcToWorks,
  parseMarcBuffer,
} from './mrcParser.mjs';

const DEFAULT_MATCH_OUT = 'backups/mrc-matches.json';
const DEFAULT_TRANSLATED_OUT = 'backups/mrc-translated.json';

function resolveMarcDir(flags) {
  const dir =
    typeof flags.dir === 'string' && flags.dir.trim()
      ? flags.dir.trim()
      : (process.env.MRC_DATA_DIR || '').trim();
  if (!dir) {
    throw new Error(
      'Missing MARC directory. Pass --dir "<path-to-mrc-folder>" or set the MRC_DATA_DIR environment variable.'
    );
  }
  return dir;
}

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
DramaOnline .mrc Enrichment CLI (farsi-plays-db)

Usage:
  node scripts/mrc-enrich.mjs scan      --dir "<mrc-folder>"
  node scripts/mrc-enrich.mjs match     --dir "<mrc-folder>" [--out backups/mrc-matches.json] [--works-json <file>]
  node scripts/mrc-enrich.mjs translate [--in backups/mrc-matches.json] [--out backups/mrc-translated.json] [--model gemini-2.5-flash] [--manual]
  node scripts/mrc-enrich.mjs apply     [--in backups/mrc-translated.json] [--out-sql <path>] [--execute] [--include-doi]

Environment:
  MRC_DATA_DIR  Optional fallback directory when --dir is omitted for scan/match.

Safety guarantees:
  - Strictly enriches EXISTING records matched by title + author surname; never creates new works/editions.
  - Only updates rows where approved === true and the target DB column is currently empty/null.
  - "apply" runs in dry-run preview mode unless --execute or --out-sql is explicitly passed.
`);
}

function loadMarcDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`MARC directory not found: ${dirPath}`);
  }

  const files = fs
    .readdirSync(dirPath)
    .filter((f) => f.toLowerCase().endsWith('.mrc'))
    .sort();

  const rawRecords = [];
  for (const file of files) {
    const buf = fs.readFileSync(path.join(dirPath, file));
    const parsed = parseMarcBuffer(buf);
    for (const fields of parsed) {
      rawRecords.push(extractDramaOnlineRecord(fields, file));
    }
  }

  const uniqueRecords = deduplicateMarcRecords(rawRecords);
  return { files, rawRecords, uniqueRecords };
}

async function fetchWorksFromSupabase() {
  const url = process.env.VITE_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Missing VITE_SUPABASE_URL or Supabase key in .env / .env.local.');
  }

  const select = encodeURIComponent(
    'id,original_title,title_en,playwright_fa,playwright_latin,source_language,farsi_editions(id,title_fa,original_year,synopsis,duration_minutes,cast_men,cast_women,cast_nonspecific,cast_total,cast_age_groups)'
  );
  const pageSize = 1000;
  const headers = buildServiceHeaders(key);
  const allWorks = [];

  for (let offset = 0; ; offset += pageSize) {
    const res = await fetch(
      `${url}/rest/v1/works?select=${select}&order=id.asc&limit=${pageSize}&offset=${offset}`,
      { headers }
    );

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Supabase fetch failed (${res.status}): ${body}`);
    }

    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allWorks.push(...batch);
    if (batch.length < pageSize) break;
  }

  return allWorks;
}

function runScan(flags) {
  const dir = resolveMarcDir(flags);
  const { files, rawRecords, uniqueRecords } = loadMarcDirectory(dir);

  const withSynopsis = uniqueRecords.filter((r) => r.synopsis_en).length;
  const withYear = uniqueRecords.filter((r) => r.original_year).length;
  const withSubjects = uniqueRecords.filter((r) => r.subjects_en.length > 0).length;
  const withCastHint = uniqueRecords.filter((r) => r.cast_hint).length;
  const withParsedCast = uniqueRecords.filter((r) => r.parsed_cast?.cast_total != null).length;
  const withDurationHint = uniqueRecords.filter((r) => r.duration_hint).length;
  const withParsedDuration = uniqueRecords.filter((r) => r.parsed_duration_minutes != null).length;

  console.log(
    JSON.stringify(
      {
        directory: dir,
        mrcFiles: files.length,
        rawRecords: rawRecords.length,
        uniqueTitles: uniqueRecords.length,
        coverage: {
          withSynopsis,
          withYear,
          withSubjects,
          withCastHint,
          withParsedCast,
          withDurationHint,
          withParsedDuration,
        },
        sample: uniqueRecords[0] || null,
      },
      null,
      2
    )
  );
}

async function runMatch(flags) {
  const dir = resolveMarcDir(flags);
  const outPath = path.resolve(process.cwd(), flags.out || DEFAULT_MATCH_OUT);

  const { files, rawRecords, uniqueRecords } = loadMarcDirectory(dir);
  console.log(
    `Parsed ${rawRecords.length} records from ${files.length} .mrc files -> ${uniqueRecords.length} unique titles.`
  );

  const works = flags['works-json']
    ? JSON.parse(fs.readFileSync(path.resolve(process.cwd(), flags['works-json']), 'utf8'))
    : await fetchWorksFromSupabase();

  const matches = matchMarcToWorks(uniqueRecords, works);
  const verifiedCount = matches.filter((m) => m.author_verified).length;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        source_dir: dir,
        total_works_checked: works.length,
        total_unique_marc_titles: uniqueRecords.length,
        matched_editions: matches.length,
        author_verified_editions: verifiedCount,
        matches,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(
    `Matched ${matches.length} existing editions (${verifiedCount} author-verified). Wrote workbook to ${outPath}`
  );
}

async function translateWithGemini(item, apiKey, model) {
  if (typeof model !== 'string' || !/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new Error(`Invalid Gemini model identifier: ${String(model)}`);
  }
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt = [
    'You are translating theatrical play catalog metadata into natural, concise literary Persian (Farsi) for Iranian theater practitioners.',
    'Return ONLY valid JSON with keys: "synopsis_fa" (string) and "suggested_tags_fa" (array of 1-5 concise Persian thematic/genre tags).',
    'Preserve proper nouns accurately. Do not add markdown fences or extra commentary.',
    '',
    `Play title (Persian): ${item.title_fa}`,
    `Original title: ${item.marc.title_en}`,
    `Author: ${item.marc.author_en || 'Unknown'}`,
    `English synopsis: ${item.marc.synopsis_en || ''}`,
    `English subject headings: ${(item.marc.subjects_en || []).join(', ')}`,
  ].join('\n');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);

  return {
    synopsis_fa: typeof parsed.synopsis_fa === 'string' ? parsed.synopsis_fa.trim() : '',
    suggested_tags_fa: Array.isArray(parsed.suggested_tags_fa)
      ? parsed.suggested_tags_fa.map((t) => String(t).trim()).filter(Boolean)
      : [],
  };
}

async function runTranslate(flags) {
  const inPath = path.resolve(process.cwd(), flags.in || DEFAULT_MATCH_OUT);
  const outPath = path.resolve(process.cwd(), flags.out || DEFAULT_TRANSLATED_OUT);
  const model = typeof flags.model === 'string' ? flags.model : 'gemini-2.5-flash';
  const manualMode = Boolean(flags.manual) || !process.env.GEMINI_API_KEY;

  if (!fs.existsSync(inPath)) {
    throw new Error(`Input match file not found: ${inPath}. Run "match" first.`);
  }

  const workbook = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  const existingOut = fs.existsSync(outPath)
    ? JSON.parse(fs.readFileSync(outPath, 'utf8'))
    : null;

  const prevByEdition = new Map(
    (existingOut?.matches || []).map((m) => [m.edition_id, m.enrichment])
  );

  for (const item of workbook.matches || []) {
    const prev = prevByEdition.get(item.edition_id);
    if (prev?.synopsis_fa) {
      item.enrichment = { ...item.enrichment, ...prev };
    }
  }

  if (manualMode) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(workbook, null, 2), 'utf8');
    console.log(
      `Prepared manual translation workbook at ${outPath} (set GEMINI_API_KEY for automatic translation).`
    );
    return;
  }

  let translatedCount = 0;
  let failedCount = 0;
  for (const item of workbook.matches || []) {
    const needsSynopsis = item.missing_fields.includes('synopsis') && !item.enrichment.synopsis_fa;
    const needsTags =
      (item.marc.subjects_en || []).length > 0 &&
      (!item.enrichment.suggested_tags_fa || item.enrichment.suggested_tags_fa.length === 0);

    if (!needsSynopsis && !needsTags) continue;

    console.log(`Translating: ${item.title_fa} (${item.marc.title_en})...`);
    try {
      const result = await translateWithGemini(item, process.env.GEMINI_API_KEY, model);
      if (needsSynopsis && result.synopsis_fa) {
        item.enrichment.synopsis_fa = result.synopsis_fa;
      }
      if (needsTags && result.suggested_tags_fa.length > 0) {
        item.enrichment.suggested_tags_fa = result.suggested_tags_fa;
      }
      translatedCount++;

      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(workbook, null, 2), 'utf8');
    } catch (err) {
      failedCount++;
      console.error(`Translation failed for ${item.title_fa} (${item.edition_id}): ${err.message}`);
    }
  }

  console.log(`Done. Translated ${translatedCount} items (${failedCount} failed) -> ${outPath}`);
}

function buildServiceHeaders(serviceKey, extra = {}) {
  const headers = { apikey: serviceKey, ...extra };
  // Modern Supabase secret keys (sb_secret_...) are opaque non-JWT tokens and
  // must be sent via the apikey header only; legacy JWT service_role keys use Bearer.
  if (!serviceKey.startsWith('sb_secret_')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

async function runApply(flags) {
  const inPath = path.resolve(process.cwd(), flags.in || DEFAULT_TRANSLATED_OUT);
  const execute = Boolean(flags.execute);
  const includeDoi = Boolean(flags['include-doi']);
  const outSqlPath =
    typeof flags['out-sql'] === 'string' && flags['out-sql'].trim()
      ? path.resolve(process.cwd(), flags['out-sql'].trim())
      : null;

  if (!fs.existsSync(inPath)) {
    throw new Error(`Translated workbook not found: ${inPath}. Run "translate" first.`);
  }

  const workbook = JSON.parse(fs.readFileSync(inPath, 'utf8'));
  const approvedItems = (workbook.matches || []).filter((m) => m.approved === true);

  if (outSqlPath) {
    const { sql, statementCount } = buildEnrichmentSql(approvedItems, { includeDoi });
    fs.mkdirSync(path.dirname(outSqlPath), { recursive: true });
    fs.writeFileSync(outSqlPath, sql, 'utf8');
    console.log(
      `Generated idempotent SQL migration (${statementCount} statements) at ${outSqlPath}`
    );
    if (!execute) return;
  }

  if (!execute) {
    console.log(`[DRY RUN] ${approvedItems.length} approved items ready to evaluate:`);
    for (const item of approvedItems) {
      const planned = {};
      if (item.enrichment.synopsis_fa) {
        planned.synopsis = `${item.enrichment.synopsis_fa.slice(0, 60)}...`;
      }
      if (item.enrichment.original_year) planned.original_year = item.enrichment.original_year;
      if (item.enrichment.duration_minutes) {
        planned.duration_minutes = item.enrichment.duration_minutes;
      }
      if (item.enrichment.cast_men != null) planned.cast_men = item.enrichment.cast_men;
      if (item.enrichment.cast_women != null) planned.cast_women = item.enrichment.cast_women;
      if (item.enrichment.cast_nonspecific != null) {
        planned.cast_nonspecific = item.enrichment.cast_nonspecific;
      }
      if (item.enrichment.cast_total != null) planned.cast_total = item.enrichment.cast_total;
      if (includeDoi && item.enrichment.dramaonline_url) {
        planned.external_reference = item.enrichment.dramaonline_url;
      }
      console.log(`  - ${item.title_fa} (${item.edition_id}):`, planned);
    }
    console.log(
      'Re-run with --out-sql <path> to emit an auditable SQL migration, or --execute (with SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY) to apply.'
    );
    return;
  }

  const url = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'Both VITE_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) are required for --execute.'
    );
  }

  const readHeaders = buildServiceHeaders(serviceKey);
  const headers = buildServiceHeaders(serviceKey, {
    'Content-Type': 'application/json',
    Prefer: 'return=minimal',
  });

  let updatedEditions = 0;

  for (const item of approvedItems) {
    // Re-fetch live row to guarantee we NEVER overwrite non-empty columns
    const liveRes = await fetch(
      `${url}/rest/v1/farsi_editions?id=eq.${encodeURIComponent(item.edition_id)}&select=id,synopsis,original_year,duration_minutes,cast_men,cast_women,cast_nonspecific,cast_total`,
      { headers: readHeaders }
    );
    if (!liveRes.ok) {
      console.error(`Failed to fetch edition ${item.edition_id}: ${liveRes.status}`);
      continue;
    }

    const [liveRow] = await liveRes.json();
    if (!liveRow) {
      console.warn(`Edition ${item.edition_id} not found in DB — skipping (never inserts new rows).`);
      continue;
    }

    const patch = {};
    if ((!liveRow.synopsis || !liveRow.synopsis.trim()) && item.enrichment.synopsis_fa?.trim()) {
      patch.synopsis = item.enrichment.synopsis_fa.trim();
    }
    if (
      !liveRow.original_year &&
      Number.isInteger(item.enrichment.original_year) &&
      item.enrichment.original_year >= -1000 &&
      item.enrichment.original_year <= 2200 &&
      item.enrichment.original_year !== 0
    ) {
      patch.original_year = item.enrichment.original_year;
    }
    if (
      !liveRow.duration_minutes &&
      Number.isInteger(item.enrichment.duration_minutes) &&
      item.enrichment.duration_minutes > 0
    ) {
      patch.duration_minutes = item.enrichment.duration_minutes;
    }

    const canFillCast =
      liveRow.cast_men == null &&
      liveRow.cast_women == null &&
      liveRow.cast_nonspecific == null &&
      liveRow.cast_total == null;

    if (canFillCast) {
      if (Number.isInteger(item.enrichment.cast_men) && item.enrichment.cast_men >= 0) {
        patch.cast_men = item.enrichment.cast_men;
      }
      if (Number.isInteger(item.enrichment.cast_women) && item.enrichment.cast_women >= 0) {
        patch.cast_women = item.enrichment.cast_women;
      }
      if (
        Number.isInteger(item.enrichment.cast_nonspecific) &&
        item.enrichment.cast_nonspecific >= 0
      ) {
        patch.cast_nonspecific = item.enrichment.cast_nonspecific;
      }
      if (Number.isInteger(item.enrichment.cast_total) && item.enrichment.cast_total > 0) {
        patch.cast_total = item.enrichment.cast_total;
      }
    }

    if (Object.keys(patch).length > 0) {
      const updRes = await fetch(
        `${url}/rest/v1/farsi_editions?id=eq.${encodeURIComponent(item.edition_id)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify(patch),
        }
      );
      if (!updRes.ok) {
        console.error(`Update failed for ${item.edition_id}: ${await updRes.text()}`);
        continue;
      }

      // Audit each enriched field in edit_history
      const historyRows = Object.entries(patch).map(([field_name, new_value]) => ({
        edition_id: item.edition_id,
        field_name,
        old_value: null,
        new_value: String(new_value),
      }));
      const histRes = await fetch(`${url}/rest/v1/edit_history`, {
        method: 'POST',
        headers,
        body: JSON.stringify(historyRows),
      });
      if (!histRes.ok) {
        console.error(
          `Audit history insert failed for ${item.edition_id} (${histRes.status}): ${await histRes.text()}`
        );
      }

      updatedEditions++;
      console.log(`Updated ${item.title_fa} (${item.edition_id}): ${Object.keys(patch).join(', ')}`);
    }

    if (
      includeDoi &&
      item.enrichment.dramaonline_url &&
      /^https?:\/\//.test(item.enrichment.dramaonline_url)
    ) {
      const refCheck = await fetch(
        `${url}/rest/v1/external_references?farsi_edition_id=eq.${encodeURIComponent(item.edition_id)}&url=eq.${encodeURIComponent(item.enrichment.dramaonline_url)}&select=id`,
        { headers: readHeaders }
      );
      if (!refCheck.ok) {
        console.error(
          `Reference lookup failed for ${item.edition_id} (${refCheck.status}): ${await refCheck.text()}`
        );
      } else {
        const existingRefs = await refCheck.json();
        if (Array.isArray(existingRefs) && existingRefs.length === 0) {
          const refRes = await fetch(`${url}/rest/v1/external_references`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              farsi_edition_id: item.edition_id,
              url: item.enrichment.dramaonline_url,
              ref_type: 'other',
            }),
          });
          if (!refRes.ok) {
            console.error(
              `Reference insert failed for ${item.edition_id} (${refRes.status}): ${await refRes.text()}`
            );
          }
        }
      }
    }
  }

  console.log(`Applied enrichment updates to ${updatedEditions} existing editions.`);
}

async function main() {
  loadEnvFiles();
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (!command || command === '--help' || command === '-h' || flags.help) {
    printHelp();
    return;
  }

  if (command === 'scan') {
    runScan(flags);
  } else if (command === 'match') {
    await runMatch(flags);
  } else if (command === 'translate') {
    await runTranslate(flags);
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
