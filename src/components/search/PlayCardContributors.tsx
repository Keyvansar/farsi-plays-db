import React from 'react';
import { Feather, Languages } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import type { Edition, Work } from '../../types';

export interface PlayCardContributorsProps {
  edition: Edition;
  work: Partial<Work>;
}

export default function PlayCardContributors({ edition, work }: PlayCardContributorsProps) {
  const hasTranslator = Boolean(
    (edition.translator_fa && edition.translator_fa.length > 0) || edition.translated_from_language,
  );

  return (
    <div className="space-y-1.5 mb-3">
      {/* Tier 1 Primary: Playwright */}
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

      {/* Tier 1 Primary: Translator & relay source */}
      {hasTranslator && (
        <div className="flex items-start gap-2 text-xs sm:text-[13px] text-ink-muted min-w-0">
          <Languages className="w-3.5 h-3.5 shrink-0 mt-1 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
            {edition.translator_fa && edition.translator_fa.length > 0 && (
              <span className="font-medium text-ink/90 break-words">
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
  );
}
