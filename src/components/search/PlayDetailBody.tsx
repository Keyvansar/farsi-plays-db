import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import ProductionsSection from './ProductionsSection';
import PlayScriptAndContactSection from './PlayScriptAndContactSection';
import PlayHoldersSection from './PlayHoldersSection';
import MissingFieldsPrompt from './MissingFieldsPrompt';
import {
  PlayDetailSpecList,
  PlayDetailSynopsisSection,
  QuietExternalLinks,
} from './PlayDetailSpecsAndLinks';
import type { Edition } from '../../types';

interface PlayDetailBodyProps {
  edition: Edition;
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate: boolean;
  variant: 'page' | 'modal';
  inRouter?: boolean;
  onCloseModal?: () => void;
  onSelectPerson?: (role: string, name: string) => void;
  onSelectBook?: (bookId: string) => void;
  onProductionAdded?: (editionId?: string) => void | Promise<void>;
  onProductionChanged?: () => void | Promise<void>;
  onCompleteField?: (fieldKey: string) => void;
  onCorrectExisting?: () => void;
  onOpenDirectEdit?: () => void;
  onManageLibrary?: () => void;
  otherEditionsSection?: React.ReactNode;
  editHistorySection?: React.ReactNode;
}

export default function PlayDetailBody({
  edition,
  user,
  canModerate,
  variant,
  inRouter = true,
  onCloseModal,
  onSelectPerson,
  onSelectBook,
  onProductionAdded,
  onProductionChanged,
  onCompleteField,
  onCorrectExisting,
  onOpenDirectEdit,
  onManageLibrary,
  otherEditionsSection,
  editHistorySection,
}: PlayDetailBodyProps) {
  const isPage = variant === 'page';
  const Heading = isPage ? 'h2' : 'h3';
  const work = edition.works;
  const playwrightNames = work?.playwright_fa || [];
  const translatorNames = edition.translator_fa || [];
  const tags =
    edition.edition_tags
      ?.map((et) => et.taxonomy?.label_fa)
      .filter((label): label is string => Boolean(label)) || [];
  const refs = edition.external_references || [];
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work?.source_language,
    edition.original_year_calendar,
  );

  const renderPersonList = (names: string[], role: 'playwright' | 'translator') => {
    if (names.length === 0) return null;

    if (!isPage && onSelectPerson) {
      return (
        <span className="inline-flex flex-wrap gap-1">
          {names.map((name, idx) => (
            <React.Fragment key={name}>
              {idx > 0 && <span className="text-ink-muted">،</span>}
              <button
                type="button"
                onClick={() => {
                  onCloseModal?.();
                  onSelectPerson(role, name);
                }}
                className="font-semibold text-ink hover:text-accent hover:underline underline-offset-4 cursor-pointer transition-colors"
              >
                <bdi>{name}</bdi>
              </button>
            </React.Fragment>
          ))}
        </span>
      );
    }

    if (isPage && inRouter) {
      return names.map((name, idx) => (
        <React.Fragment key={name}>
          {idx > 0 && <span className="text-ink-muted">، </span>}
          <Link
            to={`/person/${encodeURIComponent(name)}`}
            className="font-semibold text-ink hover:text-accent hover:underline underline-offset-4 transition-colors"
          >
            <bdi>{name}</bdi>
          </Link>
        </React.Fragment>
      ));
    }

    return (
      <span className="font-semibold text-ink">
        <bdi>{joinNamesFromArray(names)}</bdi>
      </span>
    );
  };

  const isUnproduced = edition.publication_status === 'unproduced';
  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';

  // Modal hero byline + key facts strip (page variant displays these in PlayPageView header)
  const hasPrintYear = Boolean(edition.publication_year_solar || edition.publication_year_gregorian);
  const primaryYear = edition.publication_year_solar
    ? formatPersianYear(edition.publication_year_solar)
    : edition.publication_year_gregorian
      ? formatPersianYear(edition.publication_year_gregorian)
      : writtenYearLabel || null;

  const castBreakdownParts = [
    edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
    edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
    edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
  ].filter((part): part is string => Boolean(part));

  const castModalValue =
    edition.cast_total != null && edition.cast_total > 0
      ? edition.cast_total === 1
        ? 'مونولوگ (۱ نفر)'
        : castBreakdownParts.length > 0
          ? `${formatPersianNumber(edition.cast_total)} نفر (${castBreakdownParts.join(' · ')})`
          : `${formatPersianNumber(edition.cast_total)} نفر`
      : null;

  const modalFacts: Array<{ label: string; value: string }> = [
    primaryYear
      ? {
          label: hasPrintYear ? 'سال چاپ' : 'سال نگارش',
          value: primaryYear,
        }
      : null,
    castModalValue ? { label: 'بازیگران', value: castModalValue } : null,
    edition.duration_minutes != null && edition.duration_minutes > 0
      ? { label: 'مدت تقریبی', value: `${formatPersianNumber(edition.duration_minutes)} دقیقه` }
      : null,
    edition.page_count || edition.book_total_page_count
      ? {
          label: 'حجم کتاب',
          value: `${formatPersianNumber(edition.page_count || edition.book_total_page_count || 0)} صفحه`,
        }
      : edition.script_sample_path
        ? {
            label: 'نمونهٔ متن',
            value: edition.script_sample_page_count
              ? `PDF (${formatPersianNumber(edition.script_sample_page_count)} صفحه)`
              : 'PDF موجود',
          }
        : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  const synopsisSection = (
    <PlayDetailSynopsisSection
      edition={edition}
      tags={tags}
      isPage={isPage}
      headingAs={Heading}
      onCompleteField={onCompleteField}
    />
  );

  const missingFieldsBlock = onCompleteField ? (
    <MissingFieldsPrompt
      edition={edition}
      onCompleteField={onCompleteField}
      onCorrectExisting={onCorrectExisting}
      onOpenDirectEdit={onOpenDirectEdit}
    />
  ) : null;

  const unverifiedStrip = !edition.is_verified ? (
    <div
      role="status"
      className="px-4 py-2.5 rounded-lg bg-warning-soft/85 dark:bg-warning-soft/90 border border-warning/30 dark:border-warning/45 text-warning text-xs flex items-start sm:items-center justify-between gap-3"
    >
      <span className="inline-flex items-start sm:items-center gap-2 font-medium leading-relaxed">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
        <span>این رکورد هنوز توسط ویراستاران آرشیو تأیید نهایی نشده است.</span>
      </span>
      {onOpenDirectEdit && (
        <button
          type="button"
          onClick={onOpenDirectEdit}
          className="inline-flex items-center min-h-[44px] sm:min-h-[32px] -my-2 sm:my-0 text-xs font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
        >
          بررسی اطلاعات
        </button>
      )}
    </div>
  ) : null;

  if (isPage) {
    return (
      <div className="space-y-5">
        {unverifiedStrip}

        {/* Asymmetric 70 / 30 Archival Dossier Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-8 items-start">
          {/* Primary Reading Column */}
          <div className="min-w-0 space-y-6">
            {synopsisSection}

            <PlayScriptAndContactSection edition={edition} user={user} />

            <PlayHoldersSection
              edition={edition}
              user={user}
              onManageLibrary={onManageLibrary}
            />

            <ProductionsSection
              edition={edition}
              user={user}
              canModerate={canModerate}
              onProductionAdded={onProductionAdded}
              onProductionChanged={onProductionChanged || onProductionAdded}
            />
          </div>

          {/* Sticky Bibliographic Specification Rail */}
          <aside className="lg:sticky lg:top-20 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60 p-4 space-y-4">
            <div>
              <Heading className="text-xs font-bold text-ink mb-2.5">شناسنامهٔ کتاب‌شناختی</Heading>
              <PlayDetailSpecList
                edition={edition}
                isPage={isPage}
                inRouter={inRouter}
                onCloseModal={onCloseModal}
                onSelectBook={onSelectBook}
                gridClass="text-xs"
              />
            </div>

            <QuietExternalLinks refs={refs} headingAs="h3" compact />

            {missingFieldsBlock && (
              <div className="pt-3 border-t border-border">{missingFieldsBlock}</div>
            )}

            {editHistorySection && (
              <div className="pt-3 border-t border-border">{editHistorySection}</div>
            )}
          </aside>
        </div>

        {otherEditionsSection}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {unverifiedStrip}

      {/* Modal Meta Header (avoids duplicating modal title/subtitle) */}
      <div className="pb-4 border-b border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted">
            <span className={isUnproduced ? 'font-semibold text-accent' : undefined}>
              {isUnproduced
                ? 'نمایشنامهٔ اجرانشده'
                : isStagedUnpublished
                  ? 'نمایشنامهٔ اجراشده (چاپ‌نشده)'
                  : translatorNames.length > 0
                    ? 'نمایشنامهٔ ترجمه‌شده'
                    : 'نمایشنامه'}
            </span>
            {work?.source_language && (
              <>
                <span aria-hidden="true">·</span>
                <span>{getSourceLanguageLabel(work.source_language)}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            {edition.is_verified ? (
              <span className="inline-flex items-center gap-1 font-medium text-success whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>تأییدشده</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-warning whitespace-nowrap">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>در انتظار تأیید</span>
              </span>
            )}
          </div>
        </div>

        {(playwrightNames.length > 0 || translatorNames.length > 0) && (
          <p className="text-sm text-ink leading-relaxed">
            {playwrightNames.length > 0 && (
              <>
                <span className="text-ink-muted">نوشتهٔ </span>
                {renderPersonList(playwrightNames, 'playwright')}
              </>
            )}
            {playwrightNames.length > 0 && translatorNames.length > 0 && (
              <span className="text-ink-muted mx-2" aria-hidden="true">
                ·
              </span>
            )}
            {translatorNames.length > 0 && (
              <>
                <span className="text-ink-muted">ترجمهٔ </span>
                {renderPersonList(translatorNames, 'translator')}
              </>
            )}
          </p>
        )}

        {modalFacts.length > 0 && (
          <dl className="pt-3 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-3">
            {modalFacts.map((fact) => (
              <div key={fact.label} className="min-w-0">
                <dt className="text-xs text-ink-muted">{fact.label}</dt>
                <dd className="text-sm font-semibold text-ink mt-0.5 break-words leading-snug tabular-nums">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {synopsisSection}

      <PlayScriptAndContactSection edition={edition} user={user} />

      <PlayHoldersSection
        edition={edition}
        user={user}
        onManageLibrary={onManageLibrary}
      />

      <ProductionsSection
        edition={edition}
        user={user}
        canModerate={canModerate}
        onProductionAdded={onProductionAdded}
        onProductionChanged={onProductionChanged || onProductionAdded}
      />

      <section className="pt-5 border-t border-border">
        <Heading className="text-sm font-bold text-ink mb-2.5">شناسنامهٔ کتاب‌شناختی</Heading>
        <PlayDetailSpecList
          edition={edition}
          isPage={isPage}
          inRouter={inRouter}
          onCloseModal={onCloseModal}
          onSelectBook={onSelectBook}
          gridClass="grid grid-cols-1 sm:grid-cols-2 gap-x-6 text-xs"
        />
      </section>

      <QuietExternalLinks refs={refs} headingAs={Heading} />

      {otherEditionsSection}

      {missingFieldsBlock}

      {editHistorySection}
    </div>
  );
}
