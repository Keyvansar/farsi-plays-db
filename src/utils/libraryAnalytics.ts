import {
  JALALI_MONTH_NAMES,
  calculateReadingDays,
  getCurrentSolarYear,
  getJalaliMonthName,
  getSolarDayOfYear,
  getSolarYearTotalDays,
  getTodayJalali,
  isoDateToJalali,
} from './jalaliDate';
import type { PublicReadingEntry, ReadingStatus, UserLibraryEntry, UserReadingGoal } from '../types';

export interface AnalyzableReadingEntry {
  edition_id: string;
  reading_status: ReadingStatus | null;
  is_owned?: boolean;
  started_at?: string | null;
  finished_at?: string | null;
  updated_at: string;
  title_fa: string;
  publisher: string | null;
  publication_year_solar: number | null;
  translator_fa: string[] | null;
  page_count: number | null;
  playwright_fa: string[] | null;
  source_language: string | null;
}

export interface LibraryStatBucket {
  key: string;
  label: string;
  count: number;
  pages: number;
}

export interface MonthlyReadingPoint {
  month: number; // 1..12
  label: string;
  plays: number;
  pages: number;
  entries: AnalyzableReadingEntry[];
}

export interface YearlyReadingPoint {
  solarYear: number;
  plays: number;
  pages: number;
}

export interface ReadingTimelineGroup {
  key: string; // e.g. "1404-07"
  solarYear: number;
  solarMonth: number;
  monthLabel: string;
  playsCount: number;
  pagesCount: number;
  entries: AnalyzableReadingEntry[];
}

export interface AnnualGoalProgress {
  solarYear: number;
  targetPlays: number;
  targetPages: number | null;
  completedPlays: number;
  completedPages: number;
  playsPercent: number;
  pagesPercent: number | null;
  expectedPlaysByNow: number;
  deltaFromPace: number;
  remainingPlays: number;
  remainingMonths: number;
  neededPerMonth: number | null;
  paceStatus: 'completed' | 'ahead' | 'on_track' | 'behind' | 'past_year' | 'future_year';
}

export interface LibraryAnalyticsReport {
  selectedYear: number | 'all';
  currentSolarYear: number;
  availableYears: number[];
  totals: {
    playsRead: number;
    pagesRead: number;
    playsWithPageCount: number;
    currentlyReading: number;
    totalInLibrary: number;
    ownedCount: number;
    wantToReadCount: number;
    droppedCount: number;
    undatedReadCount: number;
    avgPagesPerPlay: number | null;
    avgDaysPerPlay: number | null;
    uniquePlaywrights: number;
    uniqueLanguages: number;
    playsPerMonthAvg: number | null;
    busiestMonth: {
      month: number;
      label: string;
      plays: number;
      pages: number;
    } | null;
  };
  originBreakdown: {
    farsiOriginal: number;
    translated: number;
    unknown: number;
  };
  monthly: MonthlyReadingPoint[];
  yearly: YearlyReadingPoint[];
  goalProgress: AnnualGoalProgress | null;
  topPlaywrights: LibraryStatBucket[];
  topTranslators: LibraryStatBucket[];
  topPublishers: LibraryStatBucket[];
  byLanguage: LibraryStatBucket[];
  timelineGroups: ReadingTimelineGroup[];
  undatedReadEntries: AnalyzableReadingEntry[];
  scopedReadEntries: AnalyzableReadingEntry[];
}

export function getEffectiveReadIsoDate(entry: AnalyzableReadingEntry): string | null {
  return entry.finished_at || entry.started_at || null;
}

function incrementBucket(
  map: Map<string, LibraryStatBucket>,
  rawKey: string | null | undefined,
  pages: number
): void {
  const label = rawKey?.trim();
  if (!label) return;
  const existing = map.get(label);
  if (existing) {
    existing.count += 1;
    existing.pages += pages;
  } else {
    map.set(label, { key: label, label, count: 1, pages });
  }
}

function sortBuckets(map: Map<string, LibraryStatBucket>, limit = 10): LibraryStatBucket[] {
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.pages - a.pages || a.label.localeCompare(b.label, 'fa'))
    .slice(0, limit);
}

