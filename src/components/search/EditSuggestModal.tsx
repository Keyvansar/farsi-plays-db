import { useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { submitPendingSubmission } from '../../utils/submissionIntake';
import Modal from '../ui/Modal';
import { parseFlexibleDigits } from '../../utils/bilingual';
import {
  canonicalizePublisher,
  isValidHttpUrl,
  normalizeLatinText,
  standardizePersianSpelling,
} from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { FLAG_TYPE_OPTIONS } from '../../constants/editionConstants';
import { reportEditionFlag } from '../submit/submitActions';
import type { Edition, ExternalReferenceInput } from '../../types';
import {
  INT_SUGGEST_FIELDS,
  SUGGESTABLE_FIELDS,
  SUGGESTABLE_FIELD_GROUPS,
  getDefaultYearCalendar,
  getEditionCurrentFieldValue,
  initCastBreakdownDraft,
  resolveCastBreakdown,
  validateSuggestFieldValue,
  type CastBreakdownDraft,
  type CastBreakdownPayload,
  type YearCalendarSelection,
} from './editSuggestHelpers';
import EditSuggestFieldEditor, { type SuggestedRefDraft } from './EditSuggestFieldEditor';

const MODAL_CONTROL_CLASS =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted transition-colors';

export interface EditSuggestModalProps {
  edition: Edition;
  user?: { id?: string; email_confirmed_at?: string | null } | null;
  mode?: 'edit' | 'suggest' | 'flag';
  initialFlagType?: string;
  initialField?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function EditSuggestModal({
  edition,
  user,
  mode = 'suggest',
  initialFlagType = 'wrong_info',
  initialField = '',
  onClose,
  onSubmitted,
}: EditSuggestModalProps) {
  const queryClient = useQueryClient();
  const baseId = useId();
  const resolvedInitialField = SUGGESTABLE_FIELDS.some((f) => f.key === initialField)
    ? initialField
    : '';
  const [selectedField, setSelectedField] = useState(resolvedInitialField);
  const [showFieldPicker, setShowFieldPicker] = useState(!resolvedInitialField);
  const [newValue, setNewValue] = useState('');
  const [castBreakdown, setCastBreakdown] = useState<CastBreakdownDraft>(() =>
    resolvedInitialField === 'cast_total'
      ? initCastBreakdownDraft(edition)
      : { men: '', women: '', nonspecific: '', total: '', totalManuallyEdited: false }
  );
  const [yearCalendar, setYearCalendar] = useState<YearCalendarSelection>(() =>
    getDefaultYearCalendar(edition)
  );
  const [selectedAgeGroups, setSelectedAgeGroups] = useState<string[]>(() =>
    resolvedInitialField === 'cast_age_groups' && Array.isArray(edition?.cast_age_groups)
      ? [...edition.cast_age_groups]
      : []
  );
  const [suggestedTags, setSuggestedTags] = useState<string[]>(() =>
    resolvedInitialField === 'tags' && Array.isArray(edition?.edition_tags)
      ? edition.edition_tags
          .map((et) => et.taxonomy?.label_fa)
          .filter((label): label is string => Boolean(label))
      : []
  );
  const [tagDraft, setTagDraft] = useState('');
  const [suggestedRefs, setSuggestedRefs] = useState<SuggestedRefDraft[]>(() =>
    resolvedInitialField === 'external_references' &&
    Array.isArray(edition?.external_references) &&
    edition.external_references.length > 0
      ? edition.external_references.map((r) => ({
          url: r.url || '',
          ref_type: r.ref_type || 'other',
          title: r.title || '',
        }))
      : [{ url: '', ref_type: 'other', title: '' }]
  );
  const [note, setNote] = useState('');
  const [flagType, setFlagType] = useState(initialFlagType);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const isFlag = mode === 'flag';
  const validFilledRefs = suggestedRefs.filter((r) => r.url.trim().length > 0);
  const castResolution =
    selectedField === 'cast_total' ? resolveCastBreakdown(castBreakdown) : null;

  const effectiveNewValue =
    selectedField === 'cast_age_groups'
      ? selectedAgeGroups.join(', ')
      : INT_SUGGEST_FIELDS.has(selectedField)
        ? parseFlexibleDigits(newValue.trim()).trim()
        : newValue.trim();

  const canSubmit = isFlag
    ? description.trim().length >= 3
    : Boolean(selectedField) &&
      (selectedField === 'cast_total'
        ? Boolean(castResolution?.valid)
        : selectedField === 'cast_age_groups'
          ? selectedAgeGroups.length > 0
          : selectedField === 'tags'
            ? suggestedTags.length > 0
            : selectedField === 'external_references'
              ? validFilledRefs.length > 0
              : effectiveNewValue.length > 0);

  const handleFieldSelectionChange = (nextField: string) => {
    setSelectedField(nextField);
    setNewValue('');
    setCastBreakdown(
      nextField === 'cast_total'
        ? initCastBreakdownDraft(edition)
        : { men: '', women: '', nonspecific: '', total: '', totalManuallyEdited: false }
    );
    setYearCalendar(getDefaultYearCalendar(edition));
    setSelectedAgeGroups(
      nextField === 'cast_age_groups' && Array.isArray(edition?.cast_age_groups)
        ? [...edition.cast_age_groups]
        : []
    );
    setSuggestedTags(
      nextField === 'tags' && Array.isArray(edition?.edition_tags)
        ? edition.edition_tags
            .map((et) => et.taxonomy?.label_fa)
            .filter((label): label is string => Boolean(label))
        : []
    );
    setTagDraft('');
    setSuggestedRefs(
      nextField === 'external_references' &&
        Array.isArray(edition?.external_references) &&
        edition.external_references.length > 0
        ? edition.external_references.map((r) => ({
            url: r.url || '',
            ref_type: r.ref_type || 'other',
            title: r.title || '',
          }))
        : [{ url: '', ref_type: 'other', title: '' }]
    );
  };

  const handleSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }

    const LATIN_SUGGEST_FIELDS = new Set([
      'playwright_latin',
      'translator_latin',
      'title_en',
      'isbn',
      'source_language',
      'publication_status',
      'cast_age_groups',
    ]);

    let submittedValue: string | string[] | ExternalReferenceInput[] = effectiveNewValue;
    let submittedYearCalendar: 'solar' | 'gregorian' | null = null;
    let submittedCastBreakdown: CastBreakdownPayload | null = null;

    if (!isFlag && selectedField === 'cast_total') {
      const resolved = resolveCastBreakdown(castBreakdown);
      if (!resolved.valid || !resolved.payload) {
        toast.error(resolved.error || 'لطفاً تعداد بازیگران را به‌درستی وارد کنید.');
        return;
      }
      submittedValue = String(resolved.payload.cast_total);
      submittedCastBreakdown = resolved.payload;
    } else if (!isFlag && selectedField === 'tags') {
      const cleanTags = Array.from(
        new Set(suggestedTags.map((t) => standardizePersianSpelling(t)).filter(Boolean))
      );
      if (cleanTags.length === 0) {
        toast.error('لطفاً دست‌کم یک برچسب وارد کنید.');
        return;
      }
      submittedValue = cleanTags;
    } else if (!isFlag && selectedField === 'external_references') {
      const filled = suggestedRefs.filter((r) => r.url.trim().length > 0);
      if (filled.length === 0) {
        toast.error('لطفاً دست‌کم یک لینک معتبر وارد کنید.');
        return;
      }
      for (const item of filled) {
        if (!isValidHttpUrl(item.url.trim())) {
          toast.error('نشانی لینک باید با http:// یا https:// شروع شود و معتبر باشد.');
          return;
        }
      }
      submittedValue = filled.map((r) => ({
        url: r.url.trim(),
        ref_type: r.ref_type || 'other',
        title: standardizePersianSpelling(r.title) || undefined,
      }));
    } else if (!isFlag && (INT_SUGGEST_FIELDS.has(selectedField) || selectedField === 'isbn')) {
      const validation = validateSuggestFieldValue(selectedField, effectiveNewValue, yearCalendar);
      if (!validation.valid || !validation.normalizedValue) {
        toast.error(validation.error || 'مقدار واردشده معتبر نیست.');
        return;
      }
      submittedValue = validation.normalizedValue;
      if (selectedField === 'original_year' && validation.normalizedCalendar) {
        submittedYearCalendar = validation.normalizedCalendar;
      }
    } else if (!isFlag && selectedField === 'publisher') {
      submittedValue = canonicalizePublisher(effectiveNewValue) || standardizePersianSpelling(effectiveNewValue);
    } else if (!isFlag && LATIN_SUGGEST_FIELDS.has(selectedField)) {
      submittedValue = normalizeLatinText(effectiveNewValue);
    } else if (!isFlag) {
      submittedValue = standardizePersianSpelling(effectiveNewValue);
    }

    const cleanDescription = standardizePersianSpelling(description);
    const cleanNote = standardizePersianSpelling(note) || null;

    setSubmitting(true);

    try {
      if (isFlag) {
        const isVerifiedAccount = Boolean(user?.id && user?.email_confirmed_at);
        if (isVerifiedAccount) {
          const result = await reportEditionFlag(edition.id, flagType, cleanDescription);
          invalidateModerationQueries(queryClient);
          invalidateCatalogQueries(queryClient);
          if (result.auto_hidden) {
            toast.success(
              'گزارش ثبت شد. به‌دلیل دریافت ۳ گزارش، این اثر تا بررسی ویراستاران به‌صورت خودکار مخفی شد.'
            );
          } else if (result.already_flagged) {
            toast.success('گزارش قبلی شما برای این اثر به‌روزرسانی شد.');
          } else {
            toast.success('گزارش شما ثبت شد و در کارتابل ویراستاران قرار گرفت.');
          }
        } else {
          await submitPendingSubmission(supabase, {
            action_type: 'flag',
            edition_id: edition.id,
            field_name: 'flag',
            submitted_by: user?.id || null,
            payload: {
              title_fa: edition.title_fa,
              flag_type: flagType,
              description: cleanDescription,
            },
          });
          invalidateModerationQueries(queryClient);
          toast.success('گزارش شما برای بررسی ثبت شد. سپاس!');
        }
      } else {
        const fieldDef = SUGGESTABLE_FIELDS.find((f) => f.key === selectedField);
        const payload: Record<string, unknown> = {
          title_fa: edition.title_fa,
          field_label: fieldDef?.label || selectedField,
          current_value: String(getEditionCurrentFieldValue(edition, selectedField)),
          new_value: submittedValue,
          note: cleanNote,
        };
        if (selectedField === 'original_year' && submittedYearCalendar) {
          payload.original_year_calendar = submittedYearCalendar;
        }
        if (selectedField === 'cast_total' && submittedCastBreakdown) {
          payload.cast_breakdown = submittedCastBreakdown;
        }
        await submitPendingSubmission(supabase, {
          action_type: 'edit_suggestion',
          edition_id: edition.id,
          field_name: selectedField,
          submitted_by: user?.id || null,
          payload,
        });
        invalidateModerationQueries(queryClient);
        toast.success('پیشنهاد شما برای بررسی ثبت شد. سپاس!');
      }

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        onSubmitted?.();
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Suggest/flag submission error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در ثبت: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedFieldMeta = SUGGESTABLE_FIELDS.find((f) => f.key === selectedField);
  const currentFieldValue = selectedField ? getEditionCurrentFieldValue(edition, selectedField) : '';
  const isCompletingEmptyField = Boolean(selectedField && !currentFieldValue);

  const modalTitle = isFlag
    ? 'گزارش خطا'
    : selectedFieldMeta
      ? isCompletingEmptyField
        ? `تکمیل ${selectedFieldMeta.label}`
        : `اصلاح ${selectedFieldMeta.label}`
      : 'اصلاح اطلاعات اثر';

  const useWideModal =
    selectedField === 'external_references' ||
    selectedField === 'tags' ||
    selectedField === 'cast_total';

  const hasSingleNamedInput =
    selectedField !== 'cast_total' &&
    selectedField !== 'cast_age_groups' &&
    selectedField !== 'tags' &&
    selectedField !== 'external_references';

  return (
    <Modal
      onClose={onClose}
      title={modalTitle}
      subtitle={edition?.title_fa}
      maxWidth={useWideModal ? 'max-w-lg' : 'max-w-md'}
    >
      <div className="p-6 space-y-4">
        {isFlag ? (
          <>
            <div>
              <label htmlFor={`${baseId}-flag-type`} className="block text-sm font-semibold text-ink mb-1.5">
                نوع خطا
              </label>
              <select
                id={`${baseId}-flag-type`}
                value={flagType}
                onChange={(e) => setFlagType(e.target.value)}
                className={MODAL_CONTROL_CLASS}
              >
                {FLAG_TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${baseId}-description`} className="block text-sm font-semibold text-ink mb-1.5">
                توضیحات <span className="text-danger">*</span>
              </label>
              <textarea
                id={`${baseId}-description`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                placeholder="لطفاً خطای مشاهده‌شده را شرح دهید..."
              />
            </div>

            {!edition?.is_verified &&
              (edition?.publication_status === 'staged_unpublished' ||
                edition?.publication_status === 'unproduced') && (
                <p className="text-xs text-ink-muted bg-subtle border border-border rounded-lg p-3 leading-relaxed">
                  {user?.id && user?.email_confirmed_at
                    ? 'در صورت دریافت ۳ گزارش از کاربران دارای ایمیل تأییدشده، این اثر تا بررسی ویراستاران به‌صورت خودکار مخفی می‌شود.'
                    : 'گزارش شما برای بررسی ویراستاران ثبت می‌شود. مخفی‌سازی خودکار ۳-گزارشه تنها برای حساب‌های دارای ایمیل تأییدشده فعال است.'}
                </p>
              )}
          </>
        ) : (
          <>
            {!showFieldPicker && selectedFieldMeta ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-subtle/60 border border-border text-xs">
                <span className="text-ink-muted">
                  فیلد انتخاب‌شده:{' '}
                  <strong className="text-ink font-semibold">{selectedFieldMeta.label}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowFieldPicker(true)}
                  className="text-accent font-semibold hover:underline cursor-pointer shrink-0"
                >
                  تغییر فیلد
                </button>
              </div>
            ) : (
              <div>
                <label htmlFor={`${baseId}-field`} className="block text-sm font-semibold text-ink mb-1.5">
                  کدام بخش نیاز به اصلاح دارد؟ <span className="text-danger">*</span>
                </label>
                <select
                  id={`${baseId}-field`}
                  value={selectedField}
                  onChange={(e) => handleFieldSelectionChange(e.target.value)}
                  className={MODAL_CONTROL_CLASS}
                >
                  <option value="">انتخاب کنید…</option>
                  {SUGGESTABLE_FIELD_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.fields
                        .filter(
                          (f) =>
                            !(
                              edition?.publication_status === 'staged_unpublished' &&
                              f.key === 'cast_age_groups'
                            )
                        )
                        .map((f) => (
                          <option key={f.key} value={f.key}>
                            {f.label}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}

            {selectedField && currentFieldValue && (
              <div className="p-3 bg-subtle rounded-lg border border-border">
                <p className="text-xs text-ink-muted mb-1">مقدار ثبت‌شدهٔ فعلی:</p>
                <p className="text-sm text-ink break-words tabular-nums" dir="auto">
                  <bdi>{currentFieldValue}</bdi>
                </p>
              </div>
            )}

            {selectedField && (
              <>
                <div>
                  {hasSingleNamedInput ? (
                    <label
                      htmlFor={`${baseId}-new-value`}
                      className="block text-sm font-semibold text-ink mb-1.5"
                    >
                      {isCompletingEmptyField
                        ? selectedFieldMeta?.label || 'مقدار جدید'
                        : 'مقدار درست / جایگزین'}{' '}
                      <span className="text-danger">*</span>
                    </label>
                  ) : (
                    <p className="block text-sm font-semibold text-ink mb-1.5">
                      {isCompletingEmptyField
                        ? selectedFieldMeta?.label || 'مقدار جدید'
                        : 'مقدار درست / جایگزین'}{' '}
                      <span className="text-danger">*</span>
                    </p>
                  )}

                  <EditSuggestFieldEditor
                    baseId={baseId}
                    selectedField={selectedField}
                    newValue={newValue}
                    onNewValueChange={setNewValue}
                    castBreakdown={castBreakdown}
                    onCastBreakdownChange={setCastBreakdown}
                    yearCalendar={yearCalendar}
                    onYearCalendarChange={setYearCalendar}
                    selectedAgeGroups={selectedAgeGroups}
                    setSelectedAgeGroups={setSelectedAgeGroups}
                    suggestedTags={suggestedTags}
                    setSuggestedTags={setSuggestedTags}
                    tagDraft={tagDraft}
                    onTagDraftChange={setTagDraft}
                    suggestedRefs={suggestedRefs}
                    setSuggestedRefs={setSuggestedRefs}
                  />
                </div>

                <div>
                  <label htmlFor={`${baseId}-note`} className="block text-sm font-semibold text-ink mb-1.5">
                    یادداشت (اختیاری)
                  </label>
                  <input
                    id={`${baseId}-note`}
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className={MODAL_CONTROL_CLASS}
                    placeholder="منبع یا توضیح کوتاه (مثلاً صفحهٔ شناسنامهٔ کتاب)…"
                  />
                </div>
              </>
            )}
          </>
        )}

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 bg-subtle hover:bg-border/50 text-ink rounded-xl font-medium transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className={`flex-1 min-h-[44px] py-2.5 rounded-xl font-bold text-accent-fg disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed ${
              isFlag ? 'bg-danger hover:opacity-90' : 'bg-accent hover:bg-accent-hover'
            }`}
          >
            {submitting ? 'در حال ثبت...' : isFlag ? 'ثبت گزارش' : 'ثبت برای بررسی'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
