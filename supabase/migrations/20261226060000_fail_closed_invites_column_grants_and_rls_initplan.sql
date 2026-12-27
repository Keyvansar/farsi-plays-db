-- ============================================================================
-- Migration: 20261226060000_fail_closed_invites_column_grants_and_rls_initplan.sql
-- Purpose:
--   1. S3 — Fail-closed invite role assignment in public.handle_new_user():
--      Always assign 'contributor' on auth.users INSERT (including invites where
--      NEW.invited_at IS NOT NULL). The admin-user-ops Edge Function explicitly
--      promotes invited moderators via service_role after inviteUserByEmail,
--      eliminating the fail-open privilege window on partial failure.
--   2. S6 — Column-scoped SELECT grants for `authenticated` on public tables:
--      Prevent authenticated users from scraping other accounts' internal UUIDs
--      via direct PostgREST queries on productions.submitted_by,
--      person_profiles.updated_by, publisher_profiles.updated_by,
--      curated_lists.created_by, and curated_list_items.added_by.
--      All RPCs (e.g., get_work_detail can_edit flags) and write privileges
--      remain completely intact.
--   3. S8 — RLS initPlan role caching across public catalog & community tables:
--      Wrap per-row public.get_user_role() calls in (SELECT public.get_user_role())
--      so PostgreSQL evaluates the caller's role once per statement instead of
--      re-invoking it for every scanned row.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. S3: Fail-closed public.handle_new_user() trigger function
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Fail closed: every newly created account (including invited users) starts
  -- as 'contributor'. Elevated roles for invited moderators are granted
  -- explicitly by the admin-user-ops Edge Function after inviteUserByEmail.
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'contributor'::public.user_role_enum)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. S6: Column-scoped SELECT grants for `authenticated` (omit internal UUIDs)
-- ────────────────────────────────────────────────────────────────────────────

-- 2a. productions: omit submitted_by from direct authenticated table reads
REVOKE SELECT ON TABLE public.productions FROM authenticated;
GRANT SELECT (
  id,
  work_id,
  farsi_edition_id,
  director_fa,
  cast_fa,
  crew,
  venue,
  city,
  year_solar,
  year_gregorian,
  theater_group,
  festival,
  source_url,
  notes,
  is_premiere,
  is_verified,
  is_auto_hidden,
  created_at,
  updated_at
) ON TABLE public.productions TO authenticated;

-- 2b. person_profiles: omit updated_by from direct authenticated table reads
REVOKE SELECT ON TABLE public.person_profiles FROM authenticated;
GRANT SELECT (
  id,
  person_name,
  person_name_norm,
  role,
  bio,
  birth_year,
  death_year,
  nationality,
  latin_name,
  aliases,
  awards,
  social_links,
  wikipedia_url,
  website_url,
  updated_at
) ON TABLE public.person_profiles TO authenticated;

-- 2c. publisher_profiles: omit updated_by from direct authenticated table reads
REVOKE SELECT ON TABLE public.publisher_profiles FROM authenticated;
GRANT SELECT (
  id,
  publisher_name,
  publisher_name_norm,
  description,
  city,
  founded_year,
  website_url,
  updated_at
) ON TABLE public.publisher_profiles TO authenticated;

-- 2d. curated_lists & curated_list_items: omit created_by & added_by from authenticated
REVOKE SELECT ON TABLE public.curated_lists FROM authenticated;
GRANT SELECT (
  id,
  slug,
  title,
  subtitle,
  description,
  category,
  list_type,
  owner_type,
  filter_params,
  is_published,
  is_featured,
  display_order,
  created_at,
  updated_at
) ON TABLE public.curated_lists TO authenticated;

REVOKE SELECT ON TABLE public.curated_list_items FROM authenticated;
GRANT SELECT (
  id,
  list_id,
  edition_id,
  position,
  curator_note,
  created_at
) ON TABLE public.curated_list_items TO authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. S8: Wrap public.get_user_role() in (SELECT public.get_user_role()) for
--    PostgreSQL initPlan caching across public RLS policies
-- ────────────────────────────────────────────────────────────────────────────

