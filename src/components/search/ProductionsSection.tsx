import React, { useId, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Theater, X } from 'lucide-react';
import { toast } from 'sonner';
import { productionItemSchema } from '../../schemas/stagedPlaySchema';
import {
  addStagedProduction,
  deleteStagedProduction,
  updateStagedProduction,
} from '../submit/submitActions';
import ProductionFieldsGrid from './ProductionFieldsGrid';
import ProductionTimelineItem from './ProductionTimelineItem';
import {
  EMPTY_PRODUCTION_FORM,
  productionToFormState,
  sortProductions,
  type ProductionFormState,
} from './productionFormHelpers';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatPersianNumber } from '../../utils/bilingual';
import type { Edition, Production } from '../../types';

interface ProductionsSectionProps {
  edition: Edition;
  user?: { id?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  embedded?: boolean;
  onProductionAdded?: (editionId: string) => void | Promise<void>;
  onProductionChanged?: (editionId: string) => void | Promise<void>;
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
  const [addFormState, setAddFormState] = useState<ProductionFormState>(EMPTY_PRODUCTION_FORM);
  const [addFieldErrors, setAddFieldErrors] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);

  // Edit existing production state
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editFormState, setEditFormState] = useState<ProductionFormState>(EMPTY_PRODUCTION_FORM);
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
      setAddFormState(EMPTY_PRODUCTION_FORM);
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
          {productions.map((prod) => (
            <ProductionTimelineItem
              key={prod.id}
              prod={prod}
              baseId={baseId}
              inRouter={inRouter}
              isEditing={editingProdId === prod.id}
              canEditThis={canModerate || Boolean(prod.can_edit)}
              canDeleteThis={canModerate && (productions.length > 1 || !isStagedUnpublished)}
              isConfirmingDelete={confirmDeleteId === prod.id}
              deleting={deletingId === prod.id}
              savingEdit={savingEdit}
              showPremiereToggle={canModerate && productions.length > 1}
              editFormState={editFormState}
              editFieldErrors={editFieldErrors}
              onStartEdit={handleStartEdit}
              onCancelEdit={handleCancelEdit}
              onEditFieldChange={handleEditFieldChange}
              onSaveEdit={handleSaveEdit}
              onRequestDelete={setConfirmDeleteId}
              onCancelDelete={() => setConfirmDeleteId(null)}
              onConfirmDelete={handleDeleteProduction}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
