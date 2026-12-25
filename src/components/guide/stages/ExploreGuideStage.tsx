import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Building2, ListFilter, UserRound } from 'lucide-react';
import { formatPersianNumber, formatPersianYear } from '../../../utils/bilingual';
import type { GuideStageProps } from './types';

type CreatorRoleFilter = 'all' | 'playwright' | 'translator' | 'director';

function formatDecadeLabel(label: string): string {
  return label.replace(/\d+/g, (digits) => formatPersianYear(digits));
}

export default function ExploreGuideStage({
  stepIndex,
  resetCounter,
  onUserInteract,
  catalogData,
}: GuideStageProps) {
  const [roleFilter, setRoleFilter] = useState<CreatorRoleFilter>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>(
    catalogData.exploreCollections[0]?.id ?? ''
  );

  if (stepIndex === 0) {
    const creator = catalogData.featuredCreator;
    if (!creator) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
          نمایهٔ پدیدآورنده در این لحظه در دسترس نیست.
        </div>
      );
    }

    const visibleWorks =
      roleFilter === 'all'
        ? creator.works
        : creator.works.filter((item) => item.role === roleFilter);

    const roleTabs: Array<{ id: CreatorRoleFilter; label: string; count: number }> = [
      { id: 'all', label: 'همه نقش‌ها', count: creator.counts.all },
      ...(creator.counts.playwright > 0
        ? [{ id: 'playwright' as const, label: 'نمایشنامه‌نویس', count: creator.counts.playwright }]
        : []),
      ...(creator.counts.translator > 0
        ? [{ id: 'translator' as const, label: 'مترجم', count: creator.counts.translator }]
        : []),
      ...(creator.counts.director > 0
        ? [{ id: 'director' as const, label: 'کارگردان', count: creator.counts.director }]
        : []),
    ];

    return (
      <div key={`explore-0-${resetCounter}`} className="guide-stage-enter space-y-3.5">
        <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <UserRound className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-ink">
                <Link
                  to={`/person/${encodeURIComponent(creator.name)}`}
                  className="hover:text-accent transition-colors"
                >
                  {creator.name}
                </Link>
              </h3>
              <p className="text-xs text-ink-muted">{creator.rolesSummary}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {roleTabs.map((tab) => {
              const active = roleFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onUserInteract();
                    setRoleFilter(tab.id);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'border-accent bg-accent text-accent-fg'
                      : 'border-border bg-subtle/60 dark:bg-canvas/65 text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label} ({formatPersianNumber(tab.count)})
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          {visibleWorks.slice(0, 4).map((work, idx) => (
            <Link
              key={`${work.id}-${roleFilter}`}
              to={work.to}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="guide-item-enter surface-card rounded-xl dark:bg-elevated/85 hover:border-accent px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-ink">{work.title}</div>
                {work.meta && (
                  <div className="text-xs text-ink-muted mt-0.5 tabular-nums">
                    {work.meta.replace(/\d{4}/g, (y) => formatPersianYear(y))}
                  </div>
                )}
              </div>
              <span className="text-xs font-medium text-accent shrink-0">{work.roleLabel}</span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    const collections = catalogData.exploreCollections;
    if (collections.length === 0) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
          فهرست‌ها و کاتالوگ ناشران در این لحظه در دسترس نیست.
        </div>
      );
    }

    const activeCollection =
      collections.find((c) => c.id === selectedCollectionId) ?? collections[0];

    return (
      <div key={`explore-1-${resetCounter}`} className="guide-stage-enter space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {collections.map((item) => {
            const active = item.id === activeCollection.id;
            const Icon = item.kind === 'publisher' ? Building2 : ListFilter;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  onUserInteract();
                  setSelectedCollectionId(item.id);
                }}
                className={`text-right p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'border-accent bg-accent-soft/75 dark:bg-accent-soft text-ink'
                    : 'border-border bg-surface dark:bg-elevated/85 text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-accent' : 'text-ink-muted'}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {item.count > 0 && (
                    <span className="text-xs tabular-nums font-semibold">
                      {formatPersianNumber(item.count)} اثر
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-ink leading-5">{item.title}</div>
              </button>
            );
          })}
        </div>

        <div className="surface-card rounded-xl dark:bg-elevated/90 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-border/70">
            <Link
              to={activeCollection.to}
              className="font-bold text-ink hover:text-accent transition-colors"
            >
              {activeCollection.title}
            </Link>
            {activeCollection.count > 0 && (
              <span className="text-ink-muted tabular-nums shrink-0">
                نمونه از {formatPersianNumber(activeCollection.count)} نمایشنامه
              </span>
            )}
          </div>
          {activeCollection.plays.map((play, idx) => (
            <Link
              key={`${activeCollection.id}-${play.id}`}
              to={play.to}
              style={{ animationDelay: `${idx * 50}ms` }}
              className="guide-item-enter block px-3 py-2 rounded-lg bg-subtle/60 dark:bg-canvas/60 hover:bg-subtle dark:hover:bg-subtle/60 text-xs transition-colors"
            >
              <span className="font-semibold text-ink">{play.title}</span>
              {play.subtitle && (
                <span className="text-ink-muted"> · {play.subtitle}</span>
              )}
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // Step 2: Real Catalog Analytics Visualization from get_catalog_stats
  const stats = catalogData.stats;
  if (!stats) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
        آمار کاتالوگ در این لحظه در دسترس نیست.
      </div>
    );
  }

  const decades = (stats.by_decade || []).slice(-5);
  const maxDecadeCount = Math.max(...decades.map((d) => d.count), 1);

  const totalByLang = (stats.by_language || []).reduce((sum, item) => sum + item.count, 0);
  const farsiCount =
    (stats.by_language || []).find((item) => item.key === 'fa' || item.label === 'fa')?.count ?? 0;
  const originalPercent = totalByLang > 0 ? Math.round((farsiCount / totalByLang) * 100) : 0;
  const translatedPercent = totalByLang > 0 ? Math.max(0, 100 - originalPercent) : 0;

  return (
    <div key={`explore-2-${resetCounter}`} className="guide-stage-enter space-y-3.5">
      <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <BarChart3 className="w-4 h-4 text-accent" strokeWidth={1.8} aria-hidden="true" />
            <span>روند انتشار نمایشنامه‌ها در کاتالوگ (آمار زنده)</span>
          </div>
          <span className="text-ink-muted tabular-nums">
            {formatPersianNumber(stats.totals.editions)} نسخه
          </span>
        </div>

        <div className="space-y-2.5">
          {decades.map((row, idx) => {
            const pct = Math.max(8, Math.round((row.count / maxDecadeCount) * 100));
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-ink font-medium">{formatDecadeLabel(row.label)}</span>
                  <span className="text-ink-muted">{formatPersianNumber(row.count)} چاپ</span>
                </div>
                <div className="h-2.5 rounded-full bg-subtle dark:bg-canvas/80 overflow-hidden">
                  <div
                    className="guide-bar-grow h-full rounded-full bg-accent origin-right"
                    style={{
                      width: `${pct}%`,
                      animationDelay: `${idx * 70}ms`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-border/70 grid grid-cols-2 gap-3 text-xs tabular-nums">
          <div className="p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/60">
            <div className="text-ink-muted">نسبت ترجمه و تألیف</div>
            <div className="text-sm font-extrabold text-ink mt-0.5">
              {formatPersianNumber(translatedPercent)}٪ ترجمه ·{' '}
              {formatPersianNumber(originalPercent)}٪ تألیف
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/60">
            <div className="text-ink-muted">گسترهٔ آرشیو</div>
            <div className="text-sm font-extrabold text-ink mt-0.5">
              {formatPersianNumber(stats.totals.works)} اثر ·{' '}
              {formatPersianNumber(stats.totals.publishers)} ناشر
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
