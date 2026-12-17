import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useForm, FormProvider, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { editionSchema, type EditionFormData } from '../../schemas/editionSchema';
import RequiredFields from '../submit/RequiredFields';
import OptionalFields from '../submit/OptionalFields';
import Modal from '../ui/Modal';
import FieldError from '../ui/FieldError';
import FormErrorSummary from '../ui/FormErrorSummary';
import { supabase } from '../../lib/supabase';
import { useCastTotal } from '../../hooks/useCastTotal';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import { getEditionFull } from '../submit/submitActions';
import ProductionsSection from './ProductionsSection';
import EditModalDiffPreview from './EditModalDiffPreview';
import EditModalAdvancedSections from './EditModalAdvancedSections';
import {
  EDIT_ERROR_ID_MAP,
  EDIT_PRIMARY_FIELD_IDS,
  buildUpdateEditionRpcPayload,
  computeEditionChanges,
  editionToForm,
  type ChangeItem,
} from './editModalDiff';
import type { Edition } from '../../types';

interface EditModalProps {
  edition: Edition;
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

function EditModalUndoButton({
  control,
  originalValues,
  onUndoAll,
}: {
  control: Control<EditionFormData>;
  originalValues: EditionFormData;
  onUndoAll: () => void;
}) {
  const watchedFormData = useWatch({ control });
  const hasChanges = useMemo(
    () =>
      computeEditionChanges(originalValues, {
        ...originalValues,
        ...watchedFormData,
      } as EditionFormData).length > 0,
    [originalValues, watchedFormData]
  );

  if (!hasChanges) return null;

  return (
    <button
      type="button"
      onClick={onUndoAll}
      className="min-h-[36px] px-3 py-1.5 text-sm text-warning bg-warning-soft border border-warning/25 rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
    >
      برگرداندن همه
    </button>
  );
}

function EditModalSubmitButton({
  control,
  originalValues,
}: {
  control: Control<EditionFormData>;
  originalValues: EditionFormData;
}) {
  const watchedFormData = useWatch({ control });
  const changeCount = useMemo(
    () =>
      computeEditionChanges(originalValues, {
        ...originalValues,
        ...watchedFormData,
      } as EditionFormData).length,
    [originalValues, watchedFormData]
  );

  return (
    <button
      type="submit"
      disabled={changeCount === 0}
      className="min-h-[44px] px-6 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
    >
      {changeCount > 0 ? `پیش‌نمایش ${formatPersianNumber(changeCount)} تغییر` : 'بدون تغییر'}
    </button>
  );
}

export default function EditModal({
  edition,
  user,
  canModerate = true,
  onClose,
  onSubmitted,
}: EditModalProps) {
  const queryClient = useQueryClient();
  const [refreshedEdition, setRefreshedEdition] = useState<Edition | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [changes, setChanges] = useState<ChangeItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showOptional, setShowOptional] = useState(true);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const liveEdition =
    refreshedEdition && refreshedEdition.id === edition.id ? refreshedEdition : edition;

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const hasStageProductions =
    liveEdition.publication_status === 'staged_unpublished' ||
    (Array.isArray(liveEdition.productions) && liveEdition.productions.length > 0);

  const handleProductionChanged = async (editionId: string) => {
    try {
      const refreshed = await getEditionFull(editionId);
      if (refreshed) {
        setRefreshedEdition(refreshed);
      }
    } catch {
      // Non-critical modal refresh; catalog queries are already invalidated
    }
  };

  const originalValues = useMemo(() => editionToForm(edition), [edition]);

  const methods = useForm<EditionFormData>({
    resolver: zodResolver(editionSchema) as never,
    defaultValues: originalValues,
  });

  const { handleSubmit, reset, setValue, getValues, control } = methods;

