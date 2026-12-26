-- Migration: 20261226010000_guest_intake_per_ip_rate_limiting.sql
-- Routes anonymous guest submissions and flags through the IP-aware
-- `submit-guest-intake` Edge Function instead of allowing direct anonymous
-- PostgREST writes against a single shared global bucket.
--
-- Changes:
--   1. Revoke direct `anon` INSERT on `public.pending_submissions` (and
--      defensively on `public.flags`) and restrict the "Anyone submit" RLS
--      policy strictly `TO authenticated`, closing any PostgREST bypass.
--   2. Add service-role-only `public.check_guest_intake_throttle(text, int, int)`
--      backed by `public.edition_interaction_throttle` (already cleaned daily by
--      `cleanup_edition_interaction_throttle`) so each visitor IP gets an
--      isolated hashed bucket with atomic advisory-lock concurrency safety.

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Close direct anonymous PostgREST inserts on pending_submissions & flags
-- ────────────────────────────────────────────────────────────────────────────

REVOKE INSERT ON TABLE public.pending_submissions FROM anon;
REVOKE INSERT ON TABLE public.flags FROM anon;

DROP POLICY IF EXISTS "Anyone submit" ON public.pending_submissions;
CREATE POLICY "Anyone submit" ON public.pending_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    status = 'pending'::public.submission_status_enum
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND submitted_by = auth.uid()
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Service-role-only distributed per-IP / global throttle RPC for
--    `submit-guest-intake` Edge Function
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.check_guest_intake_throttle(
  p_bucket_key text,
  p_max_hits integer DEFAULT 25,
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
  v_key := btrim(COALESCE(p_bucket_key, ''));

  -- Enforce strict namespace prefix & bounded length so keys cannot collide
  -- with other throttle buckets (e.g. `notify_relay:*`) in edition_interaction_throttle.
  IF v_key = ''
     OR length(v_key) > 160
     OR (v_key NOT LIKE 'guest_ip:%' AND v_key NOT LIKE 'guest_global:%')
  THEN
    RETURN false;
  END IF;

  v_limit := GREATEST(1, LEAST(COALESCE(p_max_hits, 25), 1000));
  v_window := make_interval(secs => GREATEST(10, LEAST(COALESCE(p_window_seconds, 600), 86400)));

  PERFORM pg_advisory_xact_lock(hashtextextended('throttle:' || v_key, 0));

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

REVOKE ALL ON FUNCTION public.check_guest_intake_throttle(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_guest_intake_throttle(text, integer, integer) TO service_role;
