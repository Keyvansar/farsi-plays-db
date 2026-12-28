import type { Edition } from '../types';

export interface TimelineStatBucket {
  key?: string;
  label: string;
  count: number;
  min_year?: number | null;
  max_year?: number | null;
}

export interface TheaterEraDefinition {
  id: string;
  indexLabel: string;
  title: string;
  shortTitle: string;
  yearRangeLabel: string;
  minYearSolar: number;
  maxYearSolar: number;
  decades: number[];
  summary: string;
  milestones: string[];
}

export interface TimelineStagingItem {
  id: string;
  editionId: string;
  titleFa: string;
  playwrightFa: string[];
  directorFa: string[];
  yearSolar: number;
  city: string | null;
  venue: string | null;
  festival: string | null;
  isPremiere: boolean;
}

export interface TimelineDecadeMetric {
  decade: number;
  eraId: string;
  writtenCount: number;
  publishedCount: number;
  stagedCount: number;
  totalActivity: number;
}

export interface TheaterEraSummary extends TheaterEraDefinition {
  writtenCount: number;
  publishedCount: number;
  stagedCount: number;
  totalActivity: number;
  stagings: TimelineStagingItem[];
  writtenHref: string;
  publishedHref: string;
  productionsHref: string;
}

export interface TheaterTimelineData {
  eras: TheaterEraSummary[];
  decades: TimelineDecadeMetric[];
  maxEraActivity: number;
  maxDecadeValue: number;
  totalWrittenSolar: number;
  totalPublishedSolar: number;
  totalStagedSolar: number;
  defaultEraId: string;
}

export const THEATER_TIMELINE_ERAS: TheaterEraDefinition[] = [
  {
    id: 'constitutional',
    indexLabel: '۰۱',
    title: 'تکوین و مشروطه تا ۱۳۱۹',
    shortTitle: 'تکوین و مشروطه',
    yearRangeLabel: 'تا ۱۳۱۹',
    minYearSolar: 1250,
    maxYearSolar: 1319,
    decades: [1290, 1300, 1310],
    summary:
      'نخستین گام‌های نمایشنامه‌نویسی نوین فارسی، ترجمه‌های آغازین از مولیر و شکل‌گیری تماشاخانه‌های اولیه در تهران و تبریز.',
    milestones: ['آخوندزاده و میرزا آقا تبریزی', 'تماشاخانه‌های مشروطه و تهران قدیم'],
  },
  {
    id: 'expansion',
    indexLabel: '۰۲',
    title: 'گسترش ترجمه و تماشاخانه‌ها',
    shortTitle: 'دههٔ ۲۰ و ۳۰',
    yearRangeLabel: '۱۳۲۰ تا ۱۳۳۹',
    minYearSolar: 1320,
    maxYearSolar: 1339,
    decades: [1320, 1330],
    summary:
      'رونق تماشاخانه‌های فردوسی و سعدی، گسترش ترجمهٔ درام‌های کلاسیک جهان و پیوند تئاتر با ادبیات اجتماعی معاصر.',
    milestones: ['تئاتر فردوسی و تئاتر سعدی', 'تأسیس ادارهٔ هنرهای دراماتیک'],
  },
  {
    id: 'golden_age',
    indexLabel: '۰۳',
    title: 'عصر طلایی نمایشنامه‌نویسی',
    shortTitle: 'دههٔ ۴۰ و ۵۰',
    yearRangeLabel: '۱۳۴۰ تا ۱۳۵۷',
    minYearSolar: 1340,
    maxYearSolar: 1357,
    decades: [1340, 1350],
    summary:
      'شکوفایی نمایشنامه‌نویسی تألیفی ایران در کنار کارگاه نمایش، ادارهٔ تئاتر، جشن هنر و گشایش تئاتر شهر تهران.',
    milestones: ['کارگاه نمایش و تالار سنگلج', 'گشایش مجموعهٔ تئاتر شهر (۱۳۵۱)'],
  },
  {
    id: 'post_revolution',
    indexLabel: '۰۴',
    title: 'تئاتر دهه‌های ۶۰ و ۷۰',
    shortTitle: 'دههٔ ۶۰ و ۷۰',
    yearRangeLabel: '۱۳۵۸ تا ۱۳۷۹',
    minYearSolar: 1358,
    maxYearSolar: 1379,
    decades: [1360, 1370],
    summary:
      'بازآفرینی روایت‌های آیینی و تاریخی، تثبیت جشنواره‌های تئاتری و بروز نسل تازه‌ای از نویسندگان و کارگردانان دانشگاهی.',
    milestones: ['جشنوارهٔ تئاتر فجر و تئاتر دانشگاهی', 'موج نوین انتشار نمایشنامه‌های تألیفی و ترجمه'],
  },
  {
    id: 'independent_wave',
    indexLabel: '۰۵',
    title: 'تئاتر مستقل دههٔ ۸۰',
    shortTitle: 'دههٔ ۸۰',
    yearRangeLabel: '۱۳۸۰ تا ۱۳۸۹',
    minYearSolar: 1380,
    maxYearSolar: 1389,
    decades: [1380],
    summary:
      'گسترش جریان تئاتر مستقل، رشد ناشران تخصصی نمایشنامه و تنوع تجربه‌های اجرایی در سالن‌های کوچک و تجربی.',
    milestones: ['رشد نشر تخصصی نمایشنامه', 'گسترش تئاتر مستقل و سالن‌های تجربی'],
  },
  {
    id: 'contemporary',
    indexLabel: '۰۶',
    title: 'نسل معاصر (۱۳۹۰ تا امروز)',
    shortTitle: '۱۳۹۰ تا امروز',
    yearRangeLabel: '۱۳۹۰ تا امروز',
    minYearSolar: 1390,
    maxYearSolar: 1419,
    decades: [1390, 1400],
    summary:
      'دوران پررونق چاپ نمایشنامه، حضور پررنگ سالن‌های خصوصی، ترجمه‌های هم‌زمان با تئاتر روز جهان و ثبت آثار مستقل معاصر.',
    milestones: ['تنوع سالن‌های خصوصی و اجراهای معاصر', 'ویترین آثار اجراشده و اجرانشدهٔ مستقل'],
  },
];

