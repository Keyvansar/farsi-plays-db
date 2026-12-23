import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  buildPayload,
  queueCompletionSuggestions,
  updateExisting,
  updateStagedPlayByOwner,
} from './submitActions';
import type { DuplicateMatch } from '../../types';

const mockInsert = vi.fn();
const mockRpc = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: mockInsert,
    })),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

describe('submitActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ data: { success: true }, error: null });
  });

  describe('buildPayload', () => {
    it('normalizes Arabic characters, splits comma lists, and preserves hyphens', () => {
      const payload = buildPayload({
        title_fa: '  مرگ \u064Aزدگرد  ',
        playwright_fa: 'بهرام ب\u064Aضا\u064A\u064A، ا\u0643بر راد\u064A',
        playwright_latin: 'Bahram Beyzaie,  Akbar Radi ',
        title_en: '  Death of Yazdgerd  ',
        source_language: 'fa',
        translator_fa: 'مترجم تستی',
        alternative_titles: ['دون-کیشوت', 'دن \u0643\u064Aشوت'].join(', '),
        tags: [' تراژد\u064A ', '\u0643لاس\u064A\u0643', ''],
        external_references: [
          { url: ' https://example.com/play ', ref_type: 'ebook' },
          { url: '', ref_type: 'other' },
        ],
      });

      expect(payload.title_fa).toBe('مرگ یزدگرد');
      expect(payload.playwright_fa).toEqual(['بهرام بیضایی', 'اکبر رادی']);
      expect(payload.playwright_latin).toEqual(['Bahram Beyzaie', 'Akbar Radi']);
      expect(payload.title_en).toBe('Death of Yazdgerd');
      // Translator is cleared for original Persian ('fa') works
      expect(payload.translator_fa).toEqual([]);
      // Hyphens inside titles must stay intact
      expect(payload.alternative_titles).toEqual(['دون-کیشوت', 'دن کیشوت']);
      expect(payload.tags).toEqual(['تراژدی', 'کلاسیک']);
      expect(payload.external_references).toEqual([
        { url: 'https://example.com/play', ref_type: 'ebook' },
      ]);
    });

    it('includes normalized translators for translated works and handles cast_unknown', () => {
      const payload = buildPayload({
        title_fa: 'هملت',
        playwright_fa: 'ویلیام شکسپیر',
        source_language: 'en',
        translator_fa: 'محمود اعتمادزاده، مسعود فرزاد',
        translator_latin: 'Mahmoud Etemadzadeh, Masoud Farzad',
        publication_status: 'unofficial',
        is_in_collection: false,
        collection_title: 'باید پاک شود',
        publication_year_solar: '1402',
        page_count: '240',
        cast_unknown: true,
        cast_total: '15',
        duration_minutes: '90',
        cast_age_groups: ['young_adult', 'elderly'],
      });

      expect(payload.translator_fa).toEqual(['محمود اعتمادزاده', 'مسعود فرزاد']);
      expect(payload.translator_latin).toEqual(['Mahmoud Etemadzadeh', 'Masoud Farzad']);
      expect(payload.publication_status).toBe('unofficial');
      expect(payload.collection_title).toBeNull();
      expect(payload.publication_year_solar).toBe(1402);
      expect(payload.page_count).toBe(240);
      expect(payload.cast_total).toBeNull();
      expect(payload.duration_minutes).toBe(90);
      expect(payload.cast_age_groups).toEqual(['young_adult', 'elderly']);

      const persianPayload = buildPayload({
        title_fa: 'مرگ یزدگرد',
        playwright_fa: 'بهرام بیضایی',
        source_language: 'fa',
        translator_fa: 'باید پاک شود',
        translator_latin: 'Should Be Cleared',
      });
      expect(persianPayload.translator_latin).toEqual([]);
    });

    it('resolves original_year_calendar (solar, gregorian, bce), Persian digits, and external link titles', () => {
      const solarPayload = buildPayload({
        title_fa: 'مرگ یزدگرد',
        playwright_fa: 'بهرام بیضایی',
        source_language: 'fa',
        original_year: '۱۳۵۸',
        original_year_calendar: 'solar',
        external_references: [
          { url: 'https://taaghche.com/book/1', ref_type: 'ebook', title: 'لینک فروش طاقچه' },
        ],
      });
      expect(solarPayload.original_year).toBe(1358);
      expect(solarPayload.original_year_calendar).toBe('solar');
      expect(solarPayload.external_references).toEqual([
        { url: 'https://taaghche.com/book/1', ref_type: 'ebook', title: 'لینک فروش طاقچه' },
      ]);

      const bcePayload = buildPayload({
        title_fa: 'ادیپ شهریار',
        playwright_fa: 'سوفوکل',
        source_language: 'el',
        translator_fa: 'شاهرخ مسکوب',
        original_year: '۴۲۹',
        original_year_calendar: 'bce',
      });
      expect(bcePayload.original_year).toBe(-429);
      expect(bcePayload.original_year_calendar).toBe('gregorian');
    });

    it('sanitizes translated_from_language for relay translations and clears invalid values', () => {
      const relayPayload = buildPayload({
        title_fa: 'باغ آلبالو',
        playwright_fa: 'آنتون چخوف',
        source_language: 'ru',
        translated_from_language: 'en',
        translator_fa: 'سیمین دانشور',
      });
      expect(relayPayload.translated_from_language).toBe('en');

      const sameLangPayload = buildPayload({
        title_fa: 'باغ آلبالو',
        playwright_fa: 'آنتون چخوف',
        source_language: 'ru',
        translated_from_language: 'ru',
        translator_fa: 'سروژ استپانیان',
      });
      expect(sameLangPayload.translated_from_language).toBeNull();

      const persianWorkPayload = buildPayload({
        title_fa: 'مرگ یزدگرد',
        playwright_fa: 'بهرام بیضایی',
        source_language: 'fa',
        translated_from_language: 'en',
      });
      expect(persianWorkPayload.translated_from_language).toBeNull();
    });

    it('auto-standardizes Persian orthography (موسسه -> مؤسسه, خانه‌ی -> خانهٔ, جستجو -> جست‌وجو) on submit', () => {
      const payload = buildPayload({
        title_fa: 'خانه‌ی برناردا آلبا',
        playwright_fa: 'فدریکو گارسیا لورکا',
        source_language: 'es',
        translator_fa: 'احمد شاملو',
        publisher: 'انتشارات خانه‌ی تاتر',
        synopsis: 'موسسه‌ی فرهنگی در جستجوی مساله‌ی تاتر و گفتگو با هیات داوران',
        tags: ['تاتر', 'گفتگو'],
        external_references: [
          { url: 'https://example.com/ref', ref_type: 'review', title: 'گفتگو درباره‌ی موسسه' },
        ],
      });

      expect(payload.title_fa).toBe('خانهٔ برناردا آلبا');
      expect(payload.publisher).toBe('انتشارات خانهٔ تئاتر');
      expect(payload.synopsis).toBe('مؤسسهٔ فرهنگی در جست‌وجوی مسئلهٔ تئاتر و گفت‌وگو با هیئت داوران');
      expect(payload.tags).toEqual(['تئاتر', 'گفت‌وگو']);
      expect(payload.external_references).toEqual([
        { url: 'https://example.com/ref', ref_type: 'review', title: 'گفت‌وگو دربارهٔ مؤسسه' },
      ]);
    });
  });

  describe('queueCompletionSuggestions', () => {
    it('queues edit suggestions only for unlocked non-empty fields including alternative_titles', async () => {
      const target: DuplicateMatch = {
        id: 'edition-1',
        title_fa: 'ادیپ شهریار',
        publisher: 'نشر قطره',
        publication_status: 'published',
        publication_year_solar: null,
        publication_year_gregorian: null,
        original_year: null,
        page_count: null,
        isbn: null,
        synopsis: null,
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: null,
        is_in_collection: false,
        collection_title: null,
        translator_fa: [],
        works: {
          id: 'work-1',
          playwright_fa: ['سوفوکل'],
          original_title: 'Oedipus Rex',
          source_language: 'el',
          alternative_titles: [],
        },
      };

      const payload = buildPayload({
        title_fa: 'ادیپ شهریار',
        playwright_fa: 'سوفوکل',
        source_language: 'el',
        translator_fa: 'شاهرخ مسکوب',
        publisher: 'نشر قطره',
        publication_status: 'published',
        alternative_titles: 'ادیپوس شهریار، اودیپ',
        page_count: '160',
      });

      await queueCompletionSuggestions(
        payload,
        target,
        {
          title_fa: true,
          publisher: true,
          publication_status: true,
        },
        { id: 'user-123' }
      );

      expect(mockInsert).toHaveBeenCalledTimes(3);

      const submittedFields = mockInsert.mock.calls.map(([arg]) => arg.field_name);
      expect(submittedFields).toEqual(['translator_fa', 'page_count', 'alternative_titles']);

      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          action_type: 'edit_suggestion',
          edition_id: 'edition-1',
          field_name: 'alternative_titles',
          submitted_by: 'user-123',
          payload: expect.objectContaining({
            new_value: 'ادیپوس شهریار، اودیپ',
          }),
        })
      );
    });
  });

  describe('atomic RPC updates', () => {
    it('routes updateExisting atomically through update_edition_direct RPC', async () => {
      const target: DuplicateMatch = {
        id: 'edition-9',
        title_fa: 'هملت',
        publisher: 'نشر نی',
        publication_status: 'published',
        publication_year_solar: 1390,
        publication_year_gregorian: null,
        original_year: 1600,
        page_count: null,
        isbn: null,
        synopsis: null,
        cast_men: 10,
        cast_women: 2,
        cast_nonspecific: 0,
        cast_total: 12,
        is_in_collection: false,
        collection_title: null,
        translator_fa: ['به آذین'],
        translator_latin: [],
        works: {
          id: 'work-9',
          playwright_fa: ['ویلیام شکسپیر'],
          original_title: 'Hamlet',
          source_language: 'en',
          alternative_titles: [],
        },
      };

      const payload = buildPayload({
        title_fa: 'هملت',
        playwright_fa: 'ویلیام شکسپیر',
        source_language: 'en',
        translator_fa: 'به آذین',
        translator_latin: 'Beh-Azin',
        publisher: 'نشر نی',
        publication_status: 'published',
        page_count: '240',
      });

      await updateExisting(payload, target);

      expect(mockRpc).toHaveBeenCalledTimes(1);
      expect(mockRpc).toHaveBeenCalledWith(
        'update_edition_direct',
        expect.objectContaining({
          p_edition_id: 'edition-9',
          p_edition_updates: expect.objectContaining({
            page_count: 240,
            translator_latin: ['Beh-Azin'],
          }),
        })
      );
    });

    it('calls update_staged_play_by_owner RPC with normalized fields', async () => {
      await updateStagedPlayByOwner('edition-staged-1', {
        title_fa: 'شن\u064Aدن',
        playwright_fa: 'امیررضا کوهستان\u064A',
        playwright_latin: 'Amir Reza Koohestani',
        source_language: 'fa',
        original_year: '۱۳۹۴',
        original_year_calendar: 'solar',
        cast_women: '۴',
        duration_minutes: '۷۵',
        tags: ['معاصر'],
      });

      expect(mockRpc).toHaveBeenCalledTimes(1);
      expect(mockRpc).toHaveBeenCalledWith(
        'update_staged_play_by_owner',
        expect.objectContaining({
          p_edition_id: 'edition-staged-1',
          p_play: expect.objectContaining({
            title_fa: 'شنیدن',
            playwright_fa: ['امیررضا کوهستانی'],
            playwright_latin: ['Amir Reza Koohestani'],
            original_year: 1394,
            original_year_calendar: 'solar',
            cast_women: 4,
            duration_minutes: 75,
            tags: ['معاصر'],
          }),
        })
      );
    });
  });
});
