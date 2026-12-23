import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Search } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  isAdminMigrationMissingError,
  searchAdminMergeCandidates,
  type MergeCandidateItem,
  type MergeEntityKind,
} from './adminActions';
import { getCandidateHref, type MergeKindMeta } from './adminMergeConfig';

interface MergeCandidatePickerProps {
  roleLabel: string;
  roleTone: 'danger' | 'success';
  kindMeta: MergeKindMeta;
  kind: MergeEntityKind;
  query: string;
  onQueryChange: (val: string) => void;
  selected: MergeCandidateItem | null;
  disabledId?: string;
  onSelect: (item: MergeCandidateItem) => void;
  onClear: () => void;
}

export default function MergeCandidatePicker({
  roleLabel,
  roleTone,
  kindMeta,
  kind,
  query,
  onQueryChange,
  selected,
  disabledId,
  onSelect,
  onClear,
}: MergeCandidatePickerProps) {
  const { data: candidates = [], isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'merge_candidates', kind, query.trim()],
    queryFn: () => searchAdminMergeCandidates(kind, query, 15),
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const migrationMissing = isAdminMigrationMissingError(error);
  const selectedHref = selected ? getCandidateHref(kind, selected) : null;

  return (
    <div className="border border-border rounded-xl bg-surface overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-border bg-subtle/40 flex items-center justify-between gap-2">
        <span
          className={`text-xs font-bold ${
            roleTone === 'danger' ? 'text-danger' : 'text-success'
          }`}
        >
          {roleLabel}
        </span>
        {selected && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
          >
            تغییر انتخاب
          </button>
        )}
      </div>

      {selected ? (
        <div className="p-4 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-base font-bold text-ink break-words">
              <bdi>{selected.title}</bdi>
            </h4>
            {selectedHref && (
              <Link
                to={selectedHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>مشاهده</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
          {selected.subtitle && (
            <p className="text-xs text-ink-muted break-words">{selected.subtitle}</p>
          )}
          <p className="text-xs text-ink-muted tabular-nums">
            {selected.meta && (
              <>
                <bdi dir="ltr">{selected.meta}</bdi>
                <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
              </>
            )}
            <span>
              {formatPersianNumber(selected.related_count)} {kindMeta.countUnit}
            </span>
          </p>
        </div>
      ) : (
        <div className="p-3 space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={kindMeta.searchHint}
              aria-label={`جست‌وجو برای ${roleLabel}`}
              className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          {migrationMissing ? (
            <p className="text-xs text-warning px-1 py-4 text-center">
              برای فعال شدن ابزار ادغام، فایل مهاجرت{' '}
              <code dir="ltr" className="font-mono text-[11px]">
                20261218050000_admin_merge_fields_and_publishers.sql
              </code>{' '}
              را اجرا کنید.
            </p>
          ) : isLoading ? (
            <div className="space-y-2 py-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-subtle animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <p className="text-xs text-danger py-4 text-center">
              خطا در جست‌وجوی رکوردها.
            </p>
          ) : candidates.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              موردی یافت نشد.
            </p>
          ) : (
            <ul className="divide-y divide-border max-h-64 overflow-y-auto -mx-3 border-t border-border">
              {candidates.map((item) => {
                const isDisabled = Boolean(disabledId && item.id === disabledId);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => onSelect(item)}
                      className={`w-full text-start px-4 py-2.5 transition-colors flex items-baseline justify-between gap-2 ${
                        isDisabled
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-subtle/60 cursor-pointer'
                      }`}
                    >
                      <span className="min-w-0 space-y-0.5">
                        <span className="block text-sm font-semibold text-ink break-words">
                          <bdi>{item.title}</bdi>
                        </span>
                        {(item.subtitle || item.meta) && (
                          <span className="block text-xs text-ink-muted break-words tabular-nums">
                            {item.subtitle}
                            {item.subtitle && item.meta && ' · '}
                            {item.meta && <bdi dir="ltr">{item.meta}</bdi>}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-muted tabular-nums shrink-0 whitespace-nowrap">
                        {formatPersianNumber(item.related_count)} {kindMeta.countUnit}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
