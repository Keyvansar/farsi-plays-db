-- ============================================================================
-- Migration: 20270101020000_admin_user_growth_stats_rpc.sql
-- Purpose:
--   Add admin-only RPC public.admin_get_user_growth_stats(p_range) returning
--   DST-safe UTC time-series sign-up buckets (daily, weekly, or monthly),
--   cumulative user growth, email verification breakdown, and period-over-period
--   summary metrics for the Admin dashboard Recharts analytics views.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_get_user_growth_stats(
  p_range text DEFAULT '30d'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id    uuid := auth.uid();
  v_range        text := CASE lower(btrim(COALESCE(p_range, '30d')))
    WHEN '7d' THEN '7d'
    WHEN '30d' THEN '30d'
    WHEN '90d' THEN '90d'
    WHEN '1y' THEN '1y'
    WHEN 'all' THEN 'all'
    ELSE '30d'
  END;
  v_granularity  text;
  v_start_utc    timestamp;
  v_end_utc      timestamp;
  v_step         interval;
  v_prev_start   timestamptz;
  v_prev_end     timestamptz;
  v_first_user   timestamptz;
  v_baseline     bigint := 0;
  v_summary      jsonb := '{}'::jsonb;
  v_series       jsonb := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_range = '7d' THEN
    v_granularity := 'day';
    v_step := interval '1 day';
    v_end_utc := date_trunc('day', now() AT TIME ZONE 'UTC');
    v_start_utc := v_end_utc - interval '6 days';
    v_prev_end := v_start_utc AT TIME ZONE 'UTC';
    v_prev_start := (v_start_utc - interval '7 days') AT TIME ZONE 'UTC';
  ELSIF v_range = '30d' THEN
    v_granularity := 'day';
    v_step := interval '1 day';
    v_end_utc := date_trunc('day', now() AT TIME ZONE 'UTC');
    v_start_utc := v_end_utc - interval '29 days';
    v_prev_end := v_start_utc AT TIME ZONE 'UTC';
    v_prev_start := (v_start_utc - interval '30 days') AT TIME ZONE 'UTC';
  ELSIF v_range = '90d' THEN
    v_granularity := 'week';
    v_step := interval '1 week';
    v_end_utc := date_trunc('week', now() AT TIME ZONE 'UTC');
    v_start_utc := v_end_utc - interval '12 weeks';
    v_prev_end := v_start_utc AT TIME ZONE 'UTC';
    v_prev_start := (v_start_utc - interval '13 weeks') AT TIME ZONE 'UTC';
  ELSIF v_range = '1y' THEN
    v_granularity := 'month';
    v_step := interval '1 month';
    v_end_utc := date_trunc('month', now() AT TIME ZONE 'UTC');
    v_start_utc := v_end_utc - interval '11 months';
    v_prev_end := v_start_utc AT TIME ZONE 'UTC';
    v_prev_start := (v_start_utc - interval '12 months') AT TIME ZONE 'UTC';
  ELSE
    v_granularity := 'month';
    v_step := interval '1 month';
    v_end_utc := date_trunc('month', now() AT TIME ZONE 'UTC');
    SELECT MIN(created_at) INTO v_first_user FROM auth.users;
    IF v_first_user IS NULL THEN
      v_start_utc := v_end_utc - interval '5 months';
    ELSE
      v_start_utc := GREATEST(
        LEAST(date_trunc('month', v_first_user AT TIME ZONE 'UTC'), v_end_utc),
        v_end_utc - interval '10 years'
      );
    END IF;
    v_prev_start := NULL;
    v_prev_end := NULL;
  END IF;

  SELECT COUNT(*) INTO v_baseline
  FROM auth.users
  WHERE created_at < (v_start_utc AT TIME ZONE 'UTC');

  WITH buckets AS (
    SELECT gs AS bucket_utc
    FROM generate_series(v_start_utc, v_end_utc, v_step) AS gs
  ),
  grouped AS (
    SELECT
      date_trunc(v_granularity, u.created_at AT TIME ZONE 'UTC') AS bucket_utc,
      COUNT(*)::int AS signups,
      COUNT(*) FILTER (WHERE u.email_confirmed_at IS NOT NULL)::int AS confirmed,
      COUNT(*) FILTER (WHERE u.email_confirmed_at IS NULL)::int AS unverified
    FROM auth.users u
    WHERE u.created_at >= (v_start_utc AT TIME ZONE 'UTC')
    GROUP BY 1
  ),
  series_rows AS (
    SELECT
      b.bucket_utc,
      to_char(b.bucket_utc, 'YYYY-MM-DD') AS bucket_date,
      COALESCE(g.signups, 0) AS signups,
      COALESCE(g.confirmed, 0) AS confirmed,
      COALESCE(g.unverified, 0) AS unverified,
      (v_baseline + SUM(COALESCE(g.signups, 0)) OVER (ORDER BY b.bucket_utc ASC))::bigint AS cumulative_total
    FROM buckets b
    LEFT JOIN grouped g ON g.bucket_utc = b.bucket_utc
  ),
  peak_row AS (
    SELECT bucket_date, signups
    FROM series_rows
    WHERE signups > 0
    ORDER BY signups DESC, bucket_utc DESC
    LIMIT 1
  )
  SELECT
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'bucket_date', sr.bucket_date,
            'signups', sr.signups,
            'confirmed', sr.confirmed,
            'unverified', sr.unverified,
            'cumulative_total', sr.cumulative_total
          )
          ORDER BY sr.bucket_utc ASC
        )
        FROM series_rows sr
      ),
      '[]'::jsonb
    ),
    jsonb_build_object(
      'total_users', (SELECT COUNT(*) FROM auth.users),
      'confirmed_users', (SELECT COUNT(*) FROM auth.users WHERE email_confirmed_at IS NOT NULL),
      'unverified_users', (SELECT COUNT(*) FROM auth.users WHERE email_confirmed_at IS NULL),
      'confirmation_rate', COALESCE(
        ROUND(
          (
            (SELECT COUNT(*) FROM auth.users WHERE email_confirmed_at IS NOT NULL)::numeric
            / NULLIF((SELECT COUNT(*) FROM auth.users)::numeric, 0)
          ) * 100.0,
          1
        ),
        0
      ),
      'signups_in_range', (SELECT COALESCE(SUM(signups), 0) FROM series_rows),
      'signups_prev_range', CASE
        WHEN v_prev_start IS NOT NULL AND v_prev_end IS NOT NULL THEN
          (SELECT COUNT(*) FROM auth.users WHERE created_at >= v_prev_start AND created_at < v_prev_end)
        ELSE NULL
      END,
      'signups_24h', (SELECT COUNT(*) FROM auth.users WHERE created_at >= now() - interval '24 hours'),
      'signups_7d', (SELECT COUNT(*) FROM auth.users WHERE created_at >= now() - interval '7 days'),
      'signups_30d', (SELECT COUNT(*) FROM auth.users WHERE created_at >= now() - interval '30 days'),
      'active_30d', (SELECT COUNT(*) FROM auth.users WHERE last_sign_in_at >= now() - interval '30 days'),
      'avg_per_bucket', COALESCE(
        ROUND((SELECT AVG(signups)::numeric FROM series_rows), 1),
        0
      ),
      'peak_bucket_date', (SELECT bucket_date FROM peak_row),
      'peak_bucket_count', COALESCE((SELECT signups FROM peak_row), 0)
    )
  INTO v_series, v_summary;

  RETURN jsonb_build_object(
    'success', true,
    'range', v_range,
    'granularity', v_granularity,
    'summary', v_summary,
    'series', v_series
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_user_growth_stats(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_user_growth_stats(text) TO authenticated, service_role;
