import { supabase } from '../lib/supabase';
import type { TablesUpdate } from '../types/database';
import { defaultFilters, type CatalogViewMode, type SortOption } from '../hooks/useSearch';
import { formatPersianNumber, formatPersianYear } from './bilingual';
import { getPublicationStatusLabel, getSourceLanguageLabel } from '../constants/editionConstants';
import type { Edition, SearchFilters } from '../types';

export type CuratedListCategory = 'period' | 'thematic' | 'stage' | 'editorial';
export type CuratedListType = 'dynamic' | 'editorial';
export type CuratedListOwnerType = 'editorial' | 'user';

export interface CuratedListFilterParams {
  q?: string;
  scope?: string;
  view?: CatalogViewMode;
  sort?: SortOption;
  grouped?: '0' | '1';
  src?: 'all' | 'fa' | 'translated';
  lang?: string;
  relay?: '1';
  tlang?: string;
  ymin?: string;
  ymax?: string;
  wymin?: string;
  wymax?: string;
  wycal?: 'solar' | 'gregorian';
  pmin?: string;
  pmax?: string;
  status?: string;
  tags?: string;
  pw?: string;
  tr?: string;
  pub?: string;
  cmin?: string;
  cmax?: string;
  mono?: '1';
  dmin?: string;
  dmax?: string;
  ages?: string;
  ver?: '1';
  syn?: '1';
  col?: '1';
  lnk?: '1';
  multi?: '1';
  prod?: '1';
  dir?: string;
  city?: string;
  fest?: string;
}

export interface CuratedList {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  category: CuratedListCategory;
  list_type: CuratedListType;
  owner_type: CuratedListOwnerType;
  filter_params: CuratedListFilterParams;
  is_published: boolean;
  is_featured: boolean;
  display_order: number;
  item_count: number;
  created_at?: string | null;
  updated_at?: string | null;
  /** True when rendered from client fallback because the DB migration has not been applied yet. */
  is_fallback?: boolean;
}

export interface CuratedListItem {
  id: string;
  edition_id: string;
  position: number;
  curator_note: string | null;
  created_at?: string | null;
  edition: Edition;
}

export interface CuratedListDetail {
  list: CuratedList;
  items: CuratedListItem[];
}

export const CURATED_LIST_CATEGORY_OPTIONS: Array<{
  value: CuratedListCategory;
  label: string;
  shortLabel: string;
}> = [
  { value: 'period', label: 'دوره‌ها و دهه‌ها', shortLabel: 'دوره‌ها' },
  { value: 'stage', label: 'اجرایی و صحنه‌ای', shortLabel: 'اجرایی' },
  { value: 'thematic', label: 'پژوهشی و تطبیقی', shortLabel: 'پژوهشی' },
  { value: 'editorial', label: 'منتخب ویراستاران', shortLabel: 'ویراستاری' },
];

export function getCuratedListCategoryLabel(category: string | null | undefined): string {
  const found = CURATED_LIST_CATEGORY_OPTIONS.find((opt) => opt.value === category);
  return found ? found.label : 'موضوعی';
}

