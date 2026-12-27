-- ============================================================================
-- Migration: 20261226050000_enrichment_review_audit_log.sql
-- Purpose:
--   Add a durable, append-only PostgreSQL audit log for manual enrichment
--   approvals (`public.enrichment_manual_reviews`) so Phase B and Phase C SQL
--   backfills persist queryable review provenance atomically alongside catalog
--   updates instead of relying solely on SQL comments.
--
-- Security invariants:
--   - RLS enabled; all default privileges revoked from PUBLIC, anon, authenticated.
--   - Moderators and admins may SELECT rows; anon and contributors receive none.
--   - Only service_role / privileged DB sessions can INSERT (no direct client writes).
--   - BEFORE INSERT trigger (SECURITY INVOKER) always stamps `applied_by_db_role`,
--     `applied_by_user_id`, and `applied_at` from PostgreSQL / auth context so
--     self-reported JSON metadata cannot forge execution identity.
--   - BEFORE UPDATE OR DELETE trigger unconditionally blocks mutation/deletion
--     (strict append-only audit trail).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.enrichment_manual_reviews (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id            uuid NOT NULL,
  phase              text NOT NULL,
  verification       text,
  reviewer           text NOT NULL,
  reviewer_user_id   uuid,
  reviewed_at        timestamptz NOT NULL,
  reason             text NOT NULL,
  source_url         text,
  applied_by_db_role text NOT NULL DEFAULT current_user,
  applied_by_user_id uuid,
  applied_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT enrichment_manual_reviews_phase_check CHECK (
    phase IN ('phase_b', 'phase_c')
  ),
  CONSTRAINT enrichment_manual_reviews_reviewer_len_check CHECK (
    char_length(btrim(reviewer)) BETWEEN 2 AND 120
  ),
  CONSTRAINT enrichment_manual_reviews_reason_len_check CHECK (
    char_length(btrim(reason)) BETWEEN 5 AND 500
  ),
  CONSTRAINT enrichment_manual_reviews_source_url_check CHECK (
    source_url IS NULL
    OR (char_length(source_url) <= 1000 AND source_url ~* '^https?://.+')
  )
);

CREATE INDEX IF NOT EXISTS idx_enrichment_manual_reviews_work_id
  ON public.enrichment_manual_reviews (work_id, applied_at DESC);

CREATE INDEX IF NOT EXISTS idx_enrichment_manual_reviews_applied_at
  ON public.enrichment_manual_reviews (applied_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_enrichment_manual_reviews_idempotent
  ON public.enrichment_manual_reviews (
    work_id,
    phase,
    reviewer,
    reviewed_at,
    COALESCE(source_url, '')
  );

ALTER TABLE public.enrichment_manual_reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.enrichment_manual_reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.enrichment_manual_reviews TO authenticated;
GRANT SELECT, INSERT ON TABLE public.enrichment_manual_reviews TO service_role;

DROP POLICY IF EXISTS "Moderators and admins can read enrichment_manual_reviews"
  ON public.enrichment_manual_reviews;
CREATE POLICY "Moderators and admins can read enrichment_manual_reviews"
  ON public.enrichment_manual_reviews
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.get_user_role()) IN (
      'moderator'::public.user_role_enum,
      'admin'::public.user_role_enum
    )
  );

-- Stamp true server-side execution identity (SECURITY INVOKER preserves real current_user)
CREATE OR REPLACE FUNCTION public.trg_enrichment_manual_reviews_stamp_actor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  NEW.reviewer := btrim(NEW.reviewer);
  NEW.reason := btrim(NEW.reason);
  IF NEW.source_url IS NOT NULL THEN
    NEW.source_url := NULLIF(btrim(NEW.source_url), '');
  END IF;
  NEW.applied_by_db_role := current_user;
  NEW.applied_by_user_id := auth.uid();
  NEW.applied_at := now();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.trg_enrichment_manual_reviews_stamp_actor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trg_enrichment_manual_reviews_stamp_actor() TO service_role;

DROP TRIGGER IF EXISTS aaa_stamp_enrichment_manual_review_actor
  ON public.enrichment_manual_reviews;
CREATE TRIGGER aaa_stamp_enrichment_manual_review_actor
  BEFORE INSERT ON public.enrichment_manual_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_enrichment_manual_reviews_stamp_actor();

-- Enforce strict append-only immutability (block UPDATE and DELETE for all roles)
CREATE OR REPLACE FUNCTION public.trg_enrichment_manual_reviews_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'public.enrichment_manual_reviews is append-only; UPDATE and DELETE are not permitted'
    USING ERRCODE = '42501';
END;
$function$;

REVOKE ALL ON FUNCTION public.trg_enrichment_manual_reviews_append_only() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trg_enrichment_manual_reviews_append_only() TO service_role;

DROP TRIGGER IF EXISTS aaa_enrichment_manual_reviews_append_only
  ON public.enrichment_manual_reviews;
CREATE TRIGGER aaa_enrichment_manual_reviews_append_only
  BEFORE UPDATE OR DELETE ON public.enrichment_manual_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_enrichment_manual_reviews_append_only();
