import { describe, expect, it } from 'vitest';
import {
  checkFunctionSignatureCompatibility,
  checkMigrationDataImportGuardrail,
  checkRlsPolicyInvariants,
  checkSecurityDefinerGrantInvariants,
  checkTablePrivilegeInvariants,
  extractFunctionsFromSql,
  normalizePgType,
  verifyMigrationInvariants,
} from './check-migration-invariants.mjs';

describe('SQL migration invariants', () => {
  it('extracts functions across both $function$ and $$ delimiters', () => {
    const sample = `
      CREATE OR REPLACE FUNCTION public.foo_bar(x int)
      RETURNS int LANGUAGE plpgsql AS $function$
      BEGIN RETURN x; END;
      $function$;

      CREATE FUNCTION public.baz_qux()
      RETURNS void LANGUAGE plpgsql AS $$
      BEGIN PERFORM 1; END;
      $$;
    `;
    const extracted = extractFunctionsFromSql(sample, 'sample.sql');
    expect(extracted.map((f) => f.name)).toEqual(['foo_bar', 'baz_qux']);
    expect(extracted[0].definition).toContain('RETURN x;');
    expect(extracted[1].definition).toContain('PERFORM 1;');
  });

  it('normalizes equivalent PostgreSQL type aliases', () => {
    expect(normalizePgType('timestamp with time zone')).toBe('timestamptz');
    expect(normalizePgType('int')).toBe('integer');
    expect(normalizePgType('int4[]')).toBe('integer[]');
    expect(normalizePgType('public.user_role_enum')).toBe('user_role_enum');
    expect(normalizePgType('character varying')).toBe('varchar');
  });

  it('catches SQLSTATE 42P13 when a later CREATE OR REPLACE removes a parameter DEFAULT', () => {
    const errors = checkFunctionSignatureCompatibility([
      {
        file: '20260101000000_init.sql',
        sql: `
          CREATE OR REPLACE FUNCTION public.reject_pending_submission(
            submission_id uuid,
            reason text DEFAULT NULL::text
          ) RETURNS json LANGUAGE plpgsql AS $fn$
          BEGIN RETURN '{}'::json; END;
          $fn$;
        `,
      },
      {
        file: '20260201000000_regression.sql',
        sql: `
          CREATE OR REPLACE FUNCTION public.reject_pending_submission(
            submission_id uuid,
            reason text
          ) RETURNS json LANGUAGE plpgsql AS $fn$
          BEGIN RETURN '{}'::json; END;
          $fn$;
        `,
      },
    ]);

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('SQLSTATE 42P13');
    expect(errors[0]).toContain('removes DEFAULT');
    expect(errors[0]).toContain('reject_pending_submission');
  });

  it('catches SQLSTATE 42P13 when RETURNS TABLE columns drift without a preceding DROP FUNCTION', () => {
    const errors = checkFunctionSignatureCompatibility([
      {
        file: '20260101000000_init.sql',
        sql: `
          CREATE OR REPLACE FUNCTION public.search_duplicates(title_query text)
          RETURNS TABLE(id uuid, title_fa text, created_at timestamp with time zone)
          LANGUAGE plpgsql AS $$
          BEGIN RETURN; END;
          $$;
        `,
      },
      {
        file: '20260201000000_regression.sql',
        sql: `
          CREATE OR REPLACE FUNCTION public.search_duplicates(title_query text)
          RETURNS TABLE(id uuid, title_fa text, extra_col text, created_at timestamptz)
          LANGUAGE plpgsql AS $$
          BEGIN RETURN; END;
          $$;
        `,
      },
    ]);

    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('SQLSTATE 42P13');
    expect(errors[0]).toContain('RETURNS TABLE mismatch');
    expect(errors[0]).toContain('search_duplicates');
  });

  it('allows RETURNS TABLE changes when preceded by a matching DROP FUNCTION', () => {
    const errors = checkFunctionSignatureCompatibility([
      {
        file: '20260101000000_init.sql',
        sql: `
          CREATE OR REPLACE FUNCTION public.search_duplicates(title_query text)
          RETURNS TABLE(id uuid, title_fa text, created_at timestamp with time zone)
          LANGUAGE plpgsql AS $$
          BEGIN RETURN; END;
          $$;
        `,
      },
      {
        file: '20260201000000_safe_drop.sql',
        sql: `
          DROP FUNCTION IF EXISTS public.search_duplicates(text);
          CREATE OR REPLACE FUNCTION public.search_duplicates(title_query text)
          RETURNS TABLE(id uuid, title_fa text, extra_col text, created_at timestamptz)
          LANGUAGE plpgsql AS $$
          BEGIN RETURN; END;
          $$;
        `,
      },
    ]);

    expect(errors).toEqual([]);
  });

  it('catches RLS bypass regressions on critical tables and storage policies', () => {
    const badSql = `
      CREATE POLICY "Anyone submit" ON public.pending_submissions
        FOR INSERT TO PUBLIC WITH CHECK (true);
      CREATE POLICY "Anyone flag" ON public.flags
        FOR INSERT TO PUBLIC WITH CHECK (true);
      CREATE POLICY "Public read editions" ON public.farsi_editions
        FOR SELECT TO PUBLIC USING (is_verified = true);
      CREATE POLICY "Public read works" ON public.works
        FOR SELECT TO PUBLIC USING (true);
      CREATE POLICY "Public read productions" ON public.productions
        FOR SELECT TO PUBLIC USING (true);
      CREATE POLICY "Public read script samples" ON storage.objects
        FOR SELECT TO PUBLIC USING (bucket_id = 'script-samples');
    `;
    const errors = checkRlsPolicyInvariants(badSql);
    expect(errors.some((e) => e.includes('"Anyone submit"'))).toBe(true);
    expect(errors.some((e) => e.includes('"Anyone flag"'))).toBe(true);
    expect(errors.some((e) => e.includes('"Public read editions"'))).toBe(true);
    expect(errors.some((e) => e.includes('"Public read works"'))).toBe(true);
    expect(errors.some((e) => e.includes('"Public read productions"'))).toBe(true);
    expect(errors.some((e) => e.includes('"Public read script samples"'))).toBe(true);
    expect(errors.some((e) => e.includes('ENABLE ROW LEVEL SECURITY'))).toBe(true);
  });

  it('catches tables missing explicit REVOKE ALL and missing ALTER DEFAULT PRIVILEGES', () => {
    const badSql = `
      CREATE TABLE IF NOT EXISTS public.unhardened_table (id uuid PRIMARY KEY);
      ALTER TABLE public.unhardened_table ENABLE ROW LEVEL SECURITY;
      GRANT SELECT ON TABLE public.unhardened_table TO authenticated;
    `;
    const errors = checkTablePrivilegeInvariants(badSql);
    expect(errors.some((e) => e.includes('public.unhardened_table') && e.includes('REVOKE ALL'))).toBe(true);
    expect(errors.some((e) => e.includes('ALTER DEFAULT PRIVILEGES'))).toBe(true);
  });

  it('catches SECURITY DEFINER functions missing search_path or explicit REVOKE/GRANT', () => {
    const badSql = `
      CREATE OR REPLACE FUNCTION public.unsafe_definer(p_id uuid)
      RETURNS boolean
      LANGUAGE sql
      SECURITY DEFINER
      AS $fn$
        SELECT true;
      $fn$;
    `;
    const extracted = extractFunctionsFromSql(badSql, 'bad.sql');
    const latest = new Map(extracted.map((f) => [f.name, f]));
    const errors = checkSecurityDefinerGrantInvariants(latest, badSql);
    expect(errors.some((e) => e.includes('SET search_path'))).toBe(true);
    expect(errors.some((e) => e.includes('REVOKE ALL ON FUNCTION'))).toBe(true);
    expect(errors.some((e) => e.includes('GRANT EXECUTE ON FUNCTION'))).toBe(true);
  });

  it('blocks future migrations with oversized payloads or bulk catalog INSERT imports while grandfathering historical ones', () => {
    const oversizedSql = `-- schema\n${'SELECT 1;\n'.repeat(12000)}`;
    const bulkInsertSql = Array.from(
      { length: 55 },
      (_, idx) => `INSERT INTO public.works (title_fa) VALUES ('اثر ${idx}');`
    ).join('\n');

    // Grandfathered historical migrations pass
    expect(
      checkMigrationDataImportGuardrail([
        { file: '20260320000000_historical_import.sql', sql: `${oversizedSql}\n${bulkInsertSql}` },
      ])
    ).toEqual([]);

    // Future oversized migration fails
    const sizeErrors = checkMigrationDataImportGuardrail([
      { file: '20270101000000_big_import.sql', sql: oversizedSql },
    ]);
    expect(sizeErrors.some((e) => e.includes('supabase/seeds/'))).toBe(true);

    // Future bulk catalog INSERT migration fails
    const insertErrors = checkMigrationDataImportGuardrail([
      { file: '20270101010000_bulk_works.sql', sql: bulkInsertSql },
    ]);
    expect(insertErrors.some((e) => e.includes('bulk catalog INSERT'))).toBe(true);

    // Normal future schema migration passes
    expect(
      checkMigrationDataImportGuardrail([
        {
          file: '20270101020000_add_index.sql',
          sql: 'CREATE INDEX IF NOT EXISTS idx_works_created_at ON public.works (created_at);',
        },
      ])
    ).toEqual([]);
  });

  it('passes all RPC security, signature compatibility, RLS, privilege, and index invariants across supabase/migrations', () => {
    const result = verifyMigrationInvariants();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBeGreaterThan(0);
  });
});