export const DEFAULT_CURATED_LISTS: CuratedList[] = [
  {
    id: 'fallback-iranian-plays-1350s',
    slug: 'iranian-plays-1350s',
    title: 'نمایشنامه‌های ایرانی دههٔ ۱۳۵۰',
    subtitle: 'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۵۰ تا ۱۳۵۹ خورشیدی',
    description:
      'فهرست پویا از نمایشنامه‌های تألیفی فارسی که تاریخ نگارش آن‌ها در دههٔ ۱۳۵۰ خورشیدی ثبت شده است. با افزودن سال نگارش به آثار فاقد تاریخ، این فهرست به‌طور خودکار کامل‌تر می‌شود.',
    category: 'period',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      src: 'fa',
      wymin: '1350',
      wymax: '1359',
      wycal: 'solar',
      sort: 'written_year_asc',
    },
    is_published: true,
    is_featured: true,
    display_order: 10,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-iranian-plays-1340s',
    slug: 'iranian-plays-1340s',
    title: 'نمایشنامه‌های ایرانی دههٔ ۱۳۴۰',
    subtitle: 'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۴۰ تا ۱۳۴۹ خورشیدی',
    description:
      'آثار تألیفی نمایشنامه‌نویسان ایرانی در دههٔ ۱۳۴۰ خورشیدی؛ یکی از دوره‌های بنیادین شکل‌گیری نمایشنامه‌نویسی معاصر ایران.',
    category: 'period',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      src: 'fa',
      wymin: '1340',
      wymax: '1349',
      wycal: 'solar',
      sort: 'written_year_asc',
    },
    is_published: true,
    is_featured: true,
    display_order: 20,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-iranian-plays-1360s',
    slug: 'iranian-plays-1360s',
    title: 'نمایشنامه‌های ایرانی دههٔ ۱۳۶۰',
    subtitle: 'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۶۰ تا ۱۳۶۹ خورشیدی',
    description: 'نمایشنامه‌های تألیفی فارسی نوشته‌شده در دههٔ ۱۳۶۰ خورشیدی، مرتب‌شده بر پایهٔ سال نگارش.',
    category: 'period',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      src: 'fa',
      wymin: '1360',
      wymax: '1369',
      wycal: 'solar',
      sort: 'written_year_asc',
    },
    is_published: true,
    is_featured: false,
    display_order: 30,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-iranian-plays-1370s-1380s',
    slug: 'iranian-plays-1370s-1380s',
    title: 'نمایشنامه‌های ایرانی دهه‌های ۱۳۷۰ و ۱۳۸۰',
    subtitle: 'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۷۰ تا ۱۳۸۹ خورشیدی',
    description: 'مروری بر نمایشنامه‌نویسی معاصر ایران در دو دههٔ ۱۳۷۰ و ۱۳۸۰ خورشیدی.',
    category: 'period',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      src: 'fa',
      wymin: '1370',
      wymax: '1389',
      wycal: 'solar',
      sort: 'written_year_asc',
    },
    is_published: true,
    is_featured: false,
    display_order: 40,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-classical-ancient-drama',
    slug: 'classical-ancient-drama',
    title: 'درام باستان و کلاسیک (پیش از میلاد)',
    subtitle: 'تراژدی‌ها و کمدی‌های یونان و روم باستان در ترجمه‌های فارسی',
    description:
      'آثاری که تاریخ نگارش آن‌ها پیش از میلاد مسیح ثبت شده است؛ از آیسخولوس، سوفوکل و اوریپید تا آریستوفان و پلاتوس.',
    category: 'period',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      wymin: '-600',
      wymax: '-1',
      wycal: 'gregorian',
      sort: 'written_year_asc',
    },
    is_published: true,
    is_featured: false,
    display_order: 50,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-monologues',
    slug: 'monologues',
    title: 'تک‌گویی‌ها و نمایشنامه‌های تک‌نفره',
    subtitle: 'متن‌های مناسب اجرای تک‌نفره و تمرین بازیگری',
    description: 'فهرست پویا از نمایشنامه‌هایی که برای یک بازیگر (مونولوگ) نوشته یا ترجمه شده‌اند.',
    category: 'stage',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      mono: '1',
      sort: 'newest',
    },
    is_published: true,
    is_featured: true,
    display_order: 60,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-small-cast-plays',
    slug: 'small-cast-plays',
    title: 'نمایشنامه‌های کم‌پرسوناژ (۲ تا ۴ بازیگر)',
    subtitle: 'گزینه‌های کاربردی برای گروه‌های کوچک و سالن‌های بلک‌باکس',
    description:
      'آثاری با مجموع ۲ تا ۴ بازیگر؛ مناسب برای گروه‌های دانشجویی، تمرین‌های کارگاهی و تولیدهای کم‌هزینه.',
    category: 'stage',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      cmin: '2',
      cmax: '4',
      sort: 'newest',
    },
    is_published: true,
    is_featured: true,
    display_order: 70,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-short-plays',
    slug: 'short-plays',
    title: 'نمایشنامه‌های کوتاه (تا ۶۰ دقیقه)',
    subtitle: 'متن‌های تک‌پرده‌ای و اجراهای زیر یک ساعت',
    description: 'نمایشنامه‌هایی که مدت زمان تقریبی اجرای آن‌ها حداکثر ۶۰ دقیقه ثبت شده است.',
    category: 'stage',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      dmax: '60',
      sort: 'newest',
    },
    is_published: true,
    is_featured: false,
    display_order: 80,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-multi-edition-classics',
    slug: 'multi-edition-classics',
    title: 'آثار دارای چند ترجمه یا چاپ',
    subtitle: 'مناسب پژوهشگران و مطالعهٔ تطبیقی ترجمه‌ها',
    description:
      'نمایشنامه‌هایی که بیش از یک نسخه، ترجمه یا چاپ از آن‌ها در پایگاه ثبت شده است و امکان مقایسهٔ کنار هم آن‌ها وجود دارد.',
    category: 'thematic',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      multi: '1',
      sort: 'newest',
    },
    is_published: true,
    is_featured: true,
    display_order: 90,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-relay-translations',
    slug: 'relay-translations',
    title: 'ترجمه‌های باواسطه',
    subtitle: 'آثاری که از زبانی غیر از زبان مبدأ اثر به فارسی ترجمه شده‌اند',
    description:
      'فهرست پژوهشی نمایشنامه‌هایی که از طریق زبان واسط (مانند ترجمهٔ اثر روسی یا آلمانی از روی متن انگلیسی یا فرانسوی) به فارسی برگردانده شده‌اند.',
    category: 'thematic',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      relay: '1',
      sort: 'newest',
    },
    is_published: true,
    is_featured: false,
    display_order: 100,
    item_count: 0,
    is_fallback: true,
  },
  {
    id: 'fallback-staged-unpublished',
    slug: 'staged-unpublished',
    title: 'آثار اجراشدهٔ چاپ‌نشده',
    subtitle: 'نمایشنامه‌هایی که روی صحنه رفته‌اند اما هنوز به چاپ نرسیده‌اند',
    description:
      'بخشی از حافظهٔ تئاتر ایران که به‌صورت کتاب منتشر نشده اما سابقهٔ اجرای صحنه‌ای آن در پایگاه ثبت شده است.',
    category: 'stage',
    list_type: 'dynamic',
    owner_type: 'editorial',
    filter_params: {
      view: 'productions',
      status: 'staged_unpublished',
      sort: 'newest',
    },
    is_published: true,
    is_featured: false,
    display_order: 110,
    item_count: 0,
    is_fallback: true,
  },
];

