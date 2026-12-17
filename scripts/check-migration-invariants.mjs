#!/usr/bin/env node
/**
 * Static invariant verifier for supabase/migrations/*.sql.
 *
 * Prevents silent security or data-integrity regressions when a later
 * migration overwrites an RPC via CREATE OR REPLACE FUNCTION (as happened
 * historically between overlapping migrations).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../supabase/migrations');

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

export function loadLatestFunctionDefinitions(migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const latest = new Map();
  let allSql = '';

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    allSql += `\n-- FILE: ${file}\n${sql}\n`;
    for (const fn of extractFunctionsFromSql(sql, file)) {
      latest.set(fn.name, fn);
    }
  }

  return { files, latest, allSql };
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
      { label: 'http(s) external_references validation', pattern: /\^https\?:\/\// },
      { label: 'comma and Persian-comma array splitting', pattern: /regexp_split_to_array/i },
      { label: 'edit_history audit logging', pattern: /INSERT\s+INTO\s+public\.edit_history/i },
      { label: 'is_approved = true on moderator tags', pattern: /is_approved\s*=\s*true/i },
      { label: 'cast_total fallback computation', pattern: /v_cast_total\s*:=/i },
      { label: 'original_year_calendar persistence on original_year edits', pattern: /v_field_name\s*=\s*'original_year'[\s\S]*?original_year_calendar/i },
      { label: 'staged_play pending submission delegation', pattern: /submission_kind'[^=]*=\s*'staged_play'[\s\S]*?create_staged_play/i },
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
    fn: 'search_editions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'role-aware Phase 2 visibility and auto-hide gating', pattern: /v_is_mod[\s\S]*?e\.publication_status\s*=\s*'staged_unpublished'[\s\S]*?is_auto_hidden/i },
      { label: 'pagination upper bound (LEAST)', pattern: /LEAST\(/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
      { label: 'compact-key space-tolerant fuzzy matching', pattern: /normalize_farsi_compact_key/i },
      { label: 'optional server-side work grouping', pattern: /group_by_work[\s\S]*?matched_edition_count/i },
      { label: 'popularity-aware and oldest-first representative edition selection', pattern: /edition_popularity_metrics[\s\S]*?user_library_entries[\s\S]*?ASC\s+NULLS\s+LAST/i },
    ],
  },
  {
    fn: 'search_productions',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'staged_unpublished filter and auto-hide gating', pattern: /e\.publication_status\s*=\s*'staged_unpublished'[\s\S]*?is_auto_hidden/i },
      { label: 'pagination upper bound (LEAST)', pattern: /LEAST\(/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
      { label: 'compact-key space-tolerant fuzzy matching', pattern: /normalize_farsi_compact_key/i },
      { label: 'owner edit capability flags (can_edit_play and can_edit)', pattern: /can_edit_play[\s\S]*?'can_edit'/i },
    ],
  },
  {
    fn: 'search_books',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'verified_only gating for non-moderators', pattern: /verified_only\s*:=\s*true/i },
      { label: 'pagination upper bound (LEAST)', pattern: /LEAST\(/i },
      { label: 'LIKE wildcard escaping', pattern: /escape_like_pattern/i },
      { label: 'pre-aggregated book_written_years CTE', pattern: /\bbook_written_years\s+AS\s*\(/i },
      { label: 'compact-key space-tolerant fuzzy matching', pattern: /normalize_farsi_compact_key/i },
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
      { label: 'invited moderator role assignment', pattern: /invited_at\s+IS\s+NOT\s+NULL[\s\S]*?'moderator'/i },
      { label: 'open self-signup contributor role assignment', pattern: /'contributor'::public\.user_role_enum/i },
    ],
  },
  {
    fn: 'create_staged_play',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'email confirmation check for non-moderators', pattern: /is_email_confirmed\(\)/i },
      { label: 'per-user rate limiting', pattern: /INTERVAL\s+'10 minutes'/i },
      { label: 'http(s) source_url validation', pattern: /\^https\?:\/\// },
      { label: 'premiere guarantee', pattern: /is_premiere\s*=\s*true/i },
      { label: 'production cast_fa and crew persistence', pattern: /sanitize_production_crew[\s\S]*?cast_fa,\s*crew/i },
    ],
  },
  {
    fn: 'add_staged_production',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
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
      { label: 'distinct user 3-flag auto-hide threshold', pattern: /COUNT\(DISTINCT\s+user_id\)[\s\S]*?v_distinct_cnt\s*>=\s*3[\s\S]*?is_auto_hidden\s*=\s*true/i },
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
      { label: 'public edition visibility guard', pattern: /is_edition_publicly_visible/i },
      { label: 'advisory-lock rate limiting', pattern: /pg_advisory_xact_lock\(/i },
      { label: 'authenticated higher weighting', pattern: /is_email_confirmed\(\)/i },
      { label: 'aggregate popularity counter upsert', pattern: /edition_popularity_metrics[\s\S]*?view_count\s*\+\s*v_weight/i },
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
      { label: 'email confirmation check for non-moderators', pattern: /is_email_confirmed\(\)/i },
      { label: 'per-user rate limiting', pattern: /INTERVAL\s+'10 minutes'/i },
      { label: 'mandatory synopsis length check', pattern: /char_length\(v_synopsis\)\s*<\s*40/i },
      { label: 'strict owner-folder PDF sample path validation', pattern: /script_sample_path[\s\S]*?v_user_id::text\s*\|\|\s*'\/'/i },
    ],
  },
  {
    fn: 'update_unproduced_play_by_owner',
    rules: [
      { label: 'explicit search_path', pattern: /SET\s+search_path\s+TO\s+'public'/i },
      { label: 'FOR UPDATE row lock', pattern: /\bFOR\s+UPDATE\b/i },
      { label: 'email confirmation check', pattern: /is_email_confirmed\(\)/i },
      { label: 'unproduced scope enforcement', pattern: /publication_status\s*<>\s*'unproduced'/i },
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
    lastMatch = m[0];
  }
  return lastMatch;
}

export function verifyMigrationInvariants(migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  const { files, latest, allSql } = loadLatestFunctionDefinitions(migrationsDir);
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

  // Guard against RLS regressions on critical policies
  const anyoneFlagPolicy = extractLatestPolicy(allSql, 'Anyone flag', 'public.flags');
  if (!anyoneFlagPolicy) {
    errors.push('Missing RLS policy "Anyone flag" on public.flags');
  } else {
    if (!/status::text\s*=\s*'open'/i.test(anyoneFlagPolicy)) {
      errors.push('RLS policy "Anyone flag" on public.flags must enforce status::text = \'open\'');
    }
    if (!/\bTO\s+authenticated\b/i.test(anyoneFlagPolicy)) {
      errors.push('RLS policy "Anyone flag" on public.flags must be restricted TO authenticated');
    }
  }

  const publicReadEditionsPolicy = extractLatestPolicy(allSql, 'Public read editions', 'public.farsi_editions');
  if (!publicReadEditionsPolicy) {
    errors.push('Missing RLS policy "Public read editions" on public.farsi_editions');
  } else if (/\bis_verified\s*=\s*true\b/i.test(publicReadEditionsPolicy)) {
    errors.push('RLS policy "Public read editions" must delegate to is_edition_publicly_visible(id) without bypassing is_auto_hidden');
  }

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