-- 3a. farsi_editions
DROP POLICY IF EXISTS "Public read editions" ON public.farsi_editions;
CREATE POLICY "Public read editions" ON public.farsi_editions
  FOR SELECT
  TO PUBLIC
  USING (
    public.is_edition_publicly_visible(id)
    OR (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3b. works
DROP POLICY IF EXISTS "Public read works" ON public.works;
CREATE POLICY "Public read works" ON public.works
  FOR SELECT
  TO PUBLIC
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR public.is_work_publicly_visible(id)
  );

-- 3c. books
DROP POLICY IF EXISTS "Moderators can manage books" ON public.books;
CREATE POLICY "Moderators can manage books" ON public.books
  FOR ALL
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3d. edition_tags
DROP POLICY IF EXISTS "Public read edition_tags" ON public.edition_tags;
CREATE POLICY "Public read edition_tags" ON public.edition_tags
  FOR SELECT
  TO PUBLIC
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR public.is_edition_publicly_visible(farsi_edition_id)
  );

-- 3e. external_references
DROP POLICY IF EXISTS "Public read extref" ON public.external_references;
CREATE POLICY "Public read extref" ON public.external_references
  FOR SELECT
  TO PUBLIC
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR public.is_edition_publicly_visible(farsi_edition_id)
  );

-- 3f. productions
DROP POLICY IF EXISTS "Public read productions" ON public.productions;
CREATE POLICY "Public read productions" ON public.productions
  FOR SELECT
  TO PUBLIC
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR (
      COALESCE(is_auto_hidden, false) = false
      AND public.is_edition_publicly_visible(farsi_edition_id)
    )
  );

DROP POLICY IF EXISTS "Moderator write productions" ON public.productions;
CREATE POLICY "Moderator write productions" ON public.productions
  FOR ALL
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3g. person_profiles
DROP POLICY IF EXISTS "Moderators insert person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators insert person_profiles" ON public.person_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators update person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators update person_profiles" ON public.person_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators delete person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators delete person_profiles" ON public.person_profiles
  FOR DELETE
  TO authenticated
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3h. publisher_profiles
DROP POLICY IF EXISTS "Moderators insert publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators insert publisher_profiles" ON public.publisher_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators update publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators update publisher_profiles" ON public.publisher_profiles
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators delete publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators delete publisher_profiles" ON public.publisher_profiles
  FOR DELETE
  TO authenticated
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3i. person_profile_claims
DROP POLICY IF EXISTS "Users view own person claims" ON public.person_profile_claims;
CREATE POLICY "Users view own person claims" ON public.person_profile_claims
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3j. curated_lists & curated_list_items
DROP POLICY IF EXISTS "curated_lists_public_read" ON public.curated_lists;
CREATE POLICY "curated_lists_public_read" ON public.curated_lists
  FOR SELECT
  USING (
    is_published = true
    OR (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "curated_lists_moderator_write" ON public.curated_lists;
CREATE POLICY "curated_lists_moderator_write" ON public.curated_lists
  FOR ALL
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "curated_list_items_public_read" ON public.curated_list_items;
CREATE POLICY "curated_list_items_public_read" ON public.curated_list_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.curated_lists cl
      WHERE cl.id = curated_list_items.list_id
        AND (
          cl.is_published = true
          OR (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
        )
    )
  );

DROP POLICY IF EXISTS "curated_list_items_moderator_write" ON public.curated_list_items;
CREATE POLICY "curated_list_items_moderator_write" ON public.curated_list_items
  FOR ALL
  USING (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3k. admin_audit_log
DROP POLICY IF EXISTS "Admins can read admin_audit_log" ON public.admin_audit_log;
CREATE POLICY "Admins can read admin_audit_log" ON public.admin_audit_log
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.get_user_role()) = 'admin'::public.user_role_enum
  );
