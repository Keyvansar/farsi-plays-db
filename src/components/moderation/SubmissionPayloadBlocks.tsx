import { ExternalLink } from 'lucide-react';
import { sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import {
  asNumber,
  asString,
  asStringArray,
  formatPersonDiffValue,
  PERSON_DIFF_FIELDS,
} from './submissionPayloadHelpers';

export function PayloadField({
  label,
  value,
  dir,
}: {
  label: string;
  value: unknown;
  dir?: string;
}) {
  if (!value && value !== 0 && value !== false) return null;
  return (
    <div className="flex justify-between items-start gap-4 py-1.5 border-b border-border/70 last:border-0">
      <span className="text-xs text-ink-muted shrink-0">{label}:</span>
      <span
        className="text-sm text-ink font-medium text-end break-words min-w-0"
        dir={dir || 'auto'}
      >
        <bdi>{Array.isArray(value) ? value.join('، ') : String(value)}</bdi>
      </span>
    </div>
  );
}

export function SubmitterInfoBox({
  submitterName,
  submitterEmail,
}: {
  submitterName: string | null;
  submitterEmail: string | null;
}) {
  if (!submitterName && !submitterEmail) return null;
  return (
    <div className="bg-accent-soft rounded-lg p-3 border border-accent/25 dark:border-accent/45">
      <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
      <PayloadField label="نام" value={submitterName} />
      {submitterEmail && <PayloadField label="ایمیل" value={submitterEmail} dir="ltr" />}
    </div>
  );
}

export function PersonProfileEditDetails({ payload }: { payload: Record<string, unknown> }) {
  const proposed = (
    payload.proposed && typeof payload.proposed === 'object' ? payload.proposed : {}
  ) as Record<string, unknown>;
  const current = (
    payload.current && typeof payload.current === 'object' ? payload.current : {}
  ) as Record<string, unknown>;

  const changedFields = PERSON_DIFF_FIELDS.filter(
    (f) => formatPersonDiffValue(current[f.key]) !== formatPersonDiffValue(proposed[f.key]),
  );
  const displayFields =
    changedFields.length > 0
      ? changedFields
      : PERSON_DIFF_FIELDS.filter((f) => proposed[f.key]);

  return (
    <div className="mt-3 space-y-2.5">
      <p className="text-xs font-bold text-accent">
        پیشنهاد تکمیل / ویرایش مشخصات پدیدآورنده: <bdi>{asString(payload.person_name) || '—'}</bdi>
      </p>
      <div className="space-y-2">
        {displayFields.map((f) => (
          <div key={f.key} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 bg-danger-soft rounded-lg border border-danger/25 dark:border-danger/45">
              <p className="text-danger font-medium mb-0.5">{f.label} (فعلی):</p>
              <p className="text-ink break-words" dir={f.dir}>
                {formatPersonDiffValue(current[f.key])}
              </p>
            </div>
            <div className="p-2.5 bg-success-soft rounded-lg border border-success/25 dark:border-success/45">
              <p className="text-success font-medium mb-0.5">{f.label} (پیشنهادی):</p>
              <p className="text-ink break-words" dir={f.dir}>
                {formatPersonDiffValue(proposed[f.key])}
              </p>
            </div>
          </div>
        ))}
      </div>
      {asString(payload.note) && <p className="text-xs text-ink-muted mt-1">{asString(payload.note)}</p>}
    </div>
  );
}

export function CollectionSubmissionDetails({
  book,
  plays,
  submitterName,
  submitterEmail,
}: {
  book: Record<string, unknown>;
  plays: Array<Record<string, unknown>>;
  submitterName: string | null;
  submitterEmail: string | null;
}) {
  const colPubYear = asNumber(book.publication_year_solar);
  const colTotalPages = asNumber(book.total_page_count);
  return (
    <div className="mt-3 space-y-3">
      <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25 dark:border-accent/45">
        <p className="text-xs font-bold text-accent mb-2 tabular-nums">
          کتاب مجموعه ({formatPersianNumber(plays.length)} نمایشنامهٔ مجزا ساخته می‌شود)
        </p>
        <PayloadField label="عنوان کتاب" value={book.title_fa} />
        {Boolean(book.publisher) && <PayloadField label="ناشر" value={book.publisher} />}
        {colPubYear !== null && <PayloadField label="سال شمسی" value={formatPersianYear(colPubYear)} />}
        {Boolean(book.isbn) && <PayloadField label="شابک" value={book.isbn} dir="ltr" />}
        {colTotalPages !== null && (
          <PayloadField label="کل صفحات" value={formatPersianNumber(colTotalPages)} />
        )}
      </div>
      <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border space-y-2">
        <p className="text-xs font-bold text-accent">نمایشنامه‌های داخل کتاب:</p>
        <ol className="space-y-1.5 text-sm">
          {plays.map((pl, idx) => (
            <li key={idx} className="p-2 rounded-lg bg-surface dark:bg-elevated border border-border/70">
              <span className="font-bold text-ink tabular-nums">
                {formatPersianNumber(idx + 1)}. {String(pl.title_fa || '')}
              </span>
              <div className="text-xs text-ink-muted mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                {Array.isArray(pl.playwright_fa) && pl.playwright_fa.length > 0 && (
                  <span>نویسنده: {(pl.playwright_fa as string[]).join('، ')}</span>
                )}
                {Array.isArray(pl.translator_fa) && pl.translator_fa.length > 0 && (
                  <span>مترجم: {(pl.translator_fa as string[]).join('، ')}</span>
                )}
                {Boolean(pl.page_range) && <span>صفحات: {String(pl.page_range)}</span>}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <SubmitterInfoBox submitterName={submitterName} submitterEmail={submitterEmail} />
    </div>
  );
}

export function StagedPlaySubmissionDetails({
  play,
  productions,
  submitterName,
  submitterEmail,
}: {
  play: Record<string, unknown>;
  productions: Array<Record<string, unknown>>;
  submitterName: string | null;
  submitterEmail: string | null;
}) {
  return (
    <div className="mt-3 space-y-3">
      <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25 dark:border-accent/45">
        <p className="text-xs font-bold text-accent mb-2 tabular-nums">
          نمایشنامهٔ اجراشدهٔ چاپ‌نشده ({formatPersianNumber(productions.length)} اجرا)
        </p>
        <PayloadField label="عنوان نمایشنامه" value={play.title_fa} />
        <PayloadField label="نویسنده" value={play.playwright_fa} />
        {Boolean(play.source_language) && (
          <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(String(play.source_language))} />
        )}
        {Array.isArray(play.translator_fa) && play.translator_fa.length > 0 && (
          <PayloadField label="مترجم" value={play.translator_fa} />
        )}
        {Array.isArray(play.translator_latin) && play.translator_latin.length > 0 && (
          <PayloadField label="نام لاتین مترجم" value={play.translator_latin} dir="ltr" />
        )}
        {Boolean(play.synopsis) && <PayloadField label="خلاصه" value={play.synopsis} />}
      </div>
      <div className="bg-subtle dark:bg-canvas/55 rounded-lg p-3 border border-border space-y-2">
        <p className="text-xs font-bold text-accent">اجراهای ثبت‌شده:</p>
        <ol className="space-y-1.5 text-sm">
          {productions.map((prod, idx) => {
            const castList = asStringArray(prod.cast_fa);
            const crewList = Array.isArray(prod.crew)
              ? (prod.crew as Array<{ role?: string; name?: string }>).filter(
                  (c) => c?.role && c?.name,
                )
              : [];
            const safeSrcUrl = prod.source_url
              ? sanitizeUrl(String(prod.source_url))
              : 'about:blank';
            const prodYear = asNumber(prod.year_solar);
            return (
              <li
                key={idx}
                className="p-2.5 rounded-lg bg-surface dark:bg-elevated border border-border/70 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-ink tabular-nums">
                    {formatPersianNumber(idx + 1)}. کارگردان:{' '}
                    {Array.isArray(prod.director_fa)
                      ? (prod.director_fa as string[]).join('، ')
                      : String(prod.director_fa || 'نامشخص')}
                  </span>
                  {Boolean(prod.is_premiere) && (
                    <span className="text-accent text-xs font-semibold">· نخستین اجرا</span>
                  )}
                </div>
                <div className="text-xs text-ink-muted flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums">
                  {Boolean(prod.venue) && <span>سالن: {String(prod.venue)}</span>}
                  {Boolean(prod.city) && <span>شهر: {String(prod.city)}</span>}
                  {prodYear !== null && <span>سال: {formatPersianYear(prodYear)}</span>}
                  {Boolean(prod.festival) && <span>جشنواره: {String(prod.festival)}</span>}
                  {Boolean(prod.theater_group) && <span>گروه: {String(prod.theater_group)}</span>}
                </div>
                {castList.length > 0 && (
                  <p className="text-xs text-ink-muted">
                    بازیگران: <span className="text-ink">{castList.join('، ')}</span>
                  </p>
                )}
                {crewList.length > 0 && (
                  <p className="text-xs text-ink-muted">
                    عوامل:{' '}
                    <span className="text-ink">
                      {crewList.map((c) => `${c.role}: ${c.name}`).join(' · ')}
                    </span>
                  </p>
                )}
                {Boolean(prod.notes) && (
                  <p className="text-xs text-ink-muted">یادداشت: {String(prod.notes)}</p>
                )}
                {safeSrcUrl !== 'about:blank' && (
                  <a
                    href={safeSrcUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <bdi dir="ltr">{String(prod.source_url)}</bdi>
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <SubmitterInfoBox submitterName={submitterName} submitterEmail={submitterEmail} />
    </div>
  );
}

export function UnproducedPlaySubmissionDetails({
  play,
  submitterName,
  submitterEmail,
}: {
  play: Record<string, unknown>;
  submitterName: string | null;
  submitterEmail: string | null;
}) {
  const ageGroups = asStringArray(play.cast_age_groups)
    .map((g) => getCastAgeGroupLabel(g))
    .filter(Boolean);
  const tagsList = asStringArray(play.tags);
  const unpCastTotal = asNumber(play.cast_total);
  const unpDuration = asNumber(play.duration_minutes);
  return (
    <div className="mt-3 space-y-3">
      <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25 dark:border-accent/45">
        <p className="text-xs font-bold text-accent mb-2">
          نمایشنامهٔ اجرانشده (ویترین نمایشنامه‌نویسان)
        </p>
        <PayloadField label="عنوان نمایشنامه" value={play.title_fa} />
        <PayloadField label="نویسنده" value={play.playwright_fa} />
        {Boolean(play.source_language) && (
          <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(String(play.source_language))} />
        )}
        {Array.isArray(play.translator_fa) && play.translator_fa.length > 0 && (
          <PayloadField label="مترجم" value={play.translator_fa} />
        )}
        {Array.isArray(play.translator_latin) && play.translator_latin.length > 0 && (
          <PayloadField label="نام لاتین مترجم" value={play.translator_latin} dir="ltr" />
        )}
        {unpCastTotal !== null && (
          <PayloadField label="تعداد بازیگران" value={formatPersianNumber(unpCastTotal)} />
        )}
        {unpDuration !== null && (
          <PayloadField
            label="مدت زمان اجرا"
            value={`${formatPersianNumber(unpDuration)} دقیقه`}
          />
        )}
        {ageGroups.length > 0 && <PayloadField label="ردهٔ سنی" value={ageGroups.join('، ')} />}
        {tagsList.length > 0 && <PayloadField label="برچسب‌ها" value={tagsList.join('، ')} />}
        {Boolean(play.synopsis) && <PayloadField label="خلاصه" value={play.synopsis} />}
        <PayloadField
          label="درخواست تماس امن"
          value={play.allow_contact_requests === false ? 'غیرفعال' : 'فعال'}
        />
      </div>
      <SubmitterInfoBox submitterName={submitterName} submitterEmail={submitterEmail} />
    </div>
  );
}
