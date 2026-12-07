import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookCopy,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Columns2,
  Feather,
  Globe,
  Hourglass,
  Languages,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';

async function fetchWorkEditionsPreview(workId) {
  if (!supabase || !workId) return [];
  const { data, error } = await supabase
    .from('farsi_editions')
    .select('id, title_fa, translator_fa, publisher, publication_year_solar, page_count, is_verified')
    .eq('work_id', workId)
    .order('publication_year_solar', { ascending: false, nullsFirst: false });
  if (error) throw error;
  return data || [];
}

function PlayVersionsDrawer({ edition, work, onClick, onOpenEditionId, onCompareWork }) {
  const workId = edition?.work_id || edition?.works?.id;
  const {
    data: workEditions = [],
    isLoading: loadingVersions,
    isError: errorVersions,
    refetch: refetchVersions,
  } = useQuery({
    queryKey: ['work_editions_preview', workId],
    queryFn: () => fetchWorkEditionsPreview(workId),
    enabled: Boolean(workId),
  });

  return (
    <div
      className="relative z-10 mt-3 pt-3 border-t border-border space-y-2.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-accent">
          نسخه‌های این اثر ({formatPersianNumber(edition.work_edition_count)})
        </span>
        {onCompareWork && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompareWork(work, edition.id);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer"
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
                  {ed.translator_fa?.length > 0 && (
                    <span className="text-ink-muted">
                      ترجمه: <bdi>{joinNamesFromArray(ed.translator_fa)}</bdi>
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
                <ChevronLeft className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function PlayCard({ edition, onClick, onOpenEditionId, onCompareWork }) {
  const [castExpanded, setCastExpanded] = useState(false);
  const [versionsExpanded, setVersionsExpanded] = useState(false);

  if (!edition) return null;

  const work = edition.works || {};
  const tags = edition.edition_tags?.map((et) => et.taxonomy?.label_fa).filter(Boolean) || [];
  const isTranslated = Boolean(work.source_language && work.source_language !== 'fa');
  const sourceLangLabel = getSourceLanguageLabel(work.source_language);

  const castBreakdownParts = [
    edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
    edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
    edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
  ].filter(Boolean);

  const hasCastBreakdown = edition.cast_total > 1 && castBreakdownParts.length > 0;
  const castLabel =
    edition.cast_total > 0
      ? edition.cast_total === 1
        ? 'مونولوگ'
        : `${formatPersianNumber(edition.cast_total)} بازیگر`
      : null;

  const statusText = edition.is_verified ? 'تایید شده' : 'در انتظار تایید';

  return (
    <article className="group relative surface-card surface-card-interactive rounded-xl p-5 focus-within:ring-2 focus-within:ring-accent">
      {/* Header Row: Title (stretched primary trigger) + Compact Semantic Status */}
      <div className="flex justify-between items-start gap-4 mb-2.5">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink group-hover:text-accent transition-colors duration-150 line-clamp-2">
            <button
              type="button"
              aria-label={`نمایش جزئیات نمایشنامه ${edition.title_fa}`}
              onClick={() => onClick(edition)}
              className="text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
            >
              <bdi>{edition.title_fa}</bdi>
            </button>
          </h3>
          {(work.original_title || work.title_en) && (
            <p className="text-xs text-ink-muted mt-0.5 truncate" dir="auto">
              {[work.original_title, work.title_en]
                .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
                .map((title, idx) => (
                  <React.Fragment key={title}>
                    {idx > 0 && ' — '}
                    <bdi>{title}</bdi>
                  </React.Fragment>
                ))}
            </p>
          )}
        </div>

        {/* Status icon with hover tooltip + language pill + versions drawer button */}
        <div className="relative z-10 flex flex-wrap items-center justify-end gap-1.5 shrink-0">
          <span
            className={`relative group/status inline-flex items-center justify-center w-7 h-7 rounded-full ${
              edition.is_verified
                ? 'bg-success-soft text-success'
                : 'bg-warning-soft text-warning'
            }`}
            title={statusText}
            aria-label={statusText}
          >
            {edition.is_verified ? (
              <CheckCircle2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Hourglass className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            )}
            <span
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover/status:opacity-100 transition-opacity duration-150 absolute bottom-full mb-1.5 inset-e-0 whitespace-nowrap px-2 py-0.5 rounded-md bg-overlay border border-border text-ink text-xs font-medium shadow-sm z-20"
            >
              {statusText}
            </span>
          </span>

          {work.source_language &&
            (isTranslated ? (
              <span
                title={`زبان اصلی اثر: ${sourceLangLabel}`}
                aria-label={`زبان اصلی اثر: ${sourceLangLabel}`}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-accent-soft text-accent"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{sourceLangLabel}</span>
              </span>
            ) : (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-subtle text-ink-muted">
                تألیفی
              </span>
            ))}

          {edition.work_edition_count > 1 && (
            <button
              type="button"
              aria-expanded={versionsExpanded}
              title={versionsExpanded ? 'بستن فهرست نسخه‌ها' : 'مشاهده و مقایسهٔ نسخه‌های دیگر این اثر'}
              onClick={(e) => {
                e.stopPropagation();
                setVersionsExpanded((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full tabular-nums transition-colors duration-150 cursor-pointer ${
                versionsExpanded
                  ? 'bg-accent text-accent-fg'
                  : 'bg-subtle text-ink-muted hover:text-accent hover:bg-accent-soft'
              }`}
            >
              <BookCopy className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
              {formatPersianNumber(edition.work_edition_count)} نسخه
            </button>
          )}
        </div>
      </div>

      {/* Author & Translator */}
      <div className="space-y-1 mb-3.5 text-sm text-ink-muted">
        <p className="truncate flex items-center gap-1.5">
          <Feather className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="font-medium text-ink">
            <bdi>{joinNamesFromArray(work.playwright_fa) || 'نامشخص'}</bdi>
          </span>
          {work.playwright_latin?.length > 0 && (
            <span className="text-xs text-ink-muted truncate" dir="ltr">
              ({joinNamesFromArray(work.playwright_latin)})
            </span>
          )}
        </p>
        {edition.translator_fa?.length > 0 && (
          <p className="truncate flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <bdi>{joinNamesFromArray(edition.translator_fa)}</bdi>
            </span>
          </p>
        )}
      </div>

      {/* Bibliographic Metadata Strip */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
        {edition.publisher && (
          <span className="px-2 py-0.5 bg-subtle text-ink rounded-md font-medium">
            <bdi>{edition.publisher}</bdi>
          </span>
        )}
        {edition.publication_year_solar && (
          <span className="px-2 py-0.5 bg-subtle text-ink rounded-md font-medium">
            {formatPersianYear(edition.publication_year_solar)}
          </span>
        )}
        {edition.page_count ? (
          <span className="px-2 py-0.5 bg-subtle rounded-md">
            {edition.is_in_collection || edition.book_is_collection
              ? `نمایشنامه: ${formatPersianNumber(edition.page_count)} صفحه`
              : `${formatPersianNumber(edition.page_count)} صفحه`}
          </span>
        ) : edition.book_total_page_count ? (
          <span className="px-2 py-0.5 bg-subtle rounded-md">
            کل کتاب: {formatPersianNumber(edition.book_total_page_count)} صفحه
          </span>
        ) : null}
        {(edition.is_in_collection || edition.book_is_collection) &&
          (edition.book_title_fa || edition.collection_title) && (
            <span className="px-2 py-0.5 bg-subtle text-ink-muted rounded-md truncate max-w-[240px]">
              در کتاب «<bdi>{edition.book_title_fa || edition.collection_title}</bdi>»
            </span>
          )}
        {edition.duration_minutes && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-subtle rounded-md">
            <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            {formatPersianNumber(edition.duration_minutes)} دقیقه
          </span>
        )}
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
              className="relative z-10 inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-accent-soft text-accent rounded-md font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer"
            >
              <Users className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{castLabel}</span>
              {castExpanded && (
                <span className="border-s border-border ps-1.5 font-normal">
                  {castBreakdownParts.join('، ')}
                </span>
              )}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-accent-soft text-accent rounded-md font-medium">
              <Users className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{castLabel}</span>
            </span>
          ))}
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-border">
          {tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 bg-subtle text-ink-muted rounded-full text-xs font-medium"
            >
              <bdi>{tag}</bdi>
            </span>
          ))}
          {tags.length > 3 && (
            <span className="px-2 py-0.5 text-ink-muted text-xs font-medium tabular-nums">
              +{formatPersianNumber(tags.length - 3)}
            </span>
          )}
        </div>
      )}

      {/* Inline Versions Drawer */}
      {versionsExpanded && edition.work_edition_count > 1 && (
        <PlayVersionsDrawer
          edition={edition}
          work={work}
          onClick={onClick}
          onOpenEditionId={onOpenEditionId}
          onCompareWork={onCompareWork}
        />
      )}
    </article>
  );
}
