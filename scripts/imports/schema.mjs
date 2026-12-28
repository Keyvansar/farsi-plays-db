/**
 * Strict Zod validation schemas and PII guards for bulk catalog import batches
 * (`scripts/imports/`), enforcing the contract in `docs/data-import-pipeline.md`.
 */

import { z } from 'zod';
import {
  canonicalizePublisher,
  normalizeFarsi,
  normalizeIsbn,
  normalizeLatinText,
  parseNamesArray,
  standardizePersianSpelling,
  toAsciiDigits,
} from './normalize.mjs';

const BATCH_ID_RE = /^[a-z0-9][a-z0-9._-]{2,80}$/i;
const FORBIDDEN_PII_KEYS = new Set(['submitter_name', 'submitter_email', 'submitted_by']);

const ALLOWED_PUBLICATION_STATUSES = [
  'published',
  'in_press',
  'unpublished',
  'staged_unpublished',
  'unproduced',
  'manuscript',
  'digital',
  'unofficial',
  'online',
];

const ALLOWED_SOURCE_LANGUAGES = [
  'fa', 'en', 'fr', 'es', 'el', 'ru', 'de', 'it', 'ar', 'no', 'pl', 'cs', 'ja',
  'la', 'da', 'hr', 'ca', 'ro', 'fi', 'nl', 'sv', 'pt', 'hy', 'is', 'hu', 'sa',
];

const ALLOWED_REF_TYPES = ['ebook', 'article', 'review', 'video', 'other'];
const ALLOWED_PERSON_ROLES = ['playwright', 'translator', 'director', 'unified'];
const ALLOWED_AGE_GROUPS = ['child', 'teen', 'young_adult', 'middle_aged', 'elderly'];

function isValidHttpUrl(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseOptionalInt(val) {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val === 'number') return Number.isInteger(val) ? val : val;
  const ascii = toAsciiDigits(String(val)).trim();
  if (ascii === '') return undefined;
  if (!/^-?\d+$/.test(ascii)) return NaN;
  return parseInt(ascii, 10);
}

const optionalHttpUrl = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => {
    if (v == null) return undefined;
    const trimmed = v.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  .refine((v) => v === undefined || isValidHttpUrl(v), {
    message: 'URL must be a valid http:// or https:// URL',
  });

const optionalPersianText = (max = 500) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v == null) return undefined;
      const cleaned = standardizePersianSpelling(v);
      return cleaned === '' ? undefined : cleaned;
    })
    .refine((v) => v === undefined || v.length <= max, {
      message: `Text exceeds max length of ${max}`,
    });

const optionalLatinText = (max = 300) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v == null) return undefined;
      const cleaned = normalizeLatinText(v);
      return cleaned === '' ? undefined : cleaned;
    })
    .refine((v) => v === undefined || v.length <= max, {
      message: `Text exceeds max length of ${max}`,
    });

const optionalPublisher = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => {
    if (v == null) return undefined;
    const cleaned = canonicalizePublisher(v);
    return cleaned === '' ? undefined : cleaned;
  })
  .refine((v) => v === undefined || v.length <= 300, {
    message: 'Publisher name exceeds max length of 300',
  });

const optionalIsbn = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => {
    if (v == null || String(v).trim() === '') return undefined;
    const norm = normalizeIsbn(v);
    return norm || '__INVALID_ISBN__';
  })
  .refine((v) => v !== '__INVALID_ISBN__', {
    message: 'ISBN must be a valid 10- or 13-character ISBN',
  });

const optionalIntInRange = (min, max, { disallowZero = false } = {}) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform(parseOptionalInt)
    .refine(
      (v) =>
        v === undefined ||
        (Number.isInteger(v) && v >= min && v <= max && (!disallowZero || v !== 0)),
      {
        message: disallowZero
          ? `Expected integer in [${min}, ${max}] (excluding 0)`
          : `Expected integer in [${min}, ${max}]`,
      }
    );

const optionalYearString = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((v) => {
    if (v == null) return undefined;
    const cleaned = toAsciiDigits(String(v)).trim();
    return cleaned === '' ? undefined : cleaned;
  })
  .refine((v) => v === undefined || v.length <= 40, {
    message: 'Year string exceeds max length of 40',
  });

const namesArray = (latin = false, { min = 0 } = {}) =>
  z
    .union([z.array(z.string()), z.string(), z.null()])
    .optional()
    .transform((v) => parseNamesArray(v ?? [], { latin }))
    .refine((arr) => arr.length >= min, {
      message: `At least ${min} name(s) required`,
    });

