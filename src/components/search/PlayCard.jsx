import React, { useState } from 'react';
import {
  BookCopy,
  CheckCircle2,
  Clock,
  Feather,
  Globe,
  Hourglass,
  Languages,
  Users,
} from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';

export default function PlayCard({ edition, onClick }) {
  const [langExpanded, setLangExpanded] = useState(false);
  const [castExpanded, setCastExpanded] = useState(false);

  if (!edition) return null;

  const work = edition.works || {};
  const tags = edition.edition_tags?.map((et) => et.taxonomy?.label_fa).filter(Boolean) || [];
  const isTranslated = Boolean(work.source_language && work.source_language !== 'fa');
  const sourceLangLabel = getSourceLanguageLabel(work.source_language);

  const handleKeyDown = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(edition);
    }
  };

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
    <div
      role="button"
      tabIndex={0}
      aria-label={`نمایش جزئیات نمایشنامه ${edition.title_fa}`}
      onClick={() => onClick(edition)}
      onKeyDown={handleKeyDown}
      className="group surface-card surface-card-interactive rounded-xl p-5 cursor-pointer"
    >
      {/* Header Row: Title + Compact Semantic Status */}
      <div className="flex justify-between items-start gap-4 mb-2.5">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink group-hover:text-accent transition-colors duration-150 line-clamp-2">
            <bdi>{edition.title_fa}</bdi>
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

        {/* Status icon with hover tooltip + expandable translation pill + edition count */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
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
              <button
                type="button"
                aria-expanded={langExpanded}
                title={langExpanded ? 'بستن زبان اصلی' : `مشاهدهٔ زبان اصلی (${sourceLangLabel})`}
                onClick={(e) => {
                  e.stopPropagation();
                  setLangExpanded((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-accent-soft text-accent hover:opacity-90 transition-opacity duration-150 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ترجمه</span>
                {langExpanded && (
                  <span className="border-s border-border ps-1.5 font-normal">
                    {sourceLangLabel}
                  </span>
                )}
              </button>
            ) : (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-subtle text-ink-muted">
                تألیفی
              </span>
            ))}

          {edition.work_edition_count > 1 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 bg-subtle text-ink-muted rounded-full tabular-nums">
              <BookCopy className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
              {formatPersianNumber(edition.work_edition_count)} نسخه
            </span>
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
        {edition.page_count && (
          <span className="px-2 py-0.5 bg-subtle rounded-md">
            {formatPersianNumber(edition.page_count)} صفحه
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
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-accent-soft text-accent rounded-md font-medium hover:opacity-90 transition-opacity duration-150 cursor-pointer"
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
    </div>
  );
}