export function parseDecadeStartYear(item: Pick<TimelineStatBucket, 'label' | 'min_year'>): number | null {
  if (typeof item.min_year === 'number' && Number.isFinite(item.min_year)) {
    return Math.floor(item.min_year / 10) * 10;
  }
  const normalized = item.label
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
  const match = normalized.match(/(\d{4})/);
  if (!match) return null;
  const parsed = parseInt(match[1], 10);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 10) * 10;
}

function resolveEraIdForSolarYear(yearSolar: number): string {
  for (const era of THEATER_TIMELINE_ERAS) {
    if (yearSolar >= era.minYearSolar && yearSolar <= era.maxYearSolar) {
      return era.id;
    }
  }
  if (yearSolar < THEATER_TIMELINE_ERAS[0].minYearSolar) {
    return THEATER_TIMELINE_ERAS[0].id;
  }
  return THEATER_TIMELINE_ERAS[THEATER_TIMELINE_ERAS.length - 1].id;
}

function resolveEraIdForDecade(decadeStart: number): string {
  for (const era of THEATER_TIMELINE_ERAS) {
    if (era.decades.includes(decadeStart)) return era.id;
  }
  return resolveEraIdForSolarYear(decadeStart);
}

export function buildTheaterTimelineData(params: {
  writtenSolarDecades?: TimelineStatBucket[];
  publicationDecades?: TimelineStatBucket[];
  stagedEditions?: Edition[];
}): TheaterTimelineData {
  const writtenByDecade = new Map<number, number>();
  const publishedByDecade = new Map<number, number>();
  const stagedByDecade = new Map<number, number>();
  const stagingsByEra = new Map<string, TimelineStagingItem[]>();

  for (const era of THEATER_TIMELINE_ERAS) {
    stagingsByEra.set(era.id, []);
  }

  for (const bucket of params.writtenSolarDecades || []) {
    const dec = parseDecadeStartYear(bucket);
    if (dec === null || bucket.count <= 0) continue;
    writtenByDecade.set(dec, (writtenByDecade.get(dec) || 0) + bucket.count);
  }

  for (const bucket of params.publicationDecades || []) {
    const dec = parseDecadeStartYear(bucket);
    if (dec === null || bucket.count <= 0) continue;
    publishedByDecade.set(dec, (publishedByDecade.get(dec) || 0) + bucket.count);
  }

  const seenStagingKeys = new Set<string>();
  for (const ed of params.stagedEditions || []) {
    const prodList = Array.isArray(ed.productions) ? ed.productions : [];
    for (const prod of prodList) {
      const year = typeof prod.year_solar === 'number' ? prod.year_solar : ed.premiere_year_solar;
      if (!year || !Number.isFinite(year)) continue;
      const dedupeKey = `${ed.id}:${prod.id || `${year}:${prod.city || ''}:${prod.venue || ''}`}`;
      if (seenStagingKeys.has(dedupeKey)) continue;
      seenStagingKeys.add(dedupeKey);

      const dec = Math.floor(year / 10) * 10;
      stagedByDecade.set(dec, (stagedByDecade.get(dec) || 0) + 1);

      const eraId = resolveEraIdForSolarYear(year);
      const list = stagingsByEra.get(eraId);
      if (list) {
        list.push({
          id: prod.id || dedupeKey,
          editionId: ed.id,
          titleFa: ed.title_fa,
          playwrightFa: ed.works?.playwright_fa || [],
          directorFa: Array.isArray(prod.director_fa) ? prod.director_fa : [],
          yearSolar: year,
          city: prod.city || null,
          venue: prod.venue || null,
          festival: prod.festival || null,
          isPremiere: Boolean(prod.is_premiere),
        });
      }
    }
  }

  const allDecadesSet = new Set<number>([
    1300, 1310, 1320, 1330, 1340, 1350, 1360, 1370, 1380, 1390, 1400,
  ]);
  for (const dec of writtenByDecade.keys()) {
    if (dec >= 1290 && dec <= 1410) allDecadesSet.add(dec);
  }
  for (const dec of publishedByDecade.keys()) {
    if (dec >= 1290 && dec <= 1410) allDecadesSet.add(dec);
  }
  for (const dec of stagedByDecade.keys()) {
    if (dec >= 1290 && dec <= 1410) allDecadesSet.add(dec);
  }

  const sortedDecades = Array.from(allDecadesSet).sort((a, b) => a - b);
  const decades: TimelineDecadeMetric[] = sortedDecades.map((decade) => {
    const writtenCount = writtenByDecade.get(decade) || 0;
    const publishedCount = publishedByDecade.get(decade) || 0;
    const stagedCount = stagedByDecade.get(decade) || 0;
    return {
      decade,
      eraId: resolveEraIdForDecade(decade),
      writtenCount,
      publishedCount,
      stagedCount,
      totalActivity: writtenCount + publishedCount + stagedCount,
    };
  });

  const eras: TheaterEraSummary[] = THEATER_TIMELINE_ERAS.map((era) => {
    let writtenCount = 0;
    let publishedCount = 0;
    for (const [dec, count] of writtenByDecade.entries()) {
      if (resolveEraIdForDecade(dec) === era.id) writtenCount += count;
    }
    for (const [dec, count] of publishedByDecade.entries()) {
      if (resolveEraIdForDecade(dec) === era.id) publishedCount += count;
    }

    const stagings = (stagingsByEra.get(era.id) || []).sort((a, b) => {
      if (b.yearSolar !== a.yearSolar) return b.yearSolar - a.yearSolar;
      if (a.isPremiere !== b.isPremiere) return a.isPremiere ? -1 : 1;
      return a.titleFa.localeCompare(b.titleFa, 'fa');
    });

    const stagedCount = stagings.length;

    const writtenParams = new URLSearchParams({
      grouped: '1',
      wycal: 'solar',
      wymin: String(era.minYearSolar),
      wymax: String(era.maxYearSolar),
    });
    const publishedParams = new URLSearchParams({
      ymin: String(era.minYearSolar),
      ymax: String(era.maxYearSolar),
    });
    const prodParams = new URLSearchParams({
      view: 'productions',
      ymin: String(era.minYearSolar),
      ymax: String(era.maxYearSolar),
    });

    return {
      ...era,
      writtenCount,
      publishedCount,
      stagedCount,
      totalActivity: writtenCount + publishedCount + stagedCount,
      stagings,
      writtenHref: `/works?${writtenParams.toString()}`,
      publishedHref: `/works?${publishedParams.toString()}`,
      productionsHref: `/works?${prodParams.toString()}`,
    };
  });

  const maxEraActivity = eras.reduce((m, e) => Math.max(m, e.totalActivity), 1);
  const maxDecadeValue = decades.reduce(
    (m, d) => Math.max(m, d.writtenCount, d.publishedCount, d.stagedCount),
    1
  );

  const totalWrittenSolar = eras.reduce((sum, e) => sum + e.writtenCount, 0);
  const totalPublishedSolar = eras.reduce((sum, e) => sum + e.publishedCount, 0);
  const totalStagedSolar = eras.reduce((sum, e) => sum + e.stagedCount, 0);

  // Pick the richest historical era as default (prefer Golden Age if active, else highest-activity era)
  const goldenAge = eras.find((e) => e.id === 'golden_age');
  const busiestEra = eras.reduce(
    (best, cur) => (cur.totalActivity > best.totalActivity ? cur : best),
    eras[0]
  );
  const defaultEraId =
    goldenAge && goldenAge.totalActivity > 0
      ? goldenAge.id
      : busiestEra.totalActivity > 0
        ? busiestEra.id
        : 'contemporary';

  return {
    eras,
    decades,
    maxEraActivity,
    maxDecadeValue,
    totalWrittenSolar,
    totalPublishedSolar,
    totalStagedSolar,
    defaultEraId,
  };
}
