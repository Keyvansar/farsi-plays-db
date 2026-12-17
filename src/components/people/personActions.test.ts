import { describe, expect, it, vi } from 'vitest';
import {
  isValidHttpUrl,
  linkExistingEditionToPerson,
  renameOrMergePerson,
  sanitizeAliases,
  sanitizeSocialLinks,
  savePersonProfileUnified,
  submitPersonProfileSuggestion,
} from './personActions';

describe('personActions helpers and RPC wrappers', () => {
  it('sanitizes aliases by trimming, deduplicating normalized forms, and excluding the canonical name', () => {
    const result = sanitizeAliases(
      ['  بهرام بيضايي ', 'بهرام بیضایی', 'بهرام بیضائی', 'ب. بیضایی', 'ب. بيضايي', '', '   '],
      'بهرام بیضایی'
    );
    expect(result).toEqual(['بهرام بیضائی', 'ب. بیضایی']);
  });

  it('validates http(s) URLs and rejects javascript: or relative social links', () => {
    expect(isValidHttpUrl('https://fa.wikipedia.org/wiki/Test')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);

    const bad = sanitizeSocialLinks([{ label: 'bad', url: 'javascript:alert(1)' }]);
    expect(bad.invalidUrl).toBe('javascript:alert(1)');

    const good = sanitizeSocialLinks([
      { label: 'ایران‌تئاتر', url: 'https://theater.ir/fa/artist/1' },
      { label: 'تکراری', url: 'https://theater.ir/fa/artist/1' },
    ]);
    expect(good.invalidUrl).toBeNull();
    expect(good.links).toEqual([{ label: 'ایران‌تئاتر', url: 'https://theater.ir/fa/artist/1' }]);
  });

  it('calls upsert_person_profile_unified with sanitized aliases, awards, and social_links', async () => {
    const mockRpc = vi.fn().mockResolvedValue({ data: { success: true }, error: null });
    const fakeClient = { rpc: mockRpc } as never;

    const res = await savePersonProfileUnified(
      'بهرام بیضایی',
      {
        bio: 'نمایشنامه‌نویس و پژوهشگر',
        birth_year: '۱۳۱۷',
        death_year: null,
        nationality: 'ایران',
        latin_name: 'Bahram Beyzaie',
        wikipedia_url: 'https://fa.wikipedia.org/wiki/Bahram_Beyzaie',
        website_url: null,
        aliases: ['بهرام بيضايي', 'بهرام بیضائی', 'ب. بیضایی'],
        awards: 'جایزهٔ ویژه',
        social_links: [{ label: 'ایران‌تئاتر', url: 'https://theater.ir' }],
      },
      fakeClient
    );

    expect(res.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith(
      'upsert_person_profile_unified',
      expect.objectContaining({
        p_person_name: 'بهرام بیضایی',
        p_aliases: ['بهرام بیضائی', 'ب. بیضایی'],
        p_awards: 'جایزهٔ ویژه',
        p_social_links: [{ label: 'ایران‌تئاتر', url: 'https://theater.ir' }],
      })
    );
  });

  it('calls submit_person_profile_suggestion with sanitized payload and rejects invalid URLs before RPC', async () => {
    const mockRpc = vi.fn().mockResolvedValue({ data: { success: true }, error: null });
    const fakeClient = { rpc: mockRpc } as never;

    const invalidRes = await submitPersonProfileSuggestion(
      'اکبر رادی',
      {
        bio: null,
        birth_year: null,
        death_year: null,
        nationality: null,
        latin_name: null,
        wikipedia_url: 'ftp://invalid.example.com',
        website_url: null,
        aliases: [],
        awards: null,
        social_links: [],
      },
      '',
      fakeClient
    );
    expect(invalidRes.success).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();

    const okRes = await submitPersonProfileSuggestion(
      'اکبر رادی',
      {
        bio: 'نمایشنامه‌نویس معاصر',
        birth_year: '۱۳۱۸',
        death_year: '۱۳۸۶',
        nationality: 'ایران',
        latin_name: 'Akbar Radi',
        wikipedia_url: 'https://fa.wikipedia.org/wiki/Akbar_Radi',
        website_url: null,
        aliases: ['ا. رادی'],
        awards: null,
        social_links: [],
      },
      'بر اساس شناسنامه کتاب',
      fakeClient
    );
    expect(okRes.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith(
      'submit_person_profile_suggestion',
      expect.objectContaining({
        p_person_name: 'اکبر رادی',
        p_note: 'بر اساس شناسنامه کتاب',
      })
    );
  });

  it('calls rename_or_merge_person and link_existing_edition_to_person RPCs properly', async () => {
    const mockRpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: { success: true, target_person_name: 'بهرام بیضایی', works_updated: 3 },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { success: true, edition_id: 'ed-1', role: 'playwright' },
        error: null,
      });
    const fakeClient = { rpc: mockRpc } as never;

    const mergeRes = await renameOrMergePerson('ب. بیضایی', 'بهرام بیضایی', true, fakeClient);
    expect(mergeRes.success).toBe(true);
    expect(mergeRes.works_updated).toBe(3);
    expect(mockRpc).toHaveBeenCalledWith('rename_or_merge_person', {
      p_source_name: 'ب. بیضایی',
      p_target_name: 'بهرام بیضایی',
      p_keep_source_as_alias: true,
    });

    const linkRes = await linkExistingEditionToPerson(
      'ed-1',
      'بهرام بیضایی',
      'playwright',
      'Bahram Beyzaie',
      fakeClient
    );
    expect(linkRes.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('link_existing_edition_to_person', {
      p_edition_id: 'ed-1',
      p_person_name: 'بهرام بیضایی',
      p_role: 'playwright',
      p_person_latin: 'Bahram Beyzaie',
    });
  });
});