const ALLOWED_FILTER_KEYS: ReadonlySet<keyof CuratedListFilterParams> = new Set([
  'q',
  'scope',
  'view',
  'sort',
  'grouped',
  'src',
  'lang',
  'relay',
  'tlang',
  'ymin',
  'ymax',
  'wymin',
  'wymax',
  'wycal',
  'pmin',
  'pmax',
  'status',
  'tags',
  'pw',
  'tr',
  'pub',
  'cmin',
  'cmax',
  'mono',
  'dmin',
  'dmax',
  'ages',
  'ver',
  'syn',
  'col',
  'lnk',
  'multi',
  'prod',
  'dir',
  'city',
  'fest',
]);

export function sanitizeFilterParams(
  raw: Record<string, unknown> | null | undefined
): CuratedListFilterParams {
  const result: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return {};
  for (const [key, value] of Object.entries(raw)) {
    if (!ALLOWED_FILTER_KEYS.has(key as keyof CuratedListFilterParams)) continue;
    if (value === null || value === undefined) continue;
    const str = String(value).trim();
    if (!str) continue;
    result[key] = str;
  }
  return result as CuratedListFilterParams;
}

export function parseListFiltersFromCatalogUrl(input: string): CuratedListFilterParams {
  const trimmed = input.trim();
  if (!trimmed) return {};
  let queryString = trimmed;
  try {
    if (trimmed.includes('://')) {
      queryString = new URL(trimmed).search;
    } else if (trimmed.includes('?')) {
      queryString = trimmed.slice(trimmed.indexOf('?'));
    }
  } catch {
    const qIdx = trimmed.indexOf('?');
    queryString = qIdx >= 0 ? trimmed.slice(qIdx) : trimmed;
  }

  const params = new URLSearchParams(queryString.startsWith('?') ? queryString.slice(1) : queryString);
  const raw: Record<string, string> = {};
  params.forEach((value, key) => {
    if (value.trim()) raw[key] = value.trim();
  });
  return sanitizeFilterParams(raw);
}

