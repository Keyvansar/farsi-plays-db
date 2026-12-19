import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookCopy,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Columns2,
  Feather,
  FileText,
  Globe,
  Languages,
  Library,
  ScrollText,
  Tag,
  Theater,
  Users,
} from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import { getReadingStatusLabel, getSourceLanguageLabel } from '../../constants/editionConstants';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { preloadPlayDetailModal } from './detailModalLoaders';
import BookAddIcon from '../ui/BookAddIcon';
import type { Edition, UserLibraryEntry, Work } from '../../types';

interface PlayVersionsDrawerProps {
  edition: Edition;
  work: Partial<Work>;
  onClick: (edition: Edition) => void;
  onOpenEditionId?: (editionId: string) => void | Promise<void>;
  onCompareWork?: (work: Work, currentEditionId: string) => void;
}

function PlayVersionsDrawer({
  edition,
  work,
  onClick,
  onOpenEditionId,
  onCompareWork,
}: PlayVersionsDrawerProps) {
  const workId = edition?.work_id || edition?.works?.id;
  const {
    data: workEditions = [],
    isLoading: loadingVersions,
    isError: errorVersions,
    refetch: refetchVersions,
  } = useQuery({
    queryKey: ['work_editions_preview', workId],
    queryFn: () =>
      fetchWorkEditionsForComparison(workId, {
        work,
        titleHint: edition.title_fa,
      }),
    enabled: Boolean(workId),
  });

  const resolvedWorkForCompare: Work | null = workId
    ? ({
        id: workId,
        original_title: work.original_title ?? null,
        title_en: work.title_en ?? null,
        playwright_fa: work.playwright_fa || [],
        playwright_latin: work.playwright_latin || [],
        source_language: work.source_language || 'fa',
        alternative_titles: work.alternative_titles || [],
      } as Work)
    : null;

  return (
    <div
      className="editorial-drawer-enter relative z-10 mt-3 pt-3 border-t border-border space-y-2.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-accent">
          نسخه‌های این اثر ({formatPersianNumber(edition.work_edition_count ?? workEditions.length)})
        </span>
        {onCompareWork && resolvedWorkForCompare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompareWork(resolvedWorkForCompare, edition.id);
            }}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>مقایسهٔ کنار هم</span>
          </button>
        )}
      </div>

      {loadingVersions ? (
        <p className="text-xs text-ink-muted py-2">در حال بارگذاری نسخه‌ها…</p>
      ) : errorVersions ? (
        <div className="flex items-center justify-between gap-2 text-xs text-danger py-1.5">
          <span>خطا در دریافت نسخه‌های اثر.</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              refetchVersions();
            }}
            className="text-accent font-semibold hover:underline cursor-pointer"
          >
            تلاش مجدد
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {workEditions.map((ed) => {
            const isCurrent = ed.id === edition.id;
            return (
              <button
                key={ed.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCurrent) {
                    onClick(edition);
                  } else if (onOpenEditionId) {
                    onOpenEditionId(ed.id);
                  }
                }}
                className={`w-full text-start px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                  isCurrent
                    ? 'border-accent/40 bg-accent-soft/40 text-ink'
                    : 'border-border bg-subtle/50 hover:bg-subtle text-ink'
                }`}
              >
                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span className="font-bold"><bdi>{ed.title_fa}</bdi></span>
                  {ed.translator_fa && ed.translator_fa.length > 0 && (
                    <span className="text-ink-muted">
                      ترجمه: <bdi>{joinNamesFromArray(ed.translator_fa)}</bdi>
                    </span>
                  )}
                  {ed.translated_from_language && (
                    <span className="text-accent font-medium">
                      • از {getSourceLanguageLabel(ed.translated_from_language)}
                    </span>
                  )}
                  {ed.publisher && (
                    <span className="text-ink-muted">• <bdi>{ed.publisher}</bdi></span>
                  )}
                  {ed.publication_year_solar && (
                    <span className="text-ink-muted">• {formatPersianYear(ed.publication_year_solar)}</span>
                  )}
                  {ed.page_count && (
                    <span className="text-ink-muted">• {formatPersianNumber(ed.page_count)} ص</span>
                  )}
                </div>
                {isCurrent ? (
                  <span className="text-xs font-bold text-accent shrink-0">
                    نسخهٔ فعلی
                  </span>
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface PlayCardProps {
  edition: Edition | null | undefined;
  groupByWork?: boolean;
  onClick: (edition: Edition) => void;
  onOpenEditionId?: (editionId: string) => void | Promise<void>;
  onCompareWork?: (work: Work, currentEditionId: string) => void;
  libraryEntry?: UserLibraryEntry | null;
  onOpenLibrary?: (edition: Edition) => void;
}

function PlayCard({
  edition,
  groupByWork = false,
  onClick,
  onOpenEditionId,
  onCompareWork,
  libraryEntry = null,
  onOpenLibrary,
}: PlayCardProps) {
  const [castExpanded, setCastExpanded] = useState(false);
  const [versionsExpanded, setVersionsExpanded] = useState(false);

  if (!edition) return null;

  const work: Partial<Work> = edition.works || {};
  const tags =
    edition.edition_tags
      ?.map((et) => et.taxonomy?.label_fa)
      .filter((label): label is string => Boolean(label)) || [];
  const isTranslated = Boolean(work.source_language && work.source_language !== 'fa');
  const sourceLangLabel = getSourceLanguageLabel(work.source_language);

  const castBreakdownParts = [
    edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
    edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
    edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
  ].filter((part): part is string => Boolean(part));

  const castTotal = edition.cast_total ?? 0;
  const hasCastBreakdown = castTotal > 1 && castBreakdownParts.length > 0;
  const castLabel =
    castTotal > 0
      ? castTotal === 1
        ? 'مونولوگ'
        : `${formatPersianNumber(castTotal)} بازیگر`
      : null;

  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const isUnproduced = edition.publication_status === 'unproduced';
  const hasScriptSample = Boolean(edition.script_sample_path);
  const productions = Array.isArray(edition.productions) ? edition.productions : [];
  const premiere = productions.find((p) => p.is_premiere) || productions[0] || null;

  const statusText = edition.is_verified ? 'تایید شده' : 'تأییدنشده';
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work.source_language,
    edition.original_year_calendar
  );

  const metaItems: Array<{ key: string; node: React.ReactNode }> = [];
  if (isStagedUnpublished && premiere) {
    if (premiere.director_fa?.length) {
      metaItems.push({
        key: 'dir',
        node: (
          <span className="font-semibold text-ink">
            کارگردان: <bdi>{joinNamesFromArray(premiere.director_fa)}</bdi>
          </span>
        ),
      });
    }
    if (premiere.venue) {
      metaItems.push({ key: 'venue', node: <span><bdi>{premiere.venue}</bdi></span> });
    }
    if (premiere.city) {
      metaItems.push({ key: 'city', node: <span><bdi>{premiere.city}</bdi></span> });
    }
    if (premiere.year_solar) {
      metaItems.push({ key: 'prem-year', node: <span>{formatPersianYear(premiere.year_solar)}</span> });
    }
    if (productions.length > 1) {
      metaItems.push({
        key: 'prod-cnt',
        node: (
          <span className="text-accent font-medium">
            {formatPersianNumber(productions.length)} اجرا
          </span>
        ),
      });
    }
  }
  if (edition.publisher) {
    metaItems.push({
      key: 'pub',
      node: (
        <span className="font-semibold text-ink">
          <bdi>{edition.publisher}</bdi>
        </span>
      ),
    });
  }
  if (edition.publication_year_solar) {
    metaItems.push({ key: 'year', node: <span>{formatPersianYear(edition.publication_year_solar)}</span> });
  }
  if (edition.page_count) {
    metaItems.push({
      key: 'pages',
      node: (
        <span>
          {edition.is_in_collection || edition.book_is_collection
            ? `نمایشنامه: ${formatPersianNumber(edition.page_count)} صفحه`
            : `${formatPersianNumber(edition.page_count)} صفحه`}
        </span>
      ),
    });
  } else if (edition.book_total_page_count) {
    metaItems.push({
      key: 'book-pages',
      node: <span>کل کتاب: {formatPersianNumber(edition.book_total_page_count)} صفحه</span>,
    });
  }
  if (edition.duration_minutes) {
    metaItems.push({
      key: 'dur',
      node: (
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {formatPersianNumber(edition.duration_minutes)} دقیقه
        </span>
      ),
    });
  }
  if (hasScriptSample) {
    metaItems.push({
      key: 'pdf-sample',
      node: (
        <span className="inline-flex items-center gap-1 font-medium text-accent">
          <FileText className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            نمونهٔ متن PDF
            {edition.script_sample_page_count
              ? ` (${formatPersianNumber(edition.script_sample_page_count)} ص)`
              : ''}
          </span>
        </span>
      ),
    });
  }
  if (
    (edition.is_in_collection || edition.book_is_collection) &&
    (edition.book_title_fa || edition.collection_title)
  ) {
    metaItems.push({
      key: 'coll',
      node: (
        <span className="truncate max-w-[220px]">
          در کتاب «<bdi>{edition.book_title_fa || edition.collection_title}</bdi>»
        </span>
      ),
    });
  }

  const workEditionCount = edition.work_edition_count ?? 0;
  const otherEditionCount = Math.max(0, workEditionCount - 1);
  const isGroupedMultiEdition = Boolean(groupByWork && workEditionCount > 1);
  const workId = edition.work_id || work.id;
  const resolvedWorkForCompare: Work | null = workId
    ? ({
        id: workId,
        original_title: work.original_title ?? null,
        title_en: work.title_en ?? null,
        playwright_fa: work.playwright_fa || [],
        playwright_latin: work.playwright_latin || [],
        source_language: work.source_language || 'fa',
        alternative_titles: work.alternative_titles || [],
      } as Work)
    : null;
  const libraryLabel = libraryEntry
    ? [
        libraryEntry.is_owned ? 'دارم' : null,
        libraryEntry.reading_status ? getReadingStatusLabel(libraryEntry.reading_status) : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'در کتابخانه'
    : 'افزودن به کتابخانه';
  const hasFooterRow = Boolean(castLabel || workEditionCount > 1 || tags.length > 0 || onOpenLibrary);
  const hasTopEndMeta = Boolean(work.source_language || isStagedUnpublished || isUnproduced);
  const originalTitles = [work.original_title, work.title_en].filter(
    (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx
  );

  return (
    <div className={isGroupedMultiEdition ? 'group catalog-card-item catalog-stagger-item' : 'catalog-card-item catalog-stagger-item'}>
      <article className={`${isGroupedMultiEdition ? '' : 'group '}relative surface-card surface-card-interactive rounded-xl p-4 sm:p-5 has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-accent`}>
      {/* Line 1: Title + verification badge | Plain language, year & status at end */}
      <div className="mb-3">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5 sm:gap-3">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h3 className="text-lg sm:text-[1.2rem] font-extrabold leading-snug text-ink text-balance transition-colors duration-150 line-clamp-3 break-words">
              <button
                type="button"
                aria-label={`نمایش جزئیات نمایشنامه ${edition.title_fa}`}
                onClick={() => onClick(edition)}
                onMouseEnter={preloadPlayDetailModal}
                onFocus={preloadPlayDetailModal}
                className="text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
              >
                <span className="editorial-title-text">
                  <bdi>{edition.title_fa}</bdi>
                </span>
              </button>
            </h3>
            {edition.is_verified ? (
              <span
                title={statusText}
                aria-label={statusText}
                className="inline-flex items-center justify-center shrink-0 text-success"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span className="sr-only">{statusText}</span>
              </span>
            ) : (
              <span
                title="ثبت‌شده توسط مشارکت‌کننده — در انتظار بررسی ویراستاران"
                aria-label={statusText}
                className="inline-flex items-center gap-1 text-xs font-semibold text-warning shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>تأییدنشده</span>
              </span>
            )}
          </div>

          {hasTopEndMeta && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums shrink-0 text-ink-muted">
              {work.source_language &&
                (isTranslated ? (
                  <span
                    title={`زبان اصلی اثر: ${sourceLangLabel}`}
                    aria-label={`زبان اصلی اثر: ${sourceLangLabel}`}
                    className="inline-flex items-center gap-1 font-semibold text-accent"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{sourceLangLabel}</span>
                    {writtenYearLabel && (
                      <>
                        <span aria-hidden="true" className="text-border-strong font-normal">·</span>
                        <span className="font-medium text-ink-muted">{writtenYearLabel}</span>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                    <span>تألیفی</span>
                    {writtenYearLabel && (
                      <>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <span>{writtenYearLabel}</span>
                      </>
                    )}
                  </span>
                ))}

              {isStagedUnpublished && (
                <>
                  {work.source_language && <span aria-hidden="true" className="text-border-strong">·</span>}
                  <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                    <Theater className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span>اجراشده (چاپ‌نشده)</span>
                  </span>
                </>
              )}

              {isUnproduced && (
                <>
                  {(work.source_language || isStagedUnpublished) && (
                    <span aria-hidden="true" className="text-border-strong">·</span>
                  )}
                  <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
                    <ScrollText className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span>اجرانشده</span>
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Line 2: Original/English title right-aligned directly under Persian title */}
        {originalTitles.length > 0 && (
          <p
            className="text-xs sm:text-[13px] font-medium text-ink-muted mt-1 leading-relaxed text-start line-clamp-2 break-words"
            dir="rtl"
          >
            {originalTitles.map((title, idx) => (
              <React.Fragment key={title}>
                {idx > 0 && ' — '}
                <bdi dir="ltr">{title}</bdi>
              </React.Fragment>
            ))}
          </p>
        )}
      </div>

      {/* Author & Translator Hierarchy */}
      <div className="space-y-1.5 mb-3">
        <div className="flex items-start gap-2 min-w-0 text-sm sm:text-[15px]">
          <Feather className="w-3.5 h-3.5 shrink-0 mt-1.5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
            <span className="font-semibold text-ink break-words">
              <bdi>{joinNamesFromArray(work.playwright_fa || []) || 'نامشخص'}</bdi>
            </span>
            {work.playwright_latin && work.playwright_latin.length > 0 && (
              <span className="text-xs font-normal text-ink-muted break-words" dir="ltr">
                ({joinNamesFromArray(work.playwright_latin)})
              </span>
            )}
          </div>
        </div>
        {((edition.translator_fa && edition.translator_fa.length > 0) ||
          edition.translated_from_language) && (
          <div className="flex items-start gap-2 text-xs sm:text-[13px] text-ink-muted min-w-0">
            <Languages className="w-3.5 h-3.5 shrink-0 mt-1 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
              {edition.translator_fa && edition.translator_fa.length > 0 && (
                <span className="break-words">
                  <bdi>{joinNamesFromArray(edition.translator_fa)}</bdi>
                </span>
              )}
              {edition.translator_latin && edition.translator_latin.length > 0 && (
                <span className="text-xs text-ink-muted break-words" dir="ltr">
                  ({joinNamesFromArray(edition.translator_latin)})
                </span>
              )}
              {edition.translated_from_language && (
                <span className="text-accent font-medium shrink-0">
                  از {getSourceLanguageLabel(edition.translated_from_language)}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Clean Typographic Bibliographic Strip */}
      {metaItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
          {metaItems.map((item, idx) => (
            <React.Fragment key={item.key}>
              {idx > 0 && <span aria-hidden="true" className="text-border-strong">·</span>}
              {item.node}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Footer Metadata Controls & Library Action */}
      {hasFooterRow && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 mt-4 pt-3 border-t border-border">
          {(castLabel || workEditionCount > 1 || tags.length > 0) && (
            <div className="relative z-10 flex flex-wrap items-center gap-2 min-w-0 tabular-nums">
              {castLabel &&
                (hasCastBreakdown ? (
                  <button
                    type="button"
                    aria-expanded={castExpanded}
                    title={castExpanded ? 'بستن جزئیات بازیگران' : 'مشاهدهٔ تفکیک بازیگران'}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCastExpanded((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1 bg-subtle text-ink rounded-lg text-xs font-semibold hover:bg-accent-soft hover:text-accent transition-colors duration-150 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span>{castLabel}</span>
                    {castExpanded && (
                      <span className="border-s border-border-strong ps-1.5 font-normal text-ink-muted">
                        {castBreakdownParts.join('، ')}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${castExpanded ? 'rotate-180' : ''}`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                    <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    <span>{castLabel}</span>
                  </span>
                ))}

              {workEditionCount > 1 &&
                (groupByWork ? (
                  <button
                    type="button"
                    aria-expanded={versionsExpanded}
                    title={versionsExpanded ? 'بستن فهرست نسخه‌ها' : 'مشاهده و مقایسهٔ همهٔ نسخه‌های این اثر'}
                    onClick={(e) => {
                      e.stopPropagation();
                      setVersionsExpanded((prev) => !prev);
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                      versionsExpanded
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-accent-soft text-accent border-accent/30 hover:border-accent'
                    }`}
                  >
                    <BookCopy className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {formatPersianNumber(workEditionCount)} نسخه
                      {edition.matched_edition_count &&
                      edition.matched_edition_count < workEditionCount ? (
                        <> ({formatPersianNumber(edition.matched_edition_count)} مطابق فیلتر)</>
                      ) : (
                        <> (مشاهدهٔ همه)</>
                      )}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${versionsExpanded ? 'rotate-180' : ''}`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    title={`مقایسهٔ این نسخه با ${formatPersianNumber(otherEditionCount)} نسخهٔ دیگر این اثر`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onCompareWork && resolvedWorkForCompare) {
                        onCompareWork(resolvedWorkForCompare, edition.id);
                      } else {
                        setVersionsExpanded((prev) => !prev);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium text-ink-muted hover:text-accent hover:bg-subtle transition-colors duration-150 cursor-pointer"
                  >
                    <Columns2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>مقایسه با {formatPersianNumber(otherEditionCount)} نسخهٔ دیگر</span>
                  </button>
                ))}

              {tags.length > 0 && (
                <div className="inline-flex items-center gap-1.5 text-xs text-ink-muted max-w-full min-w-0">
                  <Tag className="w-3.5 h-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">
                    <bdi>{tags.slice(0, 3).join(' · ')}</bdi>
                  </span>
                  {tags.length > 3 && (
                    <span className="shrink-0 tabular-nums">
                      (+{formatPersianNumber(tags.length - 3)})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {onOpenLibrary && (
            <button
              type="button"
              title={
                libraryEntry
                  ? `ویرایش وضعیت در کتابخانه (${libraryLabel})`
                  : 'افزودن به کتابخانهٔ شخصی'
              }
              onClick={(e) => {
                e.stopPropagation();
                onOpenLibrary(edition);
              }}
              className={`relative z-10 ms-auto shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                libraryEntry
                  ? 'border-accent/35 bg-accent-soft text-accent hover:border-accent'
                  : 'border-border bg-surface text-ink-muted hover:border-accent hover:text-accent'
              }`}
            >
              {libraryEntry ? (
                <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <BookAddIcon className="w-4 h-4 shrink-0" />
              )}
              <span className="whitespace-nowrap">{libraryLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Inline Versions Drawer */}
      {versionsExpanded && workEditionCount > 1 && (
        <PlayVersionsDrawer
          edition={edition}
          work={work}
          onClick={onClick}
          onOpenEditionId={onOpenEditionId}
          onCompareWork={onCompareWork}
        />
      )}
      </article>
      {isGroupedMultiEdition && (
        <div
          aria-hidden="true"
          data-testid="grouped-card-stack-edge"
          className="catalog-stack-edge pointer-events-none mx-3.5 h-1.5 rounded-b-lg border-x border-b border-border bg-subtle/80"
        />
      )}
    </div>
  );
}

export default React.memo(PlayCard);
