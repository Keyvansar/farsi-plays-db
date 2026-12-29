#!/usr/bin/env node
/**
 * Static invariant verifier for supabase/migrations/*.sql.
 *
 * Prevents silent security, RLS, signature-drift (SQLSTATE 42P13), or
 * data-integrity regressions when a later migration overwrites an RPC or
 * policy (as happened historically between overlapping migrations).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../supabase/migrations');

/**
 * Strips SQL comments (-- ... and /* ... *\/) while preserving string literals
 * and dollar-quoted blocks so header/signature parsing never trips on comments.
 */
function stripSqlCommentsOutsideBodies(sql) {
  let out = '';
  let i = 0;
  const len = sql.length;

  while (i < len) {
    // Single-quoted string literal
    if (sql[i] === "'") {
      let j = i + 1;
      while (j < len) {
        if (sql[j] === "'" && sql[j + 1] === "'") {
          j += 2;
          continue;
        }
        if (sql[j] === "'") {
          j++;
          break;
        }
        j++;
      }
      out += sql.slice(i, j);
      i = j;
      continue;
    }

    // Dollar-quoted block ($tag$...$tag$)
    if (sql[i] === '$') {
      const tagMatch = /^\$[a-zA-Z0-9_]*\$/.exec(sql.slice(i));
      if (tagMatch) {
        const tag = tagMatch[0];
        const endIdx = sql.indexOf(tag, i + tag.length);
        if (endIdx !== -1) {
          out += sql.slice(i, endIdx + tag.length);
          i = endIdx + tag.length;
          continue;
        }
      }
    }

    // Line comment
    if (sql[i] === '-' && sql[i + 1] === '-') {
      const nl = sql.indexOf('\n', i + 2);
      if (nl === -1) break;
      out += '\n';
      i = nl + 1;
      continue;
    }

    // Block comment
    if (sql[i] === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      if (end === -1) break;
      out += ' ';
      i = end + 2;
      continue;
    }

    out += sql[i];
    i++;
  }

  return out;
}

/**
 * Splits a comma-separated SQL list (parameters or RETURNS TABLE columns)
 * at parenthesis depth 0 and outside single-quoted literals.
 */
