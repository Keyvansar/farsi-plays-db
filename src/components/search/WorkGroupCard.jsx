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

export default function WorkGroupCard({ group, onSelectEdition, onSelectPerson }) {
  const [langExpanded, setLangExpanded] = useState(false);
  const [expandedCastIds, setExpandedCastIds] = useState({});
  const isTranslated = group.sourceLanguage && group.sourceLanguage !== 'fa';
  const sourceLangLabel = getSourceLanguageLabel(group.sourceLanguage);

  const toggleCast = (id) => {
    setExpandedCastIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <article className="surface-card rounded-xl p-5">
      {/* Work Header */}
      <div className="flex justify-between items-start gap-4 pb-3 border-b border-border">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink">
            <bdi>{group.primaryTitle}</bdi>
          </h3>
          {(group.originalTitle || group.titleEn) && (
            <p className="text-xs text-ink-muted mt-0.5" dir="auto">
              {[group.originalTitle, group.titleEn]
                .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
                .map((t, idx) => (
                  <React.Fragment key={t}>
                    {idx > 0 && ' — '}
                    <bdi>{t}</bdi>
                  </React.Fragment>
                ))}
            </p>
          )}
          <div className="flex items-center gap-1.5 flex-wrap mt-2 text-sm text-ink-muted">
            <Feather className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            {group.playwrights.length > 0 ? (
              group.playwrights.map((pw, idx) => (
                <React.Fragment key={pw}>
                  {idx > 0 && <span>،</span>}
                  {onSelectPerson ? (
                    <button
                      type="button"
                      onClick={() => onSelectPerson('playwright', pw)}
                      className="font-medium text-accent hover:underline cursor-pointer"
                    >
                      <bdi>{pw}</bdi>
                    </button>
                  ) : (
                    <span className="font-medium text-ink">
                      <bdi>{pw}</bdi>
                    </span>
                  )}
                </React.Fragment>
              ))
            ) : (
              <span>نامشخص</span>
            )}
            {group.playwrightsLatin?.length > 0 && (
              <span className="text-xs text-ink-muted" dir="ltr">
                ({joinNamesFromArray(group.playwrightsLatin)})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {isTranslated ? (
            <button
              type="button"
              aria-expanded={langExpanded}
              onClick={() => setLangExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent hover:opacity-90 transition-opacity duration-150 cursor-pointer"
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
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-subtle text-ink-muted">
              تألیفی
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 bg-subtle text-ink-muted rounded-full tabular-nums">
            <BookCopy className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            {formatPersianNumber(group.totalWorkEditions)} نسخه
          </span>
        </div>
      </div>

      {/* Editions List */}
      <div className="divide-y divide-border mt-2">
        {group.editions.map((edition) => {
          const translators = edition.translator_fa || [];
          const breakdown = [
            edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
            edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
            edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
          ].filter(Boolean);
          const hasBreakdown = edition.cast_total > 1 && breakdown.length > 0;
          const castExpanded = Boolean(expandedCastIds[edition.id]);
          const statusText = edition.is_verified ? 'تایید شده' : 'در انتظار تایید';

          return (
            <div
              key={edition.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onSelectEdition(edition)}
                    className="text-start font-semibold text-sm text-ink hover:text-accent transition-colors duration-150 cursor-pointer"
                  >
                    <bdi>{edition.title_fa}</bdi>
                  </button>
                  <span
                    className={`relative group/status inline-flex items-center justify-center w-5 h-5 rounded-full ${
                      edition.is_verified
                        ? 'bg-success-soft text-success'
                        : 'bg-warning-soft text-warning'
                    }`}
                    title={statusText}
                    aria-label={statusText}
                  >
                    {edition.is_verified ? (
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Hourglass className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                    )}
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover/status:opacity-100 transition-opacity duration-150 absolute bottom-full mb-1 inset-s-0 whitespace-nowrap px-2 py-0.5 rounded-md bg-overlay border border-border text-ink text-xs font-medium shadow-sm z-20"
                    >
                      {statusText}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-ink-muted tabular-nums">
                  {translators.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Languages className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      ترجمه: <bdi>{joinNamesFromArray(translators)}</bdi>
                    </span>
                  )}
                  {edition.publisher && (
                    <span>
                      <bdi>{edition.publisher}</bdi>
                    </span>
                  )}
                  {edition.publication_year_solar && (
                    <span>{formatPersianYear(edition.publication_year_solar)}</span>
                  )}
                  {edition.duration_minutes && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      {formatPersianNumber(edition.duration_minutes)} دقیقه
                    </span>
                  )}
                  {edition.cast_total > 0 &&
                    (hasBreakdown ? (
                      <button
                        type="button"
                        aria-expanded={castExpanded}
                        onClick={() => toggleCast(edition.id)}
                        className="inline-flex items-center gap-1 text-accent font-medium hover:underline cursor-pointer"
                      >
                        <Users className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>{formatPersianNumber(edition.cast_total)} بازیگر</span>
                        {castExpanded && (
                          <span className="border-s border-border ps-1.5 font-normal">
                            {breakdown.join('، ')}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-accent font-medium">
                        <Users className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          {edition.cast_total === 1
                            ? 'مونولوگ'
                            : `${formatPersianNumber(edition.cast_total)} بازیگر`}
                        </span>
                      </span>
                    ))}
                </div>
              </div>

              {translators.length > 0 && onSelectPerson && (
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {translators.map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => onSelectPerson('translator', tr)}
                      className="text-xs px-2.5 py-1 rounded-md bg-subtle hover:bg-accent-soft text-ink-muted hover:text-accent transition-colors duration-150 cursor-pointer"
                    >
                      <bdi>{tr}</bdi>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}
