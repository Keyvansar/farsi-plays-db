-- Migration: Cache get_user_role() via initPlan in Books public RLS policy
DROP POLICY IF EXISTS "Books are publicly viewable" ON public.books;
CREATE POLICY "Books are publicly viewable"
  ON public.books
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.book_id = books.id
        AND public.is_edition_publicly_visible(fe.id)
    )
    OR (SELECT public.get_user_role()) IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );
