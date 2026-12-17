-- ============================================================================
-- Migration: 20261217030000_security_audit_hardening.sql
-- Purpose: Remediate database security, RLS, RPC, and storage findings from
--          the full security & code quality audit:
--   1. Drop dead legacy RPCs: public.search_archive(text) (unverified/hidden
--      data leak + unescaped ILIKE) and public.resolve_flag(uuid, text)
--      (unused legacy RPC still granted to anon).
--   2. Harden public.search_duplicates(text) with escape_like_pattern() +
--      ESCAPE '\' and Phase 2/3 public visibility gating via
--      public.is_edition_publicly_visible(fe.id).
--   3. Fix RLS regression on public.flags ("Anyone flag" lost status = 'open'
--      in 20261212000000) and revoke direct anon INSERT on public.flags since
--      flag reporting uses authenticated report_edition_flag RPC.
--   4. Enforce COALESCE(is_auto_hidden, false) = false consistently in
--      is_edition_publicly_visible(), is_work_publicly_visible(), and
--      "Public read editions" RLS policy.
--   5. Tighten storage.objects SELECT policy on 'script-samples' bucket so
--      anonymous/other users cannot call Storage .list() to enumerate user
--      UUID folders or orphaned/hidden PDFs (public bucket URLs still resolve).
--   6. Add FOR UPDATE row lock and reason length cap to
--      public.reject_pending_submission(uuid, text).
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Drop dead & insecure legacy RPCs
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_archive(text);
DROP FUNCTION IF EXISTS public.resolve_flag(uuid, text);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Enforce is_auto_hidden = false universally in visibility helpers & RLS
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_edition_publicly_visible(p_edition_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.farsi_editions fe
    WHERE fe.id = p_edition_id
      AND COALESCE(fe.is_auto_hidden, false) = false
      AND (
        fe.is_verified = true
        OR (
          fe.publication_status IN ('staged_unpublished', 'unproduced')
          AND fe.submitted_by IS NOT NULL
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_work_publicly_visible(p_work_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.farsi_editions fe
    WHERE fe.work_id = p_work_id
      AND COALESCE(fe.is_auto_hidden, false) = false
      AND (
        fe.is_verified = true
        OR (
          fe.publication_status IN ('staged_unpublished', 'unproduced')
          AND fe.submitted_by IS NOT NULL
        )
      )
  );
$function$;

GRANT EXECUTE ON FUNCTION public.is_edition_publicly_visible(uuid)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_work_publicly_visible(uuid)
  TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Public read editions" ON public.farsi_editions;
CREATE POLICY "Public read editions" ON public.farsi_editions
  FOR SELECT
  TO PUBLIC
  USING (
    public.is_edition_publicly_visible(id)
    OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Harden public.search_duplicates(text): cap input length & align Phase 2/3
--    public visibility via public.is_edition_publicly_visible(fe.id) while
--    preserving the exact 20261213040000 signature and compact-key fuzzy logic
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_duplicates (
  title_query text
)
RETURNS TABLE (
  id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  original_year_calendar text,
  page_count integer,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_in_collection boolean,
  collection_title text,
  translator_fa text[],
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  edition_tags json,
  external_references json,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod          boolean;
  v_capped          text;
  v_trimmed         text;
  v_norm            text;
  v_key             text;
  v_compact_key     text;
  v_norm_pattern    text;
  v_key_pattern     text;
  v_compact_pattern text;
  v_trimmed_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_capped := left(COALESCE(title_query, ''), 200);
  v_norm := COALESCE(public.normalize_farsi_text(v_capped), '');
  v_key := COALESCE(public.normalize_farsi_search_key(v_capped), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(v_capped), '');
  v_trimmed := btrim(v_capped);

  IF v_norm = '' THEN
    RETURN;
  END IF;

  v_norm_pattern := '%' || public.escape_like_pattern(v_norm) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  v_trimmed_pattern := '%' || public.escape_like_pattern(v_trimmed) || '%';

  RETURN QUERY
  SELECT
    fe.id,
    fe.title_fa,
    fe.publisher,
    fe.publication_status,
    fe.publication_year_solar,
    fe.publication_year_gregorian,
    COALESCE(fe.original_year, w.written_year) AS original_year,
    COALESCE(fe.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
    fe.page_count,
    fe.isbn,
    fe.synopsis,
    fe.cast_men,
    fe.cast_women,
    fe.cast_nonspecific,
    fe.cast_total,
    fe.duration_minutes,
    COALESCE(fe.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    fe.is_in_collection,
    fe.collection_title,
    fe.translator_fa,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = fe.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = fe.id
    ) AS external_references,
    fe.created_at AS created_at
  FROM public.farsi_editions fe
  INNER JOIN public.works w ON w.id = fe.work_id
  WHERE (v_is_mod OR public.is_edition_publicly_visible(fe.id))
    AND (
      COALESCE(public.normalize_farsi_text(fe.title_fa), '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(fe.title_fa), '') ILIKE v_key_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(fe.title_fa), '') ILIKE v_compact_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 4 AND public.similarity(COALESCE(public.normalize_farsi_compact_key(fe.title_fa), ''), v_compact_key) >= 0.55)
      OR COALESCE(w.original_title, '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE v_key_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE v_compact_pattern ESCAPE '\')
      OR COALESCE(w.title_en, '') ILIKE v_trimmed_pattern ESCAPE '\'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE COALESCE(public.normalize_farsi_text(alt), '') ILIKE v_norm_pattern ESCAPE '\'
           OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE v_key_pattern ESCAPE '\')
           OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE v_compact_pattern ESCAPE '\')
           OR alt ILIKE v_trimmed_pattern ESCAPE '\'
      )
    )
  ORDER BY
    (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(fe.title_fa), '') = v_compact_key) DESC,
    public.similarity(COALESCE(public.normalize_farsi_compact_key(fe.title_fa), ''), v_compact_key) DESC,
    fe.created_at DESC
  LIMIT 3;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_duplicates(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Fix public.flags RLS regression & remove unnecessary anon direct INSERT
-- ────────────────────────────────────────────────────────────────────────────

REVOKE INSERT ON TABLE public.flags FROM anon;

DROP POLICY IF EXISTS "Anyone flag" ON public.flags;
CREATE POLICY "Anyone flag" ON public.flags
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status::text = 'open'
    AND resolved_by IS NULL
    AND resolved_at IS NULL
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Restrict storage.objects SELECT on script-samples to owners & moderators
--    (prevents anonymous bucket .list() enumeration of user UUID folders while
--    preserving direct public HTTPS download links for known object paths)
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Public read script samples" ON storage.objects;
DROP POLICY IF EXISTS "Owners and moderators list script samples" ON storage.objects;
CREATE POLICY "Owners and moderators list script samples" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'script-samples'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Harden public.reject_pending_submission with FOR UPDATE lock & reason cap
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.reject_pending_submission (
  submission_id uuid,
  reason text DEFAULT NULL::text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID;
  v_caller_role public.user_role_enum;
  v_locked_id UUID;
  v_clean_reason TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT id INTO v_locked_id
  FROM public.pending_submissions
  WHERE id = submission_id AND status = 'pending'
  FOR UPDATE;

  IF v_locked_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_clean_reason := left(nullif(btrim(COALESCE(reason, '')), ''), 1000);

  UPDATE public.pending_submissions
  SET status = 'rejected',
      reviewed_by = v_user_id,
      reviewed_at = now(),
      review_notes = v_clean_reason
  WHERE id = v_locked_id;

  RETURN json_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.reject_pending_submission(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_pending_submission(uuid, text) TO authenticated, service_role;
