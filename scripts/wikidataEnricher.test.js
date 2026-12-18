import { describe, expect, it } from 'vitest';
import {
  buildPeopleEnrichmentSql,
  buildWorksEnrichmentSql,
  extractYearFromWikidataTime,
  gregorianToSolarYear,
  isValidHumanDramaPerson,
  isValidPlayWork,
  normalizeFarsiKey,
  parseWikidataPerson,
  parseWikidataWork,
  personEntityMatchesTarget,
  sqlLiteral,
} from './wikidataEnricher.mjs';

describe('wikidataEnricher utilities', () => {
  it('normalizes Farsi keys and Arabic variants cleanly', () => {
    expect(normalizeFarsiKey('بهرام\u200cبيضايي')).toBe('بهرام بیضایی');
    expect(normalizeFarsiKey('كريم\u200cاكبری')).toBe('کریم اکبری');
    expect(normalizeFarsiKey('  آنتوان   چخوف  ')).toBe('انتوان چخوف');
  });

  it('escapes SQL literals safely and emits NULL for blanks', () => {
    expect(sqlLiteral(null)).toBe('NULL');
    expect(sqlLiteral('   ')).toBe('NULL');
    expect(sqlLiteral("L'Avare")).toBe("'L''Avare'");
  });

  it('extracts CE and BCE years from Wikidata timestamps and rejects year 0', () => {
    expect(extractYearFromWikidataTime('+1828-03-20T00:00:00Z')).toBe(1828);
    expect(extractYearFromWikidataTime('-0441-01-01T00:00:00Z')).toBe(-441);
    expect(extractYearFromWikidataTime('+0000-00-00T00:00:00Z')).toBeNull();
    expect(extractYearFromWikidataTime('invalid')).toBeNull();
  });

  it('converts Gregorian years to Solar Hijri strings with Persian digits', () => {
    expect(gregorianToSolarYear(1938)).toBe('۱۳۱۷');
    expect(gregorianToSolarYear(-496)).toBe('۴۹۶ ق.م.');
  });
});

