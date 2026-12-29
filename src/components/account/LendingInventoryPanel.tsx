import React from 'react';
import { Link } from 'react-router-dom';
import { Library, Pencil, Search } from 'lucide-react';
import {
  formatBibliographicLine,
  getEffectiveLendingStatus,
  type LendingInventoryFilter,
} from '../../utils/lendingDashboard';
import { formatPersianNumber } from '../../utils/bilingual';
import { getLendingDueState } from '../../utils/notifications';
import { LENDING_STATUS_OPTIONS, getLendingStatusLabel } from '../../constants/editionConstants';
import type { LendingStatus, UserLibraryEntry } from '../../types';

const INVENTORY_FILTERS: Array<{ id: LendingInventoryFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'lent', label: 'امانت‌داده‌شده' },
  { id: 'available', label: 'موجود برای امانت' },
  { id: 'private', label: 'خصوصی' },
];

export interface LendingInventoryPanelProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  totalOwnedCount: number;
  ownedPlays: UserLibraryEntry[];
  visibleInventory: UserLibraryEntry[];
  inventoryFilter: LendingInventoryFilter;
  onFilterChange: (filter: LendingInventoryFilter) => void;
  inventoryCounts: Record<LendingInventoryFilter, number>;
  inventorySearch: string;
  onSearchChange: (value: string) => void;
  busyEditionId: string | null;
  onSetLendingStatus: (entry: UserLibraryEntry, nextStatus: LendingStatus) => void;
  onEditEntry: (entry: UserLibraryEntry) => void;
  onSwitchToLibraryList: () => void;
}

export default function LendingInventoryPanel({
  sectionRef,
  totalOwnedCount,
  ownedPlays,
  visibleInventory,
  inventoryFilter,
  onFilterChange,
  inventoryCounts,
  inventorySearch,
  onSearchChange,
  busyEditionId,
  onSetLendingStatus,
  onEditEntry,
  onSwitchToLibraryList,
}: LendingInventoryPanelProps) {
  return (
    <section
      ref={sectionRef}
      className="surface-card rounded-xl p-4 sm:p-5 space-y-4"
      aria-labelledby="physical-inventory-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h2
            id="physical-inventory-heading"
            className="text-base font-bold text-ink flex items-center gap-2"
          >
            <Library className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>مدیریت وضعیت امانت نسخه‌های شخصی</span>
            <span className="text-xs font-semibold text-ink-muted tabular-nums">
              ({formatPersianNumber(totalOwnedCount)})
            </span>
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            وضعیت امانت هر نسخهٔ چاپی را مستقیماً تغییر دهید؛ نسخه‌های «خصوصی» به هیچ کاربری نمایش داده نمی‌شوند.
          </p>
        </div>
      </div>

      {ownedPlays.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <p className="text-sm font-medium text-ink">
            هنوز هیچ نمایشنامه‌ای را به‌عنوان «دارم» ثبت نکرده‌اید
          </p>
          <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
            برای فعال کردن امانت یا پیگیری نسخه‌های چاپی خود، ابتدا در فهرست کتابخانه یا صفحهٔ هر نمایشنامه گزینهٔ «دارم» را فعال کنید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onSwitchToLibraryList}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
            >
              رفتن به فهرست کتابخانه
            </button>
            <Link
              to="/works"
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold inline-flex items-center transition-colors"
            >
              مرور کاتالوگ نمایشنامه‌ها
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="فیلتر وضعیت امانت نسخه‌های شخصی"
              className="flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border overflow-x-auto"
            >
              {INVENTORY_FILTERS.map((f) => {
                const active = inventoryFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onFilterChange(f.id)}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="ms-1 font-medium text-ink-muted">
                      ({formatPersianNumber(inventoryCounts[f.id])})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={inventorySearch}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="جست‌وجو در نسخه‌های شخصی…"
                aria-label="جست‌وجو در نسخه‌های شخصی"
                className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-1.5 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>

          {visibleInventory.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-ink-muted">
                نسخه‌ای با این فیلتر یا عبارت جست‌وجو یافت نشد.
              </p>
              <button
                type="button"
                onClick={() => {
                  onFilterChange('all');
                  onSearchChange('');
                }}
                className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
              >
                نمایش همهٔ نسخه‌های شخصی
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {visibleInventory.map((entry) => {
                const status = getEffectiveLendingStatus(entry);
                const isBusy = busyEditionId === entry.edition_id;
                const bibLine = formatBibliographicLine(entry);

                return (
                  <li
                    key={entry.edition_id}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <Link
                          to={`/play/${entry.edition_id}`}
                          className="text-sm font-bold text-ink hover:text-accent transition-colors"
                        >
                          <bdi>{entry.title_fa}</bdi>
                        </Link>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap ${
                            status === 'lent'
                              ? 'text-warning'
                              : status === 'available'
                                ? 'text-success'
                                : 'text-ink-muted'
                          }`}
                        >
                          · {getLendingStatusLabel(status)}
                        </span>
                      </div>
                      {bibLine && (
                        <p className="text-xs text-ink-muted tabular-nums">{bibLine}</p>
                      )}
                      {status === 'lent' && entry.lending_due_at && (() => {
                        const dueState = getLendingDueState(entry.lending_due_at);
                        if (dueState.kind === 'none') return null;
                        return (
                          <p
                            className={`text-xs tabular-nums ${
                              dueState.kind === 'overdue'
                                ? 'font-semibold text-danger'
                                : dueState.kind === 'due_soon'
                                  ? 'font-semibold text-warning'
                                  : 'text-ink-muted'
                            }`}
                          >
                            {dueState.label}
                          </p>
                        );
                      })()}
                      {status === 'lent' && entry.borrower_note && (
                        <p className="text-xs text-ink-muted">
                          <span className="font-semibold text-ink me-1">یادداشت خصوصی:</span>
                          <bdi>{entry.borrower_note}</bdi>
                        </p>
                      )}
                      {status === 'available' && entry.lending_terms && (
                        <p className="text-xs text-ink-muted">
                          <span className="font-semibold text-ink me-1">شرایط امانت:</span>
                          <bdi>{entry.lending_terms}</bdi>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`تغییر وضعیت امانت ${entry.title_fa}`}
                        value={status}
                        disabled={isBusy}
                        onChange={(e) =>
                          onSetLendingStatus(entry, e.target.value as LendingStatus)
                        }
                        className="min-h-[44px] sm:min-h-[36px] ps-2.5 py-1 text-xs font-semibold border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-50"
                      >
                        {LENDING_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => onEditEntry(entry)}
                        className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>جزئیات</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
