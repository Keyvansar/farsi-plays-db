-- ============================================================================
-- Migration: 20261217050000_privilege_and_relay_hardening.sql
-- Purpose: Additive least-privilege & infrastructure hardening:
--   1. Explicitly REVOKE ALL from PUBLIC, anon, authenticated on newer tables
--      and re-grant only minimal required privileges (keeping SECURITY DEFINER
--      RPCs as the sole write path for claims, contact requests, and metrics).
--      Also set ALTER DEFAULT PRIVILEGES so future tables do not auto-expose
--      privileges to PUBLIC/anon/authenticated.
--   2. Harden public.get_user_role() with SET search_path TO 'public' and add
--      explicit REVOKE ALL FROM PUBLIC + GRANT EXECUTE on all active
--      SECURITY DEFINER non-trigger functions.
--   3. Add service_role-only atomic per-caller throttle RPC
--      public.check_contact_notify_throttle() for notify-contact-request.
--   4. Register a guarded daily pg_cron cleanup job (when pg_cron is enabled)
--      for stale rows in public.edition_interaction_throttle.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Explicit least-privilege table grants & future default privileges
-- ────────────────────────────────────────────────────────────────────────────

-- 1a. RPC-only write tables (claims & contact requests)
REVOKE ALL ON TABLE
  public.person_profile_claims,
  public.person_contact_requests
FROM PUBLIC, anon, authenticated;

GRANT SELECT, DELETE ON TABLE public.person_profile_claims TO authenticated, service_role;
GRANT INSERT, UPDATE ON TABLE public.person_profile_claims TO service_role;

GRANT SELECT ON TABLE public.person_contact_requests TO authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON TABLE public.person_contact_requests TO service_role;

-- 1b. Publicly readable, RPC/service-maintained aggregate metrics
REVOKE ALL ON TABLE public.edition_popularity_metrics FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.edition_popularity_metrics TO anon, authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON TABLE public.edition_popularity_metrics TO service_role;

-- 1c. User-owned personal account hub tables (authenticated owner-scoped via RLS; zero anon access)
REVOKE ALL ON TABLE
  public.user_profiles,
  public.user_library_entries,
  public.user_book_library_entries,
  public.user_reading_lists,
  public.user_reading_list_items,
  public.user_reading_list_books,
  public.user_saved_searches,
  public.user_reading_goals,
  public.user_personal_tags,
  public.user_library_entry_tags,
  public.user_book_library_tags
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_profiles,
  public.user_library_entries,
  public.user_book_library_entries,
  public.user_reading_lists,
  public.user_reading_list_items,
  public.user_reading_list_books,
  public.user_saved_searches,
  public.user_reading_goals,
  public.user_personal_tags,
  public.user_library_entry_tags,
  public.user_book_library_tags
TO authenticated, service_role;

-- 1d. Public catalog & profile tables (anon read-only; authenticated writes strictly moderator-gated by RLS)
REVOKE ALL ON TABLE
  public.books,
  public.productions,
  public.person_profiles,
  public.publisher_profiles
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.books,
  public.productions,
  public.person_profiles,
  public.publisher_profiles
TO anon, authenticated, service_role;

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.books,
  public.productions,
  public.person_profiles,
  public.publisher_profiles
TO authenticated, service_role;

-- 1e. Legacy baseline tables from initial schema dump (remove broad legacy
--     TRUNCATE/TRIGGER/REFERENCES/MAINTAIN grants and keep exact minimal grants)
REVOKE ALL ON TABLE
  public.contributor_stats,
  public.user_roles,
  public.edit_history,
  public.flags,
  public.pending_submissions,
  public.works,
  public.taxonomy,
  public.edition_tags,
  public.external_references,
  public.farsi_editions
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.contributor_stats,
  public.user_roles,
  public.edit_history
TO authenticated, service_role;

GRANT SELECT, INSERT, UPDATE ON TABLE public.flags TO authenticated, service_role;

GRANT INSERT ON TABLE public.pending_submissions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pending_submissions TO authenticated, service_role;

GRANT SELECT ON TABLE
  public.works,
  public.taxonomy,
  public.edition_tags,
  public.external_references
TO anon, authenticated, service_role;

GRANT INSERT, UPDATE, DELETE ON TABLE
  public.works,
  public.taxonomy,
  public.edition_tags,
  public.external_references
TO authenticated, service_role;

