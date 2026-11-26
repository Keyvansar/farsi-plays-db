-- ══════════════════════════════════════════════════════════════════
-- Fix moderation & flag resolution RPCs:
--   1. resolve_flag: fix nonexistent get_user_role(uuid) -> get_user_role()
--      and pin search_path to 'public'.
--   2. approve_pending_submission:
--      - honor payload.existing_work_id when approving new editions of
--        existing works instead of creating duplicate works rows.
--      - store alternative_titles when creating new works rows.
--      - split translator_fa and alternative_titles on both ',' and '،'
--        with whitespace trimming.
--      - allow 'alternative_titles' in edit_suggestion / direct_edit
--        by routing updates to parent works.alternative_titles.
-- ══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.resolve_flag (
  flag_id    uuid,
  resolution text
)
  RETURNS json
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_flag RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required.');
  END IF;
  IF get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions.');
  END IF;

  SELECT * INTO v_flag FROM flags WHERE id = flag_id AND status = 'open';

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Flag not found or already resolved');
  END IF;

  UPDATE flags
  SET status = resolution::flag_status_enum, resolved_by = auth.uid(), resolved_at = now()
  WHERE id = flag_id;

  UPDATE farsi_editions SET flag_count = GREATEST(flag_count - 1, 0) WHERE id = v_flag.edition_id;

  RETURN json_build_object('success', true);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.resolve_flag(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.resolve_flag(uuid, text) FROM anon;
GRANT  EXECUTE ON FUNCTION public.resolve_flag(uuid, text) TO authenticated, service_role;


CREATE OR REPLACE FUNCTION public.approve_pending_submission (
  submission_id uuid
)
  RETURNS json
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_submission       RECORD;
  v_payload          JSONB;
  v_action_type      TEXT;
  v_edition_id       UUID;
  v_work_id          UUID;
  v_existing_work_id UUID;
  v_field_name       TEXT;
  v_new_value_text   TEXT;
  v_old_value        TEXT;
  v_user_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_caller_role      user_role_enum;
  v_allowed_fields   TEXT[];
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := get_user_role();
  IF v_caller_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT * INTO v_submission FROM pending_submissions WHERE id = submission_id AND status = 'pending';
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_payload := v_submission.payload;
  v_action_type := v_submission.action_type::TEXT;
  v_edition_id := v_submission.edition_id;
  v_field_name := v_submission.field_name;
  v_new_value_text := v_payload->>'new_value';

  -- 🔒 SECURITY: Whitelist of allowed fields for edits
  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'synopsis',
    'alternative_titles'
  ];

  IF v_action_type = 'new_submission' THEN
    v_existing_work_id := NULLIF(v_payload->>'existing_work_id', '')::UUID;

    IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM works WHERE id = v_existing_work_id) THEN
      v_work_id := v_existing_work_id;
    ELSE
      INSERT INTO works (original_title, source_language, playwright_fa, alternative_titles)
      VALUES (
        v_payload->>'original_title',
        COALESCE(v_payload->>'source_language', 'fa'),
        COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_fa') AS x), '{}'),
        CASE
          WHEN v_payload ? 'alternative_titles' AND jsonb_typeof(v_payload->'alternative_titles') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'alternative_titles') AS x), '{}')
          ELSE '{}'::TEXT[]
        END
      )
      RETURNING id INTO v_work_id;
    END IF;

    INSERT INTO farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar, publication_year_gregorian,
      original_year, isbn, page_count, cast_men, cast_women, cast_nonspecific, cast_total,
      synopsis, is_verified, submitter_name, submitter_email
    )
    VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'),
      COALESCE(v_payload->>'publication_status', 'published'),
      v_payload->>'publisher',
      COALESCE((v_payload->>'is_in_collection')::BOOLEAN, false),
      v_payload->>'collection_title',
      NULLIF(v_payload->>'publication_year_solar', '')::INTEGER,
      NULLIF(v_payload->>'publication_year_gregorian', '')::INTEGER,
      NULLIF(v_payload->>'original_year', '')::INTEGER,
      v_payload->>'isbn',
      NULLIF(v_payload->>'page_count', '')::INTEGER,
      NULLIF(v_payload->>'cast_men', '')::INTEGER,
      NULLIF(v_payload->>'cast_women', '')::INTEGER,
      NULLIF(v_payload->>'cast_nonspecific', '')::INTEGER,
      NULLIF(v_payload->>'cast_total', '')::INTEGER,
      v_payload->>'synopsis',
      true,
      v_payload->>'submitter_name',
      v_payload->>'submitter_email'
    )
    RETURNING id INTO v_edition_id;

    IF v_payload ? 'external_references' AND jsonb_typeof(v_payload->'external_references') = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text) LOOP
        IF v_ref_record.url IS NOT NULL AND v_ref_record.url != '' AND v_ref_record.url ~ '^https?://' THEN
          INSERT INTO external_references (farsi_edition_id, url, ref_type)
          VALUES (v_edition_id, v_ref_record.url, COALESCE(v_ref_record.ref_type, 'other'));
        END IF;
      END LOOP;
    END IF;

    IF v_payload ? 'tags' AND jsonb_typeof(v_payload->'tags') = 'array' THEN
      FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'tags') LOOP
        IF v_tag_label IS NOT NULL AND v_tag_label != '' THEN
          SELECT id INTO v_taxonomy_id FROM taxonomy WHERE label_fa = v_tag_label LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO taxonomy (label_fa, category, is_approved)
            VALUES (v_tag_label, 'user_tag', false)
            RETURNING id INTO v_taxonomy_id;
          END IF;
          INSERT INTO edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (v_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_action_type IN ('direct_edit', 'edit_suggestion') THEN

    -- 🔒 SECURITY CHECK: Reject unauthorized fields
    IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_fields)) THEN
      RETURN json_build_object('success', false, 'error', 'Invalid or unauthorized field name');
    END IF;

    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF v_field_name = 'alternative_titles' THEN
      SELECT work_id INTO v_work_id FROM farsi_editions WHERE id = v_edition_id;
      IF v_work_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Parent work not found');
      END IF;

      SELECT alternative_titles::TEXT INTO v_old_value FROM works WHERE id = v_work_id;

      UPDATE works
      SET alternative_titles = COALESCE(
        (SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE(v_new_value_text, ''), '[,،]')) AS val WHERE btrim(val) <> ''),
        '{}'::TEXT[]
      )
      WHERE id = v_work_id;
    ELSE
      v_sql := format('SELECT %I::TEXT FROM farsi_editions WHERE id = $1', v_field_name);
      EXECUTE v_sql INTO v_old_value USING v_edition_id;

      CASE v_field_name
        WHEN 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'publication_year_solar', 'publication_year_gregorian', 'original_year' THEN
          v_sql := format('UPDATE farsi_editions SET %I = $1::INTEGER WHERE id = $2', v_field_name);
          EXECUTE v_sql USING NULLIF(v_new_value_text, '')::INTEGER, v_edition_id;
        WHEN 'is_in_collection', 'is_verified' THEN
          v_sql := format('UPDATE farsi_editions SET %I = $1::BOOLEAN WHERE id = $2', v_field_name);
          EXECUTE v_sql USING (v_new_value_text)::BOOLEAN, v_edition_id;
        WHEN 'translator_fa' THEN
          v_sql := format(
            'UPDATE farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
            v_field_name
          );
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
        ELSE
          v_sql := format('UPDATE farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
      END CASE;
    END IF;

    INSERT INTO edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
    VALUES (v_edition_id, v_field_name, to_jsonb(v_old_value), to_jsonb(v_new_value_text), v_user_id, submission_id);

  ELSIF v_action_type = 'delete_suggestion' THEN
    IF v_edition_id IS NULL THEN RETURN json_build_object('success', false, 'error', 'Missing edition_id'); END IF;
    IF v_caller_role = 'admin' THEN
      DELETE FROM farsi_editions WHERE id = v_edition_id;
      DELETE FROM works WHERE id NOT IN (SELECT DISTINCT work_id FROM farsi_editions);
    ELSE
      UPDATE farsi_editions SET is_verified = false WHERE id = v_edition_id;
    END IF;

  ELSIF v_action_type = 'flag' THEN
    IF v_edition_id IS NULL THEN RETURN json_build_object('success', false, 'error', 'Missing edition_id'); END IF;
    INSERT INTO flags (edition_id, user_id, flag_type, description, field_name, current_value)
    VALUES (v_edition_id, v_submission.submitted_by, COALESCE((v_payload->>'flag_type')::flag_type_enum, 'other'), v_payload->>'description', v_payload->>'field_name', v_payload->'current_value');
    UPDATE farsi_editions SET flag_count = flag_count + 1 WHERE id = v_edition_id;
  END IF;

  UPDATE pending_submissions SET status = 'approved', reviewed_by = v_user_id, reviewed_at = now() WHERE id = submission_id;
  RETURN json_build_object('success', true, 'action_type', v_action_type);
EXCEPTION
  WHEN OTHERS THEN RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM anon;
GRANT  EXECUTE ON FUNCTION public.approve_pending_submission(uuid) TO authenticated, service_role;