function splitTopLevelCommas(str) {
  const parts = [];
  let depth = 0;
  let inSingle = false;
  let start = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inSingle) {
      if (ch === "'" && str[i + 1] === "'") {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Finds the matching closing ')' for the '(' at openIdx (respecting quotes).
 */
function findMatchingParen(str, openIdx) {
  let depth = 0;
  let inSingle = false;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (inSingle) {
      if (ch === "'" && str[i + 1] === "'") {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Normalizes PostgreSQL type aliases so equivalent signatures compare equal
 * (e.g. `integer` vs `int`, `timestamp with time zone` vs `timestamptz`,
 * `public.user_role_enum` vs `user_role_enum`).
 */
export function normalizePgType(rawType) {
  let t = rawType
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/"/g, '')
    .replace(/\bpublic\./g, '')
    .replace(/\s+\[\s*\]/g, '[]');

  let arraySuffix = '';
  while (t.endsWith('[]')) {
    arraySuffix += '[]';
    t = t.slice(0, -2).trim();
  }

  // Strip length modifiers on varchar/char only when normalizing alias name
  const aliasMap = new Map([
    ['int', 'integer'],
    ['int4', 'integer'],
    ['int8', 'bigint'],
    ['int2', 'smallint'],
    ['bool', 'boolean'],
    ['timestamp with time zone', 'timestamptz'],
    ['timestamp without time zone', 'timestamp'],
    ['time with time zone', 'timetz'],
    ['time without time zone', 'time'],
    ['character varying', 'varchar'],
    ['float8', 'double precision'],
    ['float4', 'real'],
  ]);

  const normalized = aliasMap.get(t) || t;
  return `${normalized}${arraySuffix}`;
}

const MULTIWORD_TYPE_STARTERS = new Set([
  'timestamp',
  'time',
  'character',
  'double',
  'bit',
  'national',
]);

/**
 * Parses a single parameter declaration from CREATE FUNCTION or DROP FUNCTION.
 */
function parseParamSpec(rawParam) {
  let str = rawParam.trim();
  if (!str) return null;

  // Detect and strip top-level DEFAULT or = expression
  let hasDefault = false;
  let depth = 0;
  let inSingle = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inSingle) {
      if (ch === "'" && str[i + 1] === "'") {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0) {
      if (ch === '=') {
        hasDefault = true;
        str = str.slice(0, i).trim();
        break;
      }
      if (/^default\b/i.test(str.slice(i)) && (i === 0 || /\s/.test(str[i - 1]))) {
        hasDefault = true;
        str = str.slice(0, i).trim();
        break;
      }
    }
  }

  let mode = 'in';
  const modeMatch = /^(INOUT|IN|OUT|VARIADIC)\s+/i.exec(str);
  if (modeMatch) {
    mode = modeMatch[1].toLowerCase();
    str = str.slice(modeMatch[0].length).trim();
  }

  // Separate optional parameter name from type
  const tokens = str.match(/"[^"]+"|[^\s]+/g) || [];
  let name = '';
  let typeStr = str;
  if (tokens.length >= 2) {
    const firstLower = tokens[0].replace(/"/g, '').toLowerCase();
    if (!MULTIWORD_TYPE_STARTERS.has(firstLower)) {
      name = firstLower;
      typeStr = tokens.slice(1).join(' ');
    }
  }

  return {
    name,
    mode,
    type: normalizePgType(typeStr),
    hasDefault,
  };
}

function parseReturnsSpec(headerAfterParams) {
  const tableMatch = /\bRETURNS\s+TABLE\s*\(/i.exec(headerAfterParams);
  if (tableMatch) {
    const openIdx = tableMatch.index + tableMatch[0].length - 1;
    const closeIdx = findMatchingParen(headerAfterParams, openIdx);
    if (closeIdx !== -1) {
      const inner = headerAfterParams.slice(openIdx + 1, closeIdx);
      const cols = splitTopLevelCommas(inner).map((colRaw) => {
        const tokens = colRaw.trim().match(/"[^"]+"|[^\s]+/g) || [];
        const colName = (tokens[0] || '').replace(/"/g, '').toLowerCase();
        const colType = normalizePgType(tokens.slice(1).join(' '));
        return { name: colName, type: colType };
      });
      return { kind: 'table', columns: cols, returnType: 'table' };
    }
  }

  const scalarMatch =
    /\bRETURNS\s+(SETOF\s+)?((?:"?[a-zA-Z_][a-zA-Z0-9_]*"?\.)?"?[a-zA-Z_][a-zA-Z0-9_]*"?(?:\s+(?:with|without)\s+time\s+zone|\s+varying|\s+precision)?(?:\s*\[\s*\])*)/i.exec(
      headerAfterParams
    );
  if (scalarMatch) {
    const setofPrefix = scalarMatch[1] ? 'setof ' : '';
    return {
      kind: 'scalar',
      columns: [],
      returnType: `${setofPrefix}${normalizePgType(scalarMatch[2])}`,
    };
  }

  return { kind: 'unknown', columns: [], returnType: 'unknown' };
}

/**
 * Extracts all CREATE [OR REPLACE] FUNCTION public.<name>(...) blocks from SQL
 * text using their matching PostgreSQL dollar-quote delimiter ($tag$...$tag$).
 */
export function extractFunctionsFromSql(sql, filename = '<inline>') {
  const results = [];
  const headerRe =
    /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:"?public"?\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s*\(/gi;

  let match;
  while ((match = headerRe.exec(sql)) !== null) {
    const fnName = match[1].toLowerCase();
    const startIdx = match.index;
    const afterHeader = sql.slice(startIdx);
    const asMatch = /\bAS\s+(\$[a-zA-Z0-9_]*\$)/i.exec(afterHeader);
    if (!asMatch) continue;

    const delimiter = asMatch[1];
    const bodyStart = startIdx + asMatch.index + asMatch[0].length;
    const bodyEnd = sql.indexOf(delimiter, bodyStart);
    if (bodyEnd === -1) continue;

    const fullDef = sql.slice(startIdx, bodyEnd + delimiter.length);
    results.push({
      name: fnName,
      file: filename,
      definition: fullDef,
    });
    headerRe.lastIndex = bodyEnd + delimiter.length;
  }

  return results;
}

/**
 * Walks chronological migration entries (`[{ file, sql }]`) and detects
 * PostgreSQL SQLSTATE 42P13 hazards before `supabase db push`:
 *   1. Removing a DEFAULT value from a parameter in `CREATE OR REPLACE FUNCTION`
 *      without an intervening `DROP FUNCTION`.
 *   2. Changing a function's `RETURNS` type or `RETURNS TABLE(...)` OUT columns
 *      (count, column names, or normalized column types) without an intervening
 *      `DROP FUNCTION`.
 */
export function checkFunctionSignatureCompatibility(migrationEntries) {
  const errors = [];
  // Map<overloadKey, { file, name, params, returns }>
  const activeSignatures = new Map();

  for (const { file, sql } of migrationEntries) {
    const clean = stripSqlCommentsOutsideBodies(sql);
    const events = [];

    // Collect DROP FUNCTION events
    const dropRe =
      /\bDROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?(?:"?public"?\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s*(\()?/gi;
    let dm;
    while ((dm = dropRe.exec(clean)) !== null) {
      const fnName = dm[1].toLowerCase();
      let argTypes = null;
      if (dm[2] === '(') {
        const openIdx = dm.index + dm[0].length - 1;
        const closeIdx = findMatchingParen(clean, openIdx);
        if (closeIdx !== -1) {
          const inner = clean.slice(openIdx + 1, closeIdx).trim();
          argTypes = inner
            ? splitTopLevelCommas(inner)
                .map((p) => parseParamSpec(p))
                .filter((p) => p && p.mode !== 'out')
                .map((p) => p.type)
            : [];
          dropRe.lastIndex = closeIdx + 1;
        }
      }
      events.push({ kind: 'drop', index: dm.index, fnName, argTypes });
    }

    // Collect CREATE [OR REPLACE] FUNCTION events
    const createRe =
      /\bCREATE\s+(OR\s+REPLACE\s+)?FUNCTION\s+(?:"?public"?\.)?"?([a-zA-Z_][a-zA-Z0-9_]*)"?\s*\(/gi;
    let cm;
    while ((cm = createRe.exec(clean)) !== null) {
      const isReplace = Boolean(cm[1]);
      const fnName = cm[2].toLowerCase();
      const openIdx = cm.index + cm[0].length - 1;
      const closeIdx = findMatchingParen(clean, openIdx);
      if (closeIdx === -1) continue;

      const paramInner = clean.slice(openIdx + 1, closeIdx).trim();
      const params = paramInner
        ? splitTopLevelCommas(paramInner)
            .map((p) => parseParamSpec(p))
            .filter(Boolean)
        : [];
      const inputParams = params.filter((p) => p.mode !== 'out');

      const afterClose = clean.slice(closeIdx + 1);
      const asMatch = /\bAS\s+(\$[a-zA-Z0-9_]*\$)/i.exec(afterClose);
      if (!asMatch) continue;

      const headerAfterParams = afterClose.slice(0, asMatch.index);
      const returns = parseReturnsSpec(headerAfterParams);

      const delimiter = asMatch[1];
      const bodyStart = closeIdx + 1 + asMatch.index + asMatch[0].length;
      const bodyEnd = clean.indexOf(delimiter, bodyStart);
      if (bodyEnd !== -1) {
        createRe.lastIndex = bodyEnd + delimiter.length;
      }

      events.push({
        kind: 'create',
        index: cm.index,
        isReplace,
        fnName,
        inputParams,
        returns,
      });
    }

    events.sort((a, b) => a.index - b.index);

    for (const ev of events) {
      if (ev.kind === 'drop') {
        if (ev.argTypes === null) {
          for (const key of [...activeSignatures.keys()]) {
            if (key.startsWith(`${ev.fnName}(`)) {
              activeSignatures.delete(key);
            }
          }
        } else {
          const dropKey = `${ev.fnName}(${ev.argTypes.join(',')})`;
          activeSignatures.delete(dropKey);
        }
        continue;
      }

      const overloadKey = `${ev.fnName}(${ev.inputParams.map((p) => p.type).join(',')})`;
      const prev = activeSignatures.get(overloadKey);

      if (prev && ev.isReplace) {
        // Check 1: Removing parameter defaults causes SQLSTATE 42P13
        for (let i = 0; i < ev.inputParams.length; i++) {
          const prevParam = prev.inputParams[i];
          const currParam = ev.inputParams[i];
          if (prevParam?.hasDefault && !currParam.hasDefault) {
            errors.push(
              `SQLSTATE 42P13 (parameter default removed): public.${ev.fnName} in ${file} removes DEFAULT from parameter #${i + 1} (${currParam.name || currParam.type}) previously defined in ${prev.file}`
            );
          }
        }

        // Check 2: Changing RETURNS type or RETURNS TABLE(...) OUT columns causes SQLSTATE 42P13
        if (prev.returns.kind === 'table' && ev.returns.kind === 'table') {
          const prevCols = prev.returns.columns;
          const currCols = ev.returns.columns;
          let tableMismatch = null;
          if (prevCols.length !== currCols.length) {
            tableMismatch = `column count changed from ${prevCols.length} to ${currCols.length}`;
          } else {
            for (let i = 0; i < prevCols.length; i++) {
              if (prevCols[i].name !== currCols[i].name || prevCols[i].type !== currCols[i].type) {
                tableMismatch = `column #${i + 1} changed from (${prevCols[i].name} ${prevCols[i].type}) to (${currCols[i].name} ${currCols[i].type})`;
                break;
              }
            }
          }
          if (tableMismatch) {
            errors.push(
              `SQLSTATE 42P13 (RETURNS TABLE mismatch): public.${ev.fnName} in ${file} changes OUT columns from ${prev.file} without a preceding DROP FUNCTION (${tableMismatch})`
            );
          }
        } else if (
          prev.returns.kind !== 'unknown' &&
          ev.returns.kind !== 'unknown' &&
          (prev.returns.kind !== ev.returns.kind ||
            prev.returns.returnType !== ev.returns.returnType)
        ) {
          errors.push(
            `SQLSTATE 42P13 (return type changed): public.${ev.fnName} in ${file} changes return type from ${prev.returns.returnType} (${prev.file}) to ${ev.returns.returnType} without a preceding DROP FUNCTION`
          );
        }
      }

      activeSignatures.set(overloadKey, {
        file,
        fnName: ev.fnName,
        inputParams: ev.inputParams,
        returns: ev.returns,
      });
    }
  }

  return errors;
}

export function loadLatestFunctionDefinitions(migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const latest = new Map();
  const entries = [];
  let allSql = '';

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    entries.push({ file, sql });
    allSql += `\n-- FILE: ${file}\n${sql}\n`;
    for (const fn of extractFunctionsFromSql(sql, file)) {
      latest.set(fn.name, fn);
    }
  }

  return { files, entries, latest, allSql };
}

const RPC_INVARIANTS = [
  {
    fn: 'approve_pending_submission',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'admin-only hard delete', pattern: /v_caller_role\s*=\s*'admin'[\s\S]*?DELETE\s+FROM\s+public\.farsi_editions/i },
      { label: 'flag_count increment', pattern: /SET\s+flag_count\s*=\s*COALESCE\(flag_count,\s*0\)\s*\+\s*1/i },
      { label: 'staged_play pending submission delegation', pattern: /submission_kind'[^=]*=\s*'staged_play'[\s\S]*?create_staged_play/i },
      { label: 'delegation to _approve_new_edition_submission', pattern: /public\._approve_new_edition_submission\(/i },
      { label: 'delegation to _approve_edition_field_edit', pattern: /public\._approve_edition_field_edit\(/i },
    ],
  },
  {
    fn: '_approve_new_edition_submission',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'is_approved = true on moderator tags', pattern: /is_approved\s*=\s*true/i },
      { label: 'cast_total fallback computation', pattern: /v_cast_total\s*:=/i },
    ],
  },
  {
    fn: '_approve_edition_field_edit',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'comma and Persian-comma array splitting', pattern: /regexp_split_to_array/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
      { label: 'is_approved = true on moderator tags', pattern: /is_approved\s*=\s*true/i },
      { label: 'original_year_calendar persistence on original_year edits', pattern: /v_field_name\s*=\s*'original_year'[\s\S]*?original_year_calendar/i },
      { label: 'atomic cast_breakdown persistence on cast_total edits', pattern: /v_field_name\s*=\s*'cast_total'[\s\S]*?'cast_breakdown'[\s\S]*?cast_men\s*=\s*v_cast_men[\s\S]*?cast_women\s*=\s*v_cast_women[\s\S]*?cast_nonspecific\s*=\s*v_cast_nonspecific/i },
    ],
  },
  {
    fn: 'create_collection_book',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /get_user_role\(\)\s+NOT\s+IN|v_role\s+NOT\s+IN/i },
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'cast_total fallback computation', pattern: /v_cast_total\s*:=/i },
      { label: 'text publication_status (no enum cast regression)', pattern: /v_pub_status\s+text/i },
    ],
  },
  {
    fn: 'extract_plays_from_book',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /get_user_role\(\)\s+NOT\s+IN|v_role\s+NOT\s+IN/i },
      { label: 'cast_total fallback computation', pattern: /v_cast_total\s*:=/i },
      { label: 'orphaned work cleanup on replacement', pattern: /DELETE\s+FROM\s+public\.works\s+WHERE\s+id\s*=\s*v_old_work_id/i },
    ],
  },
  {
    fn: '_search_parse_term',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
      { label: 'compact-key space-tolerant fuzzy matching', pattern: /normalize_farsi_compact_key/i },
      { label: 'publisher key normalization', pattern: /normalize_publisher_key/i },
    ],
  },
  {
    fn: '_search_parse_common_filters',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared term parser delegation', pattern: /public\._search_parse_term\(/i },
      { label: 'pagination upper bound (LEAST)', pattern: /LEAST\(/i },
      { label: 'canonical written year conversion', pattern: /to_canonical_year_ce\(/i },
    ],
  },
  {
    fn: '_search_is_edition_visible',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'role-aware Phase 2 visibility and auto-hide gating', pattern: /staged_unpublished[\s\S]*?unproduced[\s\S]*?p_is_auto_hidden/i },
    ],
  },
  {
    fn: '_search_matches_cast_duration',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'cast, duration, and age-group bounds', pattern: /p_cast_total[\s\S]*?p_duration_minutes[\s\S]*?p_cast_age_groups/i },
    ],
  },
  {
    fn: '_search_matches_catalog_text',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared Farsi text matching helper', pattern: /public\._search_matches_text\(/i },
      { label: 'publisher key normalization', pattern: /normalize_publisher_key/i },
    ],
  },
  {
    fn: '_search_matches_production_text',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'auto-hide production gating', pattern: /is_auto_hidden/i },
      { label: 'crew jsonb matching', pattern: /jsonb_array_elements\(/i },
    ],
  },
  {
    fn: '_search_filter_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared common filter parser', pattern: /public\._search_parse_common_filters\(/i },
      { label: 'role-aware Phase 2 visibility and auto-hide gating', pattern: /staged_unpublished[\s\S]*?unproduced[\s\S]*?is_auto_hidden/i },
      { label: 'unpublished_only combined status filter', pattern: /v_cf\.status\s*=\s*'unpublished_only'[\s\S]*?'staged_unpublished'[\s\S]*?'unproduced'/i },
      { label: 'books verified_only enforcement for non-moderators', pattern: /v_mode\s*=\s*'books'[\s\S]*?v_verified_only\s*:=\s*true/i },
      { label: 'GIN-index-eligible search_key & compact_key matching', pattern: /normalize_farsi_search_key\(e\.title_fa\)[\s\S]*?normalize_farsi_compact_key\(e\.title_fa\)/i },
    ],
  },
  {
    fn: 'search_editions_json',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared common filter parser', pattern: /public\._search_parse_common_filters\(/i },
      { label: 'shared edition filter helper', pattern: /public\._search_filter_editions\('editions'/i },
      { label: 'optional server-side work grouping', pattern: /v_group_by_work[\s\S]*?matched_edition_count/i },
      { label: 'popularity-aware and oldest-first representative edition selection', pattern: /edition_popularity_metrics[\s\S]*?user_library_entries[\s\S]*?ASC\s+NULLS\s+LAST/i },
    ],
  },
  {
    fn: 'search_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'delegation to search_editions_json', pattern: /public\.search_editions_json\(/i },
    ],
  },
  {
    fn: 'search_productions_json',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared common filter parser', pattern: /public\._search_parse_common_filters\(/i },
      { label: 'shared edition filter helper', pattern: /public\._search_filter_editions\('productions'/i },
      { label: 'owner edit capability flags (can_edit_play and can_edit)', pattern: /can_edit_play[\s\S]*?'can_edit'/i },
    ],
  },
  {
    fn: 'search_productions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'delegation to search_productions_json', pattern: /public\.search_productions_json\(/i },
    ],
  },
  {
    fn: 'search_books_json',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'shared common filter parser', pattern: /public\._search_parse_common_filters\(/i },
      { label: 'shared edition filter helper', pattern: /public\._search_filter_editions\('books'/i },
      { label: 'verified_only gating for non-moderators', pattern: /v_verified_only\s*:=\s*true/i },
      { label: 'pre-aggregated book_written_years CTE', pattern: /\bbook_written_years\s+AS\s*\(/i },
    ],
  },
  {
    fn: 'search_books',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'delegation to search_books_json', pattern: /public\.search_books_json\(/i },
    ],
  },
  {
    fn: 'search_editions_for_linking',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /get_user_role\(\)\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
    ],
  },
  {
    fn: 'get_book_detail',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'external_references title included', pattern: /'title',\s*er\.title/i },
    ],
  },
  {
    fn: 'create_edition_direct',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'is_approved = true on moderator tags', pattern: /is_approved\s*=\s*true/i },
    ],
  },
  {
    fn: 'update_edition_direct',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'is_approved = true on moderator tags', pattern: /is_approved\s*=\s*true/i },
    ],
  },
  {
    fn: 'handle_new_user',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      {
        label: 'fail-closed contributor role assignment (no automatic moderator elevation)',
        pattern: /^(?![\s\S]*'moderator')[\s\S]*'contributor'::public\.user_role_enum/i,
      },
    ],
  },
  {
    fn: 'create_staged_play',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'email confirmation check for non-moderators', pattern: /is_email_confirmed\(\)/i },
      { label: 'per-user rate limiting', pattern: /INTERVAL\s+'10 minutes'/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
      { label: 'http(s) source_url validation', pattern: /\^https\?:\/\// },
      { label: 'premiere guarantee', pattern: /is_premiere\s*=\s*true/i },
      { label: 'production cast_fa and crew persistence', pattern: /sanitize_production_crew[\s\S]*?cast_fa,\s*crew/i },
    ],
  },
  {
    fn: 'add_staged_production',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'email confirmation check for non-moderators', pattern: /is_email_confirmed\(\)/i },
      { label: 'staged_unpublished scope enforcement', pattern: /publication_status\s*<>\s*'staged_unpublished'/i },
      { label: 'http(s) source_url validation', pattern: /\^https\?:\/\// },
      { label: 'production cast_fa and crew persistence', pattern: /sanitize_production_crew[\s\S]*?cast_fa,\s*crew/i },
    ],
  },
  {
    fn: 'update_production_direct',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'email confirmation & ownership check for non-moderators', pattern: /is_email_confirmed\(\)[\s\S]*?submitted_by\s+IS\s+DISTINCT\s+FROM/i },
      { label: 'http(s) source_url validation', pattern: /\^https\?:\/\// },
      { label: 'crew sanitization', pattern: /sanitize_production_crew/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'delete_production_direct',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'premiere fallback promotion', pattern: /v_next_premiere_id[\s\S]*?SET\s+is_premiere\s*=\s*true/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'report_edition_flag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'sybil-resistant 24h account-age check for trusted flags', pattern: /email_confirmed_at\s+IS\s+NOT\s+NULL[\s\S]*?INTERVAL\s+'24 hours'/i },
      { label: 'trusted flag auto-hide threshold (configurable, default 3)', pattern: /COUNT\(DISTINCT\s+f\.user_id\)[\s\S]*?_get_app_setting_int\('auto_hide_flag_threshold',\s*3,[\s\S]*?v_trusted_cnt\s*>=\s*v_threshold[\s\S]*?is_auto_hidden\s*=\s*true/i },
    ],
  },
  {
    fn: 'get_flagged_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /get_user_role\(\)\s+NOT\s+IN\s*\(\s*'moderator'/i },
    ],
  },
  {
    fn: 'moderate_flagged_edition',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'admin-only hard delete', pattern: /v_caller_role\s*=\s*'admin'[\s\S]*?DELETE\s+FROM\s+public\.farsi_editions/i },
    ],
  },
  {
    fn: 'trg_normalize_works',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'automatic playwright_latin lookup', pattern: /lookup_person_latin_name/i },
    ],
  },
  {
    fn: 'resolve_person_latin_names',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'input array size cap', pattern: /ord\s*<=\s*20/i },
    ],
  },
  {
    fn: 'lookup_person_latin_name',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'compact-key space-tolerant matching', pattern: /normalize_farsi_compact_key/i },
    ],
  },
  {
    fn: 'suggest_search_terms',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'compact-key space-tolerant fuzzy scoring', pattern: /normalize_farsi_compact_key/i },
      { label: 'director suggestion candidates', pattern: /'director'/i },
    ],
  },
  {
    fn: 'update_staged_play_by_owner',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'staged_unpublished scope enforcement', pattern: /publication_status\s*<>\s*'staged_unpublished'/i },
      { label: 'ownership & unverified guard', pattern: /submitted_by\s+IS\s+DISTINCT\s+FROM[\s\S]*?is_verified\s*=\s*true/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'get_my_contributions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)[\s\S]*?WHERE\s+submitted_by\s*=\s*v_user_id/i },
    ],
  },
  {
    fn: 'trg_sync_work_written_year_to_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'resolved calendar comparison before updating editions', pattern: /v_resolved_cal/i },
    ],
  },
  {
    fn: 'trg_sync_edition_original_year_to_work_after',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'pg_trigger_depth recursion guard', pattern: /pg_trigger_depth\(\)\s*>\s*1/i },
      { label: 'works sync UPDATE', pattern: /UPDATE\s+public\.works/i },
    ],
  },
  {
    fn: 'is_edition_publicly_visible',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'universal auto-hide gating', pattern: /COALESCE\(fe\.is_auto_hidden,\s*false\)\s*=\s*false/i },
      { label: 'verified or visible staged/unproduced check', pattern: /is_verified\s*=\s*true[\s\S]*?staged_unpublished[\s\S]*?unproduced/i },
    ],
  },
  {
    fn: 'get_work_editions_for_comparison',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'role-aware visibility gating', pattern: /v_is_mod[\s\S]*?is_verified\s*=\s*true[\s\S]*?is_auto_hidden/i },
    ],
  },
  {
    fn: 'get_publisher_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'pagination limit bound (LEAST) and offset support', pattern: /LEAST\([\s\S]*?OFFSET\s+v_offset/i },
      { label: 'canonical normalize_publisher_key matching', pattern: /normalize_publisher_key/i },
    ],
  },
  {
    fn: 'get_catalog_stats',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'role-aware visibility and auto-hide gating', pattern: /v_is_mod[\s\S]*?is_verified\s*=\s*true[\s\S]*?is_auto_hidden/i },
      { label: 'written-year period and solar decade breakdowns', pattern: /by_written_period[\s\S]*?by_written_decade_solar/i },
    ],
  },
  {
    fn: 'get_account_overview',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
    ],
  },
  {
    fn: 'upsert_library_entry',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
      { label: 'valid reading_status allowlist', pattern: /'want_to_read',\s*'reading',\s*'read',\s*'dropped'/i },
    ],
  },
  {
    fn: 'submit_person_claim',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'http(s) verification_url validation', pattern: /\^https\?:\/\// },
      { label: '24h rate limit', pattern: /INTERVAL\s+'24 hours'/i },
    ],
  },
  {
    fn: 'review_person_claim',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
    ],
  },
  {
    fn: 'submit_person_contact_request',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'opt-in accept_contact_requests check', pattern: /accept_contact_requests/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
      { label: '24h rate limit', pattern: /INTERVAL\s+'24 hours'/i },
    ],
  },
  {
    fn: 'respond_person_contact_request',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'strict target ownership check', pattern: /v_req\.target_user_id\s*<>\s*v_user_id/i },
    ],
  },
  {
    fn: 'delete_my_person_claim',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'strict owner ownership check', pattern: /v_claim\.user_id\s*<>\s*v_user_id/i },
    ],
  },
  {
    fn: 'list_people_directory',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'role-aware visibility and auto-hide gating', pattern: /v_is_mod[\s\S]*?staged_unpublished[\s\S]*?is_auto_hidden/i },
      { label: 'multi-role array aggregation (playwright, translator, director)', pattern: /'playwright'[\s\S]*?'translator'[\s\S]*?'director'/i },
      { label: 'compact-key space-tolerant fuzzy matching', pattern: /normalize_farsi_compact_key/i },
      { label: 'pagination offset and total_count', pattern: /COUNT\(\*\)\s+OVER\(\)\s+AS\s+total_count[\s\S]*?OFFSET\s+v_offset/i },
    ],
  },
  {
    fn: 'get_person_unified_profile',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'role-aware visibility and auto-hide gating', pattern: /v_is_mod[\s\S]*?staged_unpublished[\s\S]*?is_auto_hidden/i },
      { label: 'directed productions aggregation', pattern: /visible_dir_prods[\s\S]*?director_fa/i },
    ],
  },
  {
    fn: 'upsert_person_profile_unified',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'http(s) URL validation', pattern: /\^https\?:\/\// },
    ],
  },
  {
    fn: 'record_edition_interaction',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'authenticated caller required', pattern: /v_user_id\s*:=\s*auth\.uid\(\)[\s\S]*?IF\s+v_user_id\s+IS\s+NULL\s+THEN\s+RETURN\s+false/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'public edition visibility guard', pattern: /is_edition_publicly_visible/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
      { label: 'authenticated higher weighting', pattern: /is_email_confirmed\(\)/i },
      { label: 'aggregate popularity counter upsert', pattern: /edition_popularity_metrics[\s\S]*?view_count\s*\+\s*v_weight/i },
    ],
  },
  {
    fn: 'get_edition_holders',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'guest count-only branch (no PII for anon)', pattern: /IF\s+v_viewer_id\s+IS\s+NULL\s+THEN[\s\S]*?'requires_auth',\s*true[\s\S]*?'holders',\s*'(\[\])'::json/i },
      { label: 'lending_terms exposed only on available copies', pattern: /WHEN\s+le\.lending_status\s*=\s*'available'\s+THEN\s+NULLIF\(btrim\(le\.lending_terms\)/i },
    ],
  },
  {
    fn: 'set_edition_lending_status',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'private borrower_note cleared on return', pattern: /IF\s+v_status\s*=\s*'available'\s+THEN[\s\S]*?v_borrower_note\s*:=\s*NULL/i },
      { label: 'quarantined legacy_lending_note cleared on explicit terms update', pattern: /v_legacy_note\s*:=\s*NULL/i },
    ],
  },
  {
    fn: 'upsert_reading_goal',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
      { label: 'solar_year and target_plays bounds validation', pattern: /p_solar_year\s*<\s*1300[\s\S]*?p_target_plays\s*<\s*1/i },
    ],
  },
  {
    fn: 'delete_reading_goal',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
    ],
  },
  {
    fn: 'get_public_reading_profile',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'opt-in show_reading_stats_publicly enforcement', pattern: /show_reading_stats_publicly\s+IS\s+NOT\s+TRUE/i },
      { label: 'public edition visibility guard', pattern: /is_edition_publicly_visible/i },
      { label: 'strict read/reading-only filter', pattern: /reading_status\s+IN\s*\(\s*'read',\s*'reading'\s*\)/i },
    ],
  },
  {
    fn: 'upsert_book_library_entry',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
      { label: 'valid reading_status allowlist', pattern: /'want_to_read',\s*'reading',\s*'read',\s*'dropped'/i },
    ],
  },
  {
    fn: 'create_personal_tag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
      { label: 'color allowlist validation', pattern: /'accent',\s*'success',\s*'warning',\s*'danger',\s*'neutral'/i },
    ],
  },
  {
    fn: 'update_personal_tag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'strict owner ownership check', pattern: /v_row\.user_id\s*<>\s*v_user_id/i },
    ],
  },
  {
    fn: 'delete_personal_tag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)/i },
    ],
  },
  {
    fn: 'create_unproduced_play',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'email confirmation check for non-moderators', pattern: /is_email_confirmed\(\)/i },
      { label: 'per-user rate limiting', pattern: /INTERVAL\s+'10 minutes'/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
      { label: 'mandatory synopsis length check', pattern: /char_length\(v_synopsis\)\s*<\s*40/i },
      { label: 'strict 8-4-4-4-12 UUID PDF sample path regex', pattern: /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{12\}/ },
      { label: 'strict owner-folder PDF sample path validation', pattern: /script_sample_path[\s\S]*?v_user_id::text\s*\|\|\s*'\/'/i },
    ],
  },
  {
    fn: 'update_unproduced_play_by_owner',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'unproduced scope enforcement', pattern: /publication_status\s*<>\s*'unproduced'/i },
      { label: 'strict 8-4-4-4-12 UUID PDF sample path regex', pattern: /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{12\}/ },
      { label: 'ownership & unverified guard', pattern: /submitted_by\s+IS\s+DISTINCT\s+FROM[\s\S]*?is_verified\s*=\s*true/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'get_edition_contact_status',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'public edition visibility guard', pattern: /is_edition_publicly_visible/i },
      { label: 'opt-in accept_contact_requests check', pattern: /accept_contact_requests/i },
    ],
  },
  {
    fn: 'submit_person_profile_suggestion',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'http(s) URL validation', pattern: /\^https\?:\/\// },
      { label: '24h rate limit', pattern: /INTERVAL\s+'24 hours'/i },
    ],
  },
  {
    fn: 'rename_or_merge_person',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row locks', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'link_existing_edition_to_person',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_caller_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
    ],
  },
  {
    fn: 'search_tags',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
      { label: 'approved tags filter', pattern: /is_approved\s*=\s*true/i },
      { label: 'pagination upper bound (LEAST)', pattern: /LEAST\(/i },
    ],
  },
  {
    fn: 'list_approved_taxonomy_tags',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'approved tags filter', pattern: /is_approved\s*=\s*true/i },
    ],
  },
  {
    fn: 'list_taxonomy_for_moderation',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
    ],
  },
  {
    fn: 'upsert_taxonomy_tag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'canonical category whitelist check', pattern: /'genre',\s*'form',\s*'theme',\s*'period',\s*'audience',\s*'user_tag'/i },
    ],
  },
  {
    fn: 'merge_taxonomy_tags',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'deterministic FOR UPDATE row lock', pattern: /ORDER\s+BY\s+id\s+ASC[\s\S]*?FOR\s+UPDATE/i },
      { label: 'conflict-safe edition_tags reassignment', pattern: /INSERT\s+INTO\s+public\.edition_tags[\s\S]*?ON\s+CONFLICT\s+DO\s+NOTHING/i },
    ],
  },
  {
    fn: 'delete_taxonomy_tag',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'moderator/admin role check', pattern: /v_role\s+NOT\s+IN\s*\(\s*'moderator'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
    ],
  },
  {
    fn: 'search_duplicates',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern\(/i },
      { label: 'Phase 2/3 public visibility gating', pattern: /is_edition_publicly_visible\(fe\.id\)/i },
    ],
  },
  {
    fn: 'is_work_publicly_visible',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'universal auto-hide gating', pattern: /COALESCE\(fe\.is_auto_hidden,\s*false\)\s*=\s*false/i },
    ],
  },
  {
    fn: 'reject_pending_submission',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
    ],
  },
  {
    fn: 'get_user_role',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'suspended user role downgrade', pattern: /is_user_suspended\(auth\.uid\(\)\)/i },
    ],
  },
  {
    fn: 'check_contact_notify_throttle',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
    ],
  },
  {
    fn: 'enforce_submission_rate_limit',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'JWT claims / service_role exemption (no current_user bypass)', pattern: /request\.jwt\.claims[\s\S]*?auth\.role\(\)\s*=\s*'service_role'/i },
      { label: '64 KB payload size cap', pattern: /pg_column_size\(NEW\.payload\)\s*>\s*65536/i },
      { label: '40 guest submission bucket limit', pattern: /v_recent_count\s*>=\s*40/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
    ],
  },
  {
    fn: 'check_guest_intake_throttle',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'namespace prefix guard (guest_ip / guest_global)', pattern: /guest_ip:%[\s\S]*?guest_global:%/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
    ],
  },
  {
    fn: 'guard_shared_work_year',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'shared work multi-edition check', pattern: /COUNT\(\*\)\s+FROM\s+public\.farsi_editions\s+WHERE\s+work_id\s*=\s*OLD\.id\)\s*>\s*1/i },
      { label: 'written_year restoration', pattern: /NEW\.written_year\s*:=\s*OLD\.written_year/i },
    ],
  },
  {
    fn: 'is_user_suspended',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'expiration window check', pattern: /expires_at\s+IS\s+NULL\s+OR\s+s\.expires_at\s*>\s*now\(\)/i },
      { label: 'cross-user lookup guard (42501 for non-admins)', pattern: /v_target_id\s+IS\s+DISTINCT\s+FROM\s+v_caller_id[\s\S]*?ERRCODE\s*=\s*'42501'/i },
    ],
  },
  {
    fn: 'admin_set_user_suspension',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
      { label: 'self-suspension block', pattern: /v_caller_id\s*=\s*p_target_user_id/i },
      { label: 'admin target protection', pattern: /v_target_role\s*=\s*'admin'/i },
      { label: 'audit logging', pattern: /INSERT\s+INTO\s+public\.admin_audit_log/i },
    ],
  },
  {
    fn: 'admin_get_settings',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
    ],
  },
  {
    fn: 'admin_update_setting',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
      { label: 'banner URL safety check', pattern: /\^https\?:\/\//i },
      { label: 'audit logging', pattern: /INSERT\s+INTO\s+public\.admin_audit_log/i },
    ],
  },
  {
    fn: 'admin_list_operations_health',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
    ],
  },
  {
    fn: 'admin_restore_auto_hidden_edition',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'audit logging', pattern: /INSERT\s+INTO\s+public\.admin_audit_log/i },
    ],
  },
  {
    fn: 'admin_retry_contact_notification',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'admin role check', pattern: /get_user_role\(\)\s*<>\s*'admin'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'audit logging', pattern: /INSERT\s+INTO\s+public\.admin_audit_log/i },
    ],
  },
  {
    fn: 'block_suspended_writes',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'suspension guard', pattern: /is_user_suspended\(auth\.uid\(\)\)/i },
      { label: 'insufficient_privilege SQLSTATE 42501', pattern: /ERRCODE\s*=\s*'42501'/i },
    ],
  },
  {
    fn: 'submit_borrow_request',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'user suspension guard', pattern: /is_user_suspended\(v_user_id\)/i },
      { label: 'contact_relay_paused kill switch', pattern: /contact_relay_paused/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
    ],
  },
  {
    fn: 'trg_enrichment_manual_reviews_stamp_actor',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'server-stamped current_user', pattern: /NEW\.applied_by_db_role\s*:=\s*current_user/i },
      { label: 'server-stamped auth.uid()', pattern: /NEW\.applied_by_user_id\s*:=\s*auth\.uid\(\)/i },
      { label: 'server-stamped applied_at', pattern: /NEW\.applied_at\s*:=\s*now\(\)/i },
    ],
  },
  {
    fn: 'trg_enrichment_manual_reviews_append_only',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'append-only SQLSTATE 42501 exception', pattern: /RAISE\s+EXCEPTION[\s\S]*?ERRCODE\s*=\s*'42501'/i },
    ],
  },
  {
    fn: '_enqueue_user_notification',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'SECURITY DEFINER', pattern: /\bSECURITY\s+DEFINER\b/i },
      { label: 'relative internal action_url allowlist', pattern: /\^\/\[a-zA-Z0-9\/_\?&=%\.-]\*\$/ },
      { label: 'idempotent dedupe conflict guard', pattern: /ON\s+CONFLICT\s*\(user_id,\s*dedupe_key\)\s*WHERE\s+dedupe_key\s+IS\s+NOT\s+NULL\s+DO\s+NOTHING/i },
    ],
  },
  {
    fn: 'get_my_notifications',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)[\s\S]*?WHERE\s+n\.user_id\s*=\s*v_user_id/i },
      { label: 'pagination limit upper bound (LEAST)', pattern: /LEAST\(/i },
    ],
  },
  {
    fn: 'mark_notification_read',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() ownership scoping', pattern: /WHERE\s+id\s*=\s*p_notification_id[\s\S]*?AND\s+user_id\s*=\s*v_user_id/i },
    ],
  },
  {
    fn: 'mark_all_notifications_read',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() ownership scoping', pattern: /WHERE\s+user_id\s*=\s*v_user_id[\s\S]*?AND\s+is_read\s*=\s*false/i },
    ],
  },
  {
    fn: 'delete_notification',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() ownership scoping', pattern: /DELETE\s+FROM\s+public\.user_notifications[\s\S]*?WHERE\s+id\s*=\s*p_notification_id[\s\S]*?AND\s+user_id\s*=\s*v_user_id/i },
    ],
  },
  {
    fn: 'sync_lending_due_notifications',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'strict auth.uid() scoping', pattern: /v_user_id\s*:=\s*auth\.uid\(\)[\s\S]*?WHERE\s+le\.user_id\s*=\s*v_user_id/i },
    ],
  },
];

