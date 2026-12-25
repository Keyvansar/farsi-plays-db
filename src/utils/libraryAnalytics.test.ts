import { describe, it, expect } from 'vitest';
import { computeLibraryAnalytics } from './libraryAnalytics';
import { buildPersonalLibraryCsv } from './libraryExport';
import type { UserLibraryEntry, UserReadingGoal } from '../types';

const makeEntry = (overrides: Partial<UserLibraryEntry>): UserLibraryEntry => ({
  id: 'id-1',
  edition_id: 'ed-1',
  reading_status: 'read',
  is_owned: true,
  personal_note: null,
  started_at: null,
  finished_at: null,
  created_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-01-01T10:00:00Z',
  title_fa: 'مرگ یزدگرد',
  publisher: 'روشنگران',
  publication_year_solar: 1380,
  publication_year_gregorian: 2001,
  publication_status: 'published',
  translator_fa: null,
  page_count: 100,
  cast_total: 6,
  duration_minutes: 90,
  playwright_fa: ['بهرام بیضایی'],
  original_title: null,
  source_language: 'fa',
  list_ids: [],
  ...overrides,
});

describe('computeLibraryAnalytics & CSV export', () => {
  const fixedNow = new Date(2026, 8, 22); // 2026-09-22 => 1405/06/31 (exact midpoint of Solar year 1405)

  const sampleEntries: UserLibraryEntry[] = [
    makeEntry({
      id: 'e1',
      edition_id: 'ed-1',
      title_fa: 'مرگ یزدگرد',
      playwright_fa: ['بهرام بیضایی'],
      publisher: 'روشنگران',
      source_language: 'fa',
      page_count: 100,
      started_at: '2026-04-01', // 1405/01/12
      finished_at: '2026-04-04', // 1405/01/15 (4 days)
    }),
    makeEntry({
      id: 'e2',
      edition_id: 'ed-2',
      title_fa: 'باغ آلبالو',
      playwright_fa: ['آنتون چخوف'],
      translator_fa: ['ناهید کاشی‌چی'],
      publisher: 'بیدگل',
      source_language: 'ru',
      page_count: 120,
      started_at: '2026-04-10', // 1405/01/21
      finished_at: '2026-04-15', // 1405/01/26 (6 days)
    }),
    makeEntry({
      id: 'e3',
      edition_id: 'ed-3',
      title_fa: 'سه خواهر',
      playwright_fa: ['آنتون چخوف'],
      translator_fa: ['ناهید کاشی‌چی'],
      publisher: 'بیدگل',
      source_language: 'ru',
      page_count: 140,
      started_at: '2025-11-01', // 1404/08/10
      finished_at: '2025-11-05', // 1404/08/14
    }),
    makeEntry({
      id: 'e4',
      edition_id: 'ed-4',
      title_fa: 'هملت',
      playwright_fa: ['ویلیام شکسپیر'],
      translator_fa: ['بهآذین'],
      publisher: 'علمی و فرهنگی',
      source_language: 'en',
      page_count: 200,
      started_at: null,
      finished_at: null, // undated read entry
    }),
    makeEntry({
      id: 'e5',
      edition_id: 'ed-5',
      reading_status: 'reading',
      title_fa: 'مکبث',
      page_count: 150,
    }),
  ];

  const sampleGoals: UserReadingGoal[] = [
    { solar_year: 1405, target_plays: 4, target_pages: 500 },
  ];

  it('aggregates year-scoped monthly stats, rankings, goal progress, and undated notice', () => {
    const report = computeLibraryAnalytics(sampleEntries, sampleGoals, 1405, fixedNow);

    expect(report.currentSolarYear).toBe(1405);
    expect(report.availableYears).toEqual([1405, 1404]);
    expect(report.totals.playsRead).toBe(2);
    expect(report.totals.pagesRead).toBe(220);
    expect(report.totals.currentlyReading).toBe(1);
    expect(report.totals.undatedReadCount).toBe(1);
    expect(report.totals.avgPagesPerPlay).toBe(110);
    expect(report.totals.avgDaysPerPlay).toBe(5);
    expect(report.totals.busiestMonth?.month).toBe(1); // Farvardin
    expect(report.totals.busiestMonth?.plays).toBe(2);

    expect(report.originBreakdown).toEqual({
      farsiOriginal: 1,
      translated: 1,
      unknown: 0,
    });

    // Goal at exact midpoint of year (2 of 4 = 50%, on track)
    expect(report.goalProgress?.playsPercent).toBe(50);
    expect(report.goalProgress?.pagesPercent).toBe(44);
    expect(report.goalProgress?.paceStatus).toBe('on_track');

    // Yearly comparison includes both 1404 and 1405
    expect(report.yearly).toEqual([
      { solarYear: 1404, plays: 1, pages: 140 },
      { solarYear: 1405, plays: 2, pages: 220 },
    ]);

    expect(report.timelineGroups).toHaveLength(1);
    expect(report.timelineGroups[0].key).toBe('1405-01');
    expect(report.timelineGroups[0].entries).toHaveLength(2);
  });

  it('includes undated read plays in all-time scope and ranks top playwrights correctly', () => {
    const report = computeLibraryAnalytics(sampleEntries, sampleGoals, 'all', fixedNow);

    expect(report.totals.playsRead).toBe(4);
    expect(report.totals.pagesRead).toBe(560);
    expect(report.topPlaywrights[0]).toEqual({
      key: 'آنتون چخوف',
      label: 'آنتون چخوف',
      count: 2,
      pages: 260,
    });
    expect(report.topPublishers[0].label).toBe('بیدگل');
    expect(report.undatedReadEntries).toHaveLength(1);
    expect(report.undatedReadEntries[0].title_fa).toBe('هملت');
  });

  it('exports formula-safe UTF-8 BOM CSV with Solar dates and reading days', () => {
    const csv = buildPersonalLibraryCsv(
      [
        makeEntry({
          title_fa: 'مرگ یزدگرد',
          started_at: '2026-04-01',
          finished_at: '2026-04-04',
          personal_note: '=SUM(A1:A2)',
        }),
      ],
      true
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('تاریخ شروع مطالعه (شمسی)');
    expect(csv).toContain('1405/01/12');
    expect(csv).toContain('1405/01/15');
    // Formula injection neutralized with leading apostrophe
    expect(csv).toContain("'=SUM(A1:A2)");
  });

  it('guards against division by zero when a reading goal has target_plays = 0', () => {
    const zeroGoal: UserReadingGoal = {
      solar_year: 1405,
      target_plays: 0,
      target_pages: null,
    };
    const report = computeLibraryAnalytics(sampleEntries, [zeroGoal], 1405, fixedNow);
    expect(report.goalProgress).toBeNull();
  });
});