const externalRefSchema = z
  .object({
    url: z
      .string()
      .trim()
      .max(2000)
      .refine(isValidHttpUrl, { message: 'external_reference URL must use http:// or https://' }),
    ref_type: z.enum(ALLOWED_REF_TYPES).optional().default('other'),
    title: z
      .union([z.string(), z.null()])
      .optional()
      .transform((v) => {
        if (v == null) return undefined;
        const cleaned = normalizeFarsi(v);
        return cleaned === '' ? undefined : cleaned.slice(0, 120);
      }),
  })
  .strict();

const matchKeySchema = z
  .object({
    title_fa: z
      .string()
      .transform(standardizePersianSpelling)
      .refine((v) => v.length >= 1 && v.length <= 300, {
        message: 'match.title_fa is required (1..300 chars)',
      }),
    playwright_fa: namesArray(false, { min: 1 }),
    playwright_latin: namesArray(true),
    publisher: optionalPublisher,
    translator_fa: namesArray(false),
    isbn: optionalIsbn,
    original_title: optionalLatinText(300),
    title_en: optionalLatinText(300),
  })
  .strict();

const catalogEntrySchema = z
  .object({
    title_fa: z
      .string()
      .transform(standardizePersianSpelling)
      .refine((v) => v.length >= 2 && v.length <= 300, {
        message: 'title_fa must be 2..300 characters',
      }),
    playwright_fa: namesArray(false, { min: 1 }),
    playwright_latin: namesArray(true),
    source_language: z.enum(ALLOWED_SOURCE_LANGUAGES).optional().default('fa'),
    translated_from_language: z.enum(ALLOWED_SOURCE_LANGUAGES).optional(),
    original_title: optionalLatinText(300),
    title_en: optionalLatinText(300),
    alternative_titles: z
      .union([z.array(z.string()), z.string(), z.null()])
      .optional()
      .transform((v) => parseNamesArray(v ?? [], { latin: false })),
    written_year: optionalIntInRange(-1000, 2100, { disallowZero: true }),
    written_year_calendar: z.enum(['solar', 'gregorian', 'bce']).optional(),
    translator_fa: namesArray(false),
    translator_latin: namesArray(true),
    publisher: optionalPublisher,
    publication_status: z.enum(ALLOWED_PUBLICATION_STATUSES).optional().default('published'),
    publication_year_solar: optionalIntInRange(1250, 1450),
    publication_year_gregorian: optionalIntInRange(1400, 2200),
    isbn: optionalIsbn,
    page_count: optionalIntInRange(1, 20000),
    page_range: z
      .union([z.string(), z.null()])
      .optional()
      .transform((v) => {
        if (v == null) return undefined;
        const cleaned = toAsciiDigits(String(v)).trim();
        return cleaned === '' ? undefined : cleaned.slice(0, 40);
      }),
    position_in_book: optionalIntInRange(1, 500),
    is_in_collection: z.boolean().optional().default(false),
    collection_title: optionalPersianText(300),
    book_title_fa: optionalPersianText(300),
    book_total_page_count: optionalIntInRange(1, 20000),
    synopsis: optionalPersianText(5000),
    cast_men: optionalIntInRange(0, 500),
    cast_women: optionalIntInRange(0, 500),
    cast_nonspecific: optionalIntInRange(0, 500),
    cast_total: optionalIntInRange(0, 1000),
    duration_minutes: optionalIntInRange(1, 1440),
    cast_age_groups: z.array(z.enum(ALLOWED_AGE_GROUPS)).max(10).optional().default([]),
    tags: z.array(z.string().transform(standardizePersianSpelling)).max(30).optional().default([]),
    external_references: z.array(externalRefSchema).max(20).optional().default([]),
    source_url: optionalHttpUrl,
    is_verified: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((entry, ctx) => {
    if (!entry.translated_from_language) return;
    if (entry.source_language === 'fa') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translated_from_language'],
        message: 'translated_from_language must be omitted for Persian original works (source_language="fa")',
      });
    } else if (entry.translated_from_language === 'fa') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translated_from_language'],
        message: 'translated_from_language cannot be "fa"',
      });
    } else if (entry.translated_from_language === entry.source_language) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['translated_from_language'],
        message: `translated_from_language ("${entry.translated_from_language}") must differ from source_language ("${entry.source_language}") — leave null for direct translations`,
      });
    }
  });

