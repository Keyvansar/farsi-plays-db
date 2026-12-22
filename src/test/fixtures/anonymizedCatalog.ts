/**
 * Anonymized, synthetic catalog fixtures mirroring core database table shapes
 * (`works`, `farsi_editions`, `person_profiles`, `external_references`).
 * Safe for public repositories and deterministic unit/integration tests.
 */

export interface AnonymizedWorkRow {
  id: string;
  original_title: string | null;
  title_en: string | null;
  source_language: string;
  playwright_fa: string[];
  playwright_latin: string[];
  alternative_titles: string[];
  written_year: number | null;
  written_year_calendar: 'solar' | 'gregorian' | 'bce';
}

export interface AnonymizedEditionRow {
  id: string;
  work_id: string;
  title_fa: string;
  translator_fa: string[];
  translator_latin: string[];
  publication_status: 'published' | 'staged_unpublished' | 'unproduced_unpublished';
  publisher: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  publication_year_solar: number | null;
  publication_year_gregorian: number | null;
  original_year: number | null;
  original_year_calendar: 'solar' | 'gregorian' | 'bce';
  isbn: string | null;
  page_count: number | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  synopsis: string;
  is_verified: boolean;
  flag_count: number;
  submitter_name: string;
  submitter_email: string;
  submitted_by: string;
}

export interface AnonymizedPersonProfileRow {
  id: string;
  person_name: string;
  person_name_norm: string;
  role: 'playwright' | 'translator' | 'director';
  bio: string;
  birth_year: number | null;
  death_year: number | null;
  nationality: string | null;
  latin_name: string | null;
  wikipedia_url: string | null;
  website_url: string | null;
  aliases: string[];
}

export interface AnonymizedExternalReferenceRow {
  id: string;
  farsi_edition_id: string;
  url: string;
  ref_type: 'ebook' | 'catalog' | 'review' | 'other';
  title: string;
  is_stale: boolean;
}

export const ANONYMIZED_WORKS: readonly AnonymizedWorkRow[] = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    original_title: null,
    title_en: 'Sample Courtyard Play',
    source_language: 'fa',
    playwright_fa: ['نویسندهٔ نمونه یک'],
    playwright_latin: ['Sample Playwright One'],
    alternative_titles: ['نمایشنامهٔ نمونه'],
    written_year: 1385,
    written_year_calendar: 'solar',
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    original_title: 'The Winter Station',
    title_en: 'The Winter Station',
    source_language: 'en',
    playwright_fa: ['نویسندهٔ نمونه دو'],
    playwright_latin: ['Sample Playwright Two'],
    alternative_titles: [],
    written_year: 1998,
    written_year_calendar: 'gregorian',
  },
];

export const ANONYMIZED_EDITIONS: readonly AnonymizedEditionRow[] = [
  {
    id: '00000000-0000-4000-8000-000000000201',
    work_id: '00000000-0000-4000-8000-000000000101',
    title_fa: 'حیاط نمونه',
    translator_fa: [],
    translator_latin: [],
    publication_status: 'published',
    publisher: 'نشر نمونه',
    is_in_collection: false,
    collection_title: null,
    publication_year_solar: 1390,
    publication_year_gregorian: null,
    original_year: 1385,
    original_year_calendar: 'solar',
    isbn: '978-0-00-000001-0',
    page_count: 72,
    cast_men: 2,
    cast_women: 2,
    cast_nonspecific: 0,
    cast_total: 4,
    duration_minutes: 65,
    synopsis: 'خلاصهٔ نمایشیِ ساختگی برای آزمایش جست‌وجو و نمایش کارت اثر.',
    is_verified: true,
    flag_count: 0,
    submitter_name: 'کاربر آزمایشی یک',
    submitter_email: 'contributor1@example.com',
    submitted_by: '00000000-0000-4000-8000-000000000901',
  },
  {
    id: '00000000-0000-4000-8000-000000000202',
    work_id: '00000000-0000-4000-8000-000000000102',
    title_fa: 'ایستگاه زمستانی',
    translator_fa: ['مترجم نمونه'],
    translator_latin: ['Sample Translator'],
    publication_status: 'published',
    publisher: 'انتشارات آزمایشی',
    is_in_collection: true,
    collection_title: 'مجموعه نمایشنامه‌های نمونه',
    publication_year_solar: 1396,
    publication_year_gregorian: null,
    original_year: 1998,
    original_year_calendar: 'gregorian',
    isbn: '978-0-00-000002-7',
    page_count: 96,
    cast_men: 1,
    cast_women: 1,
    cast_nonspecific: 1,
    cast_total: 3,
    duration_minutes: 80,
    synopsis: 'خلاصهٔ ساختگی دوم برای بررسی آثار ترجمه‌شده در تست‌های خودکار.',
    is_verified: true,
    flag_count: 0,
    submitter_name: 'کاربر آزمایشی دو',
    submitter_email: 'contributor2@example.com',
    submitted_by: '00000000-0000-4000-8000-000000000902',
  },
];

export const ANONYMIZED_PERSON_PROFILES: readonly AnonymizedPersonProfileRow[] = [
  {
    id: '00000000-0000-4000-8000-000000000301',
    person_name: 'نویسندهٔ نمونه یک',
    person_name_norm: 'نویسنده نمونه یک',
    role: 'playwright',
    bio: 'زندگی‌نامهٔ کوتاه ساختگی برای آزمایش پروفایل پدیدآورنده.',
    birth_year: 1345,
    death_year: null,
    nationality: 'ایرانی',
    latin_name: 'Sample Playwright One',
    wikipedia_url: null,
    website_url: 'https://example.com/people/sample-playwright-one',
    aliases: ['نویسنده نمونه ۱'],
  },
];

export const ANONYMIZED_EXTERNAL_REFERENCES: readonly AnonymizedExternalReferenceRow[] = [
  {
    id: '00000000-0000-4000-8000-000000000401',
    farsi_edition_id: '00000000-0000-4000-8000-000000000201',
    url: 'https://example.com/catalog/sample-courtyard-play',
    ref_type: 'catalog',
    title: 'صفحهٔ معرفی نسخهٔ نمونه',
    is_stale: false,
  },
];
