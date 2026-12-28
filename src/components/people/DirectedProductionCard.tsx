import React from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, ExternalLink, MapPin, Users } from 'lucide-react';
import { getPersonProfilePath } from '../../constants/editionConstants';
import { formatPersianYear } from '../../utils/bilingual';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import type { DirectedProductionItem } from '../../types';

export interface DirectedProductionCardProps {
  production: DirectedProductionItem;
  onOpenPlay: (editionId: string) => void;
}

export default function DirectedProductionCard({
  production,
  onOpenPlay,
}: DirectedProductionCardProps) {
  const safeSource = production.source_url ? sanitizeUrl(production.source_url) : 'about:blank';
  const locationText = [production.venue, production.city].filter(Boolean).join('، ');
  const yearText = [
    production.year_solar ? formatPersianYear(production.year_solar) : null,
    production.year_gregorian ? formatPersianYear(production.year_gregorian) : null,
  ]
    .filter(Boolean)
    .join(' / ');

  return (
    <article className="surface-card rounded-xl p-4 sm:p-5 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ink">
              <button
                type="button"
                onClick={() => onOpenPlay(production.edition_id)}
                className="inline-block text-start min-h-[40px] sm:min-h-0 py-1 sm:py-0 hover:text-accent transition-colors cursor-pointer"
              >
                <bdi>{production.title_fa}</bdi>
              </button>
            </h3>
            {production.is_premiere && (
              <span className="text-xs font-semibold text-accent">· نخستین اجرا</span>
            )}
          </div>

          {production.playwright_fa?.length > 0 && (
            <p className="text-xs text-ink-muted">
              <span>نویسنده: </span>
              {production.playwright_fa.map((pw, idx) => (
                <React.Fragment key={pw}>
                  {idx > 0 && <span>، </span>}
                  <Link
                    to={getPersonProfilePath(pw)}
                    className="font-semibold text-ink hover:text-accent transition-colors"
                  >
                    <bdi>{pw}</bdi>
                  </Link>
                </React.Fragment>
              ))}
              {production.translator_fa?.length > 0 && (
                <>
                  <span> · ترجمه: </span>
                  {production.translator_fa.map((tr, idx) => (
                    <React.Fragment key={tr}>
                      {idx > 0 && <span>، </span>}
                      <Link
                        to={getPersonProfilePath(tr)}
                        className="font-semibold text-ink hover:text-accent transition-colors"
                      >
                        <bdi>{tr}</bdi>
                      </Link>
                    </React.Fragment>
                  ))}
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {yearText && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{yearText}</span>
            </span>
          )}
          <Link
            to={`/play/${production.edition_id}`}
            className="inline-flex items-center min-h-[40px] sm:min-h-0 text-xs font-semibold text-accent hover:underline whitespace-nowrap"
          >
            صفحهٔ نمایشنامه
          </Link>
        </div>
      </div>

      {(locationText || production.theater_group || production.festival || production.director_fa.length > 1) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
          {production.director_fa.length > 1 && (
            <span>
              کارگردانان:{' '}
              {production.director_fa.map((dir, idx) => (
                <React.Fragment key={dir}>
                  {idx > 0 && '، '}
                  <Link
                    to={getPersonProfilePath(dir)}
                    className="font-medium text-ink hover:text-accent transition-colors"
                  >
                    <bdi>{dir}</bdi>
                  </Link>
                </React.Fragment>
              ))}
            </span>
          )}
          {locationText && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <bdi>{locationText}</bdi>
            </span>
          )}
          {production.theater_group && (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                گروه <bdi>{production.theater_group}</bdi>
              </span>
            </span>
          )}
          {production.festival && (
            <span className="inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <bdi>{production.festival}</bdi>
            </span>
          )}
        </div>
      )}

      {Array.isArray(production.cast_fa) && production.cast_fa.length > 0 && (
        <p className="text-xs text-ink leading-relaxed">
          <span className="text-ink-muted font-medium">بازیگران: </span>
          <bdi>{joinNamesFromArray(production.cast_fa)}</bdi>
        </p>
      )}

      {production.notes && (
        <p className="text-xs text-ink-muted leading-relaxed [overflow-wrap:anywhere]">
          <bdi>{production.notes}</bdi>
        </p>
      )}

      {safeSource !== 'about:blank' && (
        <a
          href={safeSource}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 text-xs font-medium text-accent hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>منبع اجرا</span>
        </a>
      )}
    </article>
  );
}
