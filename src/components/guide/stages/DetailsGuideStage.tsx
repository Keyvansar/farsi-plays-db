import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, ChevronDown, Columns2, Copy, Users } from 'lucide-react';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../../utils/bilingual';
import { joinNamesFromArray } from '../../../utils/textUtils';
import type { GuideStageProps } from './types';

export default function DetailsGuideStage({
  stepIndex,
  resetCounter,
  prefersReducedMotion,
  onUserInteract,
  catalogData,
}: GuideStageProps) {
  const [cardExpanded, setCardExpanded] = useState(prefersReducedMotion);
  const [citationCopied, setCitationCopied] = useState(false);
  const [rightEditionIndex, setRightEditionIndex] = useState(1);

  useEffect(() => {
    if (stepIndex !== 0 || prefersReducedMotion) return;
    const timer = window.setTimeout(() => setCardExpanded(true), 1150);
    return () => window.clearTimeout(timer);
  }, [stepIndex, prefersReducedMotion]);

  const featured = catalogData.featuredWork;
  const anthology = catalogData.featuredAnthology;

  if (stepIndex === 0) {
    if (!featured) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
          اطلاعات اثر نمونه در دسترس نیست.
        </div>
      );
    }

    const ed = featured.edition;
    const editionsList = featured.editions.slice(0, 3);
    const author = joinNamesFromArray(ed.works?.playwright_fa);
    const translator = joinNamesFromArray(ed.translator_fa);
    const latinTitle = ed.works?.original_title || ed.works?.title_en;
    const writtenLabel = formatWrittenYear(
      ed.original_year,
      ed.works?.source_language,
      ed.original_year_calendar
    );

    const castParts: string[] = [];
    if (ed.cast_total) {
      const genderParts: string[] = [];
      if (ed.cast_women) genderParts.push(`${formatPersianNumber(ed.cast_women)} زن`);
      if (ed.cast_men) genderParts.push(`${formatPersianNumber(ed.cast_men)} مرد`);
      if (ed.cast_nonspecific) genderParts.push(`${formatPersianNumber(ed.cast_nonspecific)} نامشخص`);
      castParts.push(
        `${formatPersianNumber(ed.cast_total)} بازیگر${
          genderParts.length > 0 ? ` (${genderParts.join('، ')})` : ''
        }`
      );
    }
    if (ed.duration_minutes) {
      castParts.push(`${formatPersianNumber(ed.duration_minutes)} دقیقه`);
    }
    if (ed.publication_year_solar) {
      castParts.push(`چاپ ${formatPersianYear(ed.publication_year_solar)}`);
    }

    const totalEditions = Math.max(ed.work_edition_count ?? 1, featured.editions.length, 1);

    return (
      <div key={`details-0-${resetCounter}`} className="guide-stage-enter space-y-3">
        <div className="surface-card rounded-xl border-border-strong/80 dark:bg-elevated/90 overflow-hidden">
          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-extrabold text-ink">
                  <Link to={`/play/${ed.id}`} className="hover:text-accent transition-colors">
                    {ed.title_fa}
                  </Link>
                </h4>
                {(latinTitle || writtenLabel) && (
                  <p className="text-xs text-ink-muted mt-0.5">
                    {latinTitle && <bdi>{latinTitle}</bdi>}
                    {latinTitle && writtenLabel ? ' · ' : ''}
                    {writtenLabel ? `نگارش ${writtenLabel}` : ''}
                  </p>
                )}
              </div>
              <span className="text-xs font-medium text-accent tabular-nums shrink-0">
                {formatPersianNumber(totalEditions)} نسخهٔ فارسی
              </span>
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">
              {author && (
                <>
                  نویسنده: <span className="text-ink font-medium">{author}</span>
                </>
              )}
              {translator && (
                <>
                  {author && <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>}
                  مترجم: <span className="text-ink font-medium">{translator}</span>
                </>
              )}
              {ed.publisher && (
                <>
                  {(author || translator) && (
                    <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                  )}
                  <span>{ed.publisher}</span>
                </>
              )}
            </p>

            <div className="pt-2 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-ink-muted tabular-nums">
                <Users className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{castParts.join(' · ') || 'مشخصات اجرایی و کتاب‌شناختی'}</span>
              </div>
              <button
                type="button"
                aria-expanded={cardExpanded}
                onClick={() => {
                  onUserInteract();
                  setCardExpanded((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-border bg-subtle/70 dark:bg-canvas/70 hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
              >
                <span>{cardExpanded ? 'بستن نسخه‌ها' : 'مشاهدهٔ نسخه‌های ثبت‌شده'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${cardExpanded ? 'rotate-180' : ''}`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div className="collapsible-panel" data-open={cardExpanded ? 'true' : 'false'}>
            <div className="collapsible-panel-inner">
              <div className="collapsible-panel-body border-t border-border bg-subtle/50 dark:bg-canvas/60 p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-ink-muted">
                  نسخه‌ها و چاپ‌های واقعی پیوندخورده به این اثر
                </div>
                {editionsList.length > 0 ? (
                  editionsList.map((row) => {
                    const tr = joinNamesFromArray(row.translator_fa);
                    const label = tr ? `ترجمهٔ ${tr}` : row.title_fa;
                    const rightMeta = [
                      row.publication_year_solar ? formatPersianYear(row.publication_year_solar) : null,
                      row.page_count ? `${formatPersianNumber(row.page_count)} صفحه` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <Link
                        key={row.id}
                        to={`/play/${row.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-surface dark:bg-elevated/90 border border-border/70 hover:border-accent transition-colors"
                      >
                        <span className="font-medium text-ink">
                          {label}
                          {row.publisher && (
                            <span className="text-ink-muted font-normal"> · {row.publisher}</span>
                          )}
                        </span>
                        {rightMeta && (
                          <span className="text-ink-muted tabular-nums">{rightMeta}</span>
                        )}
                      </Link>
                    );
                  })
                ) : (
                  <div className="text-xs text-ink-muted">
                    این اثر در حال حاضر یک نسخهٔ ثبت‌شده دارد.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    if (!anthology) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
          کتاب مجموعه‌نمایشنامه‌ای برای پیش‌نمایش در دسترس نیست.
        </div>
      );
    }

    const bookPlays = (anthology.plays || []).slice(0, 3);
    const bookMeta = [
      anthology.publisher,
      anthology.publication_year_solar
        ? `چاپ ${formatPersianYear(anthology.publication_year_solar)}`
        : null,
      anthology.isbn ? `شابک ${anthology.isbn}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const citationAuthor = joinNamesFromArray(anthology.playwrights_fa);
    const citationTranslator = joinNamesFromArray(anthology.translators_fa);
    const citationText = [
      citationAuthor || null,
      `«${anthology.title_fa}»`,
      citationTranslator ? `ترجمهٔ ${citationTranslator}` : null,
      anthology.publisher || null,
      anthology.publication_year_solar
        ? formatPersianYear(anthology.publication_year_solar)
        : null,
    ]
      .filter(Boolean)
      .join('، ') + '.';

    return (
      <div key={`details-1-${resetCounter}`} className="guide-stage-enter space-y-3.5">
        <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-ink-muted">کتاب مجموعه‌نمایشنامه (آنتولوژی)</div>
              <h4 className="text-sm font-extrabold text-ink mt-0.5">
                <Link to={`/book/${anthology.id}`} className="hover:text-accent transition-colors">
                  {anthology.title_fa}
                </Link>
              </h4>
              {bookMeta && (
                <p className="text-xs text-ink-muted mt-0.5 tabular-nums">{bookMeta}</p>
              )}
            </div>
          </div>

          {bookPlays.length > 0 && (
            <div className="pt-2.5 border-t border-border/70 space-y-1.5">
              <div className="text-[11px] font-semibold text-ink-muted">
                آثار مندرج در این جلد ({formatPersianNumber(anthology.play_count || bookPlays.length)} نمایشنامه):
              </div>
              {bookPlays.map((item, idx) => {
                const subParts = [
                  item.cast_total ? `${formatPersianNumber(item.cast_total)} بازیگر` : null,
                  item.page_range
                    ? `ص ${item.page_range}`
                    : item.page_count
                      ? `${formatPersianNumber(item.page_count)} صفحه`
                      : null,
                ]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <Link
                    key={item.edition_id}
                    to={`/play/${item.edition_id}`}
                    style={{ animationDelay: `${idx * 60}ms` }}
                    className="guide-item-enter flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-subtle/60 dark:bg-canvas/60 border border-border/60 hover:border-accent transition-colors"
                  >
                    <span className="font-semibold text-ink">{item.title_fa}</span>
                    {subParts && <span className="text-ink-muted tabular-nums shrink-0">{subParts}</span>}
                  </Link>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] text-ink-muted leading-6">{citationText}</p>
            <button
              type="button"
              onClick={() => {
                onUserInteract();
                setCitationCopied(true);
                window.setTimeout(() => setCitationCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-subtle/70 dark:bg-canvas/70 hover:border-accent hover:text-accent text-xs font-semibold text-ink shrink-0 transition-colors cursor-pointer"
            >
              {citationCopied ? (
                <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{citationCopied ? 'استناد کپی شد' : 'کپی استناد'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Real Side-by-Side Edition Comparison
  const editions = featured?.editions ?? [];
  if (!featured || editions.length < 2) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-xs text-ink-muted">
        برای مقایسهٔ نسخه‌ها، اثری با حداقل دو نسخهٔ ثبت‌شده لازم است.
      </div>
    );
  }

  const leftEd = editions[0];
  const candidateIndexes = editions.slice(1, 3).map((_, i) => i + 1);
  const safeRightIdx =
    rightEditionIndex < editions.length && rightEditionIndex >= 1 ? rightEditionIndex : 1;
  const rightEd = editions[safeRightIdx];

  return (
    <div key={`details-2-${resetCounter}`} className="guide-stage-enter space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-ink">
          <Columns2 className="w-3.5 h-3.5 text-accent" strokeWidth={1.8} aria-hidden="true" />
          <span>مقایسهٔ نسخه‌های «{featured.edition.title_fa}»</span>
        </div>
        {candidateIndexes.length > 1 && (
          <div className="inline-flex items-center gap-1.5">
            <span className="text-ink-muted">نسخهٔ دوم:</span>
            {candidateIndexes.map((idx) => {
              const label =
                joinNamesFromArray(editions[idx].translator_fa) ||
                editions[idx].publisher ||
                `نسخهٔ ${formatPersianNumber(idx + 1)}`;
              return (
                <button
                  key={editions[idx].id}
                  type="button"
                  onClick={() => {
                    onUserInteract();
                    setRightEditionIndex(idx);
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                    safeRightIdx === idx
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-border bg-surface dark:bg-elevated/80 text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="surface-card rounded-xl dark:bg-elevated/90 overflow-hidden">
        <div className="grid grid-cols-3 border-b border-border bg-subtle/70 dark:bg-canvas/65 text-xs font-semibold">
          <div className="p-2.5 text-ink-muted">مشخصه</div>
          <div className="p-2.5 text-accent border-s border-border/70">نسخهٔ الف</div>
          <div className="p-2.5 text-ink border-s border-border/70">نسخهٔ ب</div>
        </div>
        {[
          {
            label: 'عنوان فارسی',
            a: leftEd.title_fa,
            b: rightEd.title_fa,
          },
          {
            label: 'مترجم',
            a: joinNamesFromArray(leftEd.translator_fa) || '—',
            b: joinNamesFromArray(rightEd.translator_fa) || '—',
          },
          {
            label: 'ناشر',
            a: leftEd.publisher || '—',
            b: rightEd.publisher || '—',
          },
          {
            label: 'سال چاپ',
            a: leftEd.publication_year_solar
              ? formatPersianYear(leftEd.publication_year_solar)
              : '—',
            b: rightEd.publication_year_solar
              ? formatPersianYear(rightEd.publication_year_solar)
              : '—',
          },
          {
            label: 'تعداد صفحه',
            a: leftEd.page_count ? `${formatPersianNumber(leftEd.page_count)} صفحه` : '—',
            b: rightEd.page_count ? `${formatPersianNumber(rightEd.page_count)} صفحه` : '—',
          },
        ].map((row, idx) => (
          <div
            key={`${row.label}-${rightEd.id}`}
            style={{ animationDelay: `${idx * 40}ms` }}
            className="guide-item-enter grid grid-cols-3 text-xs border-b last:border-b-0 border-border/60"
          >
            <div className="p-2.5 text-ink-muted font-medium">{row.label}</div>
            <div className="p-2.5 text-ink border-s border-border/60 tabular-nums">{row.a}</div>
            <div className="p-2.5 text-ink border-s border-border/60 tabular-nums">{row.b}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
