import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, Building2, Clock, Library } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import ProductionsSection from './ProductionsSection';
import PlayScriptAndContactSection from './PlayScriptAndContactSection';
import { ExternalReferencesSection } from './BookDetailSections';
import MissingFieldsPrompt from './MissingFieldsPrompt';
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
}: PlayDetailBodyProps) {
  const Heading = variant === 'page' ? 'h2' : 'h3';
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
    edition.original_year_calendar
  );

  const showPublicationSection =
    (edition.publication_status !== 'staged_unpublished' &&
      edition.publication_status !== 'unproduced') ||
    edition.publisher ||
    edition.isbn ||
    edition.publication_year_solar ||
    edition.publication_year_gregorian ||
    edition.page_count ||
    edition.book_id;

  const renderPersonList = (
    names: string[],
    role: 'playwright' | 'translator',
    emptyFallback: string
  ) => {
    if (names.length === 0) {
      return <strong className="text-ink">{emptyFallback}</strong>;
    }

    if (variant === 'modal' && onSelectPerson) {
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
                className="font-bold text-accent hover:underline cursor-pointer"
              >
                <bdi>{name}</bdi>
              </button>
            </React.Fragment>
          ))}
        </span>
      );
    }

    if (variant === 'page' && inRouter) {
      return names.map((name, idx) => (
        <React.Fragment key={name}>
          {idx > 0 && <span className="text-ink-muted">، </span>}
          <Link
            to={`/person/${encodeURIComponent(name)}`}
            className="font-bold text-accent hover:underline"
          >
            <bdi>{name}</bdi>
          </Link>
        </React.Fragment>
      ));
    }

    return (
      <strong className="text-ink">
        <bdi>{joinNamesFromArray(names)}</bdi>
      </strong>
    );
  };

  return (
    <>
      {!edition.is_verified && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-warning-soft border border-warning/30 text-sm text-ink"
        >
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
          <div>
            <span className="font-bold text-warning">تأییدنشده:</span>{' '}
            <span>این اثر توسط یکی از کاربران ثبت شده و هنوز به تأیید ویراستاران نرسیده است.</span>
          </div>
        </div>
      )}

      {/* Core Metadata */}
      <section>
        <Heading className="text-sm font-bold text-accent mb-3">اطلاعات اصلی</Heading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <span className="text-ink-muted">نویسنده:</span>{' '}
            {renderPersonList(playwrightNames, 'playwright', variant === 'page' ? 'نامشخص' : '—')}
          </div>

          {(variant === 'modal' || translatorNames.length > 0) && (
            <div>
              <span className="text-ink-muted">مترجم:</span>{' '}
              {renderPersonList(translatorNames, 'translator', '—')}
            </div>
          )}

          <div>
            <span className="text-ink-muted">{variant === 'page' ? 'زبان اصلی اثر:' : 'زبان اصلی:'}</span>{' '}
            <strong className="text-ink">{getSourceLanguageLabel(work?.source_language)}</strong>
          </div>

          {edition.translated_from_language && (
            <div>
              <span className="text-ink-muted">ترجمه از زبان غیراصلی:</span>{' '}
              <strong className="text-ink">
                {getSourceLanguageLabel(edition.translated_from_language)}
              </strong>
            </div>
          )}

          <div>
            <span className="text-ink-muted">{variant === 'page' ? 'وضعیت انتشار:' : 'وضعیت:'}</span>{' '}
            <strong className="text-ink">
              {getPublicationStatusLabel(edition.publication_status)}
            </strong>
          </div>

          {writtenYearLabel && (
            <div>
              <span className="text-ink-muted">تاریخ نگارش:</span>{' '}
              <strong className="text-ink tabular-nums">{writtenYearLabel}</strong>
            </div>
          )}

          {work?.playwright_latin && work.playwright_latin.length > 0 && (
            <div>
              <span className="text-ink-muted">نویسنده (لاتین):</span>{' '}
              <strong className="text-ink" dir="ltr">
                {joinNamesFromArray(work.playwright_latin)}
              </strong>
            </div>
          )}

          {edition.translator_latin && edition.translator_latin.length > 0 && (
            <div>
              <span className="text-ink-muted">مترجم (لاتین):</span>{' '}
              <strong className="text-ink" dir="ltr">
                {joinNamesFromArray(edition.translator_latin)}
              </strong>
            </div>
          )}

          {variant === 'modal' && work?.title_en && (
            <div>
              <span className="text-ink-muted">نام انگلیسی / شناخته‌شده:</span>{' '}
              <strong className="text-ink" dir="ltr">
                {work.title_en}
              </strong>
            </div>
          )}
        </div>
      </section>

      {/* Stage Productions Timeline */}
      <ProductionsSection
        edition={edition}
        user={user}
        canModerate={canModerate}
        onProductionAdded={onProductionAdded}
        onProductionChanged={onProductionChanged || onProductionAdded}
      />

      {/* Publication */}
      {showPublicationSection && (
        <section className="pt-4 border-t border-border">
          <Heading className="text-sm font-bold text-accent mb-3">نشر</Heading>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm tabular-nums">
            <div>
              <span className="text-ink-muted">ناشر:</span>{' '}
              {edition.publisher && inRouter ? (
                <Link
                  to={`/publishers/${encodeURIComponent(edition.publisher)}`}
                  onClick={onCloseModal}
                  className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
                >
                  {variant === 'page' && (
                    <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <bdi>{edition.publisher}</bdi>
                </Link>
              ) : (
                <strong className="text-ink">
                  <bdi>{edition.publisher || '—'}</bdi>
                </strong>
              )}
            </div>
            <div>
              <span className="text-ink-muted">سال چاپ اول (شمسی):</span>{' '}
              <strong className="text-ink">
                {edition.publication_year_solar ? formatPersianYear(edition.publication_year_solar) : '—'}
              </strong>
            </div>
            <div>
              <span className="text-ink-muted">سال چاپ اول (میلادی):</span>{' '}
              <strong className="text-ink" dir="ltr">
                {edition.publication_year_gregorian
                  ? formatPersianYear(edition.publication_year_gregorian)
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-ink-muted">شابک:</span>{' '}
              <strong className="text-ink" dir="ltr">
                {edition.isbn || '—'}
              </strong>
            </div>

            {edition.is_in_collection || edition.book_is_collection ? (
              <>
                <div>
                  <span className="text-ink-muted">صفحات نمایشنامه:</span>{' '}
                  <strong className="text-ink">
                    {edition.page_count
                      ? `${formatPersianNumber(edition.page_count)} صفحه`
                      : edition.page_range
                        ? `ص ${edition.page_range}`
                        : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-ink-muted">صفحات کل کتاب:</span>{' '}
                  <strong className="text-ink">
                    {edition.book_total_page_count
                      ? `${formatPersianNumber(edition.book_total_page_count)} صفحه`
                      : '—'}
                  </strong>
                </div>
              </>
            ) : (
              (variant === 'modal' || edition.page_count) && (
                <div>
                  <span className="text-ink-muted">
                    {variant === 'modal' ? 'تعداد صفحات کتاب:' : 'تعداد صفحات:'}
                  </span>{' '}
                  <strong className="text-ink">
                    {edition.page_count || edition.book_total_page_count
                      ? `${formatPersianNumber(edition.page_count || edition.book_total_page_count || 0)} صفحه`
                      : '—'}
                  </strong>
                </div>
              )
            )}

            {variant === 'page' && edition.book_id && (
              <div>
                <span className="text-ink-muted">کتاب مرجع:</span>{' '}
                <Link
                  to={`/book/${edition.book_id}`}
                  className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <bdi>{edition.book_title_fa || edition.collection_title || 'مشاهدهٔ کتاب'}</bdi>
                </Link>
              </div>
            )}

            {variant === 'modal' &&
              (edition.book_title_fa || edition.collection_title) &&
              (edition.is_in_collection || edition.book_is_collection) && (
                <div className="sm:col-span-2">
                  <span className="text-ink-muted">کتاب مجموعه:</span>{' '}
                  {edition.book_id && onSelectBook ? (
                    <button
                      type="button"
                      onClick={() => onSelectBook(edition.book_id!)}
                      className="inline-flex items-center gap-1.5 font-bold text-accent hover:underline cursor-pointer"
                    >
                      <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <bdi>{edition.book_title_fa || edition.collection_title}</bdi>
                      {(edition.book_play_count ?? 0) > 1 && (
                        <span className="text-xs font-normal text-ink-muted">
                          ({formatPersianNumber(edition.book_play_count ?? 0)} نمایشنامه)
                        </span>
                      )}
                    </button>
                  ) : (
                    <strong className="text-ink">
                      <bdi>{edition.book_title_fa || edition.collection_title}</bdi>
                    </strong>
                  )}
                </div>
              )}
          </div>
        </section>
      )}

      {/* Cast & Performance Info */}
      {(variant === 'modal' ||
        edition.cast_total != null ||
        edition.duration_minutes != null ||
        (edition.cast_age_groups?.length || 0) > 0) && (
        <section className="pt-4 border-t border-border space-y-2">
          <Heading className="text-sm font-bold text-accent mb-3">بازیگران و اجرا</Heading>
          {variant === 'modal' ? (
            <>
              {edition.cast_total ? (
                <div className="flex gap-4 text-sm flex-wrap text-ink tabular-nums">
                  <span>مرد: <strong>{formatPersianNumber(edition.cast_men || 0)}</strong></span>
                  <span>زن: <strong>{formatPersianNumber(edition.cast_women || 0)}</strong></span>
                  <span>نامشخص: <strong>{formatPersianNumber(edition.cast_nonspecific || 0)}</strong></span>
                  <span>مجموع: <strong>{formatPersianNumber(edition.cast_total)}</strong></span>
                </div>
              ) : (
                <p className="text-sm text-ink-muted">تعداد بازیگران: نامشخص</p>
              )}
              {edition.duration_minutes && (
                <p className="text-sm text-ink mt-2 tabular-nums">
                  <span className="text-ink-muted">زمان تقریبی اجرا:</span>{' '}
                  <strong>{formatPersianNumber(edition.duration_minutes)} دقیقه</strong>
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
              {edition.cast_total != null && (
                <span>
                  <span className="text-ink-muted">تعداد بازیگران:</span>{' '}
                  <strong className="text-ink">
                    {edition.cast_total === 1
                      ? 'مونولوگ (۱ نفر)'
                      : `${formatPersianNumber(edition.cast_total)} نفر`}
                  </strong>
                  {edition.cast_men || edition.cast_women || edition.cast_nonspecific ? (
                    <span className="text-ink-muted ms-1.5 text-xs">
                      (
                      {[
                        edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
                        edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
                        edition.cast_nonspecific
                          ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      )
                    </span>
                  ) : null}
                </span>
              )}
              {edition.duration_minutes != null && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <strong className="text-ink">{formatPersianNumber(edition.duration_minutes)} دقیقه</strong>
                </span>
              )}
            </div>
          )}

          {Array.isArray(edition.cast_age_groups) && edition.cast_age_groups.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <span className="text-xs text-ink-muted">رده‌های سنی:</span>
              {edition.cast_age_groups.map((group) => (
                <span
                  key={group}
                  className="px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-xs font-semibold"
                >
                  {getCastAgeGroupLabel(group)}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Synopsis */}
      {edition.synopsis && (
        <section className="pt-4 border-t border-border">
          <Heading className="text-sm font-bold text-accent mb-3">خلاصه</Heading>
          <p className="text-sm text-ink leading-relaxed max-w-[70ch]">
            <bdi>{edition.synopsis}</bdi>
          </p>
        </section>
      )}

      {/* PDF Script Sample & Privacy-Preserving Contact Relay */}
      <PlayScriptAndContactSection edition={edition} user={user} />

      {/* Tags */}
      {tags.length > 0 && (
        <section className="pt-4 border-t border-border">
          <Heading className="text-sm font-bold text-accent mb-3">برچسب‌ها</Heading>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span key={tag} className="px-3 py-1 bg-subtle text-ink rounded-full text-xs font-medium">
                <bdi>{tag}</bdi>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* External References */}
      <ExternalReferencesSection refs={refs} title="لینک‌های خارجی" headingAs={Heading} />

      {/* Subtle Expandable Missing-Info & Correction Prompt */}
      {onCompleteField && (
        <MissingFieldsPrompt
          edition={edition}
          onCompleteField={onCompleteField}
          onCorrectExisting={onCorrectExisting}
          onOpenDirectEdit={onOpenDirectEdit}
        />
      )}
    </>
  );
}