describe('isValidHumanDramaPerson & parseWikidataPerson', () => {
  it('accepts human playwrights/translators and rejects disambiguation/non-human items', () => {
    const validHuman = {
      id: 'Q692',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P106: [{ mainsnak: { datavalue: { value: { id: 'Q214917' } } } }],
      },
    };
    const disambig = {
      id: 'Q999',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q4167410' } } } }],
      },
      sitelinks: { fawiki: { title: 'آثار' } },
    };
    const nonDramaSports = {
      id: 'Q888',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P106: [{ mainsnak: { datavalue: { value: { id: 'Q937857' } } } }],
      },
      descriptions: { en: { value: 'association football player' } },
    };

    expect(isValidHumanDramaPerson(validHuman)).toBe(true);
    expect(isValidHumanDramaPerson(disambig)).toBe(false);
    expect(isValidHumanDramaPerson(nonDramaSports)).toBe(false);

    const politicianWithFaWiki = {
      id: 'Q370773',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P106: [{ mainsnak: { datavalue: { value: { id: 'Q82955' } } } }],
      },
      sitelinks: { fawiki: { title: 'محمد حمید انصاری' } },
      descriptions: { en: { value: 'Indian politician' } },
    };
    const anthropologistWithFaWiki = {
      id: 'Q5776246',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P106: [{ mainsnak: { datavalue: { value: { id: 'Q1622272' } } } }],
      },
      sitelinks: { fawiki: { title: 'شهلا حائری' } },
      descriptions: { en: { value: 'cultural anthropologist' } },
    };
    expect(isValidHumanDramaPerson(politicianWithFaWiki)).toBe(false);
    expect(isValidHumanDramaPerson(anthropologistWithFaWiki)).toBe(false);
  });

  it('requires both first and last token for multi-word names in personEntityMatchesTarget', () => {
    const politician = {
      labels: { fa: { value: 'محمد حمید انصاری' }, en: { value: 'Mohammad Hamid Ansari' } },
    };
    const beyzaie = {
      labels: { fa: { value: 'بهرام بیضایی' }, en: { value: 'Bahram Beyzaie' } },
    };
    const euripides = {
      labels: { fa: { value: 'اوریپید' }, en: { value: 'Euripides' } },
    };

    expect(personEntityMatchesTarget(politician, 'محمد حامد', null)).toBe(false);
    expect(personEntityMatchesTarget(beyzaie, 'بهرام بیضایی', null)).toBe(true);
    expect(personEntityMatchesTarget(euripides, 'اوریپید', 'Euripides')).toBe(true);
    // Reject substring-only overlap (e.g. 'علی' inside 'علیرضا' or 'ann' inside 'hannah')
    const subStringTrap = {
      labels: { fa: { value: 'علیرضا رضایی' }, en: { value: 'Hannah Smith' } },
    };
    expect(personEntityMatchesTarget(subStringTrap, 'علی رضا', 'Ann Smith')).toBe(false);
  });

  it('parses Iranian person with Solar Hijri years, Persian bio, and fawiki URL', () => {
    const beyzaieEntity = {
      id: 'Q803661',
      labels: { en: { value: 'Bahram Beyzaie' } },
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P27: [{ mainsnak: { datavalue: { value: { id: 'Q794' } } } }],
        P569: [{ mainsnak: { datavalue: { value: { time: '+1938-12-26T00:00:00Z' } } } }],
        P856: [{ mainsnak: { datavalue: { value: 'javascript:alert(1)' } } }],
      },
      sitelinks: {
        fawiki: { title: 'بهرام بیضایی' },
        enwiki: { title: 'Bahram Beyzai' },
      },
    };

    const parsed = parseWikidataPerson(beyzaieEntity, {
      personName: 'بهرام بیضایی',
      role: 'playwright',
      countryLabelsFa: { Q794: 'ایران' },
      faSummary: {
        extract:
          'بهرام بیضایی نمایشنامه‌نویس و کارگردان ایرانی است. او آثار مهمی در تئاتر و سینما خلق کرده است.',
      },
    });

    expect(parsed.latin_name).toBe('Bahram Beyzaie');
    expect(parsed.birth_year).toBe('۱۳۱۷');
    expect(parsed.death_year).toBeNull();
    expect(parsed.nationality).toBe('ایران');
    expect(parsed.wikipedia_url).toBe(
      'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D8%B1%D8%A7%D9%85_%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C'
    );
    expect(parsed.website_url).toBeNull();
    expect(parsed.bio).toContain('نمایشنامه‌نویس');
  });

  it('parses non-Iranian person with Gregorian years and enwiki fallback', () => {
    const sophocles = {
      id: 'Q7235',
      labels: { en: { value: 'Sophocles' } },
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q5' } } } }],
        P27: [{ mainsnak: { datavalue: { value: { id: 'Q844930' } } } }],
        P569: [{ mainsnak: { datavalue: { value: { time: '-0496-01-01T00:00:00Z' } } } }],
        P570: [{ mainsnak: { datavalue: { value: { time: '-0406-01-01T00:00:00Z' } } } }],
        P856: [{ mainsnak: { datavalue: { value: 'https://example.org/sophocles' } } }],
      },
      sitelinks: {
        enwiki: { title: 'Sophocles' },
      },
    };

    const parsed = parseWikidataPerson(sophocles, {
      personName: 'سوفوکل',
      role: 'playwright',
      countryLabelsFa: { Q844930: 'آتن باستان' },
    });

    expect(parsed.birth_year).toBe('۴۹۶ ق.م.');
    expect(parsed.death_year).toBe('۴۰۶ ق.م.');
    expect(parsed.nationality).toBe('آتن باستان');
    expect(parsed.wikipedia_url).toBe('https://en.wikipedia.org/wiki/Sophocles');
    expect(parsed.website_url).toBe('https://example.org/sophocles');
  });
});

