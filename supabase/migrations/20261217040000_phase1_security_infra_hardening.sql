-- ============================================================================
-- Migration: 20261217040000_phase1_security_infra_hardening.sql
-- Purpose: Phase 1 security & infrastructure hardening:
--   1. Make storage bucket 'script-samples' private (public = false) so direct
--      public URLs are disabled and PDF access requires short-lived signed URLs
--      minted by the get-script-sample-url Edge Function (which enforces
--      public.is_edition_publicly_visible() or owner/moderator access).
--   2. Add PostgreSQL advisory-lock + bucket rate-limiting and authenticated
--      interaction weighting to public.record_edition_interaction(uuid) to
--      prevent anonymous popularity manipulation.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Switch 'script-samples' storage bucket to private (public = false)
-- ────────────────────────────────────────────────────────────────────────────

UPDATE storage.buckets
SET public = false
WHERE id = 'script-samples';

-- Ensure broad public read policy remains absent (owners & moderators keep
-- authenticated folder-scoped SELECT from 20261217030000).
DROP POLICY IF EXISTS "Public read script samples" ON storage.objects;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. PostgreSQL Advisory-Lock & Bucket Throttle for record_edition_interaction
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.edition_interaction_throttle (
  bucket_key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  hit_count integer NOT NULL DEFAULT 1 CHECK (hit_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_edition_interaction_throttle_window
  ON public.edition_interaction_throttle (window_start);

ALTER TABLE public.edition_interaction_throttle ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.edition_interaction_throttle FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.edition_interaction_throttle TO service_role;

CREATE OR REPLACE FUNCTION public.record_edition_interaction(
  p_edition_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_now timestamptz := now();
  v_weight integer := 1;
  v_hits integer;
  v_user_ed_key text;
  v_user_hr_key text;
  v_anon_ed_key text;
  v_anon_global_key text := 'a_global';
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN false;
  END IF;

  IF NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN false;
  END IF;

  v_user_id := auth.uid();

  -- Opportunistic cleanup of stale throttle windows (~5% of calls)
  IF (extract(second FROM v_now)::integer % 20) = 0 THEN
    DELETE FROM public.edition_interaction_throttle
    WHERE window_start < v_now - interval '24 hours';
  END IF;

  IF v_user_id IS NOT NULL THEN
    -- Authenticated path: serialize per (user, edition) and per-user hourly cap
    v_user_ed_key := 'u:' || v_user_id::text || ':' || p_edition_id::text;
    v_user_hr_key := 'u_hr:' || v_user_id::text;

    PERFORM pg_advisory_xact_lock(hashtext(v_user_ed_key));
    PERFORM pg_advisory_xact_lock(hashtext(v_user_hr_key));

    -- Deduplicate same user viewing same edition within a 6-hour rolling window
    INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
    VALUES (v_user_ed_key, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_start = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '6 hours'
        THEN v_now
        ELSE public.edition_interaction_throttle.window_start
      END,
      hit_count = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '6 hours'
        THEN 1
        ELSE public.edition_interaction_throttle.hit_count + 1
      END
    RETURNING hit_count INTO v_hits;

    IF v_hits > 1 THEN
      RETURN false;
    END IF;

    -- Cap authenticated user to 40 weighted interactions per rolling hour
    INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
    VALUES (v_user_hr_key, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_start = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 hour'
        THEN v_now
        ELSE public.edition_interaction_throttle.window_start
      END,
      hit_count = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 hour'
        THEN 1
        ELSE public.edition_interaction_throttle.hit_count + 1
      END
    RETURNING hit_count INTO v_hits;

    IF v_hits > 40 THEN
      RETURN false;
    END IF;

    -- Weight authenticated interactions higher than anonymous interactions
    v_weight := CASE WHEN public.is_email_confirmed() THEN 3 ELSE 2 END;
  ELSE
    -- Anonymous path: advisory-locked per-edition (3 / 10 min) and global (60 / min) caps
    v_anon_ed_key := 'a_ed:' || p_edition_id::text;

    PERFORM pg_advisory_xact_lock(hashtext(v_anon_ed_key));
    PERFORM pg_advisory_xact_lock(hashtext(v_anon_global_key));

    INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
    VALUES (v_anon_ed_key, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_start = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '10 minutes'
        THEN v_now
        ELSE public.edition_interaction_throttle.window_start
      END,
      hit_count = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '10 minutes'
        THEN 1
        ELSE public.edition_interaction_throttle.hit_count + 1
      END
    RETURNING hit_count INTO v_hits;

    IF v_hits > 3 THEN
      RETURN false;
    END IF;

    INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
    VALUES (v_anon_global_key, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE SET
      window_start = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 minute'
        THEN v_now
        ELSE public.edition_interaction_throttle.window_start
      END,
      hit_count = CASE
        WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 minute'
        THEN 1
        ELSE public.edition_interaction_throttle.hit_count + 1
      END
    RETURNING hit_count INTO v_hits;

    IF v_hits > 60 THEN
      RETURN false;
    END IF;

    v_weight := 1;
  END IF;

  INSERT INTO public.edition_popularity_metrics (edition_id, view_count, updated_at)
  VALUES (p_edition_id, v_weight, v_now)
  ON CONFLICT (edition_id)
  DO UPDATE SET
    view_count = public.edition_popularity_metrics.view_count + v_weight,
    updated_at = v_now;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_edition_interaction(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_edition_interaction(uuid) TO anon, authenticated, service_role;