const enrichmentFieldsSchema = z
  .object({
    synopsis: optionalPersianText(5000),
    cast_men: optionalIntInRange(0, 500),
    cast_women: optionalIntInRange(0, 500),
    cast_nonspecific: optionalIntInRange(0, 500),
    cast_total: optionalIntInRange(0, 1000),
    duration_minutes: optionalIntInRange(1, 1440),
    page_count: optionalIntInRange(1, 20000),
    publication_year_solar: optionalIntInRange(1250, 1450),
    isbn: optionalIsbn,
    written_year: optionalIntInRange(-1000, 2100, { disallowZero: true }),
    written_year_calendar: z.enum(['solar', 'gregorian', 'bce']).optional(),
    original_title: optionalLatinText(300),
    title_en: optionalLatinText(300),
    playwright_latin: namesArray(true),
    translator_latin: namesArray(true),
    tags: z.array(z.string().transform(standardizePersianSpelling)).max(30).optional().default([]),
    external_references: z.array(externalRefSchema).max(20).optional().default([]),
    source_url: optionalHttpUrl,
  })
  .strict();

const editionEnrichmentSchema = z
  .object({
    match: matchKeySchema,
    fields: enrichmentFieldsSchema,
    scope: z.enum(['edition', 'work']).optional().default('edition'),
  })
  .strict();

const personProfileSchema = z
  .object({
    person_name: z
      .string()
      .transform(standardizePersianSpelling)
      .refine((v) => v.length >= 2 && v.length <= 200, {
        message: 'person_name must be 2..200 characters',
      }),
    role: z.enum(ALLOWED_PERSON_ROLES),
    bio: optionalPersianText(4000),
    birth_year: optionalYearString,
    death_year: optionalYearString,
    nationality: optionalPersianText(100),
    latin_name: optionalLatinText(200),
    wikipedia_url: optionalHttpUrl,
    website_url: optionalHttpUrl,
    awards: optionalPersianText(1500),
    aliases: z
      .union([z.array(z.string()), z.string(), z.null()])
      .optional()
      .transform((v) => parseNamesArray(v ?? [], { latin: false })),
  })
  .strict();

const publisherProfileSchema = z
  .object({
    publisher_name: z
      .string()
      .transform(canonicalizePublisher)
      .refine((v) => v.length >= 2 && v.length <= 300, {
        message: 'publisher_name must be 2..300 characters',
      }),
    description: optionalPersianText(4000),
    city: optionalPersianText(120),
    founded_year: optionalYearString,
    website_url: optionalHttpUrl,
  })
  .strict();

const productionCrewItemSchema = z
  .object({
    role: z.string().transform(standardizePersianSpelling).refine((v) => v.length >= 1 && v.length <= 100),
    name: z.string().transform(standardizePersianSpelling).refine((v) => v.length >= 1 && v.length <= 150),
  })
  .strict();

const productionSchema = z
  .object({
    match: matchKeySchema,
    director_fa: namesArray(false, { min: 1 }),
    cast_fa: namesArray(false),
    crew: z.array(productionCrewItemSchema).max(50).optional().default([]),
    venue: optionalPersianText(200),
    city: optionalPersianText(120),
    year_solar: optionalIntInRange(1250, 1450),
    year_gregorian: optionalIntInRange(1850, 2200),
    theater_group: optionalPersianText(200),
    festival: optionalPersianText(200),
    source_url: optionalHttpUrl,
    notes: optionalPersianText(2000),
    is_premiere: z.boolean().optional().default(false),
    is_verified: z.boolean().optional().default(false),
  })
  .strict();

export const importBatchSchema = z
  .object({
    batch_id: z.string().trim().regex(BATCH_ID_RE, {
      message: 'batch_id must be 3..81 chars of [a-z0-9._-]',
    }),
    source_name: z.string().trim().min(2).max(200),
    source_url: optionalHttpUrl,
    generated_at: z.string().optional(),
    notes: z.string().max(2000).optional(),
    catalog_entries: z.array(catalogEntrySchema).optional().default([]),
    edition_enrichments: z.array(editionEnrichmentSchema).optional().default([]),
    person_profiles: z.array(personProfileSchema).optional().default([]),
    publisher_profiles: z.array(publisherProfileSchema).optional().default([]),
    productions: z.array(productionSchema).optional().default([]),
  })
  .strict()
  .superRefine((batch, ctx) => {
    const total =
      batch.catalog_entries.length +
      batch.edition_enrichments.length +
      batch.person_profiles.length +
      batch.publisher_profiles.length +
      batch.productions.length;
    if (total === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Import batch must contain at least one record across catalog_entries, edition_enrichments, person_profiles, publisher_profiles, or productions',
      });
    }
  });

