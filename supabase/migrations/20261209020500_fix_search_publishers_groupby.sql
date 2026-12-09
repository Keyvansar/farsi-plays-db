-- Fix Postgres 42803 (ungrouped column in correlated subquery) in search_publishers
CREATE OR REPLACE FUNCTION public.search_publishers (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_term text;
  v_pub_key text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');

  RETURN QUERY
  WITH raw_pubs AS (
    SELECT
      btrim(fe.publisher) AS pub_raw,
      public.normalize_publisher_key(fe.publisher) AS pub_key
    FROM public.farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND public.normalize_publisher_key(fe.publisher) IS NOT NULL
      AND (v_is_mod OR fe.is_verified = true)
  ),
  grouped AS (
    SELECT
      rp.pub_key,
      (
        SELECT rp2.pub_raw
        FROM raw_pubs rp2
        WHERE rp2.pub_key = rp.pub_key
        GROUP BY rp2.pub_raw
        ORDER BY COUNT(*) DESC, rp2.pub_raw ASC
        LIMIT 1
      ) AS canonical_name,
      COUNT(*) AS ed_cnt
    FROM raw_pubs rp
    GROUP BY rp.pub_key
  )
  SELECT g.canonical_name AS name
  FROM grouped g
  WHERE v_term = ''
     OR COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE '%' || v_term || '%'
     OR (v_pub_key <> '' AND g.pub_key ILIKE '%' || v_pub_key || '%')
  ORDER BY g.ed_cnt DESC, g.pub_key ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 250));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_publishers(text, integer) TO anon, authenticated, service_role;