const REQUIRED_INDEXES = [
  'idx_farsi_editions_publisher_key',
  'idx_books_publisher_key',
  'idx_publisher_profiles_name_key',
  'idx_farsi_editions_collection_title_search_key_trgm',
  'idx_works_original_title_search_key_trgm',
  'idx_works_title_en_trgm',
  'idx_books_publisher_search_key_trgm',
  'idx_farsi_editions_staged_visible',
  'idx_farsi_editions_unproduced_visible',
  'idx_productions_work_id',
  'idx_productions_edition_id',
  'idx_productions_cast_fa',
  'idx_farsi_editions_translator_latin',
  'idx_farsi_editions_title_compact_key_trgm',
  'idx_books_title_compact_key_trgm',
  'idx_farsi_editions_publisher_compact_key_trgm',
  'idx_works_original_title_compact_key_trgm',
  'idx_edition_popularity_view_count',
  'idx_user_library_entries_edition_id',
  'idx_user_library_entries_user_finished',
  'idx_user_book_library_entries_user_updated',
  'idx_user_personal_tags_user_name_norm',
  'idx_person_profiles_aliases_gin',
  'idx_taxonomy_label_fa_norm_unique',
  'idx_taxonomy_approved_category',
  'idx_edition_interaction_throttle_window',
  'idx_user_suspensions_expires_at',
  'idx_enrichment_manual_reviews_idempotent',
  'idx_user_notifications_user_created',
  'idx_user_notifications_user_unread',
  'idx_user_notifications_user_dedupe',
  'idx_user_library_entries_lent_due',
];

const REQUIRED_RLS_TABLES = [
  'public.user_profiles',
  'public.user_suspensions',
  'public.app_settings',
  'public.user_library_entries',
  'public.user_book_library_entries',
  'public.user_reading_lists',
  'public.user_reading_list_items',
  'public.user_reading_list_books',
  'public.user_saved_searches',
  'public.user_reading_goals',
  'public.user_personal_tags',
  'public.user_library_entry_tags',
  'public.user_book_library_tags',
  'public.person_profile_claims',
  'public.person_contact_requests',
  'public.edition_popularity_metrics',
  'public.edition_interaction_throttle',
  'public.productions',
  'public.books',
  'public.person_profiles',
  'public.publisher_profiles',
  'public.enrichment_manual_reviews',
  'public.user_notifications',
  'public.user_notification_preferences',
];

function extractLatestPolicy(allSql, policyName, tableName) {
  const escapedPolicy = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedTable = tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `CREATE\\s+POLICY\\s+"${escapedPolicy}"\\s+ON\\s+${escapedTable}[\\s\\S]*?;`,
    'gi'
  );
  let lastMatch = null;
  for (const m of allSql.matchAll(re)) {
    lastMatch = { text: m[0], index: m.index ?? 0 };
  }
  return lastMatch;
}

function isPolicyDroppedAfterLastCreate(allSql, policyName, tableName) {
  const escapedPolicy = policyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedTable = tableName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const latestCreate = extractLatestPolicy(allSql, policyName, tableName);
  const dropRe = new RegExp(
    `DROP\\s+POLICY\\s+(?:IF\\s+EXISTS\\s+)?"${escapedPolicy}"\\s+ON\\s+${escapedTable}\\s*;`,
    'gi'
  );
  let lastDropIndex = -1;
  for (const m of allSql.matchAll(dropRe)) {
    lastDropIndex = m.index ?? -1;
  }
  if (lastDropIndex === -1) return false;
  if (!latestCreate) return true;
  return lastDropIndex > latestCreate.index;
}