export function computeLibraryAnalytics(
  entries: Array<UserLibraryEntry | PublicReadingEntry | AnalyzableReadingEntry>,
  goals: UserReadingGoal[] = [],
  selectedYear: number | 'all' = 'all',
  now = new Date()
): LibraryAnalyticsReport {
  const todayJalali = getTodayJalali(now);
  const currentSolarYear = getCurrentSolarYear(now);

  const allReadEntries: AnalyzableReadingEntry[] = [];
  const undatedReadEntries: AnalyzableReadingEntry[] = [];
  const yearSet = new Set<number>([currentSolarYear]);

  let currentlyReading = 0;
  let ownedCount = 0;
  let wantToReadCount = 0;
  let droppedCount = 0;

  for (const goal of goals) {
    if (goal.solar_year >= 1300 && goal.solar_year <= 1500) {
      yearSet.add(goal.solar_year);
    }
  }

  const yearlyMap = new Map<number, { plays: number; pages: number }>();

  for (const entry of entries) {
    if ('is_owned' in entry && entry.is_owned) ownedCount += 1;
    if (entry.reading_status === 'reading') currentlyReading += 1;
    else if (entry.reading_status === 'want_to_read') wantToReadCount += 1;
    else if (entry.reading_status === 'dropped') droppedCount += 1;
    else if (entry.reading_status === 'read') {
      allReadEntries.push(entry);
      const iso = getEffectiveReadIsoDate(entry);
      const jalali = isoDateToJalali(iso);
      const pages = entry.page_count && entry.page_count > 0 ? entry.page_count : 0;
      if (jalali) {
        yearSet.add(jalali.jy);
        const prev = yearlyMap.get(jalali.jy) || { plays: 0, pages: 0 };
        prev.plays += 1;
        prev.pages += pages;
        yearlyMap.set(jalali.jy, prev);
      } else {
        undatedReadEntries.push(entry);
      }
    }
  }

  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  const yearly: YearlyReadingPoint[] = Array.from(yearlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([solarYear, stats]) => ({
      solarYear,
      plays: stats.plays,
      pages: stats.pages,
    }));

  // Filter read entries to the selected scope
  const scopedReadEntries = allReadEntries.filter((entry) => {
    if (selectedYear === 'all') return true;
    const jalali = isoDateToJalali(getEffectiveReadIsoDate(entry));
    return jalali?.jy === selectedYear;
  });

  // Monthly breakdown (12 Solar months)
  const monthly: MonthlyReadingPoint[] = JALALI_MONTH_NAMES.map((label, idx) => ({
    month: idx + 1,
    label,
    plays: 0,
    pages: 0,
    entries: [],
  }));

  const playwrightMap = new Map<string, LibraryStatBucket>();
  const translatorMap = new Map<string, LibraryStatBucket>();
  const publisherMap = new Map<string, LibraryStatBucket>();
  const languageMap = new Map<string, LibraryStatBucket>();
  const timelineMap = new Map<string, ReadingTimelineGroup>();

  let pagesRead = 0;
  let playsWithPageCount = 0;
  let durationDaysSum = 0;
  let durationCount = 0;
  let farsiOriginal = 0;
  let translated = 0;
  let unknownOrigin = 0;

  for (const entry of scopedReadEntries) {
    const pages = entry.page_count && entry.page_count > 0 ? entry.page_count : 0;
    if (pages > 0) {
      pagesRead += pages;
      playsWithPageCount += 1;
    }

    const days = calculateReadingDays(entry.started_at, entry.finished_at);
    if (days !== null) {
      durationDaysSum += days;
      durationCount += 1;
    }

    const lang = entry.source_language?.trim() || null;
    if (lang === 'fa') farsiOriginal += 1;
    else if (lang) translated += 1;
    else unknownOrigin += 1;

    if (lang) incrementBucket(languageMap, lang, pages);
    if (entry.publisher) incrementBucket(publisherMap, entry.publisher, pages);
    for (const pw of entry.playwright_fa || []) {
      incrementBucket(playwrightMap, pw, pages);
    }
    for (const tr of entry.translator_fa || []) {
      incrementBucket(translatorMap, tr, pages);
    }

    const iso = getEffectiveReadIsoDate(entry);
    const jalali = isoDateToJalali(iso);
    if (jalali) {
      const mBucket = monthly[jalali.jm - 1];
      if (mBucket) {
        mBucket.plays += 1;
        mBucket.pages += pages;
        mBucket.entries.push(entry);
      }

      const tKey = `${jalali.jy}-${String(jalali.jm).padStart(2, '0')}`;
      const group = timelineMap.get(tKey);
      if (group) {
        group.playsCount += 1;
        group.pagesCount += pages;
        group.entries.push(entry);
      } else {
        timelineMap.set(tKey, {
          key: tKey,
          solarYear: jalali.jy,
          solarMonth: jalali.jm,
          monthLabel: getJalaliMonthName(jalali.jm),
          playsCount: 1,
          pagesCount: pages,
          entries: [entry],
        });
      }
    }
  }

  // Sort timeline groups newest-first, and entries within each month newest-first
  const timelineGroups = Array.from(timelineMap.values())
    .sort((a, b) => b.solarYear - a.solarYear || b.solarMonth - a.solarMonth)
    .map((group) => ({
      ...group,
      entries: [...group.entries].sort((a, b) => {
        const da = getEffectiveReadIsoDate(a) || a.updated_at;
        const db = getEffectiveReadIsoDate(b) || b.updated_at;
        return db.localeCompare(da);
      }),
    }));

  // Busiest month
  let busiestMonth: LibraryAnalyticsReport['totals']['busiestMonth'] = null;
  for (const m of monthly) {
    if (m.plays > 0 && (!busiestMonth || m.plays > busiestMonth.plays || (m.plays === busiestMonth.plays && m.pages > busiestMonth.pages))) {
      busiestMonth = {
        month: m.month,
        label: m.label,
        plays: m.plays,
        pages: m.pages,
      };
    }
  }

  // Average plays per month
  let playsPerMonthAvg: number | null = null;
  if (scopedReadEntries.length > 0) {
    if (selectedYear === currentSolarYear) {
      const elapsedMonths = Math.max(1, todayJalali.jm);
      playsPerMonthAvg = Number((scopedReadEntries.length / elapsedMonths).toFixed(1));
    } else if (typeof selectedYear === 'number') {
      playsPerMonthAvg = Number((scopedReadEntries.length / 12).toFixed(1));
    } else if (timelineGroups.length > 0) {
      playsPerMonthAvg = Number((scopedReadEntries.length / timelineGroups.length).toFixed(1));
    }
  }

  // Annual goal progress (when viewing a specific Solar year that has a goal)
  let goalProgress: AnnualGoalProgress | null = null;
  if (typeof selectedYear === 'number') {
    const goal = goals.find((g) => g.solar_year === selectedYear);
    if (goal && goal.target_plays > 0) {
      const completedPlays = scopedReadEntries.length;
      const completedPages = pagesRead;
      const playsPercent = Math.min(100, Math.round((completedPlays / goal.target_plays) * 100));
      const pagesPercent =
        goal.target_pages && goal.target_pages > 0
          ? Math.min(100, Math.round((completedPages / goal.target_pages) * 100))
          : null;
      const remainingPlays = Math.max(0, goal.target_plays - completedPlays);

      let expectedPlaysByNow = goal.target_plays;
      let remainingMonths = 0;
      let neededPerMonth: number | null = null;
      let paceStatus: AnnualGoalProgress['paceStatus'];

      if (completedPlays >= goal.target_plays) {
        paceStatus = 'completed';
        if (selectedYear === currentSolarYear) {
          const dayOfYear = getSolarDayOfYear(todayJalali.jy, todayJalali.jm, todayJalali.jd);
          const totalDays = getSolarYearTotalDays(currentSolarYear);
          expectedPlaysByNow = (goal.target_plays * dayOfYear) / totalDays;
          remainingMonths = Math.max(0, 12 - todayJalali.jm + (30 - Math.min(30, todayJalali.jd)) / 30);
        }
      } else if (selectedYear < currentSolarYear) {
        paceStatus = 'past_year';
        expectedPlaysByNow = goal.target_plays;
      } else if (selectedYear > currentSolarYear) {
        paceStatus = 'future_year';
        expectedPlaysByNow = 0;
        remainingMonths = 12;
        neededPerMonth = Number((remainingPlays / 12).toFixed(1));
      } else {
        const dayOfYear = getSolarDayOfYear(todayJalali.jy, todayJalali.jm, todayJalali.jd);
        const totalDays = getSolarYearTotalDays(currentSolarYear);
        expectedPlaysByNow = (goal.target_plays * dayOfYear) / totalDays;
        const deltaExact = completedPlays - expectedPlaysByNow;
        if (deltaExact >= 1) paceStatus = 'ahead';
        else if (deltaExact >= -1) paceStatus = 'on_track';
        else paceStatus = 'behind';

        const remainingDays = Math.max(1, totalDays - dayOfYear);
        remainingMonths = Math.max(0.5, remainingDays / 30.4);
        neededPerMonth = Number((remainingPlays / remainingMonths).toFixed(1));
      }

      goalProgress = {
        solarYear: selectedYear,
        targetPlays: goal.target_plays,
        targetPages: goal.target_pages,
        completedPlays,
        completedPages,
        playsPercent,
        pagesPercent,
        expectedPlaysByNow: Math.round(expectedPlaysByNow),
        deltaFromPace: completedPlays - Math.round(expectedPlaysByNow),
        remainingPlays,
        remainingMonths: Number(remainingMonths.toFixed(1)),
        neededPerMonth,
        paceStatus,
      };
    }
  }

  return {
    selectedYear,
    currentSolarYear,
    availableYears,
    totals: {
      playsRead: scopedReadEntries.length,
      pagesRead,
      playsWithPageCount,
      currentlyReading,
      totalInLibrary: entries.length,
      ownedCount,
      wantToReadCount,
      droppedCount,
      undatedReadCount: undatedReadEntries.length,
      avgPagesPerPlay: playsWithPageCount > 0 ? Math.round(pagesRead / playsWithPageCount) : null,
      avgDaysPerPlay: durationCount > 0 ? Number((durationDaysSum / durationCount).toFixed(1)) : null,
      uniquePlaywrights: playwrightMap.size,
      uniqueLanguages: languageMap.size,
      playsPerMonthAvg,
      busiestMonth,
    },
    originBreakdown: {
      farsiOriginal,
      translated,
      unknown: unknownOrigin,
    },
    monthly,
    yearly,
    goalProgress,
    topPlaywrights: sortBuckets(playwrightMap, 10),
    topTranslators: sortBuckets(translatorMap, 10),
    topPublishers: sortBuckets(publisherMap, 10),
    byLanguage: sortBuckets(languageMap, 10),
    timelineGroups,
    undatedReadEntries,
    scopedReadEntries,
  };
}
