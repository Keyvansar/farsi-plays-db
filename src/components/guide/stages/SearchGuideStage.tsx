import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Download,
  FileJson,
  FileSpreadsheet,
  Filter,
  Link2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { formatPersianNumber, formatPersianYear } from '../../../utils/bilingual';
import { joinNamesFromArray } from '../../../utils/textUtils';
import type { Edition } from '../../../types';
import type { GuideStageProps } from './types';

type FilterKey = 'monologue' | 'smallCast' | 'translation' | 'grouped';

function formatCastSummary(ed: Edition): string | null {
  if (!ed.cast_total) return null;
  if (ed.cast_total === 1) {
    if (ed.cast_women === 1) return 'تک‌گویی (۱ زن)';
    if (ed.cast_men === 1) return 'تک‌گویی (۱ مرد)';
    return 'تک‌گویی (۱ بازیگر)';
  }
  const parts: string[] = [];
  if (ed.cast_women) parts.push(`${formatPersianNumber(ed.cast_women)} زن`);
  if (ed.cast_men) parts.push(`${formatPersianNumber(ed.cast_men)} مرد`);
  if (ed.cast_nonspecific) parts.push(`${formatPersianNumber(ed.cast_nonspecific)} نامشخص`);
  const detail = parts.length > 0 ? ` (${parts.join('، ')})` : '';
  return `${formatPersianNumber(ed.cast_total)} بازیگر${detail}`;
}

function isTranslatedEdition(ed: Edition): boolean {
  return (
    Boolean(ed.translator_fa && ed.translator_fa.length > 0) ||
    (Boolean(ed.works?.source_language) && ed.works?.source_language !== 'fa')
  );
}