export function buildCatalogUrlFromListFilters(filterParams: CuratedListFilterParams): string {
  const params = new URLSearchParams();
  const clean = sanitizeFilterParams(filterParams as Record<string, unknown>);
  for (const [key, value] of Object.entries(clean)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/works?${qs}` : '/works';
}

const splitPipeList = (value?: string): string[] =>
  value
    ? value
        .split('|')
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

export function buildSearchQueryFromListParams(filterParams: CuratedListFilterParams): {
  viewMode: CatalogViewMode;
  searchTerm: string;
  searchScope: string;
  sortBy: SortOption;
  groupByWork: boolean;
  filters: SearchFilters;
} {
  const fp = sanitizeFilterParams(filterParams as Record<string, unknown>);
  const viewMode: CatalogViewMode =
    fp.view === 'productions' ? 'productions' : fp.view === 'books' ? 'books' : 'editions';

  const filters: SearchFilters = {
    ...defaultFilters,
    playwrights: splitPipeList(fp.pw),
    translators: splitPipeList(fp.tr),
    publishers: splitPipeList(fp.pub),
    tags: splitPipeList(fp.tags),
    sourceType: fp.src === 'fa' || fp.src === 'translated' ? fp.src : 'all',
    sourceLanguage: fp.lang || 'all',
    relayTranslationOnly: fp.relay === '1',
    translatedFromLanguage: fp.tlang || 'all',
    yearMin: fp.ymin || '',
    yearMax: fp.ymax || '',
    writtenYearMin: fp.wymin || '',
    writtenYearMax: fp.wymax || '',
    writtenYearCalendar: fp.wycal === 'solar' ? 'solar' : 'gregorian',
    pageCountMin: fp.pmin || '',
    pageCountMax: fp.pmax || '',
    status: fp.status || 'all',
    castMin: fp.cmin || '',
    castMax: fp.cmax || '',
    monologueOnly: fp.mono === '1',
    durationMin: fp.dmin || '',
    durationMax: fp.dmax || '',
    ageGroups: splitPipeList(fp.ages),
    verifiedOnly: fp.ver === '1',
    hasSynopsis: fp.syn === '1',
    inCollection: fp.col === '1',
    hasLinks: fp.lnk === '1',
    multipleEditionsOnly: fp.multi === '1',
    hasProductions: fp.prod === '1',
    director: fp.dir || '',
    city: fp.city || '',
    festival: fp.fest || '',
  };

  return {
    viewMode,
    searchTerm: fp.q || '',
    searchScope: fp.scope || 'all',
    sortBy: (fp.sort || 'newest') as SortOption,
    groupByWork: fp.grouped !== '0',
    filters,
  };
}

export function summarizeListFilterParams(filterParams: CuratedListFilterParams): string[] {
  const fp = sanitizeFilterParams(filterParams as Record<string, unknown>);
  const badges: string[] = [];

  if (fp.src === 'fa') badges.push('فارسی تألیفی');
  else if (fp.src === 'translated') badges.push('ترجمه‌شده');

  if (fp.lang && fp.lang !== 'all') {
    badges.push(`زبان مبدأ: ${getSourceLanguageLabel(fp.lang)}`);
  }

  if (fp.wymin || fp.wymax) {
    const cal = fp.wycal === 'solar' ? 'شمسی' : 'میلادی';
    if (fp.wymin && fp.wymax) {
      const minNum = parseInt(fp.wymin, 10);
      const maxNum = parseInt(fp.wymax, 10);
      if (!Number.isNaN(minNum) && minNum < 0 && !Number.isNaN(maxNum) && maxNum < 0) {
        badges.push(`نگارش: ${formatPersianNumber(Math.abs(minNum))} تا ${formatPersianNumber(Math.abs(maxNum))} پ.م`);
      } else {
        badges.push(`نگارش: ${formatPersianYear(fp.wymin)} تا ${formatPersianYear(fp.wymax)} ${cal}`);
      }
    } else if (fp.wymin) {
      badges.push(`نگارش از ${formatPersianYear(fp.wymin)} ${cal}`);
    } else if (fp.wymax) {
      badges.push(`نگارش تا ${formatPersianYear(fp.wymax)} ${cal}`);
    }
  }

  if (fp.ymin || fp.ymax) {
    if (fp.ymin && fp.ymax) {
      badges.push(`چاپ: ${formatPersianYear(fp.ymin)} تا ${formatPersianYear(fp.ymax)}`);
    } else if (fp.ymin) {
      badges.push(`چاپ از ${formatPersianYear(fp.ymin)}`);
    } else if (fp.ymax) {
      badges.push(`چاپ تا ${formatPersianYear(fp.ymax)}`);
    }
  }

  if (fp.mono === '1') badges.push('تک‌نفره (مونولوگ)');
  if (fp.cmin || fp.cmax) {
    if (fp.cmin && fp.cmax) {
      badges.push(`${formatPersianNumber(fp.cmin)} تا ${formatPersianNumber(fp.cmax)} بازیگر`);
    } else if (fp.cmin) {
      badges.push(`حداقل ${formatPersianNumber(fp.cmin)} بازیگر`);
    } else if (fp.cmax) {
      badges.push(`حداکثر ${formatPersianNumber(fp.cmax)} بازیگر`);
    }
  }

  if (fp.dmax && !fp.dmin) badges.push(`تا ${formatPersianNumber(fp.dmax)} دقیقه`);
  else if (fp.dmin && fp.dmax) {
    badges.push(`${formatPersianNumber(fp.dmin)} تا ${formatPersianNumber(fp.dmax)} دقیقه`);
  }

  if (fp.multi === '1') badges.push('چند نسخه / ترجمه');
  if (fp.relay === '1') badges.push('ترجمهٔ باواسطه');
  if (fp.status && fp.status !== 'all') {
    badges.push(getPublicationStatusLabel(fp.status));
  }
  if (fp.tags) {
    splitPipeList(fp.tags).forEach((t) => badges.push(t));
  }
  if (fp.pw) {
    splitPipeList(fp.pw).forEach((p) => badges.push(p));
  }
  if (fp.q) badges.push(`جست‌وجو: ${fp.q}`);

  return badges;
}

function isMissingCuratedListsSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code || '';
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42P01' ||
    code === '42883' ||
    msg.includes('curated_lists') ||
    msg.includes('list_curated_lists') ||
    msg.includes('get_curated_list_detail')
  );
}

function normalizeListRow(row: Record<string, unknown>): CuratedList {
  const category = (['period', 'thematic', 'stage', 'editorial'].includes(String(row.category))
    ? String(row.category)
    : 'thematic') as CuratedListCategory;
  const listType = (row.list_type === 'editorial' ? 'editorial' : 'dynamic') as CuratedListType;
  const ownerType = (row.owner_type === 'user' ? 'user' : 'editorial') as CuratedListOwnerType;

  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title || ''),
    subtitle: row.subtitle ? String(row.subtitle) : null,
    description: row.description ? String(row.description) : null,
    category,
    list_type: listType,
    owner_type: ownerType,
    filter_params: sanitizeFilterParams((row.filter_params as Record<string, unknown>) || {}),
    is_published: Boolean(row.is_published ?? true),
    is_featured: Boolean(row.is_featured ?? false),
    display_order: Number(row.display_order ?? 100),
    item_count: Number(row.item_count ?? 0),
    created_at: row.created_at ? String(row.created_at) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
    is_fallback: false,
  };
}

export async function fetchCuratedLists(
  includeUnpublished = false
): Promise<{ lists: CuratedList[]; isFallback: boolean }> {
  if (!supabase) {
    return { lists: DEFAULT_CURATED_LISTS, isFallback: true };
  }

  const { data, error } = await supabase.rpc('list_curated_lists', {
    p_include_unpublished: includeUnpublished,
  });

  if (error) {
    if (isMissingCuratedListsSchemaError(error)) {
      return { lists: DEFAULT_CURATED_LISTS, isFallback: true };
    }
    throw error;
  }

  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  if (rows.length === 0) {
    return { lists: DEFAULT_CURATED_LISTS, isFallback: false };
  }
  return {
    lists: rows.map(normalizeListRow),
    isFallback: false,
  };
}

export async function fetchCuratedListDetail(slug: string): Promise<CuratedListDetail | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  const fallbackMatch = DEFAULT_CURATED_LISTS.find((l) => l.slug === cleanSlug) || null;

  if (!supabase) {
    return fallbackMatch ? { list: fallbackMatch, items: [] } : null;
  }

  const { data, error } = await supabase.rpc('get_curated_list_detail', {
    p_slug: cleanSlug,
  });

  if (error) {
    if (isMissingCuratedListsSchemaError(error) && fallbackMatch) {
      return { list: fallbackMatch, items: [] };
    }
    throw error;
  }

  if (!data || typeof data !== 'object') {
    return fallbackMatch ? { list: fallbackMatch, items: [] } : null;
  }

  const payload = data as { list?: Record<string, unknown>; items?: CuratedListItem[] };
  if (!payload.list) return null;

  return {
    list: normalizeListRow(payload.list),
    items: Array.isArray(payload.items) ? payload.items : [],
  };
}

export interface UpsertCuratedListInput {
  slug: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  category: CuratedListCategory;
  list_type: CuratedListType;
  filter_params?: CuratedListFilterParams;
  is_published: boolean;
  is_featured: boolean;
  display_order?: number;
}

const CURATED_LIST_RETURNING_COLUMNS =
  'id, slug, title, subtitle, description, category, list_type, owner_type, filter_params, is_published, is_featured, display_order, created_at, updated_at';

export async function createCuratedList(
  input: UpsertCuratedListInput,
  userId?: string | null
): Promise<CuratedList> {
  if (!supabase) throw new Error('Supabase client is not initialized');

  const { data, error } = await supabase
    .from('curated_lists')
    .insert({
      slug: input.slug.trim().toLowerCase(),
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || null,
      description: input.description?.trim() || null,
      category: input.category,
      list_type: input.list_type,
      owner_type: 'editorial',
      filter_params:
        input.list_type === 'dynamic'
          ? sanitizeFilterParams((input.filter_params || {}) as Record<string, unknown>)
          : {},
      is_published: input.is_published,
      is_featured: input.is_featured,
      display_order: input.display_order ?? 100,
      created_by: userId || null,
    })
    .select(CURATED_LIST_RETURNING_COLUMNS)
    .single();

  if (error) throw error;
  return normalizeListRow(data as Record<string, unknown>);
}

export async function updateCuratedList(
  id: string,
  input: Partial<UpsertCuratedListInput>
): Promise<CuratedList> {
  if (!supabase) throw new Error('Supabase client is not initialized');

  const updatePayload: TablesUpdate<'curated_lists'> = {};
  if (input.slug !== undefined) updatePayload.slug = input.slug.trim().toLowerCase();
  if (input.title !== undefined) updatePayload.title = input.title.trim();
  if (input.subtitle !== undefined) updatePayload.subtitle = input.subtitle?.trim() || null;
  if (input.description !== undefined) updatePayload.description = input.description?.trim() || null;
  if (input.category !== undefined) updatePayload.category = input.category;
  if (input.list_type !== undefined) updatePayload.list_type = input.list_type;
  if (input.filter_params !== undefined) {
    updatePayload.filter_params = sanitizeFilterParams(input.filter_params as Record<string, unknown>);
  }
  if (input.is_published !== undefined) updatePayload.is_published = input.is_published;
  if (input.is_featured !== undefined) updatePayload.is_featured = input.is_featured;
  if (input.display_order !== undefined) updatePayload.display_order = input.display_order;

  const { data, error } = await supabase
    .from('curated_lists')
    .update(updatePayload)
    .eq('id', id)
    .select(CURATED_LIST_RETURNING_COLUMNS)
    .single();

  if (error) throw error;
  return normalizeListRow(data as Record<string, unknown>);
}

export async function deleteCuratedList(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase.from('curated_lists').delete().eq('id', id);
  if (error) throw error;
}

export async function addCuratedListItem(params: {
  listId: string;
  editionId: string;
  position: number;
  curatorNote?: string | null;
  userId?: string | null;
}): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase.from('curated_list_items').insert({
    list_id: params.listId,
    edition_id: params.editionId,
    position: params.position,
    curator_note: params.curatorNote?.trim() || null,
    added_by: params.userId || null,
  });
  if (error) throw error;
}

export async function updateCuratedListItemNote(
  itemId: string,
  curatorNote: string
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('curated_list_items')
    .update({ curator_note: curatorNote.trim() || null })
    .eq('id', itemId);
  if (error) throw error;
}

export async function removeCuratedListItem(itemId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase.from('curated_list_items').delete().eq('id', itemId);
  if (error) throw error;
}

export async function swapCuratedListItemPositions(
  first: { id: string; position: number },
  second: { id: string; position: number }
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error: err1 } = await supabase
    .from('curated_list_items')
    .update({ position: second.position })
    .eq('id', first.id);
  if (err1) throw err1;

  const { error: err2 } = await supabase
    .from('curated_list_items')
    .update({ position: first.position })
    .eq('id', second.id);
  if (err2) throw err2;
}
