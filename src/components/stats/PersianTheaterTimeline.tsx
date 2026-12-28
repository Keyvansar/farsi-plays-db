import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CalendarRange,
  Feather,
  MapPin,
  Plus,
  Theater,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fetchProductions } from '../../hooks/useSearchProductions';
import {
  formatPersianNumber,
  formatPersianYear,
  mirrorHorizontalInRTL,
} from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import {
  buildTheaterTimelineData,
  THEATER_TIMELINE_ERAS,
  type TimelineStatBucket,
} from '../../utils/theaterTimeline';
import type { Edition, SearchFilters } from '../../types';

const EMPTY_PRODUCTION_FILTERS: SearchFilters = {
  playwrights: [],
  translators: [],
  publishers: [],
  sourceType: 'all',
  sourceLanguage: 'all',
  relayTranslationOnly: false,
  translatedFromLanguage: 'all',
  yearMin: '',
  yearMax: '',
  writtenYearMin: '',
  writtenYearMax: '',
  writtenYearCalendar: 'gregorian',
  pageCountMin: '',
  pageCountMax: '',
  status: '',
  tags: [],
  castMin: '',
  castMax: '',
  castWomenMin: '',
  castWomenMax: '',
  castMenMin: '',
  castMenMax: '',
  castNonspecificMin: '',
  castNonspecificMax: '',
  monologueOnly: false,
  durationMin: '',
  durationMax: '',
  ageGroups: [],
  verifiedOnly: false,
  hasSynopsis: false,
  inCollection: false,
  hasLinks: false,
  multipleEditionsOnly: false,
  hasProductions: false,
  city: '',
  director: '',
  festival: '',
};

async function fetchTimelineProductions(): Promise<Edition[]> {
  if (!supabase) return [];
  try {
    const res = await fetchProductions({
      searchTerm: '',
      filters: EMPTY_PRODUCTION_FILTERS,
      page: 1,
      pageSize: 100,
      sortBy: 'newest',
    });
    return Array.isArray(res.results) ? res.results : [];
  } catch {
    return [];
  }
}

interface PersianTheaterTimelineProps {
  writtenSolarDecades?: TimelineStatBucket[];
  publicationDecades?: TimelineStatBucket[];
}