export default function SearchGuideStage({
  stepIndex,
  resetCounter,
  prefersReducedMotion,
  onUserInteract,
  catalogData,
}: GuideStageProps) {
  const works = catalogData.searchPool;
  const sampleQueries = catalogData.sampleQueries;
  const initialQuery = sampleQueries[0] || works[0]?.title_fa || '';

  const [selectedQuery, setSelectedQuery] = useState<string>(initialQuery);
  const [typedLength, setTypedLength] = useState<number>(() =>
    prefersReducedMotion ? initialQuery.length : 0
  );
  const [filters, setFilters] = useState<Record<FilterKey, boolean>>({
    monologue: false,
    smallCast: works.some((w) => w.cast_total !== null && w.cast_total <= 5),
    translation: false,
    grouped: true,
  });
  const [exportFormat, setExportFormat] = useState<'csv' | 'json'>('csv');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'unavailable'>('idle');
  const copyTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Typing animation for Step 0 (callback-only state updates)
  useEffect(() => {
    if (stepIndex !== 0 || prefersReducedMotion || !selectedQuery) return;

    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setTypedLength(index);
      if (index >= selectedQuery.length) {
        window.clearInterval(timer);
      }
    }, 85);

    return () => window.clearInterval(timer);
  }, [stepIndex, selectedQuery, prefersReducedMotion]);

  const typedText =
    stepIndex !== 0 || prefersReducedMotion
      ? selectedQuery
      : selectedQuery.slice(0, typedLength);

  const queryMatches = useMemo(() => {
    const q = typedText.trim();
    if (!q) return works.slice(0, 3);
    const filtered = works.filter((ed) => {
      const author = joinNamesFromArray(ed.works?.playwright_fa);
      const translator = joinNamesFromArray(ed.translator_fa);
      return (
        ed.title_fa.includes(q) ||
        author.includes(q) ||
        translator.includes(q) ||
        (ed.publisher || '').includes(q)
      );
    });
    return (filtered.length > 0 ? filtered : works).slice(0, 3);
  }, [typedText, works]);

  const filteredWorks = useMemo(() => {
    return works
      .filter((ed) => {
        if (filters.monologue && ed.cast_total !== 1) return false;
        if (filters.smallCast && (ed.cast_total === null || ed.cast_total > 5)) return false;
        if (filters.translation && !isTranslatedEdition(ed)) return false;
        return true;
      })
      .slice(0, 4);
  }, [filters, works]);

  const toggleFilter = (key: FilterKey) => {
    onUserInteract();
    setFilters((prev) => ({
      ...prev,
      [key]: !prev[key],
      ...(key === 'monologue' && !prev.monologue ? { smallCast: false } : {}),
    }));
  };

  const handleSelectQuery = (q: string) => {
    onUserInteract();
    setTypedLength(prefersReducedMotion ? q.length : 0);
    setSelectedQuery(q);
  };

  const demoFilterPath = '/works?cmax=5&grouped=1';

  const handleCopyDemoUrl = async () => {
    onUserInteract();
    const fullUrl =
      typeof window !== 'undefined' && window.location.origin
        ? `${window.location.origin}${demoFilterPath}`
        : demoFilterPath;

    let nextStatus: 'copied' | 'unavailable' = 'unavailable';
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(fullUrl);
        nextStatus = 'copied';
      } catch {
        nextStatus = 'unavailable';
      }
    }

    setCopyStatus(nextStatus);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('idle');
      copyTimerRef.current = null;
    }, 2200);
  };

  if (works.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
        امکان بارگذاری آثار کاتالوگ در این لحظه وجود نداشت.
      </div>
    );
  }

  if (stepIndex === 0) {
    return (
      <div key={`search-0-${resetCounter}`} className="guide-stage-enter space-y-4">
        {/* Miniature Card-Catalog Search Bar */}
        <div className="surface-card rounded-xl border-border-strong/80 dark:bg-elevated/90 p-3">
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-accent shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <div className="flex-1 min-w-0 text-sm font-medium text-ink flex items-center gap-1 min-h-[24px]">
              <span>{typedText || 'جست‌وجو در عنوان، نویسنده، مترجم یا شابک…'}</span>
              {!prefersReducedMotion && (
                <span
                  className="guide-cursor-blink inline-block w-[2px] h-4 bg-accent rounded-full"
                  aria-hidden="true"
                />
              )}
            </div>
            <kbd
              dir="ltr"
              className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-mono text-ink-muted bg-subtle dark:bg-canvas/80 border border-border rounded"
            >
              Ctrl + K
            </kbd>
          </div>
          {sampleQueries.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-border/70 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">امتحان کنید:</span>
              {sampleQueries.map((q) => {
                const active = selectedQuery === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSelectQuery(q)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft text-accent font-semibold'
                        : 'border-border bg-subtle/60 dark:bg-canvas/65 text-ink-muted hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    {q}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Grouped Instant Results Preview (Real Catalog Records) */}
        <div className="surface-card rounded-xl dark:bg-elevated/85 divide-y divide-border/70 overflow-hidden">
          <div className="px-3.5 py-2 flex items-center justify-between text-xs text-ink-muted bg-subtle/60 dark:bg-canvas/55">
            <span>نتایج زنده از کاتالوگ پایگاه</span>
            <span className="tabular-nums font-medium text-ink">
              {formatPersianNumber(queryMatches.length)} مورد
            </span>
          </div>

          {queryMatches.map((ed, idx) => {
            const author = joinNamesFromArray(ed.works?.playwright_fa);
            const translator = joinNamesFromArray(ed.translator_fa);
            const latinTitle = ed.works?.original_title || ed.works?.title_en;
            const metaLine = [
              author,
              translator ? `ترجمهٔ ${translator}` : '',
              ed.publisher || '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={ed.id}
                style={{ animationDelay: `${idx * 55}ms` }}
                className="guide-item-enter px-3.5 py-2.5 flex items-start justify-between gap-3 bg-surface/85 dark:bg-elevated/85"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm font-bold text-ink flex flex-wrap items-baseline gap-x-2">
                    <Link to={`/play/${ed.id}`} className="hover:text-accent transition-colors">
                      {ed.title_fa}
                    </Link>
                    {latinTitle && latinTitle !== ed.title_fa && (
                      <bdi className="text-xs font-normal text-ink-muted">{latinTitle}</bdi>
                    )}
                  </div>
                  {metaLine && <p className="text-xs text-ink-muted">{metaLine}</p>}
                </div>
                <div className="text-xs text-ink-muted tabular-nums shrink-0 text-left">
                  {ed.publication_year_solar && (
                    <div>{formatPersianYear(ed.publication_year_solar)}</div>
                  )}
                  {(ed.work_edition_count ?? 1) > 1 && (
                    <div className="text-[11px] text-accent">
                      {formatPersianNumber(ed.work_edition_count ?? 1)} نسخه
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    const filterButtons: Array<{ key: FilterKey; label: string }> = [
      { key: 'smallCast', label: 'تا ۵ بازیگر' },
      { key: 'monologue', label: 'فقط تک‌گویی' },
      { key: 'translation', label: 'فقط ترجمه' },
      { key: 'grouped', label: 'گروه‌بندی نسخه‌ها' },
    ];

    return (
      <div key={`search-1-${resetCounter}`} className="guide-stage-enter space-y-4">
        <div className="surface-card rounded-xl dark:bg-elevated/85 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <SlidersHorizontal className="w-3.5 h-3.5 text-accent" strokeWidth={1.8} aria-hidden="true" />
              <span>فیلترهای اجرایی و کتاب‌شناختی</span>
            </div>
            <span className="text-ink-muted tabular-nums">
              {formatPersianNumber(filteredWorks.length)} اثر منطبق
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {filterButtons.map((btn) => {
              const active = filters[btn.key];
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleFilter(btn.key)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-accent bg-accent text-accent-fg'
                      : 'border-border bg-subtle/60 dark:bg-canvas/65 text-ink hover:border-border-strong'
                  }`}
                >
                  <Filter className="w-3 h-3 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          {filteredWorks.length === 0 ? (
            <div className="surface-card rounded-xl dark:bg-elevated/85 px-4 py-6 text-center text-xs text-ink-muted">
              اثری با این ترکیب فیلتر در نمونهٔ فعلی پیدا نشد. یکی از فیلترهای بالا را خاموش کنید.
            </div>
          ) : (
            filteredWorks.map((ed, idx) => {
              const author = joinNamesFromArray(ed.works?.playwright_fa);
              const castSummary = formatCastSummary(ed);
              const firstTag = ed.edition_tags?.[0]?.taxonomy?.label_fa || null;
              const subLine = [author, castSummary, firstTag].filter(Boolean).join(' · ');

              return (
                <div
                  key={`${ed.id}-${filters.grouped ? 'g' : 'u'}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className="guide-item-enter surface-card rounded-xl dark:bg-elevated/85 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <Link
                      to={`/play/${ed.id}`}
                      className="text-sm font-bold text-ink hover:text-accent transition-colors"
                    >
                      {ed.title_fa}
                    </Link>
                    {subLine && <p className="text-xs text-ink-muted">{subLine}</p>}
                  </div>
                  <div className="text-xs text-ink-muted tabular-nums shrink-0 flex items-center gap-2">
                    {ed.publication_year_solar && (
                      <>
                        <span>{formatPersianYear(ed.publication_year_solar)}</span>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                      </>
                    )}
                    <span className="text-accent font-medium">
                      {filters.grouped && (ed.work_edition_count ?? 1) > 1
                        ? `${formatPersianNumber(ed.work_edition_count ?? 1)} نسخه در یک کارت`
                        : 'نمایش جداگانهٔ چاپ'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Step 2: Shareable URL & Real Research Export Preview (CSV / JSON)
  const exportRows = works.slice(0, 3);
  const jsonPreview = JSON.stringify(
    exportRows.slice(0, 2).map((ed) => ({
      title: ed.title_fa,
      author: joinNamesFromArray(ed.works?.playwright_fa) || null,
      year: ed.publication_year_solar ?? null,
      cast: ed.cast_total ?? null,
    })),
    null,
    2
  );

  return (
    <div key={`search-2-${resetCounter}`} className="guide-stage-enter space-y-4">
      <div className="surface-card rounded-xl dark:bg-elevated/85 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">پیوند ماندگار جست‌وجوی فیلترشده</span>
          <button
            type="button"
            onClick={() => void handleCopyDemoUrl()}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg border border-border bg-subtle/70 dark:bg-canvas/70 hover:border-accent hover:text-accent text-xs font-medium text-ink transition-colors cursor-pointer"
          >
            {copyStatus === 'copied' ? (
              <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'copied'
                ? 'پیوند کپی شد'
                : copyStatus === 'unavailable'
                  ? 'امکان کپی خودکار نبود'
                  : 'کپی پیوند'}
            </span>
          </button>
        </div>
        <div
          dir="ltr"
          className="px-3 py-2 rounded-lg bg-subtle/80 dark:bg-canvas/75 border border-border/80 font-mono text-[11px] text-ink-muted truncate text-left"
        >
          /works?cmax=5&amp;grouped=1
        </div>
      </div>

      <div className="surface-card rounded-xl dark:bg-elevated/85 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Download className="w-3.5 h-3.5 text-accent" strokeWidth={1.8} aria-hidden="true" />
            <span>خروجی پژوهشی از رکوردهای واقعی کاتالوگ</span>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-subtle/70 dark:bg-canvas/75 p-0.5">
            <button
              type="button"
              onClick={() => {
                onUserInteract();
                setExportFormat('csv');
              }}
              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                exportFormat === 'csv'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span dir="ltr">CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onUserInteract();
                setExportFormat('json');
              }}
              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                exportFormat === 'json'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span dir="ltr">JSON</span>
            </button>
          </div>
        </div>

        {exportFormat === 'csv' ? (
          <div className="overflow-x-auto rounded-lg border border-border/80 bg-elevated/60 dark:bg-canvas/55">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="border-b border-border bg-subtle/70 dark:bg-canvas/75 text-ink-muted">
                  <th className="py-2 px-2.5 font-semibold">عنوان</th>
                  <th className="py-2 px-2.5 font-semibold">نویسنده</th>
                  <th className="py-2 px-2.5 font-semibold">سال چاپ</th>
                  <th className="py-2 px-2.5 font-semibold">بازیگران</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-ink tabular-nums">
                {exportRows.map((ed) => (
                  <tr key={ed.id}>
                    <td className="py-2 px-2.5 font-medium">{ed.title_fa}</td>
                    <td className="py-2 px-2.5 text-ink-muted">
                      {joinNamesFromArray(ed.works?.playwright_fa) || '—'}
                    </td>
                    <td className="py-2 px-2.5">
                      {ed.publication_year_solar
                        ? formatPersianYear(ed.publication_year_solar)
                        : '—'}
                    </td>
                    <td className="py-2 px-2.5">
                      {ed.cast_total ? formatPersianNumber(ed.cast_total) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <pre
            dir="ltr"
            className="p-3 rounded-lg border border-border/80 bg-elevated/60 dark:bg-canvas/70 font-mono text-[11px] leading-5 text-ink-muted whitespace-pre-wrap break-words text-left"
          >
            {jsonPreview}
          </pre>
        )}
      </div>
    </div>
  );
}
