import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Columns2, ExternalLink, Sparkles } from 'lucide-react';
import Modal from '../ui/Modal';
import { getEditionFull } from '../../utils/editionReadActions';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import {
  fetchWorkEditionsForComparison,
  type ComparisonEditionRow,
} from '../../utils/workEditions';
import { toast } from 'sonner';
import type { Edition, Work } from '../../types';

const MAX_COMPARE_SLOTS = 3;

function pickDefaultSelectedIds(
  editions: ComparisonEditionRow[],
  currentEditionId: string | null
): string[] {
  if (editions.length <= 2) {
    return editions.map((ed) => ed.id);
  }

  const primary =
    (currentEditionId && editions.find((ed) => ed.id === currentEditionId)) ||
    editions[0];

  const primaryTranslatorKey = joinNamesFromArray(primary.translator_fa || []);
  const primaryPublisher = primary.publisher || '';

  const secondary =
    editions.find(
      (ed) =>
        ed.id !== primary.id &&
        joinNamesFromArray(ed.translator_fa || []) !== primaryTranslatorKey
    ) ||
    editions.find(
      (ed) => ed.id !== primary.id && (ed.publisher || '') !== primaryPublisher
    ) ||
    editions.find((ed) => ed.id !== primary.id);

  return secondary ? [primary.id, secondary.id] : [primary.id];
}

function buildEditionChipLabel(ed: ComparisonEditionRow): string {
  const translator = joinNamesFromArray(ed.translator_fa || []);
  const parts = [
    translator || ed.title_fa,
    ed.publisher || null,
    ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : null,
  ].filter(Boolean);
  return parts.join(' • ');
}

function getEditionFieldSignature(ed: ComparisonEditionRow, key: string): string {
  switch (key) {
    case 'translator':
      return joinNamesFromArray(ed.translator_fa || []) || '—';
    case 'translatedFrom':
      return ed.translated_from_language || '—';
    case 'publisher':
      return ed.publisher || '—';
    case 'year':
      return ed.publication_year_solar ? String(ed.publication_year_solar) : '—';
    case 'status':
      return ed.publication_status || '—';
    case 'pages':
      return ed.page_count ? String(ed.page_count) : ed.page_range || '—';
    case 'bookPages':
      return ed.is_in_collection && ed.books?.total_page_count
        ? String(ed.books.total_page_count)
        : '—';
    case 'isbn':
      return ed.isbn || '—';
    case 'cast':
      return `${ed.cast_total ?? ''}|${ed.cast_women ?? ''}|${ed.cast_men ?? ''}|${ed.cast_nonspecific ?? ''}`;
    case 'duration':
      return ed.duration_minutes ? String(ed.duration_minutes) : '—';
    default:
      return '';
  }
}

export interface CompareEditionsModalProps {
  work: Work | null | undefined;
  currentEditionId?: string | null;
  onClose: () => void;
  onOpenFullEdition?: (edition: Edition) => void;
}

