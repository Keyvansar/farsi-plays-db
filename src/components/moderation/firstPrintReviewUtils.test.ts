import { describe, expect, it } from 'vitest';
import {
  buildReviewedFirstPrintSql,
  buildReviewedReportJson,
  hasSuspiciousIsbn,
  parseFirstPrintReport,
} from './firstPrintReviewUtils';

describe('firstPrintReviewUtils', () => {
  const sampleReportJson = JSON.stringify({
    generated_at: '2026-12-18T22:04:51.501Z',
    source: 'ketab',
    total_candidates: 2,
    processed_count: 2,
    approved_count: 1,
    items: [
      {
        edition_id: '11111111-1111-1111-1111-111111111111',
        book_id: '22222222-2222-2222-2222-222222222222',
        title_fa: 'ایوانف',
        publisher: 'نشر قطره',
        isbn: '978-964-341-258-6',
        status: 'earlier_first_print',
        approved: true,
        current_year_solar: 1405,
        proposed_year_solar: 1382,
        confidence: 'title_author_publisher',
      },
      {
        edition_id: '33333333-3333-3333-3333-333333333333',
        book_id: '22222222-2222-2222-2222-222222222222',
        title_fa: 'ناتان خردمند',
        publisher: 'نشر قطره',
        isbn: '987-964-341-729-1',
        status: 'needs_review',
        approved: false,
        current_year_solar: 1386,
        proposed_year_solar: 1387,
        confidence: 'title_author_publisher',
      },
    ],
  });

  it('parses valid reports and flags suspicious ISBN-13 prefixes', () => {
    const report = parseFirstPrintReport(sampleReportJson);
    expect(report.items).toHaveLength(2);
    expect(report.approved_count).toBe(1);
    expect(hasSuspiciousIsbn(report.items[0].isbn)).toBe(false);
    expect(hasSuspiciousIsbn(report.items[1].isbn)).toBe(true);
  });

  it('builds guarded SQL respecting manual approvals and book deduplication', () => {
    const report = parseFirstPrintReport(sampleReportJson);
    const updatedItems = report.items.map((item) =>
      item.edition_id === '33333333-3333-3333-3333-333333333333'
        ? { ...item, approved: true, proposed_year_solar: 1385 }
        : item,
    );

    const { sql, editionsUpdated, booksUpdated } = buildReviewedFirstPrintSql(updatedItems);
    expect(editionsUpdated).toBe(2);
    expect(booksUpdated).toBe(1);
    expect(sql).toContain("WHERE id = '11111111-1111-1111-1111-111111111111' AND publication_year_solar = 1405;");
    expect(sql).toContain("WHERE id = '33333333-3333-3333-3333-333333333333' AND publication_year_solar = 1386;");
    expect(sql).toContain('SET publication_year_solar = 1385');
  });

  it('recalculates approved_count and summary when exporting reviewed JSON', () => {
    const report = parseFirstPrintReport(sampleReportJson);
    const rejected = report.items.map((item) => ({ ...item, approved: false }));
    const exported = JSON.parse(buildReviewedReportJson(report, rejected));
    expect(exported.approved_count).toBe(0);
    expect(exported.summary.earlier_first_print).toBe(1);
    expect(exported.reviewed_at).toBeTruthy();
  });
});