/**
 * Verifies RLS policies and table RLS enablement on concatenated migration SQL.
 * Exported separately so unit tests can assert regressions directly on synthetic SQL.
 */
export function checkRlsPolicyInvariants(allSql) {
  const errors = [];

  const anyoneSubmitPolicy = extractLatestPolicy(allSql, 'Anyone submit', 'public.pending_submissions');
  if (!anyoneSubmitPolicy) {
    errors.push('Missing RLS policy "Anyone submit" on public.pending_submissions');
  } else {
    if (!/status\s*=\s*'pending'/i.test(anyoneSubmitPolicy.text)) {
      errors.push('RLS policy "Anyone submit" on public.pending_submissions must enforce status = \'pending\'');
    }
    if (!/reviewed_by\s+IS\s+NULL/i.test(anyoneSubmitPolicy.text) || !/reviewed_at\s+IS\s+NULL/i.test(anyoneSubmitPolicy.text)) {
      errors.push('RLS policy "Anyone submit" on public.pending_submissions must require reviewed_by IS NULL AND reviewed_at IS NULL');
    }
    if (!/submitted_by\s*=\s*auth\.uid\(\)/i.test(anyoneSubmitPolicy.text)) {
      errors.push('RLS policy "Anyone submit" on public.pending_submissions must bind submitted_by to auth.uid()');
    }
    if (!/\bTO\s+authenticated\b/i.test(anyoneSubmitPolicy.text)) {
      errors.push('RLS policy "Anyone submit" on public.pending_submissions must be restricted TO authenticated');
    }
  }

  const anyoneFlagPolicy = extractLatestPolicy(allSql, 'Anyone flag', 'public.flags');
  if (!anyoneFlagPolicy) {
    errors.push('Missing RLS policy "Anyone flag" on public.flags');
  } else {
    if (!/status::text\s*=\s*'open'/i.test(anyoneFlagPolicy.text)) {
      errors.push('RLS policy "Anyone flag" on public.flags must enforce status::text = \'open\'');
    }
    if (!/\bTO\s+authenticated\b/i.test(anyoneFlagPolicy.text)) {
      errors.push('RLS policy "Anyone flag" on public.flags must be restricted TO authenticated');
    }
  }

  const publicReadEditionsPolicy = extractLatestPolicy(allSql, 'Public read editions', 'public.farsi_editions');
  if (!publicReadEditionsPolicy) {
    errors.push('Missing RLS policy "Public read editions" on public.farsi_editions');
  } else if (/\bis_verified\s*=\s*true\b/i.test(publicReadEditionsPolicy.text)) {
    errors.push('RLS policy "Public read editions" must delegate to is_edition_publicly_visible(id) without bypassing is_auto_hidden');
  }

  const publicReadWorksPolicy = extractLatestPolicy(allSql, 'Public read works', 'public.works');
  if (!publicReadWorksPolicy) {
    errors.push('Missing RLS policy "Public read works" on public.works');
  } else if (!/is_work_publicly_visible\(\s*id\s*\)/i.test(publicReadWorksPolicy.text)) {
    errors.push('RLS policy "Public read works" on public.works must delegate to is_work_publicly_visible(id)');
  }

  const publicReadProductionsPolicy = extractLatestPolicy(allSql, 'Public read productions', 'public.productions');
  if (!publicReadProductionsPolicy) {
    errors.push('Missing RLS policy "Public read productions" on public.productions');
  } else {
    if (!/is_auto_hidden/i.test(publicReadProductionsPolicy.text)) {
      errors.push('RLS policy "Public read productions" on public.productions must enforce is_auto_hidden gating');
    }
    if (!/is_edition_publicly_visible\(\s*farsi_edition_id\s*\)/i.test(publicReadProductionsPolicy.text)) {
      errors.push('RLS policy "Public read productions" on public.productions must delegate to is_edition_publicly_visible(farsi_edition_id)');
    }
  }

  const publicReadBooksPolicy = extractLatestPolicy(allSql, 'Books are publicly viewable', 'public.books');
  if (!publicReadBooksPolicy) {
    errors.push('Missing RLS policy "Books are publicly viewable" on public.books');
  } else if (!/is_edition_publicly_visible\(\s*fe\.id\s*\)/i.test(publicReadBooksPolicy.text)) {
    errors.push('RLS policy "Books are publicly viewable" on public.books must delegate to is_edition_publicly_visible(fe.id)');
  }

  if (!isPolicyDroppedAfterLastCreate(allSql, 'Public read script samples', 'storage.objects')) {
    errors.push('RLS policy "Public read script samples" on storage.objects must remain dropped to prevent anonymous bucket enumeration');
  }

  const listScriptSamplesPolicy = extractLatestPolicy(
    allSql,
    'Owners and moderators list script samples',
    'storage.objects'
  );
  if (!listScriptSamplesPolicy) {
    errors.push('Missing RLS policy "Owners and moderators list script samples" on storage.objects');
  } else {
    if (!/\bTO\s+authenticated\b/i.test(listScriptSamplesPolicy.text)) {
      errors.push('RLS policy "Owners and moderators list script samples" must be restricted TO authenticated');
    }
    if (!/bucket_id\s*=\s*'script-samples'/i.test(listScriptSamplesPolicy.text)) {
      errors.push('RLS policy "Owners and moderators list script samples" must scope to bucket_id = \'script-samples\'');
    }
  }

  for (const table of REQUIRED_RLS_TABLES) {
    const escapedTable = table.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const enableRe = new RegExp(`ALTER\\s+TABLE\\s+(?:ONLY\\s+)?${escapedTable}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY\\s*;`, 'i');
    if (!enableRe.test(allSql)) {
      errors.push(`Missing ENABLE ROW LEVEL SECURITY for ${table}`);
    }
  }

  return errors;
}