export default function CompareEditionsModal({
  work,
  currentEditionId = null,
  onClose,
  onOpenFullEdition,
}: CompareEditionsModalProps) {
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [customSelectedIds, setCustomSelectedIds] = useState<string[] | null>(null);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const workId = work?.id;

  const [prevWorkKey, setPrevWorkKey] = useState(`${workId || ''}:${currentEditionId || ''}`);
  const currentWorkKey = `${workId || ''}:${currentEditionId || ''}`;
  if (prevWorkKey !== currentWorkKey) {
    setPrevWorkKey(currentWorkKey);
    setCustomSelectedIds(null);
    setOnlyDifferences(false);
  }

  const { data: editions = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['compare_work_editions', workId],
    queryFn: () => fetchWorkEditionsForComparison(workId || '', { work }),
    enabled: Boolean(workId),
  });

  const selectedIds = useMemo(() => {
    const validIds = new Set(editions.map((ed) => ed.id));
    if (customSelectedIds && customSelectedIds.length > 0) {
      const filtered = customSelectedIds.filter((id) => validIds.has(id));
      if (filtered.length > 0) return filtered.slice(0, MAX_COMPARE_SLOTS);
    }
    return pickDefaultSelectedIds(editions, currentEditionId);
  }, [editions, customSelectedIds, currentEditionId]);

  const displayedEditions = useMemo(() => {
    const byId = new Map(editions.map((ed) => [ed.id, ed]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((ed): ed is ComparisonEditionRow => Boolean(ed));
  }, [editions, selectedIds]);

  const differingFields = useMemo(() => {
    const diffs = new Set<string>();
    if (displayedEditions.length < 2) return diffs;
    const keys = [
      'translator',
      'translatedFrom',
      'publisher',
      'year',
      'status',
      'pages',
      'bookPages',
      'isbn',
      'cast',
      'duration',
    ];
    for (const key of keys) {
      const unique = new Set(
        displayedEditions.map((ed) => getEditionFieldSignature(ed, key))
      );
      if (unique.size > 1) {
        diffs.add(key);
      }
    }
    return diffs;
  }, [displayedEditions]);

  if (!work || !workId) return null;

  const handleToggleEdition = (editionId: string) => {
    setCustomSelectedIds((prev) => {
      const base = prev && prev.length > 0 ? prev : selectedIds;
      if (base.includes(editionId)) {
        const minSelected = Math.min(2, editions.length);
        if (base.length <= minSelected) {
          return base;
        }
        return base.filter((id) => id !== editionId);
      }
      if (base.length < MAX_COMPARE_SLOTS) {
        return [...base, editionId];
      }
      // Replace the oldest non-current slot so total visible columns never exceeds 3
      const replaceIdx = base.findIndex((id) => id !== currentEditionId);
      const next = [...base];
      if (replaceIdx !== -1) {
        next.splice(replaceIdx, 1);
        next.push(editionId);
      } else {
        next[next.length - 1] = editionId;
      }
      return next;
    });
  };

  const handleOpenFull = async (editionId: string) => {
    if (!onOpenFullEdition) return;
    setOpeningId(editionId);
    try {
      const full = await getEditionFull(editionId);
      if (full) {
        onOpenFullEdition(full);
      } else {
        toast.error('اطلاعات نسخه یافت نشد.');
      }
    } catch (err) {
      console.error('Error opening full edition from compare modal:', err);
      toast.error('خطا در بارگذاری نسخه.');
    } finally {
      setOpeningId(null);
    }
  };

  const primaryTitle = work.original_title || work.title_en || editions[0]?.title_fa || 'اثر';
  const subtitle =
    work.title_en && work.title_en !== primaryTitle
      ? work.title_en
      : undefined;

  const hasManyEditions = editions.length > 2;
  const gridColsClass =
    displayedEditions.length >= 3
      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  const shouldShowRow = (key: string) => !onlyDifferences || differingFields.has(key);

  return (
    <Modal
      onClose={onClose}
      title={`مقایسهٔ نسخه‌های «${primaryTitle}»`}
      subtitle={subtitle}
      maxWidth="max-w-5xl"
    >
      <div className="p-4 sm:p-6 space-y-5">
        {/* Shared Work Identity & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              نویسنده:{' '}
              <strong className="text-ink">
                <bdi>{joinNamesFromArray(work.playwright_fa) || '—'}</bdi>
              </strong>
            </span>
            {work.source_language && (
              <span>
                زبان اصلی:{' '}
                <strong className="text-ink">{getSourceLanguageLabel(work.source_language)}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-accent font-semibold tabular-nums">
              <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              {formatPersianNumber(editions.length)} نسخه
            </span>
          </div>

          {!isLoading && !isError && displayedEditions.length >= 2 && (
            <button
              type="button"
              aria-pressed={onlyDifferences}
              onClick={() => setOnlyDifferences((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg border text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                onlyDifferences
                  ? 'bg-accent-soft text-accent border-accent/40 dark:border-accent/55'
                  : 'bg-surface dark:bg-elevated text-ink-muted border-border hover:text-ink hover:border-border-strong'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>فقط تفاوت‌ها</span>
            </button>
          )}
        </div>

        {/* Compact Edition Picker for works with > 2 editions */}
        {!isLoading && !isError && hasManyEditions && (
          <div className="rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">
                انتخاب نسخه‌ها برای مقایسهٔ کنار هم
              </span>
              <span className="text-ink-muted tabular-nums">
                {formatPersianNumber(displayedEditions.length)} از {formatPersianNumber(editions.length)} نسخه فعال (حداکثر {formatPersianNumber(MAX_COMPARE_SLOTS)} ستون هم‌زمان)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="انتخاب نسخه‌های قابل مقایسه">
              {editions.map((ed) => {
                const isSelected = selectedIds.includes(ed.id);
                const isCurrent = ed.id === currentEditionId;
                return (
                  <button
                    key={ed.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleEdition(ed.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-lg border text-xs font-medium transition-colors duration-150 cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-accent text-accent-fg border-accent font-semibold'
                        : 'bg-surface dark:bg-elevated text-ink border-border hover:border-accent/50 hover:text-accent'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />}
                    <span className="truncate max-w-[240px]" title={buildEditionChipLabel(ed)}>
                      <bdi>{buildEditionChipLabel(ed)}</bdi>
                    </span>
                    {isCurrent && (
                      <span className="text-[11px] font-semibold opacity-90 shrink-0">
                        · فعلی
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-ink-muted text-center py-8">در حال بارگذاری نسخه‌ها برای مقایسه…</p>
        ) : isError ? (
          <div className="text-center py-8 space-y-2">
            <p className="text-sm text-danger">خطا در دریافت اطلاعات نسخه‌ها برای مقایسه.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              تلاش مجدد
            </button>
          </div>
        ) : displayedEditions.length === 0 ? (
          <p className="text-sm text-ink-muted text-center py-8">نسخه‌ای برای مقایسه یافت نشد.</p>
        ) : (
          <div className={`grid ${gridColsClass} gap-4 items-stretch`}>
            {displayedEditions.map((ed) => {
              const tags =
                ed.edition_tags
                  ?.map((et) => et.taxonomy?.label_fa)
                  .filter((label): label is string => Boolean(label)) || [];
              const isCurrent = ed.id === currentEditionId;
              const bookInfo = ed.books;
              const castParts = [
                ed.cast_women ? `${formatPersianNumber(ed.cast_women)} زن` : null,
                ed.cast_men ? `${formatPersianNumber(ed.cast_men)} مرد` : null,
                ed.cast_nonspecific ? `${formatPersianNumber(ed.cast_nonspecific)} نامشخص` : null,
              ].filter((part): part is string => Boolean(part));

              const rowClass = (key: string) =>
                `flex justify-between gap-2 rounded px-1.5 py-0.5 -mx-1.5 ${
                  differingFields.has(key) ? 'bg-accent-soft/45 dark:bg-accent-soft/75' : ''
                }`;

              return (
                <article
                  key={ed.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                    isCurrent
                      ? 'border-accent/60 dark:border-accent/65 bg-accent-soft/20 dark:bg-canvas/75'
                      : 'border-border bg-surface dark:bg-canvas/55'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-ink break-words min-w-0">
                          <bdi>{ed.title_fa}</bdi>
                        </h3>
                        {isCurrent && (
                          <span className="text-xs font-bold text-accent shrink-0">
                            انتخاب‌شده
                          </span>
                        )}
                      </div>
                      <p className={`text-xs text-ink-muted rounded px-1.5 py-0.5 -mx-1.5 ${differingFields.has('translator') ? 'bg-accent-soft/45 dark:bg-accent-soft/75' : ''}`}>
                        مترجم:{' '}
                        <strong className="text-ink">
                          <bdi>{joinNamesFromArray(ed.translator_fa || []) || '—'}</bdi>
                        </strong>
                      </p>
                    </div>

                    <dl className="space-y-1 text-xs tabular-nums border-t border-border/70 pt-3">
                      {displayedEditions.some((item) => Boolean(item.translated_from_language)) &&
                        shouldShowRow('translatedFrom') && (
                          <div className={rowClass('translatedFrom')}>
                            <dt className="text-ink-muted shrink-0 whitespace-nowrap">زبان واسط:</dt>
                            <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                              {ed.translated_from_language
                                ? getSourceLanguageLabel(ed.translated_from_language)
                                : 'مستقیم از زبان اصلی'}
                            </dd>
                          </div>
                        )}
                      {shouldShowRow('publisher') && (
                        <div className={rowClass('publisher')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">ناشر:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]"><bdi>{ed.publisher || '—'}</bdi></dd>
                        </div>
                      )}
                      {shouldShowRow('year') && (
                        <div className={rowClass('year')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">سال چاپ اول:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                            {ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : '—'}
                          </dd>
                        </div>
                      )}
                      {shouldShowRow('status') && (
                        <div className={rowClass('status')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">وضعیت:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">{getPublicationStatusLabel(ed.publication_status)}</dd>
                        </div>
                      )}
                      {shouldShowRow('pages') && (
                        <div className={rowClass('pages')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">صفحات نمایشنامه:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                            {ed.page_count
                              ? `${formatPersianNumber(ed.page_count)} صفحه`
                              : ed.page_range
                                ? `ص ${ed.page_range}`
                                : '—'}
                          </dd>
                        </div>
                      )}
                      {shouldShowRow('bookPages') && (
                        <div className={rowClass('bookPages')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">کل کتاب:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                            {ed.is_in_collection && bookInfo?.total_page_count
                              ? `${formatPersianNumber(bookInfo.total_page_count)} صفحه`
                              : '—'}
                          </dd>
                        </div>
                      )}
                      {shouldShowRow('isbn') && (
                        <div className={rowClass('isbn')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">شابک:</dt>
                          <dd className="font-medium font-mono text-ink text-end min-w-0 [overflow-wrap:anywhere]" dir="ltr">
                            <bdi>{ed.isbn || '—'}</bdi>
                          </dd>
                        </div>
                      )}
                      {shouldShowRow('cast') && (
                        <div className={rowClass('cast')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">بازیگران:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                            {ed.cast_total
                              ? `${ed.cast_total === 1 ? 'مونولوگ' : `${formatPersianNumber(ed.cast_total)} نفر`}${
                                  castParts.length > 0 ? ` (${castParts.join('، ')})` : ''
                                }`
                              : 'نامشخص'}
                          </dd>
                        </div>
                      )}
                      {shouldShowRow('duration') && (
                        <div className={rowClass('duration')}>
                          <dt className="text-ink-muted shrink-0 whitespace-nowrap">زمان اجرا:</dt>
                          <dd className="font-medium text-ink text-end min-w-0 [overflow-wrap:anywhere]">
                            {ed.duration_minutes ? `${formatPersianNumber(ed.duration_minutes)} دقیقه` : '—'}
                          </dd>
                        </div>
                      )}
                      {onlyDifferences && differingFields.size === 0 && (
                        <p className="text-xs text-ink-muted py-2 text-center">
                          مشخصات اصلی نسخه‌های انتخاب‌شده یکسان است.
                        </p>
                      )}
                    </dl>

                    {!onlyDifferences && Array.isArray(ed.cast_age_groups) && ed.cast_age_groups.length > 0 && (
                      <p className="text-xs text-ink-muted pt-1">
                        <span className="font-medium">ردهٔ سنی:</span>{' '}
                        <span className="text-accent font-medium">
                          {ed.cast_age_groups.map((g) => getCastAgeGroupLabel(g)).join(' · ')}
                        </span>
                      </p>
                    )}

                    {!onlyDifferences && tags.length > 0 && (
                      <p className="text-xs text-ink-muted leading-relaxed">
                        <bdi>{tags.join(' · ')}</bdi>
                      </p>
                    )}

                    {!onlyDifferences && ed.synopsis && (
                      <p className="text-xs text-ink-muted line-clamp-3 pt-2 border-t border-border/70" title={ed.synopsis}>
                        <bdi>{ed.synopsis}</bdi>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={openingId === ed.id}
                    onClick={() => handleOpenFull(ed.id)}
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-60"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{openingId === ed.id ? 'در حال بارگذاری…' : 'دیدن کارت کامل'}</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
