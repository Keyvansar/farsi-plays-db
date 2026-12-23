import { supabase } from '../../lib/supabase';
import {
  isValidHttpUrl,
  normalizeLatinText,
  standardizePersianSpelling,
} from '../../utils/textUtils';
import { parseFlexibleDigits } from '../../utils/bilingual';

export const requireSupabase = () => {
  if (!supabase) {
    throw new Error('Supabase client is not initialized');
  }
  return supabase;
};

export const splitAndNormalizeCommaList = (str: string | null | undefined): string[] => {
  if (!str) return [];
  return str
    .split(/[,،]/)
    .map((s) => standardizePersianSpelling(s))
    .filter(Boolean);
};

export const parseNullableInt = (val: string | null | undefined): number | null => {
  if (!val) return null;
  const parsed = parseInt(parseFlexibleDigits(String(val)).trim(), 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export const isSafeHttpUrl = (url: string | null | undefined): boolean => isValidHttpUrl(url);

export const normalizeOptionalText = (val: string | null | undefined): string | null => {
  const normalized = standardizePersianSpelling(val);
  return normalized || null;
};

export const splitAndNormalizeLatinList = (str: string | null | undefined): string[] => {
  if (!str) return [];
  return str
    .split(/[,،]/)
    .map((s) => normalizeLatinText(s))
    .filter(Boolean);
};

export const normalizeOptionalLatin = (val: string | null | undefined): string | null => {
  const normalized = normalizeLatinText(val);
  return normalized || null;
};

/**
 * Shared resolution logic for original_year & original_year_calendar across
 * published, staged, unproduced, and owner-edit payloads.
 */
export function resolveOriginalYear(
  rawYearInput: string | null | undefined,
  rawCalendar: 'solar' | 'gregorian' | 'bce' | null | undefined,
  sourceLanguage: string
): { original_year: number | null; original_year_calendar: 'solar' | 'gregorian' | null } {
  const rawOriginalYear = parseNullableInt(rawYearInput);
  const resolvedOriginalYear =
    rawOriginalYear === null
      ? null
      : rawCalendar === 'bce' || rawOriginalYear < 0
        ? -Math.abs(rawOriginalYear)
        : Math.abs(rawOriginalYear);
  const resolvedOriginalCalendar: 'solar' | 'gregorian' | null =
    resolvedOriginalYear === null
      ? null
      : resolvedOriginalYear < 0
        ? 'gregorian'
        : rawCalendar === 'solar'
          ? 'solar'
          : rawCalendar === 'gregorian'
            ? 'gregorian'
            : sourceLanguage === 'fa' && resolvedOriginalYear >= 1000 && resolvedOriginalYear <= 1550
              ? 'solar'
              : 'gregorian';

  return {
    original_year: resolvedOriginalYear,
    original_year_calendar: resolvedOriginalCalendar,
  };
}