/**
 * Verifies that every table created in public.* migrations has RLS enabled and
 * an explicit REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated statement,
 * and that ALTER DEFAULT PRIVILEGES prevents future tables from auto-exposing grants.
 */
export function checkTablePrivilegeInvariants(allSql) {
  const errors = [];
  const clean = stripSqlCommentsOutsideBodies(allSql);

  const createdTables = new Set();
  const createTableRe = /\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)"?([a-zA-Z_][a-zA-Z0-9_]*)"?/gi;
  const createTableUnquotedRe = /\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?public\.([a-zA-Z_][a-zA-Z0-9_]*)\b/gi;
  let m;
  while ((m = createTableRe.exec(clean)) !== null) {
    createdTables.add(`public.${m[1].toLowerCase()}`);
  }
  while ((m = createTableUnquotedRe.exec(clean)) !== null) {
    createdTables.add(`public.${m[1].toLowerCase()}`);
  }

  // Collect tables covered by REVOKE ALL ON TABLE ... FROM ... PUBLIC ... anon ... authenticated
  const revokedTables = new Set();
  const revokeRe = /\bREVOKE\s+ALL\s+(?:PRIVILEGES\s+)?ON\s+(?:TABLE\s+)?([\s\S]*?)\s+FROM\s+([^;]+);/gi;
  while ((m = revokeRe.exec(clean)) !== null) {
    const targetsBlock = m[1];
    const rolesBlock = m[2].toLowerCase();
    if (
      /\bpublic\b/.test(rolesBlock) &&
      /\banon\b/.test(rolesBlock) &&
      /\bauthenticated\b/.test(rolesBlock)
    ) {
      for (const rawTarget of targetsBlock.split(',')) {
        const cleaned = rawTarget.trim().replace(/"/g, '').toLowerCase();
        if (cleaned) {
          revokedTables.add(cleaned.includes('.') ? cleaned : `public.${cleaned}`);
        }
      }
    }
  }

  for (const table of createdTables) {
    const [, bareName] = table.split('.');
    const escapedBare = (bareName || table).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const enableRe = new RegExp(
      `ALTER\\s+TABLE\\s+(?:ONLY\\s+)?(?:"?public"?\\.)?"?${escapedBare}"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY\\s*;`,
      'i'
    );
    if (!enableRe.test(clean)) {
      errors.push(`Table ${table} created in migrations is missing ENABLE ROW LEVEL SECURITY`);
    }
    if (!revokedTables.has(table)) {
      errors.push(
        `Table ${table} is missing explicit REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated`
      );
    }
  }

  if (
    !/ALTER\s+DEFAULT\s+PRIVILEGES[\s\S]*?IN\s+SCHEMA\s+public[\s\S]*?REVOKE\s+ALL\s+ON\s+TABLES\s+FROM\s+[^;]*PUBLIC[^;]*anon[^;]*authenticated/i.test(
      clean
    )
  ) {
    errors.push(
      'Missing ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated'
    );
  }

  return errors;
}

