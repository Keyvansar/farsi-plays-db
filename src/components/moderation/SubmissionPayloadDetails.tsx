import { ExternalLink } from 'lucide-react';
import { sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getFlagTypeLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import type { PendingSubmission } from '../../types';
import { formatCastSummary } from '../search/editSuggestHelpers';

function asString(val: unknown): string | null {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  }
  return null;
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function asNumber(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

function asRefArray(val: unknown): Array<{ url: string; title?: string }> {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is { url: string; title?: string } => {
      return Boolean(item && typeof item === 'object' && typeof (item as { url?: unknown }).url === 'string');
    })
    .map((item) => ({
      url: item.url,
      title: typeof item.title === 'string' ? item.title : undefined,
    }));
}

function formatDiffValue(
  fieldName: string | null | undefined,
  val: unknown,
  extra?: { calendar?: string | null; castBreakdown?: unknown }
): string {
  if (
    fieldName === 'cast_total' &&
    extra?.castBreakdown &&
    typeof extra.castBreakdown === 'object'
  ) {
    const cb = extra.castBreakdown as Record<string, unknown>;
    const summary = formatCastSummary({
      cast_total: asNumber(cb.cast_total) ?? asNumber(val),
      cast_men: asNumber(cb.cast_men),
      cast_women: asNumber(cb.cast_women),
      cast_nonspecific: asNumber(cb.cast_nonspecific),
    });
    if (summary) return summary;
  }

  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) {
    if (val.length === 0) return '(خالی)';
    if (fieldName === 'external_references') {
      return val
        .map((item) => {
          if (item && typeof item === 'object') {
            const ref = item as { title?: string; url?: string };
            return ref.title ? `${ref.title} (${ref.url || ''})` : String(ref.url || '');
          }
          return String(item);
        })
        .filter(Boolean)
        .join(' • ');
    }
    if (fieldName === 'cast_age_groups') {
      return val.map((item) => getCastAgeGroupLabel(String(item).trim())).filter(Boolean).join('، ');
    }
    return val.map((v) => String(v)).filter(Boolean).join('، ');
  }
  const str = String(val).trim();
  if (!str) return '(خالی)';
  if (fieldName === 'publication_status') {
    return getPublicationStatusLabel(str);
  }
  if (fieldName === 'source_language' || fieldName === 'translated_from_language') {
    return getSourceLanguageLabel(str);
  }
  if (fieldName === 'original_year' && /^-?\d+$/.test(str)) {
    const cal = extra?.calendar === 'solar' || extra?.calendar === 'gregorian' ? extra.calendar : null;
    return formatWrittenYear(Number(str), undefined, cal);
  }
  if (fieldName === 'original_year_calendar') {
    if (str === 'solar') return 'خورشیدی (ه‍.ش)';
    if (str === 'gregorian') return 'میلادی';
  }
  if (fieldName === 'duration_minutes' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} دقیقه`;
  }
  if (fieldName === 'page_count' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} صفحه`;
  }
  if (fieldName === 'cast_total' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} نفر`;
  }
  if (fieldName === 'cast_age_groups') {
    return str
      .split(/[,،]/)
      .map((item) => getCastAgeGroupLabel(item.trim()))
      .filter(Boolean)
      .join('، ');
  }
  return str;
}

function PayloadField({ label, value, dir }: { label: string; value: unknown; dir?: string }) {
  if (!value && value !== 0 && value !== false) return null;
  return (
    <div className="flex justify-between items-start gap-4 py-1.5 border-b border-border/70 last:border-0">
      <span className="text-xs text-ink-muted shrink-0">{label}:</span>
      <span className="text-sm text-ink font-medium text-end break-words min-w-0" dir={dir || 'auto'}>
        <bdi>{Array.isArray(value) ? value.join('، ') : String(value)}</bdi>
      </span>
    </div>
  );
}

export default function SubmissionPayloadDetails({ submission }: { submission: PendingSubmission }) {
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
      <div className="mt-3 p-4 bg-warning-soft rounded-lg border border-warning/30">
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
      <div className="mt-3 p-4 bg-danger-soft rounded-lg border border-border">
        <p className="text-sm font-bold text-danger mb-2">گزارش خطا</p>
        <PayloadField label="نوع خطا" value={getFlagTypeLabel(asString(p.flag_type) || 'other')} />
        {Boolean(p.description) && <PayloadField label="توضیحات" value={p.description} />}
        {Boolean(p.field_name) && <PayloadField label="فیلد مربوطه" value={p.field_name} />}
        {Boolean(p.current_value) && <PayloadField label="مقدار فعلی" value={String(p.current_value)} />}
      </div>
    );
  }

  if (submission.action_type === 'direct_edit' || submission.action_type === 'edit_suggestion') {
    if (p.submission_kind === 'person_profile_edit') {
      const proposed = (p.proposed && typeof p.proposed === 'object' ? p.proposed : {}) as Record<string, unknown>;
      const current = (p.current && typeof p.current === 'object' ? p.current : {}) as Record<string, unknown>;
      const personFields: Array<{ key: string; label: string; dir?: 'ltr' }> = [
        { key: 'latin_name', label: 'نام لاتین', dir: 'ltr' },
        { key: 'nationality', label: 'ملیت' },
        { key: 'birth_year', label: 'سال تولد' },
        { key: 'death_year', label: 'سال درگذشت' },
        { key: 'bio', label: 'زندگی‌نامه' },
        { key: 'awards', label: 'جوایز و افتخارات' },
        { key: 'aliases', label: 'نام‌های جایگزین (Aliases)' },
        { key: 'wikipedia_url', label: 'ویکی‌پدیا', dir: 'ltr' },
        { key: 'website_url', label: 'وب‌سایت', dir: 'ltr' },
        { key: 'social_links', label: 'پیوندهای تکمیلی' },
      ];
      const formatPersonVal = (val: unknown): string => {
        if (val === null || val === undefined || val === '') return '(خالی)';
        if (Array.isArray(val)) {
          if (val.length === 0) return '(خالی)';
          return val
            .map((item) => {
              if (item && typeof item === 'object') {
                const obj = item as { label?: string; url?: string };
                return obj.label ? `${obj.label} (${obj.url || ''})` : String(obj.url || '');
              }
              return String(item);
            })
            .join('، ');
        }
        return String(val);
      };
      const changedFields = personFields.filter(
        (f) => formatPersonVal(current[f.key]) !== formatPersonVal(proposed[f.key])
      );
      const displayFields = changedFields.length > 0 ? changedFields : personFields.filter((f) => proposed[f.key]);

      return (
        <div className="mt-3 space-y-2.5">
          <p className="text-xs font-bold text-accent">
            پیشنهاد تکمیل / ویرایش مشخصات پدیدآورنده: <bdi>{asString(p.person_name) || '—'}</bdi>
          </p>
          <div className="space-y-2">
            {displayFields.map((f) => (
              <div key={f.key} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 bg-danger-soft rounded-lg border border-danger/25">
                  <p className="text-danger font-medium mb-0.5">{f.label} (فعلی):</p>
                  <p className="text-ink break-words" dir={f.dir}>
                    {formatPersonVal(current[f.key])}
                  </p>
                </div>
                <div className="p-2.5 bg-success-soft rounded-lg border border-success/25">
                  <p className="text-success font-medium mb-0.5">{f.label} (پیشنهادی):</p>
                  <p className="text-ink break-words" dir={f.dir}>
                    {formatPersonVal(proposed[f.key])}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {asString(p.note) && <p className="text-xs text-ink-muted mt-1">{asString(p.note)}</p>}
        </div>
      );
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
          <div className="p-3 bg-danger-soft rounded-lg border border-danger/25">
            <p className="text-xs text-danger font-medium mb-1">مقدار فعلی:</p>
            <p className="text-sm text-ink break-words">{formatDiffValue(submission.field_name, p.current_value)}</p>
          </div>
          <div className="p-3 bg-success-soft rounded-lg border border-success/25">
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
    const colBook = p.book as Record<string, unknown>;
    const colPlays = p.plays as Array<Record<string, unknown>>;
    const colPubYear = asNumber(colBook.publication_year_solar);
    const colTotalPages = asNumber(colBook.total_page_count);
    return (
      <div className="mt-3 space-y-3">
        <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25">
          <p className="text-xs font-bold text-accent mb-2">
            کتاب مجموعه ({formatPersianNumber(colPlays.length)} نمایشنامهٔ مجزا ساخته می‌شود)
          </p>
          <PayloadField label="عنوان کتاب" value={colBook.title_fa} />
          {Boolean(colBook.publisher) && <PayloadField label="ناشر" value={colBook.publisher} />}
          {colPubYear !== null && <PayloadField label="سال شمسی" value={formatPersianYear(colPubYear)} />}
          {Boolean(colBook.isbn) && <PayloadField label="شابک" value={colBook.isbn} dir="ltr" />}
          {colTotalPages !== null && (
            <PayloadField label="کل صفحات" value={formatPersianNumber(colTotalPages)} />
          )}
        </div>
        <div className="bg-subtle rounded-lg p-3 border border-border space-y-2">
          <p className="text-xs font-bold text-accent">نمایشنامه‌های داخل کتاب:</p>
          <ol className="space-y-1.5 text-sm">
            {colPlays.map((pl, idx) => (
              <li key={idx} className="p-2 rounded-lg bg-surface border border-border/70">
                <span className="font-bold text-ink">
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
        {(submitterName || submitterEmail) && (
          <div className="bg-accent-soft rounded-lg p-3 border border-accent/25">
            <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
            <PayloadField label="نام" value={submitterName} />
            {submitterEmail && <PayloadField label="ایمیل" value={submitterEmail} dir="ltr" />}
          </div>
        )}
      </div>
    );
  }

  if (p.submission_kind === 'staged_play' && p.play && Array.isArray(p.productions)) {
    const stagedPlay = p.play as Record<string, unknown>;
    const stagedProductions = p.productions as Array<Record<string, unknown>>;
    return (
      <div className="mt-3 space-y-3">
        <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25">
          <p className="text-xs font-bold text-accent mb-2">
            نمایشنامهٔ اجراشدهٔ چاپ‌نشده ({formatPersianNumber(stagedProductions.length)} اجرا)
          </p>
          <PayloadField label="عنوان نمایشنامه" value={stagedPlay.title_fa} />
          <PayloadField label="نویسنده" value={stagedPlay.playwright_fa} />
          {Boolean(stagedPlay.source_language) && (
            <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(String(stagedPlay.source_language))} />
          )}
          {Array.isArray(stagedPlay.translator_fa) && stagedPlay.translator_fa.length > 0 && (
            <PayloadField label="مترجم" value={stagedPlay.translator_fa} />
          )}
          {Array.isArray(stagedPlay.translator_latin) && stagedPlay.translator_latin.length > 0 && (
            <PayloadField label="نام لاتین مترجم" value={stagedPlay.translator_latin} dir="ltr" />
          )}
          {Boolean(stagedPlay.synopsis) && <PayloadField label="خلاصه" value={stagedPlay.synopsis} />}
        </div>
        <div className="bg-subtle rounded-lg p-3 border border-border space-y-2">
          <p className="text-xs font-bold text-accent">اجراهای ثبت‌شده:</p>
          <ol className="space-y-1.5 text-sm">
            {stagedProductions.map((prod, idx) => {
              const castList = asStringArray(prod.cast_fa);
              const crewList = Array.isArray(prod.crew)
                ? (prod.crew as Array<{ role?: string; name?: string }>).filter((c) => c?.role && c?.name)
                : [];
              const safeSrcUrl = prod.source_url ? sanitizeUrl(String(prod.source_url)) : 'about:blank';
              const prodYear = asNumber(prod.year_solar);
              return (
                <li key={idx} className="p-2.5 rounded-lg bg-surface border border-border/70 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">
                      {formatPersianNumber(idx + 1)}. کارگردان:{' '}
                      {Array.isArray(prod.director_fa)
                        ? (prod.director_fa as string[]).join('، ')
                        : String(prod.director_fa || 'نامشخص')}
                    </span>
                    {Boolean(prod.is_premiere) && (
                      <span className="text-accent text-xs font-semibold">
                        · نخستین اجرا
                      </span>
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
        {(submitterName || submitterEmail) && (
          <div className="bg-accent-soft rounded-lg p-3 border border-accent/25">
            <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
            <PayloadField label="نام" value={submitterName} />
            {submitterEmail && <PayloadField label="ایمیل" value={submitterEmail} dir="ltr" />}
          </div>
        )}
      </div>
    );
  }

  if (p.submission_kind === 'unproduced_play' && p.play) {
    const unpPlay = p.play as Record<string, unknown>;
    const ageGroups = asStringArray(unpPlay.cast_age_groups)
      .map((g) => getCastAgeGroupLabel(g))
      .filter(Boolean);
    const tagsList = asStringArray(unpPlay.tags);
    const unpCastTotal = asNumber(unpPlay.cast_total);
    const unpDuration = asNumber(unpPlay.duration_minutes);
    return (
      <div className="mt-3 space-y-3">
        <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25">
          <p className="text-xs font-bold text-accent mb-2">
            نمایشنامهٔ اجرانشده (ویترین نمایشنامه‌نویسان)
          </p>
          <PayloadField label="عنوان نمایشنامه" value={unpPlay.title_fa} />
          <PayloadField label="نویسنده" value={unpPlay.playwright_fa} />
          {Boolean(unpPlay.source_language) && (
            <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(String(unpPlay.source_language))} />
          )}
          {Array.isArray(unpPlay.translator_fa) && unpPlay.translator_fa.length > 0 && (
            <PayloadField label="مترجم" value={unpPlay.translator_fa} />
          )}
          {Array.isArray(unpPlay.translator_latin) && unpPlay.translator_latin.length > 0 && (
            <PayloadField label="نام لاتین مترجم" value={unpPlay.translator_latin} dir="ltr" />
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
          {Boolean(unpPlay.synopsis) && <PayloadField label="خلاصه" value={unpPlay.synopsis} />}
          <PayloadField
            label="درخواست تماس امن"
            value={unpPlay.allow_contact_requests === false ? 'غیرفعال' : 'فعال'}
          />
        </div>
        {(submitterName || submitterEmail) && (
          <div className="bg-accent-soft rounded-lg p-3 border border-accent/25">
            <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
            <PayloadField label="نام" value={submitterName} />
            {submitterEmail && <PayloadField label="ایمیل" value={submitterEmail} dir="ltr" />}
          </div>
        )}
      </div>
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
      <div className="bg-subtle rounded-lg p-3 border border-border">
        <p className="text-xs font-bold text-accent mb-2">اطلاعات اصلی</p>
        <PayloadField label="عنوان" value={p.title_fa} />
        <PayloadField label="نویسنده" value={p.playwright_fa} />
        {playwrightLatin.length > 0 && (
          <PayloadField label="نام لاتین نویسنده" value={playwrightLatin} dir="ltr" />
        )}
        {sourceLanguage && <PayloadField label="زبان اصلی" value={getSourceLanguageLabel(sourceLanguage)} />}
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
        {Boolean(p.original_title) && <PayloadField label="عنوان به زبان اصلی" value={p.original_title} dir="auto" />}
        {Boolean(p.title_en) && <PayloadField label="نام انگلیسی / شناخته‌شده" value={p.title_en} dir="ltr" />}
      </div>

      <div className="bg-subtle rounded-lg p-3 border border-border">
        <p className="text-xs font-bold text-accent mb-2">نشر</p>
        {pubStatus && <PayloadField label="وضعیت انتشار" value={getPublicationStatusLabel(pubStatus)} />}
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
                : null
            )}
          />
        )}
        {Boolean(p.isbn) && <PayloadField label="شابک" value={p.isbn} dir="ltr" />}
        {pageCount !== null && <PayloadField label="صفحات" value={formatPersianNumber(pageCount)} />}
        {Boolean(p.is_in_collection) && <PayloadField label="مجموعه" value={p.collection_title || 'بله'} />}
      </div>

      {(castMen !== null ||
        castWomen !== null ||
        castNonspecific !== null ||
        castTotal !== null ||
        durationMinutes !== null ||
        castAgeGroups.length > 0) && (
        <div className="bg-subtle rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">بازیگران و اجرا</p>
          <div className="flex gap-4 text-sm flex-wrap tabular-nums">
            {castMen !== null && <span>مرد: <strong>{formatPersianNumber(castMen)}</strong></span>}
            {castWomen !== null && <span>زن: <strong>{formatPersianNumber(castWomen)}</strong></span>}
            {castNonspecific !== null && <span>نامشخص: <strong>{formatPersianNumber(castNonspecific)}</strong></span>}
            {castTotal !== null && <span>مجموع: <strong>{formatPersianNumber(castTotal)}</strong></span>}
            {durationMinutes !== null && (
              <span>زمان اجرا: <strong>{formatPersianNumber(durationMinutes)} دقیقه</strong></span>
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
        <div className="bg-subtle rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">خلاصه</p>
          <p className="text-sm text-ink leading-relaxed">{synopsis}</p>
        </div>
      )}

      {tags.length > 0 && (
        <div className="bg-subtle/60 rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-1.5">برچسب‌ها</p>
          <p className="text-xs text-ink leading-relaxed">
            <bdi>{tags.join(' · ')}</bdi>
          </p>
        </div>
      )}

      {externalRefs.length > 0 && (
        <div className="bg-subtle rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">لینک‌های خارجی</p>
          <div className="space-y-1.5">
            {externalRefs.map((ref, i) => {
              const safeHref = sanitizeUrl(ref.url);
              if (safeHref === 'about:blank') {
                return (
                  <span key={i} className="block text-xs text-ink-muted truncate" dir="ltr">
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
                >
                  {ref.title ? (
                    <>
                      <span className="font-semibold text-ink">{ref.title}</span>
                      <span className="text-ink-muted mx-1.5" aria-hidden="true">•</span>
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

      {(submitterName || submitterEmail) && (
        <div className="bg-accent-soft rounded-lg p-3 border border-accent/25">
          <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
          <PayloadField label="نام" value={submitterName} />
          {submitterEmail && <PayloadField label="ایمیل" value={submitterEmail} dir="ltr" />}
        </div>
      )}
    </div>
  );
}
