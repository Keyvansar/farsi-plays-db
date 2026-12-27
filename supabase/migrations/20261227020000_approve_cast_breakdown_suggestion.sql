-- =============================================================================
-- Migration: 20261227020000_approve_cast_breakdown_suggestion.sql
-- Purpose:
--   Extend public._approve_edition_field_edit so that approving a `cast_total`
--   edit_suggestion carrying a structured `cast_breakdown` object atomically
--   updates `cast_men`, `cast_women`, `cast_nonspecific`, and `cast_total` on
--   `public.farsi_editions` with bounds validation and audit logging.
--   Backward-compatible with legacy scalar `cast_total` edit suggestions.
-- =============================================================================

CREATE OR REPLACE FUNCTION public._approve_edition_field_edit(
  p_submission_id uuid,
  p_edition_id uuid,
  p_field_name text,
  p_payload jsonb,
  p_user_id uuid
)
RETURNS json
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed_fields  TEXT[] := ARRAY[
    'title_fa', 'translator_fa', 'translator_latin', 'translated_from_language', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];
  v_field_name       TEXT := p_field_name;
  v_new_value_text   TEXT := p_payload->>'new_value';
  v_old_value        TEXT;
  v_work_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_old_json         JSONB;
  v_new_json         JSONB;
  v_orig_year        INTEGER;
  v_cal_val          TEXT;
  v_old_cal          TEXT;
  v_new_cal          TEXT;
  v_translated_from  TEXT;
  v_cast_obj         JSONB;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonspecific INTEGER;
  v_cast_total       INTEGER;
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Missing edition_id');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = p_edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'Target edition not found');
  END IF;

  IF v_field_name = 'tags' THEN
    IF p_payload ? 'new_value' AND jsonb_typeof(p_payload->'new_value') = 'array' THEN
      SELECT COALESCE(jsonb_agg(t.label_fa ORDER BY t.label_fa), '[]'::jsonb)
      INTO v_old_json
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p_edition_id;

      DELETE FROM public.edition_tags WHERE farsi_edition_id = p_edition_id;
      FOR v_tag_label IN SELECT jsonb_array_elements_text(p_payload->'new_value') LOOP
        IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
          SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO public.taxonomy (label_fa, category, is_approved)
            VALUES (btrim(v_tag_label), 'user_tag', true)
            RETURNING id INTO v_taxonomy_id;
          ELSE
            UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
          END IF;
          INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (p_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (p_edition_id, 'tags', v_old_json, p_payload->'new_value', p_user_id, p_submission_id);
    END IF;
    RETURN json_build_object('success', true);
  END IF;

  IF v_field_name = 'external_references' THEN
    IF p_payload ? 'new_value' AND jsonb_typeof(p_payload->'new_value') = 'array' THEN
      SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
      INTO v_old_json
      FROM public.external_references er
      WHERE er.farsi_edition_id = p_edition_id;

      DELETE FROM public.external_references WHERE farsi_edition_id = p_edition_id;
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_payload->'new_value') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            p_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;

      SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
      INTO v_new_json
      FROM public.external_references er
      WHERE er.farsi_edition_id = p_edition_id;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (p_edition_id, 'external_references', v_old_json, v_new_json, p_user_id, p_submission_id);
    END IF;
    RETURN json_build_object('success', true);
  END IF;

  IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_fields)) THEN
    RETURN json_build_object('success', false, 'error', format('Unauthorized field: %s', COALESCE(v_field_name, 'NULL')));
  END IF;

  IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
    SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = p_edition_id;
    IF v_work_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Parent work not found');
    END IF;

    v_sql := format('SELECT %I::TEXT FROM public.works WHERE id = $1', v_field_name);
    EXECUTE v_sql INTO v_old_value USING v_work_id;

    IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
      IF jsonb_typeof(p_payload->'new_value') = 'array' THEN
        v_sql := format('UPDATE public.works SET %I = $1 WHERE id = $2', v_field_name);
        EXECUTE v_sql
          USING (
            SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
            FROM jsonb_array_elements_text(p_payload->'new_value') AS x
            WHERE btrim(x) <> ''
          ), v_work_id;
      ELSE
        v_sql := format(
          'UPDATE public.works SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
          v_field_name
        );
        EXECUTE v_sql USING v_new_value_text, v_work_id;
      END IF;
    ELSE
      v_sql := format('UPDATE public.works SET %I = NULLIF(btrim($1), '''') WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, v_work_id;
    END IF;
  ELSE
    v_sql := format('SELECT %I::TEXT FROM public.farsi_editions WHERE id = $1', v_field_name);
    EXECUTE v_sql INTO v_old_value USING p_edition_id;

    IF v_field_name = 'cast_total'
      AND p_payload ? 'cast_breakdown'
      AND jsonb_typeof(p_payload->'cast_breakdown') = 'object' THEN
      v_cast_obj := p_payload->'cast_breakdown';
      v_cast_men := NULLIF(btrim(COALESCE(v_cast_obj->>'cast_men', '')), '')::INTEGER;
      v_cast_women := NULLIF(btrim(COALESCE(v_cast_obj->>'cast_women', '')), '')::INTEGER;
      v_cast_nonspecific := NULLIF(btrim(COALESCE(v_cast_obj->>'cast_nonspecific', '')), '')::INTEGER;
      v_cast_total := NULLIF(btrim(COALESCE(v_cast_obj->>'cast_total', v_new_value_text, '')), '')::INTEGER;

      IF (v_cast_men IS NOT NULL AND (v_cast_men < 0 OR v_cast_men > 500))
        OR (v_cast_women IS NOT NULL AND (v_cast_women < 0 OR v_cast_women > 500))
        OR (v_cast_nonspecific IS NOT NULL AND (v_cast_nonspecific < 0 OR v_cast_nonspecific > 500))
        OR (v_cast_total IS NOT NULL AND (v_cast_total < 0 OR v_cast_total > 500)) THEN
        RETURN json_build_object('success', false, 'error', 'Invalid cast count bounds');
      END IF;

      IF v_cast_total IS NULL
        AND (v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonspecific IS NOT NULL) THEN
        v_cast_total := COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonspecific, 0);
      END IF;

      SELECT jsonb_build_object(
        'cast_men', cast_men,
        'cast_women', cast_women,
        'cast_nonspecific', cast_nonspecific,
        'cast_total', cast_total
      )
      INTO v_old_json
      FROM public.farsi_editions
      WHERE id = p_edition_id;

      UPDATE public.farsi_editions
      SET
        cast_men = v_cast_men,
        cast_women = v_cast_women,
        cast_nonspecific = v_cast_nonspecific,
        cast_total = v_cast_total
      WHERE id = p_edition_id;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (
        p_edition_id,
        'cast_total',
        v_old_json,
        jsonb_build_object(
          'cast_men', v_cast_men,
          'cast_women', v_cast_women,
          'cast_nonspecific', v_cast_nonspecific,
          'cast_total', v_cast_total
        ),
        p_user_id,
        p_submission_id
      );

      RETURN json_build_object('success', true);

    ELSIF v_field_name = 'original_year' THEN
      v_orig_year := NULLIF(v_new_value_text, '')::INTEGER;
      v_cal_val := NULLIF(btrim(COALESCE(p_payload->>'original_year_calendar', '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
      END IF;

      SELECT original_year_calendar INTO v_old_cal FROM public.farsi_editions WHERE id = p_edition_id;

      IF v_orig_year IS NULL THEN
        UPDATE public.farsi_editions SET original_year = NULL, original_year_calendar = NULL WHERE id = p_edition_id;
      ELSIF v_orig_year < 0 THEN
        UPDATE public.farsi_editions SET original_year = v_orig_year, original_year_calendar = 'gregorian' WHERE id = p_edition_id;
      ELSIF v_cal_val IS NOT NULL THEN
        UPDATE public.farsi_editions SET original_year = v_orig_year, original_year_calendar = v_cal_val WHERE id = p_edition_id;
      ELSE
        UPDATE public.farsi_editions SET original_year = v_orig_year WHERE id = p_edition_id;
      END IF;

      SELECT original_year_calendar INTO v_new_cal FROM public.farsi_editions WHERE id = p_edition_id;
      IF v_new_cal IS DISTINCT FROM v_old_cal THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (p_edition_id, 'original_year_calendar', to_jsonb(v_old_cal), to_jsonb(v_new_cal), p_user_id, p_submission_id);
      END IF;

    ELSIF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
      v_sql := format('UPDATE public.farsi_editions SET %I = NULLIF($1, '''')::INTEGER WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;

    ELSIF v_field_name = 'original_year_calendar' THEN
      v_cal_val := NULLIF(btrim(COALESCE(v_new_value_text, '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
      END IF;
      UPDATE public.farsi_editions SET original_year_calendar = v_cal_val WHERE id = p_edition_id;
      SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = p_edition_id;
      IF v_work_id IS NOT NULL THEN
        UPDATE public.works SET written_year_calendar = v_cal_val WHERE id = v_work_id;
      END IF;

    ELSIF v_field_name IN ('is_in_collection', 'is_verified') THEN
      v_sql := format('UPDATE public.farsi_editions SET %I = ($1)::BOOLEAN WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;

    ELSIF v_field_name = 'translated_from_language' THEN
      v_translated_from := NULLIF(lower(btrim(COALESCE(v_new_value_text, ''))), '');
      IF v_translated_from = 'fa' THEN
        v_translated_from := NULL;
      END IF;
      UPDATE public.farsi_editions SET translated_from_language = v_translated_from WHERE id = p_edition_id;

    ELSIF v_field_name = 'publication_status' THEN
      UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = p_edition_id;

    ELSIF v_field_name IN ('translator_fa', 'translator_latin', 'cast_age_groups') THEN
      IF jsonb_typeof(p_payload->'new_value') = 'array' THEN
        v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
        EXECUTE v_sql
          USING (
            SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
            FROM jsonb_array_elements_text(p_payload->'new_value') AS x
            WHERE btrim(x) <> ''
          ), p_edition_id;
      ELSE
        v_sql := format(
          'UPDATE public.farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
          v_field_name
        );
        EXECUTE v_sql USING v_new_value_text, p_edition_id;
      END IF;

    ELSE
      v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;
    END IF;
  END IF;

  INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
  VALUES (p_edition_id, v_field_name, to_jsonb(v_old_value), COALESCE(p_payload->'new_value', to_jsonb(v_new_value_text)), p_user_id, p_submission_id);

  RETURN json_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public._approve_edition_field_edit(uuid, uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._approve_edition_field_edit(uuid, uuid, text, jsonb, uuid) TO service_role;