/**
 * Verifies that every active (non-dropped) SECURITY DEFINER non-trigger function
 * sets an explicit search_path and declares explicit REVOKE ALL FROM PUBLIC and
 * GRANT EXECUTE statements.
 */
export function checkSecurityDefinerGrantInvariants(latest, allSql) {
  const errors = [];
  const clean = stripSqlCommentsOutsideBodies(allSql);

  for (const [fnName, fn] of latest.entries()) {
    if (!/\bSECURITY\s+DEFINER\b/i.test(fn.definition)) continue;
    if (/\bRETURNS\s+trigger\b/i.test(fn.definition)) continue;

    // Skip functions that were dropped after their latest CREATE FUNCTION
    const createRe = new RegExp(
      `\\bCREATE\\s+(?:OR\\s+REPLACE\\s+)?FUNCTION\\s+(?:"?public"?\\.)?"?${fnName}"?\\s*\\(`,
      'gi'
    );
    const dropRe = new RegExp(
      `\\bDROP\\s+FUNCTION\\s+(?:IF\\s+EXISTS\\s+)?(?:"?public"?\\.)?"?${fnName}"?\\s*\\(`,
      'gi'
    );
    let lastCreateIdx = -1;
    let lastDropIdx = -1;
    for (const cm of clean.matchAll(createRe)) {
      lastCreateIdx = cm.index ?? -1;
    }
    for (const dm of clean.matchAll(dropRe)) {
      lastDropIdx = dm.index ?? -1;
    }
    if (lastDropIdx > lastCreateIdx) continue;

    if (!/SET\s+search_path\s+(?:TO|=)\s+'?public'?/i.test(fn.definition)) {
      errors.push(
        `SECURITY DEFINER function public.${fnName} (latest in ${fn.file}) is missing explicit SET search_path TO 'public'`
      );
    }

    const revokeRe = new RegExp(
      `\\bREVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+(?:"?public"?\\.)?"?${fnName}"?\\s*\\([\\s\\S]*?\\)\\s*FROM\\s+[^;]*\\bPUBLIC\\b`,
      'i'
    );
    if (!revokeRe.test(clean)) {
      errors.push(
        `SECURITY DEFINER function public.${fnName} (latest in ${fn.file}) is missing REVOKE ALL ON FUNCTION ... FROM PUBLIC`
      );
    }

    const grantRe = new RegExp(
      `\\bGRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+(?:"?public"?\\.)?"?${fnName}"?\\s*\\([\\s\\S]*?\\)\\s*TO\\s+`,
      'i'
    );
    if (!grantRe.test(clean)) {
      errors.push(
        `SECURITY DEFINER function public.${fnName} (latest in ${fn.file}) is missing explicit GRANT EXECUTE ON FUNCTION`
      );
    }
  }

  return errors;
}

