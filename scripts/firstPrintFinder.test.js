import { describe, expect, it } from 'vitest';
import {
  buildFirstPrintSql,
  buildGisoomAjaxBody,
  buildManualSearchUrls,
  evaluateFirstPrintCandidate,
  extractFirstPrintFromText,
  extractSolarYears,
  normalizeIsbn,
  normalizePersianText,
  parseGisoomAjaxSearchResponse,
  parseGisoomBookDetail,
  parseGisoomSearchResults,
  parseKetabAdvancedSearchCards,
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

  it('extracts plausible solar years including compact YYYYMMDD dates', () => {
    expect(extractSolarYears('چاپ پنجم: ۱۴۰۲، چاپ اول: ۱۳۸۴، شماره ۱۲۳')).toEqual([1402, 1384]);
    expect(extractSolarYears('تاریخ نشر 13620101')).toEqual([1362]);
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

  it('parses live ketab.ir advanced-search cards and book detail pages', () => {
    const cardHtml = `
      <div class="card-body">
        <a href="/book/dfb429c8-5940-443b-abca-4c898ae73716"><h4>&#x628;&#x627;&#x63A; &#x622;&#x644;&#x628;&#x627;&#x644;&#x648;</h4></a>
        <p>پدیدآور: نویسنده: چخوف ، آنتون - مترجم: تورانی ، بهروز</p>
        <p>ناشر: فاریاب</p>
        <p>چاپ 1 سال 1363 91 صفحه</p>
      </div></div>
      <div class="card-body">
        <a href="/book/cc25ed84-41be-4689-8c9b-4aadf181cdce"><h4>مرگ یزدگرد مجلس شاه‌کشی</h4></a>
        <p>پدیدآور: نویسنده: بیضایی ، بهرام</p>
        <p>ناشر: روشنگران و مطالعات زنان</p>
        <p>چاپ 2 سال 1373 72 صفحه</p>
      </div></div>
    `;
    const cards = parseKetabAdvancedSearchCards(cardHtml);
    expect(cards).toHaveLength(2);
    expect(cards[0].title).toBe('باغ آلبالو');
    expect(cards[0].publisher).toBe('فاریاب');
    expect(cards[0].is_first_print).toBe(true);
    expect(cards[0].first_print_year).toBe(1363);
    expect(cards[1].is_first_print).toBe(false);
    expect(cards[1].print_number).toBe(2);
    expect(cards[1].later_years).toEqual([1373]);

    const searchHtml = `<a href="/book/dfb429c8-5940-443b-abca-4c898ae73716">باغ آلبالو</a>`;
    expect(parseKetabSearchResults(searchHtml)).toEqual([
      { url: 'https://ketab.ir/book/dfb429c8-5940-443b-abca-4c898ae73716' },
    ]);

    const detailHtml = `
      <div><h1>آراء و نظریه‌ها</h1>
      <span>تاریخ نشر</span><span>13620101</span>
      <span>ناشر</span><span>مرکز نشر دانشگاهی</span>
      <span>مشخصات جلد</span><span>146 صفحه - ترجمه - چاپ 1</span></div>
    `;
    const parsed = parseKetabBookDetail(detailHtml, 'https://ketab.ir/book/121a2717-8154-49be-b747-bcc9bdbfff02');
    expect(parsed.first_print_year).toBe(1362);
    expect(parsed.is_first_print).toBe(true);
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

    // Confidence tier: exact publisher+author hit beats another publisher's edition
    const tiered = evaluateFirstPrintCandidate(
      { title_fa: 'باغ آلبالو', publisher: 'فاریاب', playwright_fa: ['آنتون چخوف'], publication_year_solar: 1390 },
      [
        { source: 'ketab', title: 'باغ آلبالو', author: 'چخوف، آنتون', publisher: 'فاریاب', is_first_print: true, first_print_year: 1363 },
        { source: 'ketab', title: 'باغ آلبالو', author: 'چخوف، آنتون', publisher: 'ناشر دیگر', is_first_print: true, first_print_year: 1402 },
      ]
    );
    expect(tiered.status).toBe('earlier_first_print');
    expect(tiered.approved).toBe(true);
    expect(tiered.proposed_year_solar).toBe(1363);

    // Different publisher only: flag needs_review instead of auto-approving
    const wrongPub = evaluateFirstPrintCandidate(
      { title_fa: 'هملت', publisher: 'هرمس', playwright_fa: ['ویلیام شکسپیر'], publication_year_solar: null },
      [{ source: 'ketab', title: 'هملت', author: 'شکسپیر، ویلیام', publisher: 'دات', is_first_print: true, first_print_year: 1384 }]
    );
    expect(wrongPub.status).toBe('needs_review');
    expect(wrongPub.approved).toBe(false);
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

  it('matches anthology plays via parent collection book_title_fa while enforcing publisher guard', () => {
    const playInCollection = {
      edition_id: '44444444-4444-4444-4444-444444444444',
      book_id: '55555555-5555-5555-5555-555555555555',
      title_fa: 'دون پرلیم‌پلین و عشق او به بلیسا در باغش',
      book_title_fa: 'مجموعه نمایشنامه‌های لورکا',
      book_is_collection: true,
      publisher: 'نشر نوروز هنر',
      playwright_fa: ['فدریکو گارسیا لورکا'],
      publication_year_solar: 1396,
    };

    const hit = evaluateFirstPrintCandidate(playInCollection, [
      {
        source: 'ketab',
        title: 'مجموعه نمایشنامه‌های لورکا',
        author: 'گارسیالورکا، فدریکو',
        publisher: 'موسسه فرهنگی هنری نوروز هنر',
        is_first_print: true,
        first_print_year: 1382,
        print_number: 1,
        note: 'ketab_card_print_1',
      },
    ]);
    expect(hit.status).toBe('earlier_first_print');
    expect(hit.approved).toBe(true);
    expect(hit.proposed_year_solar).toBe(1382);
    expect(hit.matched_via).toBe('book_title');

    const wrongPub = evaluateFirstPrintCandidate(playInCollection, [
      {
        source: 'ketab',
        title: 'مجموعه نمایشنامه‌های لورکا',
        author: 'گارسیالورکا، فدریکو',
        publisher: 'نشر دیگر',
        is_first_print: true,
        first_print_year: 1378,
        print_number: 1,
        note: 'ketab_card_print_1',
      },
    ]);
    expect(wrongPub.status).toBe('needs_review');
    expect(wrongPub.approved).toBe(false);
  });

  it('parses Gisoom search results and detail pages (table, JSON-LD, and reprint-only safety)', () => {
    const searchHtml = `
      <a href="/book/1123456/کتاب-پزشک-نازنین">پزشک نازنین</a>
      <a href="https://www.gisoom.com/book/1123456/duplicate-slug">تکراری</a>
      <a href="/book/7654321/کتاب-ادیپ">ادیپ</a>
    `;
    const urls = buildManualSearchUrls({ title_fa: 'پزشک نازنین', isbn: '' });
    expect(urls.gisoom_search_url).toContain('https://www.gisoom.com/search/book/?q=');

    const hits = parseGisoomSearchResults(searchHtml);
    expect(hits).toHaveLength(2);
    expect(hits[0].id).toBe('1123456');
    expect(hits[0].url).toContain('https://www.gisoom.com/book/1123456/');

    const tableDetailHtml = `
      <table>
        <tr><th>عنوان</th><td>پزشک نازنین</td></tr>
        <tr><th>نویسنده</th><td>نیل سایمون</td></tr>
        <tr><th>ناشر</th><td>نشر نی</td></tr>
        <tr><th>شابک</th><td>۹۷۸-۹۶۴-۱۸۵-۰۴۴-۱</td></tr>
        <tr><th>نوبت چاپ</th><td>چاپ اول</td></tr>
        <tr><th>سال نشر</th><td>۱۳۸۷</td></tr>
      </table>
    `;
    const parsedTable = parseGisoomBookDetail(tableDetailHtml, hits[0].url);
    expect(parsedTable.source).toBe('gisoom');
    expect(parsedTable.first_print_year).toBe(1387);
    expect(parsedTable.is_first_print).toBe(true);
    expect(parsedTable.isbn).toBe('9789641850441');

    const jsonLdReprintHtml = `
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "Book",
          "name": "مرگ یزدگرد",
          "author": [{ "@type": "Person", "name": "بهرام بیضایی" }],
          "publisher": { "@type": "Organization", "name": "روشنگران" },
          "isbn": "978-964-6751-10-7",
          "bookEdition": "چاپ ششم",
          "datePublished": "1399"
        }
      </script>
    `;
    const parsedReprint = parseGisoomBookDetail(jsonLdReprintHtml, hits[1].url);
    expect(parsedReprint.is_first_print).toBe(false);
    expect(parsedReprint.first_print_year).toBeNull();
    expect(parsedReprint.print_number).toBe(6);
    expect(parsedReprint.later_years).toContain(1399);
  });

  it('builds Gisoom AJAX payloads and parses .searchresult JSON, raw JSON, and HTML fallbacks', () => {
    const body = buildGisoomAjaxBody({
      query: 'روسپی بزرگوار',
      searchType: 'name',
      page: 0,
      act: 'seturl',
    });
    const parsedParams = new URLSearchParams(body);
    expect(parsedParams.get('data[act]')).toBe('seturl');
    expect(parsedParams.get('data[url]')).toBeNull();
    expect(parsedParams.get('data[param][recent][id]')).toBe('recent');
    expect(parsedParams.get('data[param][recent][val]')).toBe('0');
    expect(parsedParams.get('data[param][0][id]')).toBe('name');
    expect(parsedParams.get('data[param][0][val]')).toBe('روسپی بزرگوار');
    expect(parsedParams.get('data[param][0][tozih]')).toBe('نام کتاب-روسپی بزرگوار');

    const ajaxHtml = `
      <span class="url">/search/book/?q=روسپی</span>
      <div class="searchresult hide">
        [
          {"gid":1001,"name":"روسپی بزرگوار","urlname":"روسپی-بزرگوار","nasher":"فرخی","author":"ژان پل سارتر","nobat":1,"sal":1357},
          {"gid":1002,"name":"روسپی بزرگوار","urlname":"روسپی-بزرگوار-2","nasher":"قطره","author":"ژان پل سارتر","nobat":"۴","sal":"۱۳۹۸"},
          {"gid":1003,"name":"چاپ نامعتبر","urlname":"invalid-year","nasher":"فرخی","author":"","nobat":1,"sal":0}
        ]
      </div>
    `;
    const fromDiv = parseGisoomAjaxSearchResponse(ajaxHtml);
    expect(fromDiv).toHaveLength(3);
    expect(fromDiv[0].source).toBe('gisoom');
    expect(fromDiv[0].is_first_print).toBe(true);
    expect(fromDiv[0].first_print_year).toBe(1357);
    expect(fromDiv[0].publisher).toBe('فرخی');
    expect(fromDiv[0].url).toContain('/book/1001/');

    expect(fromDiv[1].is_first_print).toBe(false);
    expect(fromDiv[1].first_print_year).toBeNull();
    expect(fromDiv[1].print_number).toBe(4);
    expect(fromDiv[1].later_years).toEqual([1398]);

    expect(fromDiv[2].is_first_print).toBe(false);
    expect(fromDiv[2].first_print_year).toBeNull();
    expect(fromDiv[2].note).toBe('gisoom_ajax_missing_year');

    const rawJson = JSON.stringify([
      { gid: 2001, name: 'هملت', urlname: 'هملت', nasher: 'هرمس', author: 'شکسپیر', nobat: 1, sal: 1384 },
    ]);
    const fromRaw = parseGisoomAjaxSearchResponse(rawJson);
    expect(fromRaw).toHaveLength(1);
    expect(fromRaw[0].first_print_year).toBe(1384);

    const htmlFallback = `<a href="/book/33333/کتاب-تست">تست</a>`;
    const fromFallback = parseGisoomAjaxSearchResponse(htmlFallback);
    expect(fromFallback).toHaveLength(1);
    expect(fromFallback[0].id).toBe('33333');
  });
});