describe('isValidPlayWork & parseWikidataWork', () => {
  it('validates dramatic works and verifies author surname matches', () => {
    const antigone = {
      id: 'Q231929',
      labels: { en: { value: 'Antigone' }, el: { value: 'Ἀντιγόνη' } },
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q80930' } } } }],
        P50: [{ mainsnak: { datavalue: { value: { id: 'Q7235' } } } }],
        P571: [{ mainsnak: { datavalue: { value: { time: '-0441-01-01T00:00:00Z' } } } }],
      },
      sitelinks: {
        fawiki: { title: 'آنتیگونه (سوفوکل)' },
        enwiki: { title: 'Antigone (Sophocles play)' },
      },
    };

    const filmOnly = {
      id: 'Q100',
      claims: {
        P31: [{ mainsnak: { datavalue: { value: { id: 'Q11424' } } } }],
      },
      descriptions: { en: { value: '1992 drama film' } },
    };

    const checkGood = isValidPlayWork(antigone, {
      playwrightLatin: ['Sophocles'],
      playwrightFa: ['سوفوکل'],
      authorLabels: [{ en: 'Sophocles', fa: 'سوفوکل' }],
    });
    expect(checkGood).toEqual({ valid: true, author_verified: true });

    const checkWrongAuthor = isValidPlayWork(antigone, {
      playwrightLatin: ['Jean Anouilh'],
      playwrightFa: ['ژان آنوی'],
      authorLabels: [{ en: 'Sophocles', fa: 'سوفوکل' }],
    });
    expect(checkWrongAuthor).toEqual({ valid: true, author_verified: false });

    // Reject multi-word surname-only collision when first initial differs
    const checkSameSurnameOnly = isValidPlayWork(
      {
        id: 'Q999',
        claims: { P31: [{ mainsnak: { datavalue: { value: { id: 'Q25379' } } } }] },
      },
      {
        playwrightLatin: ['John Smith'],
        playwrightFa: ['جان اسمیت'],
        authorLabels: [{ en: 'Arthur Smith', fa: 'آرتور اسمیت' }],
      }
    );
    expect(checkSameSurnameOnly).toEqual({ valid: true, author_verified: false });

    expect(isValidPlayWork(filmOnly)).toEqual({ valid: false, author_verified: false });

    const parsedWork = parseWikidataWork(antigone, {
      work: { source_language: 'el' },
      authorVerified: true,
    });
    expect(parsedWork.original_title).toBe('Ἀντιγόνη');
    expect(parsedWork.title_en).toBe('Antigone');
    expect(parsedWork.written_year).toBe(-441);
    expect(parsedWork.written_year_calendar).toBe('gregorian');
    expect(parsedWork.wikipedia_url_fa).toContain('fa.wikipedia.org/wiki/');
  });
});

describe('SQL generators', () => {
  it('emits idempotent fill-empty-only SQL for person_profiles', () => {
    const { sql, statementCount } = buildPeopleEnrichmentSql([
      {
        approved: true,
        person_name: "یوجین او'نیل",
        role: 'playwright',
        enrichment: {
          wikidata_id: 'Q93157',
          latin_name: "Eugene O'Neill",
          birth_year: '1888',
          death_year: '1953',
          nationality: 'ایالات متحده آمریکا',
          wikipedia_url: 'https://fa.wikipedia.org/wiki/test',
          website_url: null,
          bio: 'نمایشنامه‌نویس آمریکایی.',
        },
      },
      {
        approved: true,
        person_name: 'حمید سمندریان',
        role: 'director',
        enrichment: { bio: 'کارگردان تئاتر ایرانی.' },
      },
      {
        approved: false,
        person_name: 'Skipped Person',
        role: 'playwright',
        enrichment: { bio: 'Should not appear' },
      },
    ]);

    expect(statementCount).toBe(2);
    expect(sql).toContain("public.normalize_farsi_text('یوجین او''نیل')");
    expect(sql).toContain("'Eugene O''Neill'");
    expect(sql).toContain("'director'");
    expect(sql).toContain('ON CONFLICT (person_name_norm, role) DO UPDATE SET');
    expect(sql).toContain("bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio)");
    expect(sql).not.toContain('Skipped Person');
  });

  it('emits idempotent fill-empty-only SQL for works and external_references', () => {
    const workId = '11111111-1111-4111-8111-111111111111';
    const edId = '22222222-2222-4222-8222-222222222222';
    const { sql, statementCount } = buildWorksEnrichmentSql([
      {
        approved: true,
        work_id: workId,
        edition_ids: [edId],
        title_fa: 'خسیس',
        enrichment: {
          wikidata_id: 'Q631643',
          original_title: "L'Avare",
          title_en: 'The Miser',
          written_year: 1668,
          written_year_calendar: 'gregorian',
          wikipedia_url_fa: 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B3%DB%8C%D8%B3',
        },
      },
    ]);

    expect(statementCount).toBe(2);
    expect(sql).toContain('UPDATE public.works');
    expect(sql).toContain("original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'L''Avare' ELSE original_title END");
    expect(sql).toContain('written_year = COALESCE(written_year, 1668)');
    expect(sql).toContain('INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)');
    expect(sql).toContain("'article'");
    expect(sql).toContain('AND NOT EXISTS (SELECT 1 FROM public.external_references');
  });
});
