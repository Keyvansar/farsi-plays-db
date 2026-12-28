import { sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getFlagTypeLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import type { PendingSubmission } from '../../types';
import {
  asNumber,
  asRefArray,
  asString,
  asStringArray,
  formatDiffValue,
} from './submissionPayloadHelpers';
import {
  CollectionSubmissionDetails,
  PayloadField,
  PersonProfileEditDetails,
  StagedPlaySubmissionDetails,
  SubmitterInfoBox,
  UnproducedPlaySubmissionDetails,
} from './SubmissionPayloadBlocks';

export default function SubmissionPayloadDetails({
  submission,
}: {
  submission: PendingSubmission;
}) {
  const p =
    submission.payload && typeof submission.payload === 'object'
      ? (submission.payload as Record<string, unknown>)
      : null;
  if (!p) return null;

  const submitterName = asString(p.submitter_name);
  const submitterEmail = asString(p.submitter_email);

  if (submission.action_type === 'delete_suggestion') {
    const reasonLabels: Record<string, string> = {
      duplicate: 'تکراری',
      spam: 'اسپم',
      fake: 'جعلی',
      other: 'دلایل دیگر',
    };
    const deleteReasons = asStringArray(p.delete_reasons);
    return (
      <div className="mt-3 p-4 bg-warning-soft rounded-lg border border-warning/30 dark:border-warning/45">
        <p className="text-sm font-bold text-warning mb-2">پیشنهاد حذف</p>
        <PayloadField label="اثر" value={p.title_fa} />
        {deleteReasons.length > 0 && (
          <PayloadField label="دلایل" value={deleteReasons.map((r) => reasonLabels[r] || r)} />
        )}
        {Boolean(p.other_reason) && <PayloadField label="توضیحات" value={p.other_reason} />}
      </div>
    );
  }

  if (submission.action_type === 'flag') {
    return (
      <div className="mt-3 p-4 bg-danger-soft rounded-lg border border-danger/25 dark:border-danger/45">
        <p className="text-sm font-bold text-danger mb-2">گزارش خطا</p>
        <PayloadField label="نوع خطا" value={getFlagTypeLabel(asString(p.flag_type) || 'other')} />
        {Boolean(p.description) && <PayloadField label="توضیحات" value={p.description} />}
        {Boolean(p.field_name) && <PayloadField label="فیلد مربوطه" value={p.field_name} />}
        {Boolean(p.current_value) && (
          <PayloadField label="مقدار فعلی" value={String(p.current_value)} />
        )}
      </div>
    );
  }

  if (submission.action_type === 'direct_edit' || submission.action_type === 'edit_suggestion') {
    if (p.submission_kind === 'person_profile_edit') {
      return <PersonProfileEditDetails payload={p} />;
    }

    const isBookEdit = p.submission_kind === 'book_edit';
    const noteText = asString(p.note);
    return (
      <div className="mt-3 space-y-2">
        {isBookEdit && (
          <p className="text-xs font-bold text-accent">
            پیشنهاد ویرایش کتاب: <bdi>{asString(p.book_title) || '—'}</bdi>
          </p>
        )}
        <p className="text-sm font-medium text-ink">
          فیلد: <strong>{asString(p.field_label) || submission.field_name}</strong>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 bg-danger-soft rounded-lg border border-danger/25 dark:border-danger/45">
            <p className="text-xs text-danger font-medium mb-1">مقدار فعلی:</p>
            <p className="text-sm text-ink break-words">
              {formatDiffValue(submission.field_name, p.current_value)}
            </p>
          </div>
          <div className="p-3 bg-success-soft rounded-lg border border-success/25 dark:border-success/45">
            <p className="text-xs text-success font-medium mb-1">مقدار پیشنهادی:</p>
            <p className="text-sm text-ink break-words">
              {formatDiffValue(submission.field_name, p.new_value, {
                calendar: asString(p.original_year_calendar),
                castBreakdown: p.cast_breakdown,
              })}
            </p>
          </div>
        </div>
        {noteText && <p className="text-xs text-ink-muted mt-2">{noteText}</p>}
      </div>
    );
  }

  if (p.submission_kind === 'collection' && p.book && Array.isArray(p.plays)) {
    return (
      <CollectionSubmissionDetails
        book={p.book as Record<string, unknown>}
        plays={p.plays as Array<Record<string, unknown>>}
        submitterName={submitterName}
        submitterEmail={submitterEmail}
      />
    );
  }

  if (p.submission_kind === 'staged_play' && p.play && Array.isArray(p.productions)) {
    return (
      <StagedPlaySubmissionDetails
        play={p.play as Record<string, unknown>}
        productions={p.productions as Array<Record<string, unknown>>}
        submitterName={submitterName}
        submitterEmail={submitterEmail}
      />
    );
  }

  if (p.submission_kind === 'unproduced_play' && p.play) {
    return (
      <UnproducedPlaySubmissionDetails
        play={p.play as Record<string, unknown>}
        submitterName={submitterName}
        submitterEmail={submitterEmail}
      />
    );
  }

  const playwrightLatin = asStringArray(p.playwright_latin);
  const translatorFa = asStringArray(p.translator_fa);
  const translatorLatin = asStringArray(p.translator_latin);
  const sourceLanguage = asString(p.source_language);
  const translatedFrom = asString(p.translated_from_language);
  const pubStatus = asString(p.publication_status);
  const pubYearSolar = asNumber(p.publication_year_solar);
  const pubYearGregorian = asNumber(p.publication_year_gregorian);
  const originalYear = asNumber(p.original_year);
  const originalYearCalendar = asString(p.original_year_calendar);
  const pageCount = asNumber(p.page_count);
  const castMen = asNumber(p.cast_men);
  const castWomen = asNumber(p.cast_women);
  const castNonspecific = asNumber(p.cast_nonspecific);
  const castTotal = asNumber(p.cast_total);
  const durationMinutes = asNumber(p.duration_minutes);
  const castAgeGroups = asStringArray(p.cast_age_groups);
  const synopsis = asString(p.synopsis);
  const tags = asStringArray(p.tags);
  const externalRefs = asRefArray(p.external_references);

  return (
    <div className="mt-3 space-y-3">
      <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border">
        <p className="text-xs font-bold text-accent mb-2">اطلاعات اصلی</p>
        <PayloadField label="عنوان" value={p.title_fa} />
        <PayloadField label="نویسنده" value={p.playwright_fa} />
        {playwrightLatin.length > 0 && (
          <PayloadField label="نام لاتین نویسنده" value={playwrightLatin} dir="ltr" />
        )}
        {sourceLanguage && (
          <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(sourceLanguage)} />
        )}
        {translatedFrom && (
          <PayloadField
            label="ترجمه از زبان غیراصلی"
            value={getSourceLanguageLabel(translatedFrom)}
          />
        )}
        {translatorFa.length > 0 && <PayloadField label="مترجم" value={translatorFa} />}
        {translatorLatin.length > 0 && (
          <PayloadField label="نام لاتین مترجم" value={translatorLatin} dir="ltr" />
        )}
        {Boolean(p.original_title) && (
          <PayloadField label="عنوان به زبان اصلی" value={p.original_title} dir="auto" />
        )}
        {Boolean(p.title_en) && (
          <PayloadField label="نام انگلیسی / شناخته‌شده" value={p.title_en} dir="ltr" />
        )}
      </div>

      <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border">
        <p className="text-xs font-bold text-accent mb-2">نشر</p>
        {pubStatus && (
          <PayloadField label="وضعیت انتشار" value={getPublicationStatusLabel(pubStatus)} />
        )}
        {Boolean(p.publisher) && <PayloadField label="ناشر" value={p.publisher} />}
        {pubYearSolar !== null && (
          <PayloadField label="سال شمسی" value={formatPersianYear(pubYearSolar)} />
        )}
        {pubYearGregorian !== null && (
          <PayloadField label="سال میلادی" value={formatPersianYear(pubYearGregorian)} />
        )}
        {originalYear !== null && (
          <PayloadField
            label="تاریخ نگارش"
            value={formatWrittenYear(
              originalYear,
              sourceLanguage || undefined,
              originalYearCalendar === 'solar' || originalYearCalendar === 'gregorian'
                ? originalYearCalendar
                : null,
            )}
          />
        )}
        {Boolean(p.isbn) && <PayloadField label="شابک" value={p.isbn} dir="ltr" />}
        {pageCount !== null && <PayloadField label="صفحات" value={formatPersianNumber(pageCount)} />}
        {Boolean(p.is_in_collection) && (
          <PayloadField label="مجموعه" value={p.collection_title || 'بله'} />
        )}
      </div>

      {(castMen !== null ||
        castWomen !== null ||
        castNonspecific !== null ||
        castTotal !== null ||
        durationMinutes !== null ||
        castAgeGroups.length > 0) && (
        <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">بازیگران و اجرا</p>
          <div className="flex gap-4 text-sm flex-wrap tabular-nums">
            {castMen !== null && (
              <span>
                مرد: <strong>{formatPersianNumber(castMen)}</strong>
              </span>
            )}
            {castWomen !== null && (
              <span>
                زن: <strong>{formatPersianNumber(castWomen)}</strong>
              </span>
            )}
            {castNonspecific !== null && (
              <span>
                نامشخص: <strong>{formatPersianNumber(castNonspecific)}</strong>
              </span>
            )}
            {castTotal !== null && (
              <span>
                مجموع: <strong>{formatPersianNumber(castTotal)}</strong>
              </span>
            )}
            {durationMinutes !== null && (
              <span>
                زمان اجرا: <strong>{formatPersianNumber(durationMinutes)} دقیقه</strong>
              </span>
            )}
          </div>
          {castAgeGroups.length > 0 && (
            <div className="mt-2">
              <PayloadField label="رده‌های سنی" value={castAgeGroups.map(getCastAgeGroupLabel)} />
            </div>
          )}
        </div>
      )}

      {synopsis && (
        <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">خلاصه</p>
          <p className="text-sm text-ink leading-relaxed">{synopsis}</p>
        </div>
      )}

      {tags.length > 0 && (
        <div className="bg-subtle/60 dark:bg-canvas/55 rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-1.5">برچسب‌ها</p>
          <p className="text-xs text-ink leading-relaxed">
            <bdi>{tags.join(' · ')}</bdi>
          </p>
        </div>
      )}

      {externalRefs.length > 0 && (
        <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">لینک‌های خارجی</p>
          <div className="space-y-1.5">
            {externalRefs.map((ref, i) => {
              const safeHref = sanitizeUrl(ref.url);
              if (safeHref === 'about:blank') {
                return (
                  <span key={i} className="block text-xs text-ink-muted truncate" dir="ltr" title={ref.url}>
                    {ref.url}
                  </span>
                );
              }
              return (
                <a
                  key={i}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs text-accent hover:underline truncate"
                  title={ref.title ? `${ref.title} — ${ref.url}` : ref.url}
                >
                  {ref.title ? (
                    <>
                      <span className="font-semibold text-ink">{ref.title}</span>
                      <span className="text-ink-muted mx-1.5" aria-hidden="true">
                        •
                      </span>
                      <bdi dir="ltr">{ref.url}</bdi>
                    </>
                  ) : (
                    <bdi dir="ltr">{ref.url}</bdi>
                  )}
                </a>
              );
            })}
          </div>
        </div>
      )}

      <SubmitterInfoBox submitterName={submitterName} submitterEmail={submitterEmail} />
    </div>
  );
}
