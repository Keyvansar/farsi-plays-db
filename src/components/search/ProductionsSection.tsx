import React, { useId, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Calendar,
  ExternalLink,
  MapPin,
  Plus,
  Theater,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { productionItemSchema } from '../../schemas/stagedPlaySchema';
import { addStagedProduction } from '../submit/submitActions';
import ProductionCrewEditor from '../submit/ProductionCrewEditor';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import type { Edition, Production, ProductionCrewMember } from '../../types';

interface ProductionsSectionProps {
  edition: Edition;
  user?: { id?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onProductionAdded?: (editionId: string) => void | Promise<void>;
}

interface NewProductionState {
  director_fa: string;
  cast_fa: string;
  crew: ProductionCrewMember[];
  year_solar: string;
  city: string;
  venue: string;
  theater_group: string;
  festival: string;
  source_url: string;
  notes: string;
}

const EMPTY_FORM: NewProductionState = {
  director_fa: '',
  cast_fa: '',
  crew: [],
  year_solar: '',
  city: '',
  venue: '',
  theater_group: '',
  festival: '',
  source_url: '',
  notes: '',
};

function sortProductions(items: Production[]): Production[] {
  return [...items].sort((a, b) => {
    if (a.is_premiere !== b.is_premiere) return a.is_premiere ? -1 : 1;
    const ay = a.year_solar ?? 9999;
    const by = b.year_solar ?? 9999;
    if (ay !== by) return ay - by;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

export default function ProductionsSection({
  edition,
  user = null,
  canModerate = false,
  onProductionAdded,
}: ProductionsSectionProps) {
  const inRouter = useInRouterContext();
  const queryClient = useQueryClient();
  const baseId = useId();

  const [showAddForm, setShowAddForm] = useState(false);
  const [formState, setFormState] = useState<NewProductionState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const productions = sortProductions(edition.productions || []);

  if (!isStagedUnpublished && productions.length === 0) {
    return null;
  }

  const canAddDirectly = canModerate || Boolean(user?.id && user?.email_confirmed_at);

  const handleFieldChange = <K extends keyof NewProductionState>(
    field: K,
    value: NewProductionState[K]
  ) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleAddProduction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = productionItemSchema.safeParse({
      ...formState,
      year_gregorian: '',
      is_premiere: false,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      toast.error(parsed.error.issues[0]?.message || 'لطفاً فیلدهای اجرا را بررسی کنید.');
      return;
    }

    setSubmitting(true);
    try {
      await addStagedProduction(edition.id, parsed.data);
      invalidateCatalogQueries(queryClient);
      toast.success(
        canModerate
          ? 'اجرای جدید با موفقیت ثبت و تأیید شد.'
          : 'اجرای جدید با موفقیت ثبت شد (تا بررسی ویراستار با برچسب تأییدنشده نمایش داده می‌شود).'
      );
      setFormState(EMPTY_FORM);
      setFieldErrors({});
      setShowAddForm(false);
      await onProductionAdded?.(edition.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در ثبت اجرای جدید';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

  return (
    <section className="pt-4 border-t border-border space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-accent inline-flex items-center gap-1.5">
          <Theater className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>تاریخچهٔ اجراها</span>
          {productions.length > 0 && (
            <span className="text-xs font-normal text-ink-muted tabular-nums">
              ({formatPersianNumber(productions.length)} اجرا)
            </span>
          )}
        </h3>

        {isStagedUnpublished && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-lg border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-accent transition-colors cursor-pointer"
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>بستن فرم</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>افزودن اجرای جدید (بازتولید)</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Inline Add Revival Form (staged_unpublished only) */}
      {isStagedUnpublished && showAddForm && (
        <div className="p-4 rounded-xl bg-subtle border border-border space-y-3">
          {canAddDirectly ? (
            <form onSubmit={handleAddProduction} className="space-y-3" noValidate>
              <p className="text-xs font-semibold text-ink">
                ثبت اجرای تازه یا بازتولید برای این نمایشنامه
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${baseId}-director`} className="block text-xs font-medium text-ink mb-1">
                    کارگردان <span className="text-danger">*</span>
                  </label>
                  <input
                    id={`${baseId}-director`}
                    type="text"
                    value={formState.director_fa}
                    onChange={(e) => handleFieldChange('director_fa', e.target.value)}
                    placeholder="نام کارگردان (چند نام با ویرگول)"
                    className={inputClass}
                  />
                  {fieldErrors.director_fa && (
                    <p className="text-xs text-danger mt-1">{fieldErrors.director_fa}</p>
                  )}
                </div>

                <div>
                  <label htmlFor={`${baseId}-year`} className="block text-xs font-medium text-ink mb-1">
                    سال اجرا (شمسی)
                  </label>
                  <input
                    id={`${baseId}-year`}
                    type="text"
                    inputMode="numeric"
                    value={formState.year_solar}
                    onChange={(e) => handleFieldChange('year_solar', e.target.value)}
                    placeholder="مثلاً ۱۴۰۳"
                    className={`${inputClass} tabular-nums`}
                  />
                  {fieldErrors.year_solar && (
                    <p className="text-xs text-danger mt-1">{fieldErrors.year_solar}</p>
                  )}
                </div>

                <div>
                  <label htmlFor={`${baseId}-city`} className="block text-xs font-medium text-ink mb-1">
                    شهر اجرا
                  </label>
                  <input
                    id={`${baseId}-city`}
                    type="text"
                    value={formState.city}
                    onChange={(e) => handleFieldChange('city', e.target.value)}
                    placeholder="مثلاً تهران"
                    className={inputClass}
                  />
                  {fieldErrors.city && (
                    <p className="text-xs text-danger mt-1">{fieldErrors.city}</p>
                  )}
                </div>

                <div>
                  <label htmlFor={`${baseId}-venue`} className="block text-xs font-medium text-ink mb-1">
                    سالن / تماشاخانه
                  </label>
                  <input
                    id={`${baseId}-venue`}
                    type="text"
                    value={formState.venue}
                    onChange={(e) => handleFieldChange('venue', e.target.value)}
                    placeholder="مثلاً تئاتر شهر — تالار چهارسو"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor={`${baseId}-group`} className="block text-xs font-medium text-ink mb-1">
                    گروه تئاتر (اختیاری)
                  </label>
                  <input
                    id={`${baseId}-group`}
                    type="text"
                    value={formState.theater_group}
                    onChange={(e) => handleFieldChange('theater_group', e.target.value)}
                    placeholder="نام گروه اجرایی"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor={`${baseId}-festival`} className="block text-xs font-medium text-ink mb-1">
                    جشنواره (اختیاری)
                  </label>
                  <input
                    id={`${baseId}-festival`}
                    type="text"
                    value={formState.festival}
                    onChange={(e) => handleFieldChange('festival', e.target.value)}
                    placeholder="مثلاً جشنوارهٔ تئاتر فجر"
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor={`${baseId}-cast`} className="block text-xs font-medium text-ink mb-1">
                    بازیگران این اجرا (اختیاری)
                  </label>
                  <input
                    id={`${baseId}-cast`}
                    type="text"
                    value={formState.cast_fa}
                    onChange={(e) => handleFieldChange('cast_fa', e.target.value)}
                    placeholder="نام بازیگران (با ویرگول جدا کنید)"
                    className={inputClass}
                  />
                  {fieldErrors.cast_fa && (
                    <p className="text-xs text-danger mt-1">{fieldErrors.cast_fa}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <ProductionCrewEditor
                    idPrefix={`${baseId}-revival`}
                    members={formState.crew}
                    onChange={(nextCrew) => handleFieldChange('crew', nextCrew)}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor={`${baseId}-source`} className="block text-xs font-medium text-ink mb-1">
                    لینک منبع (تیوال، خبرگزاری، پوستر — اختیاری)
                  </label>
                  <input
                    id={`${baseId}-source`}
                    type="url"
                    dir="ltr"
                    value={formState.source_url}
                    onChange={(e) => handleFieldChange('source_url', e.target.value)}
                    placeholder="https://..."
                    className={inputClass}
                  />
                  {fieldErrors.source_url && (
                    <p className="text-xs text-danger mt-1">{fieldErrors.source_url}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor={`${baseId}-notes`} className="block text-xs font-medium text-ink mb-1">
                    توضیحات اجرا (اختیاری)
                  </label>
                  <textarea
                    id={`${baseId}-notes`}
                    rows={2}
                    value={formState.notes}
                    onChange={(e) => handleFieldChange('notes', e.target.value)}
                    placeholder="جوایز، نکات اجرایی یا یادداشت کوتاه..."
                    className="w-full px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setFieldErrors({});
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? 'در حال ثبت...' : 'ثبت اجرا'}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-xs text-ink space-y-2">
              <p className="leading-relaxed">
                برای افزودن اجرای جدید (بازتولید) باید با حساب کاربری دارای ایمیل تأییدشده وارد شوید.
              </p>
              {inRouter && (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg font-semibold transition-colors"
                >
                  ورود / ثبت‌نام مشارکت‌کننده
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* Production Timeline List */}
      {productions.length === 0 ? (
        <p className="text-sm text-ink-muted">هنوز اجرایی برای این نمایشنامه ثبت نشده است.</p>
      ) : (
        <ol className="space-y-2.5">
          {productions.map((prod) => {
            const safeSource = prod.source_url ? sanitizeUrl(prod.source_url) : 'about:blank';
            const locationText = [prod.venue, prod.city].filter(Boolean).join('، ');
            let sourceHost = '';
            if (safeSource !== 'about:blank') {
              try {
                sourceHost = new URL(safeSource).hostname.replace(/^www\./, '');
              } catch {
                sourceHost = prod.source_url || '';
              }
            }

            return (
              <li
                key={prod.id}
                className="p-3.5 rounded-xl bg-subtle border border-border space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {prod.is_premiere && (
                      <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent text-xs font-bold">
                        نخستین اجرا
                      </span>
                    )}
                    {!prod.is_verified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-soft border border-warning/30 text-warning text-xs font-semibold">
                        <AlertTriangle className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                        <span>تأییدنشده</span>
                      </span>
                    )}
                    <span className="text-sm font-bold text-ink">
                      کارگردان: <bdi>{joinNamesFromArray(prod.director_fa) || 'نامشخص'}</bdi>
                    </span>
                  </div>

                  {(prod.year_solar || prod.year_gregorian) && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      {prod.year_solar ? formatPersianYear(prod.year_solar) : ''}
                      {prod.year_solar && prod.year_gregorian ? ' / ' : ''}
                      {prod.year_gregorian ? (
                        <bdi dir="ltr">{formatPersianYear(prod.year_gregorian)}</bdi>
                      ) : null}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                  {locationText && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      <bdi>{locationText}</bdi>
                    </span>
                  )}
                  {prod.theater_group && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      <span>گروه <bdi>{prod.theater_group}</bdi></span>
                    </span>
                  )}
                  {prod.festival && (
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                      <bdi>{prod.festival}</bdi>
                    </span>
                  )}
                </div>

                {Array.isArray(prod.cast_fa) && prod.cast_fa.length > 0 && (
                  <p className="text-xs text-ink leading-relaxed">
                    <span className="text-ink-muted font-medium">بازیگران:</span>{' '}
                    <bdi>{joinNamesFromArray(prod.cast_fa)}</bdi>
                  </p>
                )}

                {Array.isArray(prod.crew) && prod.crew.length > 0 && (
                  <div className="text-xs text-ink leading-relaxed flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-ink-muted font-medium">عوامل:</span>
                    {prod.crew.map((member, idx) => (
                      <React.Fragment key={`${member.role}-${member.name}-${idx}`}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-border-strong">
                            •
                          </span>
                        )}
                        <span>
                          {member.role ? (
                            <>
                              <span className="text-ink-muted">{member.role}:</span>{' '}
                              <bdi className="font-medium">{member.name}</bdi>
                            </>
                          ) : (
                            <bdi className="font-medium">{member.name}</bdi>
                          )}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {prod.notes && (
                  <p className="text-xs text-ink leading-relaxed">
                    <bdi>{prod.notes}</bdi>
                  </p>
                )}

                {safeSource !== 'about:blank' && (
                  <a
                    href={safeSource}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>منبع اجرا</span>
                    {sourceHost && (
                      <span className="text-ink-muted" dir="ltr">
                        ({sourceHost})
                      </span>
                    )}
                  </a>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