export default function PersianTheaterTimeline({
  writtenSolarDecades = [],
  publicationDecades = [],
}: PersianTheaterTimelineProps) {
  const { data: stagedEditions = [], isLoading: productionsLoading } = useQuery<Edition[]>({
    queryKey: ['stats_timeline_productions'],
    queryFn: fetchTimelineProductions,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const timeline = useMemo(
    () =>
      buildTheaterTimelineData({
        writtenSolarDecades,
        publicationDecades,
        stagedEditions,
      }),
    [writtenSolarDecades, publicationDecades, stagedEditions]
  );

  const [selectedEraId, setSelectedEraId] = useState<string | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeEraId = selectedEraId ?? timeline.defaultEraId;
  const activeEra =
    timeline.eras.find((e) => e.id === activeEraId) ?? timeline.eras[0];

  const handleEraKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const ids = THEATER_TIMELINE_ERAS.map((item) => item.id);
    const idx = ids.indexOf(activeEra.id);
    if (idx === -1) return;
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    let nextId: string | null = null;
    if (action === 'next') {
      nextId = ids[(idx + 1) % ids.length];
    } else if (action === 'prev') {
      nextId = ids[(idx - 1 + ids.length) % ids.length];
    } else if (e.key === 'Home') {
      nextId = ids[0];
    } else if (e.key === 'End') {
      nextId = ids[ids.length - 1];
    }
    if (!nextId) return;
    e.preventDefault();
    setSelectedEraId(nextId);
    tabRefs.current[nextId]?.focus();
  };

  return (
    <section
      id="timeline"
      aria-labelledby="theater-timeline-heading"
      className="surface-card rounded-xl p-4 sm:p-6 space-y-5"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-accent flex items-center gap-1.5">
            <CalendarRange className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>گاه‌شمار تصویری تئاتر فارسی (تقویم شمسی)</span>
          </p>
          <h2 id="theater-timeline-heading" className="text-lg sm:text-xl font-bold text-ink">
            سیر دوره‌های نمایشنامه‌نویسی، چاپ و اجرا در ایران
          </h2>
          <p className="text-xs text-ink-muted leading-relaxed max-w-2xl">
            هر دوره را انتخاب کنید تا نسبت آثار نوشته‌شده، چاپ‌های ثبت‌شده و اجراهای صحنه‌ای آن بازه را ببینید و مستقیم به فهرست آثارش بروید.
          </p>
        </div>

        {/* Inline Series Legend (zero pills) */}
        <div
          aria-label="راهنمای رنگ‌های گاه‌شمار"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-muted tabular-nums shrink-0"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-accent shrink-0" aria-hidden="true" />
            <span>نگارش ({formatPersianNumber(timeline.totalWrittenSolar)})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-ink/60 dark:bg-ink/70 shrink-0" aria-hidden="true" />
            <span>چاپ ({formatPersianNumber(timeline.totalPublishedSolar)})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-warning shrink-0" aria-hidden="true" />
            <span>اجرا ({formatPersianNumber(timeline.totalStagedSolar)})</span>
          </span>
        </div>
      </div>

      {/* Interactive Chronological Era Rail */}
      <div className="relative">
        <div
          className="hidden lg:block absolute inset-x-6 top-[22px] h-px bg-border pointer-events-none"
          aria-hidden="true"
        />
        <div
          role="tablist"
          aria-label="دوره‌های تاریخی تئاتر فارسی"
          className="flex lg:grid lg:grid-cols-6 gap-2.5 overflow-x-auto pb-1.5 lg:pb-0 snap-x snap-mandatory"
        >
          {timeline.eras.map((era) => {
            const selected = era.id === activeEra.id;
            const activityPct =
              era.totalActivity > 0
                ? Math.max(8, Math.round((era.totalActivity / timeline.maxEraActivity) * 100))
                : 0;

            return (
              <button
                key={era.id}
                ref={(el) => {
                  tabRefs.current[era.id] = el;
                }}
                id={`timeline-tab-${era.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`timeline-panel-${era.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setSelectedEraId(era.id)}
                onKeyDown={handleEraKeyDown}
                className={`relative snap-start shrink-0 w-[168px] sm:w-[184px] lg:w-auto min-h-[88px] p-3 rounded-xl border text-start flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-accent-soft/75 dark:bg-accent-soft border-accent text-ink shadow-xs'
                    : 'bg-surface dark:bg-canvas/55 border-border text-ink hover:border-border-strong hover:bg-subtle/50 dark:hover:bg-elevated/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      selected ? 'text-accent' : 'text-ink-muted'
                    }`}
                  >
                    {era.indexLabel}
                  </span>
                  <span className="text-[11px] font-semibold text-ink-muted tabular-nums whitespace-nowrap">
                    {era.yearRangeLabel}
                  </span>
                </div>

                <span
                  className={`text-xs sm:text-sm font-bold leading-snug line-clamp-2 ${
                    selected ? 'text-accent' : 'text-ink'
                  }`}
                  title={era.shortTitle}
                >
                  {era.shortTitle}
                </span>

                <div className="space-y-1 w-full">
                  <div className="h-1.5 w-full rounded-full bg-subtle dark:bg-canvas/85 overflow-hidden" aria-hidden="true">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        selected ? 'bg-accent' : 'bg-ink/35 dark:bg-ink/45'
                      }`}
                      style={{ width: `${activityPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                    <span>{formatPersianNumber(era.totalActivity)} رکورد</span>
                    {era.stagedCount > 0 && (
                      <span className="text-warning font-semibold">
                        {formatPersianNumber(era.stagedCount)} اجرا
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Era Editorial Canvas */}
      <div
        id={`timeline-panel-${activeEra.id}`}
        role="tabpanel"
        aria-labelledby={`timeline-tab-${activeEra.id}`}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-border"
      >
        {/* Start Column: Historical Context, Unboxed Metrics & Century Decade Chart */}
        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-ink">
                <span className="text-accent tabular-nums me-2">{activeEra.indexLabel} /</span>
                {activeEra.title}
              </h3>
              <span className="text-xs font-semibold text-ink-muted tabular-nums">
                {activeEra.yearRangeLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              {activeEra.summary}
            </p>
            <p className="text-xs text-ink-muted">
              <span className="font-semibold text-ink">نقاط عطف: </span>
              {activeEra.milestones.join(' · ')}
            </p>
          </div>

          {/* 3 Unboxed Archival Metrics */}
          <dl className="grid grid-cols-3 gap-2 sm:gap-3 py-3 border-y border-border">
            <div className="min-w-0">
              <dt className="text-[11px] sm:text-xs text-ink-muted flex items-start sm:items-center gap-1 leading-snug">
                <Feather className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
                <span>نگارش (شمسی)</span>
              </dt>
              <dd className="text-lg sm:text-xl font-extrabold text-ink tabular-nums mt-1">
                {formatPersianNumber(activeEra.writtenCount)}
              </dd>
            </div>
            <div className="min-w-0 border-s border-border ps-2 sm:ps-3">
              <dt className="text-[11px] sm:text-xs text-ink-muted flex items-start sm:items-center gap-1 leading-snug">
                <BookOpen className="w-3.5 h-3.5 text-ink-muted shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
                <span>چاپ در ایران</span>
              </dt>
              <dd className="text-lg sm:text-xl font-extrabold text-ink tabular-nums mt-1">
                {formatPersianNumber(activeEra.publishedCount)}
              </dd>
            </div>
            <div className="min-w-0 border-s border-border ps-2 sm:ps-3">
              <dt className="text-[11px] sm:text-xs text-ink-muted flex items-start sm:items-center gap-1 leading-snug">
                <Theater className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
                <span>اجرای صحنه‌ای</span>
              </dt>
              <dd className="text-lg sm:text-xl font-extrabold text-ink tabular-nums mt-1">
                {formatPersianNumber(activeEra.stagedCount)}
              </dd>
            </div>
          </dl>

          {/* Proportional Century Decade Comparison Chart */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
              <span className="font-semibold text-ink">مقایسهٔ دهه‌های شمسی در کل آرشیو</span>
              <span className="text-ink-muted">
                دهه‌های دورهٔ انتخاب‌شده برجسته‌اند
                <span className="sm:hidden"> · برای دیدن همهٔ دهه‌ها به چپ و راست بکشید</span>
              </span>
            </div>

            <div
              className="overflow-x-auto pb-1"
              aria-label="نمودار مقایسه‌ای دهه‌های شمسی نگارش، چاپ و اجرا"
            >
              <div className="min-w-[528px] grid grid-flow-col auto-cols-fr gap-1.5 items-end pt-3 px-2 pb-2 rounded-xl bg-subtle/55 dark:bg-canvas/75 border border-border">
                {timeline.decades.map((d) => {
                  const inActiveEra = d.eraId === activeEra.id;
                  const writtenH =
                    d.writtenCount > 0
                      ? Math.max(8, Math.round((d.writtenCount / timeline.maxDecadeValue) * 88))
                      : 0;
                  const pubH =
                    d.publishedCount > 0
                      ? Math.max(8, Math.round((d.publishedCount / timeline.maxDecadeValue) * 88))
                      : 0;
                  const stagedH =
                    d.stagedCount > 0
                      ? Math.max(10, Math.round((d.stagedCount / timeline.maxDecadeValue) * 88))
                      : 0;

                  return (
                    <button
                      key={d.decade}
                      type="button"
                      aria-pressed={inActiveEra}
                      onClick={() => setSelectedEraId(d.eraId)}
                      title={`دههٔ ${formatPersianYear(d.decade)} — نگارش: ${formatPersianNumber(d.writtenCount)}، چاپ: ${formatPersianNumber(d.publishedCount)}، اجرا: ${formatPersianNumber(d.stagedCount)}`}
                      className={`group flex flex-col items-center gap-1.5 py-1.5 px-1 rounded-lg border transition-colors cursor-pointer ${
                        inActiveEra
                          ? 'bg-surface dark:bg-elevated border-accent/45 dark:border-accent/60 shadow-2xs'
                          : 'border-transparent hover:bg-surface/65 dark:hover:bg-elevated/55'
                      }`}
                    >
                      <div className="h-[92px] flex items-end justify-center gap-0.5 w-full">
                        <span
                          className={`w-2 rounded-t-xs transition-all duration-300 ${
                            inActiveEra
                              ? 'bg-accent'
                              : 'bg-accent/40 dark:bg-accent/45 group-hover:bg-accent/75'
                          }`}
                          style={{ height: `${writtenH}px` }}
                          aria-hidden="true"
                        />
                        <span
                          className={`w-2 rounded-t-xs transition-all duration-300 ${
                            inActiveEra
                              ? 'bg-ink/60 dark:bg-ink/70'
                              : 'bg-ink/25 dark:bg-ink/35 group-hover:bg-ink/50'
                          }`}
                          style={{ height: `${pubH}px` }}
                          aria-hidden="true"
                        />
                        <span
                          className={`w-2 rounded-t-xs transition-all duration-300 ${
                            inActiveEra
                              ? 'bg-warning'
                              : 'bg-warning/45 dark:bg-warning/50 group-hover:bg-warning/75'
                          }`}
                          style={{ height: `${stagedH}px` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span
                        className={`text-[11px] tabular-nums ${
                          inActiveEra ? 'font-bold text-accent' : 'text-ink-muted'
                        }`}
                      >
                        {formatPersianYear(d.decade)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Direct Catalog Exploration Links */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              to={activeEra.publishedHref}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors"
            >
              <span>مرور چاپ‌های این دوره</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              to={activeEra.writtenHref}
              className="flex-1 sm:flex-none inline-flex items-center justify-center text-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
            >
              <span>آثار نوشته‌شده در این دوره</span>
            </Link>
            <Link
              to={activeEra.productionsHref}
              className="flex-1 sm:flex-none inline-flex items-center justify-center text-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
            >
              <span>اجراهای صحنه‌ای دوره</span>
            </Link>
          </div>
        </div>

        {/* End Column: Catalog Stagings in This Era */}
        <div className="lg:col-span-5 lg:border-s lg:border-border lg:ps-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <Theater className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>اجراهای ثبت‌شده در این دوره</span>
            </h4>
            {activeEra.stagings.length > 0 && (
              <span className="text-xs text-ink-muted tabular-nums">
                {formatPersianNumber(activeEra.stagings.length)} اجرا
              </span>
            )}
          </div>

          {productionsLoading ? (
            <div className="space-y-2.5 animate-pulse" role="status" aria-live="polite">
              <div className="h-14 rounded-lg bg-subtle dark:bg-canvas/70" />
              <div className="h-14 rounded-lg bg-subtle dark:bg-canvas/70" />
              <div className="h-14 rounded-lg bg-subtle dark:bg-canvas/70" />
            </div>
          ) : activeEra.stagings.length === 0 ? (
            <div className="p-4 rounded-xl bg-subtle/50 dark:bg-canvas/55 border border-border space-y-2.5">
              <p className="text-xs text-ink-muted leading-relaxed">
                هنوز اجرای صحنه‌ای با سال شمسی در بازهٔ {activeEra.yearRangeLabel} ثبت نشده است. اگر اطلاعات اجرای تئاتری از این دوره را در دست دارید، می‌توانید به آرشیو بیفزایید.
              </p>
              <Link
                to="/submit?kind=staged"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-accent hover:underline"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ثبت اجرای صحنه‌ای از این دوره</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <ul className="divide-y divide-border">
                {activeEra.stagings.slice(0, 6).map((item) => {
                  const metaBits = [
                    item.directorFa.length > 0
                      ? `کارگردان: ${joinNamesFromArray(item.directorFa)}`
                      : null,
                    item.playwrightFa.length > 0
                      ? `نویسنده: ${joinNamesFromArray(item.playwrightFa)}`
                      : null,
                  ].filter(Boolean);

                  const locationBits = [item.venue, item.city, item.festival].filter(Boolean);

                  return (
                    <li key={item.id} className="py-1.5 first:pt-0 last:pb-0">
                      <Link
                        to={`/play/${item.editionId}`}
                        className="group flex items-start justify-between gap-3 min-h-[44px] rounded-lg py-2 px-1.5 -mx-1.5 hover:bg-subtle/60 dark:hover:bg-elevated/60 transition-colors"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs sm:text-sm font-bold text-ink group-hover:text-accent transition-colors truncate" title={item.titleFa}>
                            <bdi>{item.titleFa}</bdi>
                          </p>
                          {metaBits.length > 0 && (
                            <p className="text-xs text-ink-muted truncate" title={metaBits.join(' · ')}>
                              {metaBits.join(' · ')}
                            </p>
                          )}
                          {locationBits.length > 0 && (
                            <p className="text-[11px] text-ink-muted flex items-center gap-1 truncate" title={locationBits.join('، ')}>
                              <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span className="truncate">{locationBits.join('، ')}</span>
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-bold text-accent tabular-nums shrink-0 pt-0.5">
                          {formatPersianYear(item.yearSolar)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {activeEra.stagings.length > 6 && (
                <Link
                  to={activeEra.productionsHref}
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-accent hover:underline"
                >
                  <span>
                    مشاهدهٔ همهٔ {formatPersianNumber(activeEra.stagings.length)} اجرای این دوره
                  </span>
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
