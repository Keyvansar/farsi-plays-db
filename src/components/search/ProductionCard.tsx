import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Feather,
  Globe,
  Languages,
  MapPin,
  Pencil,
  Sparkles,
  Tag,
  Theater,
  Users,
} from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { preloadPlayDetailModal } from './detailModalLoaders';
import type { Edition, Production } from '../../types';

interface ProductionCardProps {
  edition: Edition;
  onClick: (edition: Edition) => void;
  canEdit?: boolean;
  onEdit?: (edition: Edition) => void;
}

function ProductionCard({
  edition,
  onClick,
  canEdit = false,
  onEdit,
}: ProductionCardProps) {
  if (!edition) return null;

  const work = edition.works || {
    id: edition.work_id,
    original_title: null,
    title_en: null,
    playwright_fa: [],
    playwright_latin: [],
    source_language: 'fa',
    alternative_titles: [],
  };

  const productions: Production[] = Array.isArray(edition.productions) ? edition.productions : [];
  const premiere = productions.find((p) => p.is_premiere) || productions[0] || null;
  const totalProductions = edition.production_count || productions.length;
  const revivalCount = Math.max(0, totalProductions - 1);

  const tags = edition.edition_tags?.map((et) => et.taxonomy?.label_fa).filter(Boolean) || [];
  const isTranslated = Boolean(work.source_language && work.source_language !== 'fa');
  const sourceLangLabel = getSourceLanguageLabel(work.source_language);

  const castLabel =
    edition.cast_total && edition.cast_total > 0
      ? edition.cast_total === 1
        ? 'مونولوگ'
        : `${formatPersianNumber(edition.cast_total)} بازیگر`
      : null;

  const stageMetaItems: React.ReactNode[] = [];
  if (premiere?.director_fa?.length) {
    stageMetaItems.push(
      <span key="dir" className="font-semibold text-ink">
        کارگردان: <bdi>{joinNamesFromArray(premiere.director_fa)}</bdi>
      </span>
    );
  }
  if (premiere?.venue) {
    stageMetaItems.push(
      <span key="venue">
        <bdi>{premiere.venue}</bdi>
      </span>
    );
  }
  if (premiere?.city) {
    stageMetaItems.push(
      <span key="city" className="inline-flex items-center gap-1">
        <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <bdi>{premiere.city}</bdi>
      </span>
    );
  }
  if (premiere?.year_solar) {
    stageMetaItems.push(<span key="year">{formatPersianYear(premiere.year_solar)}</span>);
  }
  if (premiere?.theater_group) {
    stageMetaItems.push(
      <span key="group">
        گروه <bdi>{premiere.theater_group}</bdi>
      </span>
    );
  }
  if (premiere?.festival) {
    stageMetaItems.push(
      <span key="fest" className="inline-flex items-center gap-1 text-accent font-medium">
        <Sparkles className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <bdi>{premiere.festival}</bdi>
      </span>
    );
  }

  const hasEditableProduction = productions.some((p) => Boolean(p.can_edit));
  const showEditAction = Boolean(
    (canEdit || edition.can_edit_play || hasEditableProduction) && onEdit
  );
  const hasFooterRow = Boolean(
    castLabel || edition.duration_minutes || revivalCount > 0 || tags.length > 0 || showEditAction
  );

  return (
    <article className="catalog-card-item catalog-stagger-item group relative surface-card surface-card-interactive rounded-xl p-4 sm:p-5 has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-accent">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 sm:gap-3 mb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-lg font-bold text-ink transition-colors duration-150 line-clamp-2 min-w-0 break-words">
              <button
                type="button"
                aria-label={`نمایش جزئیات اجرای ${edition.title_fa}`}
                onClick={() => onClick(edition)}
                onMouseEnter={preloadPlayDetailModal}
                onFocus={preloadPlayDetailModal}
                className="text-start cursor-pointer after:content-[''] after:absolute after:inset-0 focus-visible:outline-none"
                title={edition.title_fa}
              >
                <span className="editorial-title-text">
                  <bdi>{edition.title_fa}</bdi>
                </span>
              </button>
            </h3>

            {edition.is_verified ? (
              <span
                title="تأییدشده توسط ویراستاران"
                aria-label="تأییدشده"
                className="inline-flex items-center justify-center shrink-0 text-success"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span className="sr-only">تأییدشده</span>
              </span>
            ) : (
              <span
                title="ثبت‌شده توسط مشارکت‌کننده — در انتظار بررسی ویراستاران"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-warning-soft text-warning border border-warning/30 dark:border-warning/45 shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>تأییدنشده</span>
              </span>
            )}
          </div>

          {(work.original_title || work.title_en) && (
            <p
              className="text-xs text-ink-muted mt-0.5 truncate"
              dir="auto"
              title={[work.original_title, work.title_en]
                .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
                .join(' — ')}
            >
              {[work.original_title, work.title_en]
                .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
                .map((title, idx) => (
                  <React.Fragment key={title}>
                    {idx > 0 && ' — '}
                    <bdi>{title}</bdi>
                  </React.Fragment>
                ))}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-start sm:justify-end gap-1.5 shrink-0">
          {work.source_language &&
            (isTranslated ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{sourceLangLabel}</span>
              </span>
            ) : (
              <span className="text-xs font-medium text-ink-muted">
                تألیفی
              </span>
            ))}
        </div>
      </div>

      {/* Author & Translator */}
      <div className="space-y-1 mb-3 text-sm text-ink-muted">
        <p className="flex items-center gap-1.5 min-w-0">
          <Feather className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span
            className="font-medium text-ink min-w-0 truncate"
            title={joinNamesFromArray(work.playwright_fa) || 'نامشخص'}
          >
            <bdi>{joinNamesFromArray(work.playwright_fa) || 'نامشخص'}</bdi>
          </span>
          {work.playwright_latin && work.playwright_latin.length > 0 && (
            <span
              className="text-xs text-ink-muted min-w-0 truncate"
              dir="ltr"
              title={joinNamesFromArray(work.playwright_latin)}
            >
              ({joinNamesFromArray(work.playwright_latin)})
            </span>
          )}
        </p>
        {edition.translator_fa?.length > 0 && (
          <p className="flex items-center gap-1.5 text-xs min-w-0">
            <Languages className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span
              className="min-w-0 truncate"
              title={joinNamesFromArray(edition.translator_fa)}
            >
              <bdi>{joinNamesFromArray(edition.translator_fa)}</bdi>
            </span>
            {edition.translator_latin && edition.translator_latin.length > 0 && (
              <span
                className="text-xs text-ink-muted min-w-0 truncate"
                dir="ltr"
                title={joinNamesFromArray(edition.translator_latin)}
              >
                ({joinNamesFromArray(edition.translator_latin)})
              </span>
            )}
          </p>
        )}
      </div>

      {/* Unboxed Stage Credits Strip */}
      {stageMetaItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
          {stageMetaItems.map((item, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-border-strong">
                  ·
                </span>
              )}
              {item}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Footer Row */}
      {hasFooterRow && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3.5 pt-3 border-t border-border">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {castLabel && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent tabular-nums">
                <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{castLabel}</span>
              </span>
            )}
            {edition.duration_minutes && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{formatPersianNumber(edition.duration_minutes)} دقیقه</span>
              </span>
            )}
            {revivalCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                <Theater className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>+{formatPersianNumber(revivalCount)} اجرای دیگر</span>
              </span>
            )}
            {showEditAction && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit?.(edition);
                }}
                aria-label={`ویرایش اجرای ${edition.title_fa}`}
                className="relative z-10 inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 sm:py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink-muted transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ویرایش</span>
              </button>
            )}
          </div>

          {tags.length > 0 && (
            <div className="ms-auto inline-flex items-center gap-1.5 text-xs text-ink-muted max-w-full">
              <Tag className="w-3.5 h-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate" title={tags.join('، ')}>
                <bdi>{tags.slice(0, 3).join('، ')}</bdi>
              </span>
              {tags.length > 3 && (
                <span className="shrink-0 tabular-nums" title={tags.slice(3).join('، ')}>
                  (+{formatPersianNumber(tags.length - 3)})
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default React.memo(ProductionCard);
