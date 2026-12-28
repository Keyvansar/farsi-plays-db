import React, { useState } from 'react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { Edition, UserLibraryEntry, Work } from '../../types';
import PlayCardHeader from './PlayCardHeader';
import PlayCardContributors from './PlayCardContributors';
import PlayCardMetadata from './PlayCardMetadata';
import PlayCardActions from './PlayCardActions';
import PlayVersionsDrawer from './PlayVersionsDrawer';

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

  const workEditionCount = edition.work_edition_count ?? 0;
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

  return (
    <div
      className={
        isGroupedMultiEdition
          ? 'group catalog-card-item catalog-stagger-item'
          : 'catalog-card-item catalog-stagger-item'
      }
    >
      <article
        className={`${isGroupedMultiEdition ? '' : 'group '}relative surface-card surface-card-interactive rounded-xl p-4 sm:p-5 has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-accent`}
      >
        <PlayCardHeader edition={edition} work={work} onClick={onClick} />
        <PlayCardContributors edition={edition} work={work} />
        <PlayCardMetadata edition={edition} />

        <PlayCardActions
          edition={edition}
          groupByWork={groupByWork}
          tags={tags}
          castLabel={castLabel}
          hasCastBreakdown={hasCastBreakdown}
          castBreakdownParts={castBreakdownParts}
          castExpanded={castExpanded}
          onToggleCast={() => setCastExpanded((prev) => !prev)}
          workEditionCount={workEditionCount}
          versionsExpanded={versionsExpanded}
          onToggleVersions={() => setVersionsExpanded((prev) => !prev)}
          resolvedWorkForCompare={resolvedWorkForCompare}
          onCompareWork={onCompareWork}
          libraryEntry={libraryEntry}
          onOpenLibrary={onOpenLibrary}
        />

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
          className="catalog-stack-edge pointer-events-none mx-3.5 h-1.5 rounded-b-lg border-x border-b border-border bg-subtle/80 dark:bg-canvas/70"
        />
      )}
    </div>
  );
}

export default React.memo(PlayCard);
