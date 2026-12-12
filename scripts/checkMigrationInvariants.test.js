import { describe, expect, it } from 'vitest';
import {
  extractFunctionsFromSql,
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

  it('passes all RPC security, integrity, and index invariants across supabase/migrations', () => {
    const result = verifyMigrationInvariants();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBeGreaterThan(0);
  });
});