  useCastTotal(control, setValue);

  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });
  const castTotal = useWatch({ control, name: 'cast_total' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const castWarning = useMemo(() => {
    if (castUnknown) return '';
    const parseCount = (val: unknown) => {
      const parsed = parseInt(parseFlexibleDigits(String(val ?? '')), 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    };
    const sum = parseCount(castMen) + parseCount(castWomen) + parseCount(castNonspecific);
    const total = parseCount(castTotal);
    if (castTotal && sum > 0 && total !== sum) {
      return `مجموع بازیگران (${formatPersianNumber(total)}) با جمع جزئیات (${formatPersianNumber(sum)}) مطابقت ندارد.`;
    }
    return '';
  }, [castMen, castWomen, castNonspecific, castTotal, castUnknown]);

  const calculateChanges = (formData: EditionFormData): ChangeItem[] =>
    computeEditionChanges(originalValues, formData);

  const handleUndoAll = () => {
    reset(originalValues);
    toast.info('همه تغییرات برگردانده شد.');
  };

  const handleUndoField = (fieldName: string) => {
    const key = fieldName as keyof EditionFormData;
    setValue(key, originalValues[key] as never, { shouldDirty: true });
    const updated = calculateChanges(getValues());
    setChanges(updated);
    if (updated.length === 0) setShowConfirmation(false);
  };

  const onPreviewChanges = (formData: EditionFormData) => {
    const diffs = calculateChanges(formData);
    if (diffs.length === 0) {
      toast.info('هیچ تغییری ثبت نشده است.');
      return;
    }
    setChanges(diffs);
    setShowConfirmation(true);
  };

  const errorSummaryItems = extractFormErrorItems(methods.formState.errors, EDIT_ERROR_ID_MAP);

  const handleInvalidEdit = (errors: typeof methods.formState.errors) => {
    const items = extractFormErrorItems(errors, EDIT_ERROR_ID_MAP);
    if (items.some((item) => !EDIT_PRIMARY_FIELD_IDS.has(item.fieldId))) {
      setShowOptional(true);
    }
    setErrorFocusTrigger((prev) => prev + 1);
  };

  const onConfirmSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به پایگاه داده برقرار نیست.');
      return;
    }
    setSubmitting(true);

    try {
      const payload = buildUpdateEditionRpcPayload(changes, getValues());

      const { data: rpcRes, error: rpcErr } = await supabase.rpc('update_edition_direct', {
        p_edition_id: edition.id,
        p_work_updates: payload.worksBatchPayload,
        p_edition_updates: payload.editionBatchPayload,
        p_added_tags: payload.addedTags,
        p_removed_tags: payload.removedTags,
        p_update_refs: payload.updateRefs,
        p_refs: payload.refsToInsert,
        p_history: payload.historyEntries,
      });

      if (rpcErr) throw rpcErr;
      if (!rpcRes?.success) {
        throw new Error(rpcRes?.error || 'خطا در اعمال تغییرات');
      }

      toast.success(`${formatPersianNumber(changes.length)} تغییر مستقیماً اعمال شد.`);
      invalidateCatalogQueries(queryClient);

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        reset();
        setShowOptional(false);
        onSubmitted?.();
        onClose();
      }, 1500);
    } catch (err) {
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در اعمال تغییرات: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="ویرایش اثر"
      subtitle={edition.title_fa}
      maxWidth="max-w-3xl"
      headerActions={
        !showConfirmation ? (
          <EditModalUndoButton
            control={control}
            originalValues={originalValues}
            onUndoAll={handleUndoAll}
          />
        ) : undefined
      }
    >
      {showConfirmation ? (
        <EditModalDiffPreview
          changes={changes}
          submitting={submitting}
          onUndoField={handleUndoField}
          onBack={() => setShowConfirmation(false)}
          onConfirm={() => void onConfirmSubmit()}
        />
      ) : (
        <div>
          {hasStageProductions && (
            <div className="px-6 pt-6">
              <div className="p-4 sm:p-5 rounded-xl bg-subtle/40 border border-border">
                <ProductionsSection
                  edition={liveEdition}
                  user={user}
                  canModerate={canModerate}
                  embedded
                  onProductionChanged={handleProductionChanged}
                />
              </div>
            </div>
          )}

          <FormProvider {...methods}>
            <form
              noValidate
              onSubmit={(e) => {
                void handleSubmit(onPreviewChanges, handleInvalidEdit)(e);
              }}
              className="p-6 space-y-6"
            >
              <FormErrorSummary
                items={errorSummaryItems}
                focusTrigger={errorFocusTrigger}
                onBeforeFocusField={(fieldId) => {
                  if (!EDIT_PRIMARY_FIELD_IDS.has(fieldId)) {
                    setShowOptional(true);
                  }
                }}
              />
              <RequiredFields isCheckingDuplicate={false} lockedFields={{}} />

              <button
                type="button"
                aria-expanded={showOptional}
                onClick={() => setShowOptional(!showOptional)}
                className="w-full min-h-[42px] py-2 px-4 bg-subtle hover:bg-accent-soft border border-border rounded-xl text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{showOptional ? 'بستن فیلدهای اختیاری' : 'فیلدهای اختیاری'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${showOptional ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {showOptional && <OptionalFields castWarning={castWarning} lockedFields={{}} />}

              <div>
                <label htmlFor="edit-synopsis" className="block text-sm font-semibold text-ink mb-1.5">
                  خلاصه اثر
                </label>
                <textarea
                  id="edit-synopsis"
                  {...methods.register('synopsis')}
                  rows={4}
                  className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                  placeholder="خلاصه‌ای از داستان..."
                />
                <FieldError
                  id="synopsis-error"
                  message={methods.formState.errors.synopsis?.message}
                />
              </div>

              <EditModalAdvancedSections
                edition={edition}
                liveEdition={liveEdition}
                onClose={onClose}
                onSubmitted={onSubmitted}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                >
                  انصراف
                </button>
                <EditModalSubmitButton control={control} originalValues={originalValues} />
              </div>
            </form>
          </FormProvider>
        </div>
      )}
    </Modal>
  );
}