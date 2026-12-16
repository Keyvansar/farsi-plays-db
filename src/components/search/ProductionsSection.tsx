import React, { useId, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Calendar,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Theater,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { productionItemSchema } from '../../schemas/stagedPlaySchema';
import {
  addStagedProduction,
  deleteStagedProduction,
  updateStagedProduction,
} from '../submit/submitActions';
import ProductionCrewEditor from '../submit/ProductionCrewEditor';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import type { Edition, Production, ProductionCrewMember } from '../../types';

interface ProductionsSectionProps {
  edition: Edition;
  user?: { id?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  embedded?: boolean;
  onProductionAdded?: (editionId: string) => void | Promise<void>;
  onProductionChanged?: (editionId: string) => void | Promise<void>;
}

interface ProductionFormState {
  director_fa: string;
  cast_fa: string;
  crew: ProductionCrewMember[];
  year_solar: string;
  year_gregorian: string;
  city: string;
  venue: string;
  theater_group: string;
  festival: string;
  source_url: string;
  notes: string;
  is_premiere: boolean;
}

const EMPTY_FORM: ProductionFormState = {
  director_fa: '',
  cast_fa: '',
  crew: [],
  year_solar: '',
  year_gregorian: '',
  city: '',
  venue: '',
  theater_group: '',
  festival: '',
  source_url: '',
  notes: '',
  is_premiere: false,
};

function productionToFormState(prod: Production): ProductionFormState {
  return {
    director_fa: joinNamesFromArray(prod.director_fa || []),
    cast_fa: joinNamesFromArray(prod.cast_fa || []),
    crew: Array.isArray(prod.crew)
      ? prod.crew.map((member) => ({
          role: member?.role || '',
          name: member?.name || '',
        }))
      : [],
    year_solar: prod.year_solar != null ? String(prod.year_solar) : '',
    year_gregorian: prod.year_gregorian != null ? String(prod.year_gregorian) : '',
    city: prod.city || '',
    venue: prod.venue || '',
    theater_group: prod.theater_group || '',
    festival: prod.festival || '',
    source_url: prod.source_url || '',
    notes: prod.notes || '',
    is_premiere: Boolean(prod.is_premiere),
  };
}

function sortProductions(items: Production[]): Production[] {
  return [...items].sort((a, b) => {
    if (a.is_premiere !== b.is_premiere) return a.is_premiere ? -1 : 1;
    const ay = a.year_solar ?? 9999;
    const by = b.year_solar ?? 9999;
    if (ay !== by) return ay - by;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

const INPUT_CLASS =
  'w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

interface ProductionFieldsGridProps {
  idPrefix: string;
  state: ProductionFormState;
  errors: Record<string, string>;
  showPremiereToggle?: boolean;
  onChange: <K extends keyof ProductionFormState>(field: K, value: ProductionFormState[K]) => void;
}

function ProductionFieldsGrid({
  idPrefix,
  state,
  errors,
  showPremiereToggle = false,
  onChange,
}: ProductionFieldsGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${idPrefix}-director`} className="block text-xs font-medium text-ink mb-1">
          کارگردان <span className="text-danger">*</span>
        </label>
        <input
          id={`${idPrefix}-director`}
          type="text"
          value={state.director_fa}
          onChange={(e) => onChange('director_fa', e.target.value)}
          placeholder="نام کارگردان (چند نام با ویرگول)"
          className={INPUT_CLASS}
        />
        {errors.director_fa && <p className="text-xs text-danger mt-1">{errors.director_fa}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-year`} className="block text-xs font-medium text-ink mb-1">
          سال اجرا (شمسی)
        </label>
        <input
          id={`${idPrefix}-year`}
          type="text"
          inputMode="numeric"
          value={state.year_solar}
          onChange={(e) => onChange('year_solar', e.target.value)}
          placeholder="مثلاً ۱۴۰۳"
          className={`${INPUT_CLASS} tabular-nums`}
        />
        {errors.year_solar && <p className="text-xs text-danger mt-1">{errors.year_solar}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-city`} className="block text-xs font-medium text-ink mb-1">
          شهر اجرا
        </label>
        <input
          id={`${idPrefix}-city`}
          type="text"
          value={state.city}
          onChange={(e) => onChange('city', e.target.value)}
          placeholder="مثلاً تهران"
          className={INPUT_CLASS}
        />
        {errors.city && <p className="text-xs text-danger mt-1">{errors.city}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-venue`} className="block text-xs font-medium text-ink mb-1">
          سالن / تماشاخانه
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          value={state.venue}
          onChange={(e) => onChange('venue', e.target.value)}
          placeholder="مثلاً تئاتر شهر — تالار چهارسو"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-group`} className="block text-xs font-medium text-ink mb-1">
          گروه تئاتر (اختیاری)
        </label>
        <input
          id={`${idPrefix}-group`}
          type="text"
          value={state.theater_group}
          onChange={(e) => onChange('theater_group', e.target.value)}
          placeholder="نام گروه اجرایی"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-festival`} className="block text-xs font-medium text-ink mb-1">
          جشنواره (اختیاری)
        </label>
        <input
          id={`${idPrefix}-festival`}
          type="text"
          value={state.festival}
          onChange={(e) => onChange('festival', e.target.value)}
          placeholder="مثلاً جشنوارهٔ تئاتر فجر"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-year-greg`} className="block text-xs font-medium text-ink mb-1">
          سال اجرا (میلادی — اختیاری)
        </label>
        <input
          id={`${idPrefix}-year-greg`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={state.year_gregorian}
          onChange={(e) => onChange('year_gregorian', e.target.value)}
          placeholder="2024"
          className={`${INPUT_CLASS} tabular-nums`}
        />
        {errors.year_gregorian && (
          <p className="text-xs text-danger mt-1">{errors.year_gregorian}</p>
        )}
      </div>

      {showPremiereToggle && (
        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={state.is_premiere}
              onChange={(e) => onChange('is_premiere', e.target.checked)}
              className="w-4 h-4 rounded accent-accent"
            />
            <span>نخستین اجرا (پریمیر)</span>
          </label>
        </div>
      )}

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-cast`} className="block text-xs font-medium text-ink mb-1">
          بازیگران این اجرا (اختیاری)
        </label>
        <input
          id={`${idPrefix}-cast`}
          type="text"
          value={state.cast_fa}
          onChange={(e) => onChange('cast_fa', e.target.value)}
          placeholder="نام بازیگران (با ویرگول جدا کنید)"
          className={INPUT_CLASS}
        />
        {errors.cast_fa && <p className="text-xs text-danger mt-1">{errors.cast_fa}</p>}
      </div>

      <div className="sm:col-span-2">
        <ProductionCrewEditor
          idPrefix={`${idPrefix}-crew`}
          members={state.crew}
          onChange={(nextCrew) => onChange('crew', nextCrew)}
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-source`} className="block text-xs font-medium text-ink mb-1">
          لینک منبع (تیوال، خبرگزاری، پوستر — اختیاری)
        </label>
        <input
          id={`${idPrefix}-source`}
          type="url"
          dir="ltr"
          value={state.source_url}
          onChange={(e) => onChange('source_url', e.target.value)}
          placeholder="https://..."
          className={INPUT_CLASS}
        />
        {errors.source_url && <p className="text-xs text-danger mt-1">{errors.source_url}</p>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-notes`} className="block text-xs font-medium text-ink mb-1">
          توضیحات اجرا (اختیاری)
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          rows={2}
          value={state.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          placeholder="جوایز، نکات اجرایی یا یادداشت کوتاه..."
          className="w-full px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
        />
      </div>
    </div>
  );
}

export default function ProductionsSection({
  edition,
  user = null,
  canModerate = false,
  embedded = false,
  onProductionAdded,
  onProductionChanged,
}: ProductionsSectionProps) {
  const inRouter = useInRouterContext();
  const queryClient = useQueryClient();
  const baseId = useId();

  // Add revival state
  const [showAddForm, setShowAddForm] = useState(false);
  const [addFormState, setAddFormState] = useState<ProductionFormState>(EMPTY_FORM);
  const [addFieldErrors, setAddFieldErrors] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);

  // Edit existing production state
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editFormState, setEditFormState] = useState<ProductionFormState>(EMPTY_FORM);
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state (inline, no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isStagedUnpublished = edition.publication_status === 'staged_unpublished';
  const productions = sortProductions(edition.productions || []);

  if (!isStagedUnpublished && productions.length === 0) {
    return null;
  }

  const canAddDirectly = canModerate || Boolean(user?.id && user?.email_confirmed_at);

  const notifyChanged = async () => {
    invalidateCatalogQueries(queryClient);
    if (onProductionChanged) {
      await onProductionChanged(edition.id);
    } else if (onProductionAdded) {
      await onProductionAdded(edition.id);
    }
  };

  const handleAddFieldChange = <K extends keyof ProductionFormState>(
    field: K,
    value: ProductionFormState[K]
  ) => {
    setAddFormState((prev) => ({ ...prev, [field]: value }));
    if (addFieldErrors[field]) {
      setAddFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleEditFieldChange = <K extends keyof ProductionFormState>(
    field: K,
    value: ProductionFormState[K]
  ) => {
    setEditFormState((prev) => ({ ...prev, [field]: value }));
    if (editFieldErrors[field]) {
      setEditFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleStartEdit = (prod: Production) => {
    setShowAddForm(false);
    setConfirmDeleteId(null);
    setEditingProdId(prod.id);
    setEditFormState(productionToFormState(prod));
    setEditFieldErrors({});
  };

  const handleCancelEdit = () => {
    setEditingProdId(null);
    setEditFieldErrors({});
  };

  const handleAddProduction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = productionItemSchema.safeParse({
      ...addFormState,
      is_premiere: false,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setAddFieldErrors(nextErrors);
      toast.error(parsed.error.issues[0]?.message || 'لطفاً فیلدهای اجرا را بررسی کنید.');
      return;
    }

    setAdding(true);
    try {
      await addStagedProduction(edition.id, parsed.data);
      toast.success(
        canModerate
          ? 'اجرای جدید با موفقیت ثبت و تأیید شد.'
          : 'اجرای جدید با موفقیت ثبت شد (تا بررسی ویراستار با برچسب تأییدنشده نمایش داده می‌شود).'
      );
      setAddFormState(EMPTY_FORM);
      setAddFieldErrors({});
      setShowAddForm(false);
      await notifyChanged();
    } catch (err) {
      const message = extractErrorMessage(err, 'خطا در ثبت اجرای جدید');
      toast.error(message);
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent<HTMLFormElement>, prodId: string) => {
    e.preventDefault();
    const parsed = productionItemSchema.safeParse(editFormState);

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setEditFieldErrors(nextErrors);
      toast.error(parsed.error.issues[0]?.message || 'لطفاً فیلدهای اجرا را بررسی کنید.');
      return;
    }

    setSavingEdit(true);
    try {
      await updateStagedProduction(prodId, parsed.data);
      toast.success('اطلاعات اجرا با موفقیت ویرایش شد.');
      setEditingProdId(null);
      setEditFieldErrors({});
      await notifyChanged();
    } catch (err) {
      const message = extractErrorMessage(err, 'خطا در ویرایش اطلاعات اجرا');
      toast.error(message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduction = async (prodId: string) => {
    setDeletingId(prodId);
    try {
      await deleteStagedProduction(prodId);
      toast.success('اجرا با موفقیت حذف شد.');
      setConfirmDeleteId(null);
      if (editingProdId === prodId) setEditingProdId(null);
      await notifyChanged();
    } catch (err) {
      const message = extractErrorMessage(err, 'خطا در حذف اجرا');
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className={embedded ? 'space-y-3' : 'pt-4 border-t border-border space-y-3'}>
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
            onClick={() => {
              setEditingProdId(null);
              setConfirmDeleteId(null);
              setShowAddForm((prev) => !prev);
            }}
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

              <ProductionFieldsGrid
                idPrefix={`${baseId}-add`}
                state={addFormState}
                errors={addFieldErrors}
                onChange={handleAddFieldChange}
              />

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setAddFieldErrors({});
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {adding ? 'در حال ثبت...' : 'ثبت اجرا'}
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
            const isEditing = editingProdId === prod.id;
            const canEditThis = canModerate || Boolean(prod.can_edit);
            const canDeleteThis = canModerate && (productions.length > 1 || !isStagedUnpublished);
            const isConfirmingDelete = confirmDeleteId === prod.id;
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

            if (isEditing) {
              return (
                <li
                  key={prod.id}
                  className="p-4 rounded-xl bg-subtle border-2 border-accent/40 space-y-3"
                >
                  <form
                    onSubmit={(e) => handleSaveEdit(e, prod.id)}
                    className="space-y-3"
                    noValidate
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-accent inline-flex items-center gap-1.5">
                        <Pencil className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>ویرایش اطلاعات اجرا</span>
                      </p>
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        aria-label="بستن فرم ویرایش اجرا"
                        className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>

                    <ProductionFieldsGrid
                      idPrefix={`${baseId}-edit-${prod.id}`}
                      state={editFormState}
                      errors={editFieldErrors}
                      showPremiereToggle={canModerate && productions.length > 1}
                      onChange={handleEditFieldChange}
                    />

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        disabled={savingEdit}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {savingEdit ? 'در حال ذخیره...' : 'ذخیرهٔ تغییرات اجرا'}
                      </button>
                    </div>
                  </form>
                </li>
              );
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
                      کارگردان:{' '}
                      {Array.isArray(prod.director_fa) && prod.director_fa.length > 0 ? (
                        prod.director_fa.map((dir, idx) => (
                          <React.Fragment key={`${dir}-${idx}`}>
                            {idx > 0 && <span className="text-ink-muted font-normal">، </span>}
                            {inRouter ? (
                              <Link
                                to={`/person/${encodeURIComponent(dir)}`}
                                className="text-accent hover:underline"
                              >
                                <bdi>{dir}</bdi>
                              </Link>
                            ) : (
                              <bdi>{dir}</bdi>
                            )}
                          </React.Fragment>
                        ))
                      ) : (
                        <bdi>نامشخص</bdi>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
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

                    {canEditThis && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(prod)}
                        aria-label={`ویرایش اجرای ${joinNamesFromArray(prod.director_fa) || 'این اثر'}`}
                        className="inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink-muted transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>ویرایش</span>
                      </button>
                    )}

                    {canDeleteThis && !isConfirmingDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(prod.id)}
                        aria-label={`حذف اجرای ${joinNamesFromArray(prod.director_fa) || 'این اثر'}`}
                        className="inline-flex items-center gap-1 min-h-[30px] px-2 py-1 rounded-lg border border-transparent hover:border-danger/30 hover:bg-danger-soft text-xs font-semibold text-danger transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only">حذف</span>
                      </button>
                    )}
                  </div>
                </div>

                {isConfirmingDelete && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-danger-soft border border-danger/30 text-xs"
                  >
                    <span className="font-semibold text-danger">
                      آیا از حذف این اجرا مطمئن هستید؟
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === prod.id}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-surface border border-border text-ink font-medium hover:bg-subtle transition-colors cursor-pointer"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduction(prod.id)}
                        disabled={deletingId === prod.id}
                        className="min-h-[30px] px-3 py-1 rounded-lg bg-danger text-accent-fg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                      >
                        {deletingId === prod.id ? 'در حال حذف...' : 'تأیید حذف'}
                      </button>
                    </div>
                  </div>
                )}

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