const HISTORICAL_DATA_MIGRATION_CUTOFF = '20261226030000';
const MAX_NEW_MIGRATION_BYTES = 100 * 1024;
const MAX_BULK_CATALOG_INSERTS_PER_MIGRATION = 50;

/**
 * Prevents future bulk catalog data imports from being mixed into schema
 * migrations. Historical migrations up through HISTORICAL_DATA_MIGRATION_CUTOFF
 * are grandfathered so applied Supabase history is never rewritten.
 */
export function checkMigrationDataImportGuardrail(migrationEntries) {
  const errors = [];
  const bulkCatalogInsertRe =
    /\bINSERT\s+INTO\s+(?:"?public"?\.)?"?(?:works|farsi_editions|books|person_profiles|publisher_profiles)"?\b/gi;

  for (const { file, sql } of migrationEntries) {
    const prefixMatch = /^(\d{14})_/.exec(file);
    if (prefixMatch && prefixMatch[1] <= HISTORICAL_DATA_MIGRATION_CUTOFF) {
      continue;
    }

    const byteLength = Buffer.byteLength(sql, 'utf8');
    if (byteLength > MAX_NEW_MIGRATION_BYTES) {
      errors.push(
        `Migration ${file} is ${(byteLength / 1024).toFixed(1)} KB (limit: ${Math.round(MAX_NEW_MIGRATION_BYTES / 1024)} KB). Put bulk data imports in supabase/seeds/ or scripts/ instead of schema migrations.`
      );
    }

    const clean = stripSqlCommentsOutsideBodies(sql);
    const insertMatches = clean.match(bulkCatalogInsertRe);
    if (insertMatches && insertMatches.length > MAX_BULK_CATALOG_INSERTS_PER_MIGRATION) {
      errors.push(
        `Migration ${file} contains ${insertMatches.length} bulk catalog INSERT statements (limit: ${MAX_BULK_CATALOG_INSERTS_PER_MIGRATION}). Put bulk catalog imports in supabase/seeds/ instead of schema migrations.`
      );
    }
  }

  return errors;
}

export function verifyMigrationInvariants(migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  const { files, entries, latest, allSql } = loadLatestFunctionDefinitions(migrationsDir);
  const errors = [];

  if (files.length === 0) {
    errors.push(`No SQL migration files found in ${migrationsDir}`);
    return { ok: false, filesChecked: 0, errors };
  }

  // Ensure migration timestamp prefixes are unique
  const seenPrefixes = new Map();
  for (const file of files) {
    const prefixMatch = /^(\d{14})_/.exec(file);
    if (!prefixMatch) {
      errors.push(`Migration filename does not follow YYYYMMDDHHMMSS_name.sql convention: ${file}`);
      continue;
    }
    const prefix = prefixMatch[1];
    if (seenPrefixes.has(prefix)) {
      errors.push(`Duplicate migration timestamp prefix ${prefix}: ${seenPrefixes.get(prefix)} and ${file}`);
    } else {
      seenPrefixes.set(prefix, file);
    }
  }

  // Verify chronological function signature & parameter default compatibility (SQLSTATE 42P13)
  errors.push(...checkFunctionSignatureCompatibility(entries));

  // Verify RPC invariants against the latest chronological definition of each function
  for (const check of RPC_INVARIANTS) {
    const fnDef = latest.get(check.fn);
    if (!fnDef) {
      errors.push(`Missing function definition for public.${check.fn}`);
      continue;
    }
    for (const rule of check.rules) {
      if (!rule.pattern.test(fnDef.definition)) {
        errors.push(
          `Invariant failed for public.${check.fn} (latest in ${fnDef.file}): missing ${rule.label}`
        );
      }
    }
  }

  // Verify required search/trigger indexes exist in migration history
  for (const indexName of REQUIRED_INDEXES) {
    const indexRe = new RegExp(`CREATE\\s+(?:UNIQUE\\s+)?INDEX\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${indexName}\\b`, 'i');
    if (!indexRe.test(allSql)) {
      errors.push(`Missing required index in migrations: ${indexName}`);
    }
  }

  // Guard against dead insecure legacy RPCs returning
  if (!/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.search_archive\s*\(\s*text\s*\)/i.test(allSql)) {
    errors.push('Legacy unverified RPC public.search_archive(text) must be dropped in migrations');
  }
  if (!/DROP\s+FUNCTION\s+IF\s+EXISTS\s+public\.resolve_flag\s*\(\s*uuid\s*,\s*text\s*\)/i.test(allSql)) {
    errors.push('Legacy unused RPC public.resolve_flag(uuid, text) must be dropped in migrations');
  }

  // Guard against RLS regressions across critical policies and private user tables
  errors.push(...checkRlsPolicyInvariants(allSql));

  // Guard against implicit default table privileges on RLS-enabled tables
  errors.push(...checkTablePrivilegeInvariants(allSql));

  // Guard against SECURITY DEFINER functions missing search_path or explicit REVOKE/GRANT
  errors.push(...checkSecurityDefinerGrantInvariants(latest, allSql));

  // Ensure script-samples bucket has been hardened to private (signed URLs only)
  if (!/UPDATE\s+storage\.buckets[\s\S]*?SET\s+public\s*=\s*false[\s\S]*?id\s*=\s*'script-samples'/i.test(allSql)) {
    errors.push('Storage bucket script-samples must be set to public = false for signed URL revocation');
  }

  // Guard against schema-drift references to client-only form fields that do not exist in PostgreSQL
  if (/\bcast_unknown\b/i.test(allSql) && !/ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?cast_unknown\b/i.test(allSql)) {
    errors.push('Migration references non-existent column cast_unknown on farsi_editions');
  }

  // Guard against SQLSTATE 27000 reintroduction: BEFORE trigger on farsi_editions must not UPDATE works
  const beforeOrigYearFn = latest.get('trg_sync_edition_original_year_to_work');
  if (!beforeOrigYearFn) {
    errors.push('Missing function definition for public.trg_sync_edition_original_year_to_work');
  } else if (/UPDATE\s+public\.works\b/i.test(beforeOrigYearFn.definition)) {
    errors.push(
      `BEFORE trigger public.trg_sync_edition_original_year_to_work (latest in ${beforeOrigYearFn.file}) must not UPDATE public.works (causes SQLSTATE 27000)`
    );
  }

  // Ensure suspended-write defense-in-depth trigger is installed on catalog tables
  if (!/CREATE\s+TRIGGER\s+aaa_block_suspended/i.test(allSql)) {
    errors.push('Missing defense-in-depth trigger aaa_block_suspended on public catalog tables');
  }

  // Guard against future bulk data imports sneaking into schema migrations
  errors.push(...checkMigrationDataImportGuardrail(entries));

  // Ensure app_settings.updated_by is hidden from direct PostgREST SELECT for anon & authenticated
  if (!/REVOKE\s+SELECT\s+ON\s+TABLE\s+public\.app_settings\s+FROM\s+anon,\s*authenticated/i.test(allSql)) {
    errors.push('Missing column-scoped SELECT revocation on public.app_settings to hide updated_by');
  }

  return {
    ok: errors.length === 0,
    filesChecked: files.length,
    functionsChecked: RPC_INVARIANTS.length,
    indexesChecked: REQUIRED_INDEXES.length,
    errors,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const result = verifyMigrationInvariants();
  if (!result.ok) {
    console.error('Migration invariant check FAILED:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `Migration invariants OK (${result.filesChecked} migrations, ${result.functionsChecked} RPCs, ${result.indexesChecked} required indexes verified).`
  );
}
