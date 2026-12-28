import type React from 'react';
import { RefreshCw } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  MODERATION_TABS,
  QUEUE_TABS,
  TOOL_TABS,
  type ModerationTabItem,
} from './moderationHelpers';

export function ModerationSkeleton() {
  return (
    <main className="surface-card rounded-xl p-4 sm:p-6" dir="rtl">
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-lg bg-subtle animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-subtle animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
          <div className="hidden lg:block space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-subtle animate-pulse" />
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-xl border border-border bg-subtle/60 animate-pulse" />
            ))}
          </div>
        </div>
        <span className="sr-only">در حال بارگذاری کارتابل بررسی…</span>
      </div>
    </main>
  );
}

interface ModerationHeaderProps {
  totalOpenTasks: number;
  submissionsCount: number;
  flaggedEditionsCount: number;
  personClaimsCount: number;
  isRefreshing: boolean;
  onRefreshAll: () => void;
}

export function ModerationHeader({
  totalOpenTasks,
  submissionsCount,
  flaggedEditionsCount,
  personClaimsCount,
  isRefreshing,
  onRefreshAll,
}: ModerationHeaderProps) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-ink text-balance">کارتابل بررسی</h1>
        <p className="text-sm text-ink-muted tabular-nums">
          {totalOpenTasks > 0
            ? `${formatPersianNumber(totalOpenTasks)} مورد باز در صف بررسی`
            : 'همهٔ صف‌های بررسی در حال حاضر خالی هستند.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted tabular-nums">
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
          <span>
            درخواست‌ها:{' '}
            <strong className="text-ink font-semibold">
              {formatPersianNumber(submissionsCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-border-strong">·</span>
          <span>
            گزارش‌شده:{' '}
            <strong
              className={
                flaggedEditionsCount > 0
                  ? 'text-danger font-semibold'
                  : 'text-ink font-semibold'
              }
            >
              {formatPersianNumber(flaggedEditionsCount)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-border-strong">·</span>
          <span>
            اتصال پروفایل:{' '}
            <strong className="text-ink font-semibold">
              {formatPersianNumber(personClaimsCount)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onRefreshAll}
          disabled={isRefreshing}
          className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>به‌روزرسانی</span>
        </button>
      </div>
    </header>
  );
}

interface ModerationTabNavProps {
  layout: 'sidebar' | 'mobile';
  activeTab: string;
  tabCounts: Record<string, number>;
  onSelectTab: (tabKey: string) => void;
  onTabKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, tabKey: string) => void;
}

export function ModerationTabNav({
  layout,
  activeTab,
  tabCounts,
  onSelectTab,
  onTabKeyDown,
}: ModerationTabNavProps) {
  const renderTabButton = (tab: ModerationTabItem) => {
    const count = tabCounts[tab.key] || 0;
    const isSelected = activeTab === tab.key;
    const Icon = tab.icon;

    if (layout === 'mobile') {
      return (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={isSelected}
          onClick={() => onSelectTab(tab.key)}
          onKeyDown={(e) => onTabKeyDown(e, tab.key)}
          className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer ${
            isSelected
              ? 'bg-accent text-accent-fg'
              : 'bg-subtle dark:bg-canvas/70 text-ink-muted hover:text-ink'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{tab.label}</span>
          {count > 0 && (
            <span
              className={`tabular-nums text-xs ${
                isSelected ? 'text-accent-fg/90 font-semibold' : 'text-ink-muted'
              }`}
            >
              ({formatPersianNumber(count)})
            </span>
          )}
        </button>
      );
    }

    return (
      <button
        key={tab.key}
        type="button"
        role="tab"
        aria-selected={isSelected}
        onClick={() => onSelectTab(tab.key)}
        onKeyDown={(e) => onTabKeyDown(e, tab.key)}
        className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 text-start transition-colors duration-150 cursor-pointer whitespace-nowrap ${
          isSelected
            ? 'bg-accent-soft text-accent font-semibold'
            : 'text-ink-muted hover:text-ink hover:bg-subtle dark:hover:bg-elevated'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{tab.label}</span>
        </span>
        {count > 0 && (
          <span
            className={`text-xs tabular-nums shrink-0 ${
              isSelected ? 'text-accent font-bold' : 'text-ink-muted'
            }`}
          >
            {formatPersianNumber(count)}
          </span>
        )}
      </button>
    );
  };

  if (layout === 'mobile') {
    return (
      <div
        role="tablist"
        aria-label="بخش‌های کارتابل بررسی"
        className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1"
      >
        {MODERATION_TABS.map(renderTabButton)}
      </div>
    );
  }

  return (
    <aside className="sticky top-20 space-y-5" aria-label="ناوبری کارتابل بررسی">
      <div role="tablist" aria-orientation="vertical" aria-label="صف‌های بررسی" className="space-y-1">
        <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">صف‌های بررسی</p>
        {QUEUE_TABS.map(renderTabButton)}
      </div>

      <div
        className="border-t border-border pt-4 space-y-1"
        role="tablist"
        aria-orientation="vertical"
        aria-label="ابزارهای ویراستاری"
      >
        <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">ابزارهای ویراستاری</p>
        {TOOL_TABS.map(renderTabButton)}
      </div>
    </aside>
  );
}