-- Column-scoped SELECT on farsi_editions (keeps submitter_email/submitter_name/submitted_by/script_sample_path
-- out of anonymous direct table reads; moderator writes remain strictly gated by RLS)
GRANT SELECT (
  id,
  work_id,
  book_id,
  title_fa,
  translator_fa,
  translator_latin,
  translated_from_language,
  publication_status,
  publisher,
  is_in_collection,
  collection_title,
  position_in_book,
  page_range,
  publication_year_solar,
  publication_year_gregorian,
  original_year,
  original_year_calendar,
  isbn,
  page_count,
  cast_men,
  cast_women,
  cast_nonspecific,
  cast_total,
  duration_minutes,
  cast_age_groups,
  synopsis,
  is_verified,
  is_auto_hidden,
  flag_count,
  script_sample_page_count,
  script_sample_note,
  created_at,
  updated_at
) ON TABLE public.farsi_editions TO anon;

GRANT SELECT (
  id,
  work_id,
  book_id,
  title_fa,
  translator_fa,
  translator_latin,
  translated_from_language,
  publication_status,
  publisher,
  is_in_collection,
  collection_title,
  position_in_book,
  page_range,
  publication_year_solar,
  publication_year_gregorian,
  original_year,
  original_year_calendar,
  isbn,
  page_count,
  cast_men,
  cast_women,
  cast_nonspecific,
  cast_total,
  duration_minutes,
  cast_age_groups,
  synopsis,
  is_verified,
  is_auto_hidden,
  flag_count,
  submitter_name,
  submitted_by,
  script_sample_page_count,
  script_sample_note,
  created_at,
  updated_at
) ON TABLE public.farsi_editions TO authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE public.farsi_editions TO authenticated, service_role;
GRANT ALL ON TABLE public.farsi_editions TO service_role;

-- 1f. Prevent future tables created in public from auto-granting privileges
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Harden get_user_role() and add explicit REVOKE/GRANT on SECURITY DEFINER
--    non-trigger functions
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role_enum
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT role FROM public.user_roles WHERE user_id = auth.uid()),
    'guest'::public.user_role_enum
  );
$function$;

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_edition_full(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_edition_full(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_book_detail(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_book_detail(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_catalog_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_publishers_directory(text, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_publishers_directory(text, text, integer, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_publisher_editions(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_publisher_editions(text, integer, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.canonicalize_publisher_name(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.canonicalize_publisher_name(text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_playwrights(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_playwrights(text, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_translators(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_translators(text, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_publishers(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_publishers(text, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_tags(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_tags(text, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.suggest_search_terms(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.suggest_search_terms(text, text, integer) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.resolve_person_latin_names(text[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_person_latin_names(text[], text) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_edition_publicly_visible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_edition_publicly_visible(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_work_publicly_visible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_work_publicly_visible(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_work_editions_for_comparison(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_work_editions_for_comparison(uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.list_approved_taxonomy_tags() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_approved_taxonomy_tags() TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[], integer, integer,
  boolean, boolean, boolean, boolean, integer, integer, integer, integer, integer,
  integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[], integer, integer,
  boolean, boolean, boolean, boolean, integer, integer, integer, integer, integer,
  integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Service-role-only per-caller throttle for notify-contact-request relay
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.check_contact_notify_throttle(
  p_caller_id uuid,
  p_max_hits integer DEFAULT 10,
  p_window_seconds integer DEFAULT 600
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_now timestamptz := now();
  v_key text;
  v_window interval;
  v_limit integer;
  v_hits integer;
BEGIN
  IF p_caller_id IS NULL THEN
    RETURN false;
  END IF;

  v_limit := GREATEST(1, LEAST(COALESCE(p_max_hits, 10), 100));
  v_window := make_interval(secs => GREATEST(10, LEAST(COALESCE(p_window_seconds, 600), 86400)));
  v_key := 'notify_relay:' || p_caller_id::text;

  PERFORM pg_advisory_xact_lock(hashtext(v_key));

  INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
  VALUES (v_key, v_now, 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_start = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - v_window
      THEN v_now
      ELSE public.edition_interaction_throttle.window_start
    END,
    hit_count = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - v_window
      THEN 1
      ELSE public.edition_interaction_throttle.hit_count + 1
    END
  RETURNING hit_count INTO v_hits;

  RETURN v_hits <= v_limit;
END;
$function$;

REVOKE ALL ON FUNCTION public.check_contact_notify_throttle(uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_contact_notify_throttle(uuid, integer, integer) TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Guarded pg_cron periodic cleanup for edition_interaction_throttle
-- ────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'cleanup_edition_interaction_throttle';

    PERFORM cron.schedule(
      'cleanup_edition_interaction_throttle',
      '17 3 * * *',
      $cron$DELETE FROM public.edition_interaction_throttle WHERE window_start < now() - interval '24 hours';$cron$
    );
  END IF;
END
$$;
