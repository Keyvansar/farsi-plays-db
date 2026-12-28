import React from 'react';
import { Clock, FileText, Mail } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import type { Edition } from '../../types';

export interface PlayCardMetadataProps {
  edition: Edition;
}

export default function PlayCardMetadata({ edition }: PlayCardMetadataProps) {
  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const isUnproduced = edition.publication_status === 'unproduced';
  const hasScriptSample = Boolean(edition.script_sample_path);
  const productions = Array.isArray(edition.productions) ? edition.productions : [];
  const premiere = productions.find((p) => p.is_premiere) || productions[0] || null;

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
        <span className="inline-flex items-center gap-1 tabular-nums">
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
        <span className="inline-flex items-center gap-1 font-medium text-accent tabular-nums">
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
  if (isUnproduced && edition.allow_contact_requests) {
    metaItems.push({
      key: 'contact-relay',
      node: (
        <span className="inline-flex items-center gap-1 font-medium text-ink-muted">
          <Mail className="w-3 h-3 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>امکان تماس امن با نویسنده</span>
        </span>
      ),
    });
  }
  if (
    (edition.is_in_collection || edition.book_is_collection) &&
    (edition.book_title_fa || edition.collection_title)
  ) {
    const collectionName = edition.book_title_fa || edition.collection_title || '';
    metaItems.push({
      key: 'coll',
      node: (
        <span className="truncate max-w-[220px]" title={`در کتاب «${collectionName}»`}>
          در کتاب «<bdi>{collectionName}</bdi>»
        </span>
      ),
    });
  }

  if (metaItems.length === 0) return null;

  return (
    /* Tier 2 Secondary: Restrained bibliographic metadata strip */
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
      {metaItems.map((item, idx) => (
        <React.Fragment key={item.key}>
          {idx > 0 && <span aria-hidden="true" className="text-border-strong">·</span>}
          {item.node}
        </React.Fragment>
      ))}
    </div>
  );
}
