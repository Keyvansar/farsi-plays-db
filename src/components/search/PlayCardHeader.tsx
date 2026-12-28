import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  ScrollText,
  Theater,
} from 'lucide-react';
import { formatWrittenYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { preloadPlayDetailModal } from './detailModalLoaders';
import type { Edition, Work } from '../../types';

export interface PlayCardHeaderProps {
  edition: Edition;
  work: Partial<Work>;
  onClick: (edition: Edition) => void;
}

export default function PlayCardHeader({ edition, work, onClick }: PlayCardHeaderProps) {
  const isTranslated = Boolean(work.source_language && work.source_language !== 'fa');
  const sourceLangLabel = getSourceLanguageLabel(work.source_language);
  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const isUnproduced = edition.publication_status === 'unproduced';
  const statusText = edition.is_verified ? 'تأییدشده' : 'تأییدنشده';
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work.source_language,
    edition.original_year_calendar,
  );
  const hasTopEndMeta = Boolean(work.source_language || isStagedUnpublished || isUnproduced);
  const originalTitles = [work.original_title, work.title_en].filter(
    (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx,
  );

  return (
    <div className="mb-3">
      {/* Tier 1 Primary: Title + verification indicator | Source language, written year & status */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5 sm:gap-3">
        <div className="min-w-0">
          <h3 className="text-lg sm:text-[1.2rem] font-extrabold leading-snug text-ink text-balance transition-colors duration-150 line-clamp-3 break-words">
            <button
              type="button"
              aria-label={`نمایش جزئیات نمایشنامه ${edition.title_fa}`}
              onClick={() => onClick(edition)}
              onMouseEnter={preloadPlayDetailModal}
              onFocus={preloadPlayDetailModal}
              className="inline-block min-h-[44px] sm:min-h-[36px] text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
              title={edition.title_fa}
            >
              <span className="editorial-title-text">
                <bdi>{edition.title_fa}</bdi>
              </span>
              {edition.is_verified ? (
                <span
                  title={statusText}
                  aria-label={statusText}
                  className="inline-flex items-center justify-center align-middle ms-1.5 text-success"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="sr-only">{statusText}</span>
                </span>
              ) : (
                <span
                  title="ثبت‌شده توسط مشارکت‌کننده — در انتظار بررسی ویراستاران"
                  aria-label={statusText}
                  className="inline-flex items-center gap-1 align-middle ms-2 text-xs font-semibold text-warning"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>تأییدنشده</span>
                </span>
              )}
            </button>
          </h3>
        </div>

        {hasTopEndMeta && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:max-w-[45%] text-ink-muted">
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

      {/* Tier 2 Secondary: Original / English title directly under Persian title */}
      {originalTitles.length > 0 && (
        <p
          className="text-xs sm:text-[13px] font-medium text-ink-muted mt-1 leading-relaxed text-start line-clamp-2 break-words"
          dir="rtl"
          title={originalTitles.join(' — ')}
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
  );
}
