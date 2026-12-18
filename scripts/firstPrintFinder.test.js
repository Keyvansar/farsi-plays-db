import { describe, expect, it } from 'vitest';
import {
  buildFirstPrintSql,
  evaluateFirstPrintCandidate,
  extractFirstPrintFromText,
  extractSolarYears,
  normalizeIsbn,
  normalizePersianText,
  parseKetabBookDetail,
  parseKetabSearchResults,
  parseNlaiFullView,
  parseNlaiSearchResults,
  toAsciiDigits,
} from './firstPrintFinder.mjs';

describe('firstPrintFinder helpers', () => {
  it('converts Persian and Arabic digits and normalizes ISBNs', () => {
    expect(toAsciiDigits('۱۳۹۵ / ١٤٠٢')).toBe('1395 / 1402');
    expect(normalizeIsbn('۹۷۸-۹۶۴-۳۶۲-۸۳۵-۲')).toBe('9789643628352');
    expect(normalizeIsbn('12345')).toBe('');
    expect(normalizePersianText('انتشارات نیلوفر — نمایشنامهٔ «هملت»')).toBe('نیلوفر هملت');
  });

  it('extracts plausible solar years only', () => {
    expect(extractSolarYears('چاپ پنجم: ۱۴۰۲، چاپ اول: ۱۳۸۴، شماره ۱۲۳')).toEqual([1402, 1384]);
    expect(extractSolarYears('ISBN 978-964-1999-00-0')).toEqual([]);
  });

  it('prioritizes explicit first-print year over reprint year', () => {
    const res = extractFirstPrintFromText({
      pubInfo: 'تهران: نشر نی، ۱۴۰۲.',
      notes: 'چاپ پنجم: ۱۴۰۲.\nچاپ اول: ۱۳۸۶.',
    });
    expect(res.first_print_year).toBe(1386);
    expect(res.is_first_print).toBe(true);
    expect(res.print_number).toBe(1);
    expect(res.later_years).toContain(1402);
  });

  it('never treats a reprint-only record as first print', () => {
    const res = extractFirstPrintFromText({
      pubInfo: 'تهران: قطره، ۱۴۰۱.',
      printCount: 'چاپ چهارم',
      printDate: '۱۴۰۱',
    });
    expect(res.first_print_year).toBeNull();
    expect(res.is_first_print).toBe(false);
    expect(res.print_number).toBe(4);
    expect(res.later_years).toContain(1401);
  });

  it('parses NLAI search results and FULL_VIEW HTML accurately', () => {
    const searchHtml = `
      <a href="/opac-prod/search/briefListSearch.do?command=FULL_VIEW&id=1528221&pageStatus=0">هملت</a>
      <a href="/opac-prod/search/briefListSearch.do?command=FULL_VIEW&amp;id=2595979">مکبث</a>
    `;
    const hits = parseNlaiSearchResults(searchHtml);
    expect(hits).toHaveLength(2);
    expect(hits[0].id).toBe('1528221');

    const fullHtml = `
      <table>
        <tr><th>عنوان و نام پدیدآور</th><td>مرگ یزدگرد / بهرام بیضایی</td></tr>
        <tr><th>مشخصات نشر</th><td>تهران: روشنگران و مطالعات زنان، ۱۳۹۹.</td></tr>
        <tr><th>شابک</th><td>۹۷۸-۹۶۴-۶۷۵۱-۱۰-۷</td></tr>
        <tr><th>یادداشت</th><td>چاپ اول: ۱۳۵۸.</td></tr>
      </table>
    `;
    const parsed = parseNlaiFullView(fullHtml, hits[0].url);
    expect(parsed.first_print_year).toBe(1358);
    expect(parsed.is_first_print).toBe(true);
    expect(parsed.isbn).toBe('9789646751107');
  });

  it('parses ketab.ir search results and book details accurately', () => {
    const searchHtml = `<a href="https://db.ketab.ir/bookview.aspx?bookid=987654">مرگ یزدگرد</a>`;
    expect(parseKetabSearchResults(searchHtml)).toEqual([
      { url: 'https://db.ketab.ir/bookview.aspx?bookid=987654' },
    ]);

    const detailHtml = `
      <table>
        <tr><td>عنوان</td><td>باغ آلبالو</td></tr>
        <tr><td>پدیدآور</td><td>آنتون چخوف</td></tr>
        <tr><td>ناشر</td><td>ماهی</td></tr>
        <tr><td>شابک</td><td>978-964-209-123-4</td></tr>
        <tr><td>نوبت چاپ</td><td>۱</td></tr>
        <tr><td>تاریخ انتشار</td><td>۱۳۹۰/۰۶/۱۲</td></tr>
      </table>
    `;
    const parsed = parseKetabBookDetail(detailHtml, 'https://db.ketab.ir/bookview.aspx?bookid=1');
    expect(parsed.first_print_year).toBe(1390);
    expect(parsed.is_first_print).toBe(true);
    expect(parsed.isbn).toBe('9789642091234');
  });

  it('evaluates candidates conservatively and catches conflicts', () => {
    const target = {
      edition_id: '11111111-1111-1111-1111-111111111111',
      book_id: '22222222-2222-2222-2222-222222222222',
      title_fa: 'مرگ یزدگرد',
      publisher: 'روشنگران',
      isbn: '9789646751107',
      publication_year_solar: 1399,
      playwright_fa: ['بهرام بیضایی'],
    };

    const earlier = evaluateFirstPrintCandidate(target, [
      {
        source: 'nlai',
        isbn: '9789646751107',
        title: 'مرگ یزدگرد',
        is_first_print: true,
        first_print_year: 1358,
      },
    ]);
    expect(earlier.status).toBe('earlier_first_print');
    expect(earlier.approved).toBe(true);
    expect(earlier.proposed_year_solar).toBe(1358);

    const conflict = evaluateFirstPrintCandidate(target, [
      { source: 'nlai', isbn: '9789646751107', is_first_print: true, first_print_year: 1358 },
      { source: 'ketab', isbn: '9789646751107', is_first_print: true, first_print_year: 1371 },
    ]);
    expect(conflict.status).toBe('needs_review');
    expect(conflict.approved).toBe(false);

    const laterThanDb = evaluateFirstPrintCandidate(
      { ...target, publication_year_solar: 1358 },
      [{ source: 'ketab', isbn: '9789646751107', is_first_print: true, first_print_year: 1399 }]
    );
    expect(laterThanDb.status).toBe('needs_review');
    expect(laterThanDb.approved).toBe(false);
  });

  it('builds guarded transactional SQL with optional fill-only filter', () => {
    const items = [
      {
        edition_id: '11111111-1111-1111-1111-111111111111',
        book_id: '22222222-2222-2222-2222-222222222222',
        title_fa: 'مرگ یزدگرد',
        status: 'earlier_first_print',
        confidence: 'exact_isbn',
        approved: true,
        current_year_solar: 1399,
        proposed_year_solar: 1358,
      },
      {
        edition_id: '33333333-3333-3333-3333-333333333333',
        book_id: null,
        title_fa: 'هملت',
        status: 'fill_missing',
        confidence: 'title_author_publisher',
        approved: true,
        current_year_solar: null,
        proposed_year_solar: 1384,
      },
    ];

    const full = buildFirstPrintSql(items);
    expect(full.editionsUpdated).toBe(2);
    expect(full.booksUpdated).toBe(1);
    expect(full.sql).toContain('BEGIN;');
    expect(full.sql).toContain('AND publication_year_solar = 1399;');
    expect(full.sql).toContain('AND publication_year_solar IS NULL;');
    expect(full.sql).toContain('COMMIT;');

    const fillOnly = buildFirstPrintSql(items, { fillOnly: true });
    expect(fillOnly.editionsUpdated).toBe(1);
    expect(fillOnly.sql).not.toContain('1358');
  });
});
