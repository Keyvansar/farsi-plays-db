import { supabase } from '../../lib/supabase';
import { extractErrorMessage } from '../../utils/formErrorUtils';

export const requireSupabase = () => {
  if (!supabase) {
    throw new Error('اتصال به پایگاه داده برقرار نیست.');
  }
  return supabase;
};

/**
 * Detects whether an error is caused by the account-hub SQL migration
 * not yet being pushed to the connected remote Supabase database.
 */
export function isAccountMigrationMissingError(err: unknown): boolean {
  const msg = extractErrorMessage(err, '').toLowerCase();
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  return (
    code === 'PGRST202' ||
    code === '42P01' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}