/** Recursively detect forbidden contributor PII keys anywhere in an input object. */
export function findForbiddenPiiKeys(value, prefix = '$', out = []) {
  if (!value || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenPiiKeys(item, `${prefix}[${idx}]`, out));
    return out;
  }
  for (const [key, child] of Object.entries(value)) {
    const path = `${prefix}.${key}`;
    if (FORBIDDEN_PII_KEYS.has(key)) {
      out.push(path);
    }
    findForbiddenPiiKeys(child, path, out);
  }
  return out;
}

const JSONL_RECORD_TYPE_MAP = {
  catalog_entry: 'catalog_entries',
  catalog_entries: 'catalog_entries',
  edition_enrichment: 'edition_enrichments',
  edition_enrichments: 'edition_enrichments',
  person_profile: 'person_profiles',
  person_profiles: 'person_profiles',
  publisher_profile: 'publisher_profiles',
  publisher_profiles: 'publisher_profiles',
  production: 'productions',
  productions: 'productions',
};

/**
 * Parse and validate a JSON manifest or JSONL batch file.
 * Returns `{ ok: boolean, batch: object | null, errors: string[] }`.
 */
export function parseBatchInput(rawText, filePath = 'batch.json', cliOverrides = {}) {
  const errors = [];
  if (!rawText || !String(rawText).trim()) {
    return { ok: false, batch: null, errors: ['Input file is empty'] };
  }

  let rawBatch;
  const isJsonl = /\.jsonl$/i.test(filePath);

  if (isJsonl) {
    const grouped = {
      catalog_entries: [],
      edition_enrichments: [],
      person_profiles: [],
      publisher_profiles: [],
      productions: [],
    };
    const lines = String(rawText).split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      let rec;
      try {
        rec = JSON.parse(line);
      } catch (err) {
        errors.push(`Line ${i + 1}: invalid JSON (${err.message})`);
        continue;
      }
      if (!rec || typeof rec !== 'object' || Array.isArray(rec)) {
        errors.push(`Line ${i + 1}: expected a JSON object`);
        continue;
      }
      const piiPaths = findForbiddenPiiKeys(rec, `line[${i + 1}]`);
      if (piiPaths.length > 0) {
        errors.push(`Line ${i + 1}: forbidden contributor PII field(s): ${piiPaths.join(', ')}`);
        continue;
      }
      const typeKey = JSONL_RECORD_TYPE_MAP[rec.record_type || cliOverrides.recordType];
      if (!typeKey) {
        errors.push(`Line ${i + 1}: missing or unsupported record_type "${rec.record_type ?? ''}"`);
        continue;
      }
      const { record_type: _ignored, ...rest } = rec;
      grouped[typeKey].push(rest);
    }

    if (errors.length > 0) {
      return { ok: false, batch: null, errors };
    }

    rawBatch = {
      batch_id: cliOverrides.batchId,
      source_name: cliOverrides.sourceName,
      source_url: cliOverrides.sourceUrl,
      generated_at: new Date().toISOString(),
      ...grouped,
    };
  } else {
    try {
      rawBatch = JSON.parse(String(rawText));
    } catch (err) {
      return { ok: false, batch: null, errors: [`Invalid JSON: ${err.message}`] };
    }
    if (!rawBatch || typeof rawBatch !== 'object' || Array.isArray(rawBatch)) {
      return { ok: false, batch: null, errors: ['Expected a top-level JSON batch object'] };
    }
    if (cliOverrides.batchId) rawBatch.batch_id = cliOverrides.batchId;
    if (cliOverrides.sourceName) rawBatch.source_name = cliOverrides.sourceName;
    if (cliOverrides.sourceUrl) rawBatch.source_url = cliOverrides.sourceUrl;
  }

  const piiPaths = findForbiddenPiiKeys(rawBatch);
  if (piiPaths.length > 0) {
    return {
      ok: false,
      batch: null,
      errors: [`Forbidden contributor PII field(s) detected: ${piiPaths.join(', ')}`],
    };
  }

  const parsed = importBatchSchema.safeParse(rawBatch);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const loc = issue.path.length > 0 ? issue.path.join('.') : '$';
      errors.push(`${loc}: ${issue.message}`);
    }
    return { ok: false, batch: null, errors };
  }

  return { ok: true, batch: parsed.data, errors: [] };
}
