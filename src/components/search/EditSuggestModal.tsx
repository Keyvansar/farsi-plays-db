import React, { useId, useState, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { formatPersianNumber, formatPersianYear, formatWrittenYear, parseFlexibleDigits } from '../../utils/bilingual';
import { isValidHttpUrl, normalizeFarsi } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  CAST_AGE_GROUP_OPTIONS,
  FLAG_TYPE_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
  SOURCE_LANGUAGE_OPTIONS,
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import { reportEditionFlag } from '../submit/submitActions';
import { toast } from 'sonner';
import type { Edition, ExternalReferenceInput } from '../../types';

const REF_TYPE_OPTIONS = [
  { value: 'ebook', label: 'کتاب الکترونیک' },
  { value: 'article', label: 'مقاله' },
  { value: 'review', label: 'نقد و بررسی' },
  { value: 'video', label: 'ویدیو' },
  { value: 'other', label: 'سایر' },
] as const;

const INT_SUGGEST_FIELDS = new Set([
  'publication_year_solar',
  'publication_year_gregorian',
  'original_year',
  'page_count',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
]);

const SUGGESTABLE_FIELD_GROUPS = [
  {
    label: 'شناسنامهٔ اثر',
    fields: [
      { key: 'title_fa', label: 'عنوان' },
      { key: 'playwright_fa', label: 'نویسنده' },
      { key: 'playwright_latin', label: 'نام لاتین نویسنده' },
      { key: 'source_language', label: 'زبان اصلی' },
      { key: 'original_title', label: 'عنوان به زبان اصلی' },
      { key: 'title_en', label: 'نام انگلیسی / شناخته‌شده' },
      { key: 'alternative_titles', label: 'نام‌های دیگر' },
      { key: 'original_year', label: 'سال نگارش' },
    ],
  },
  {
    label: 'نشر و ترجمه',
    fields: [
      { key: 'publication_status', label: 'وضعیت انتشار' },
      { key: 'publisher', label: 'ناشر' },
      { key: 'collection_title', label: 'عنوان مجموعه' },
      { key: 'translator_fa', label: 'مترجم' },
      { key: 'translator_latin', label: 'نام لاتین مترجم' },
      { key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' },
      { key: 'publication_year_gregorian', label: 'سال چاپ اول (میلادی)' },
      { key: 'page_count', label: 'تعداد صفحات' },
      { key: 'isbn', label: 'شابک' },
    ],
  },
  {
    label: 'بازیگران و اجرا',
    fields: [
      { key: 'cast_total', label: 'تعداد بازیگران' },
      { key: 'cast_men', label: 'بازیگر مرد' },
      { key: 'cast_women', label: 'بازیگر زن' },
      { key: 'cast_nonspecific', label: 'بازیگر نامشخص' },
      { key: 'duration_minutes', label: 'مدت زمان اجرا (دقیقه)' },
      { key: 'cast_age_groups', label: 'رده‌های سنی شخصیت‌ها' },
    ],
  },
  {
    label: 'توضیحات و منابع',
    fields: [
      { key: 'synopsis', label: 'خلاصهٔ داستان' },
      { key: 'tags', label: 'برچسب‌ها' },
      { key: 'external_references', label: 'منبع یا لینک خارجی' },
    ],
  },
] as const;

const SUGGESTABLE_FIELDS = SUGGESTABLE_FIELD_GROUPS.flatMap((g) => [...g.fields]);

type YearCalendarSelection = 'solar' | 'gregorian' | 'bce';

function getDefaultYearCalendar(edition: Edition | null | undefined): YearCalendarSelection {
  if (edition?.original_year != null && Number(edition.original_year) < 0) return 'bce';
  if (edition?.original_year_calendar === 'solar') return 'solar';
  if (edition?.original_year_calendar === 'gregorian') return 'gregorian';
  return edition?.works?.source_language === 'fa' ? 'solar' : 'gregorian';
}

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
  const [suggestedRefs, setSuggestedRefs] = useState<Array<{ url: string; ref_type: string; title: string }>>(() =>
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

  const getCurrentValue = (fieldKey: string): string => {
    const ed = edition;
    const work = ed?.works;
    switch (fieldKey) {
      case 'title_fa':
        return ed.title_fa || '';
      case 'playwright_fa':
        return Array.isArray(work?.playwright_fa) ? work.playwright_fa.join('، ') : '';
      case 'original_title':
        return work?.original_title || '';
      case 'title_en':
        return work?.title_en || '';
      case 'playwright_latin':
        return Array.isArray(work?.playwright_latin) ? work.playwright_latin.join(', ') : '';
      case 'source_language':
        return work?.source_language ? getSourceLanguageLabel(work.source_language) : '';
      case 'translator_fa':
        return Array.isArray(ed.translator_fa) ? ed.translator_fa.join('، ') : '';
      case 'translator_latin':
        return Array.isArray(ed.translator_latin) ? ed.translator_latin.join(', ') : '';
      case 'alternative_titles':
        return Array.isArray(work?.alternative_titles) ? work.alternative_titles.join('، ') : '';
      case 'publication_status':
        return ed.publication_status ? getPublicationStatusLabel(ed.publication_status) : '';
      case 'publisher':
        return ed.publisher || '';
      case 'collection_title':
        return ed.collection_title || '';
      case 'publication_year_solar':
        return ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : '';
      case 'publication_year_gregorian':
        return ed.publication_year_gregorian ? formatPersianYear(ed.publication_year_gregorian) : '';
      case 'original_year':
        return ed.original_year != null
          ? formatWrittenYear(ed.original_year, work?.source_language, ed.original_year_calendar)
          : '';
      case 'isbn':
        return ed.isbn || '';
      case 'page_count':
        return ed.page_count ? formatPersianNumber(ed.page_count) : '';
      case 'cast_men':
        return ed.cast_men != null ? formatPersianNumber(ed.cast_men) : '';
      case 'cast_women':
        return ed.cast_women != null ? formatPersianNumber(ed.cast_women) : '';
      case 'cast_nonspecific':
        return ed.cast_nonspecific != null ? formatPersianNumber(ed.cast_nonspecific) : '';
      case 'cast_total':
        return ed.cast_total != null ? formatPersianNumber(ed.cast_total) : '';
      case 'duration_minutes':
        return ed.duration_minutes ? formatPersianNumber(ed.duration_minutes) : '';
      case 'cast_age_groups':
        return Array.isArray(ed.cast_age_groups)
          ? ed.cast_age_groups.map(getCastAgeGroupLabel).join('، ')
          : '';
      case 'tags':
        return Array.isArray(ed.edition_tags)
          ? ed.edition_tags
              .map((et) => et.taxonomy?.label_fa)
              .filter(Boolean)
              .join('، ')
          : '';
      case 'external_references':
        return Array.isArray(ed.external_references)
          ? ed.external_references
              .map((r) => (r.title ? `${r.title} (${r.url})` : r.url))
              .join('، ')
          : '';
      case 'synopsis':
        return ed.synopsis || '';
      default:
        return '';
    }
  };

  const validFilledRefs = suggestedRefs.filter((r) => r.url.trim().length > 0);

  const effectiveNewValue =
    selectedField === 'cast_age_groups'
      ? selectedAgeGroups.join(', ')
      : INT_SUGGEST_FIELDS.has(selectedField)
        ? parseFlexibleDigits(newValue.trim()).trim()
        : newValue.trim();

  const canSubmit = isFlag
    ? description.trim().length >= 3
    : Boolean(selectedField) &&
      (selectedField === 'cast_age_groups'
        ? selectedAgeGroups.length > 0
        : selectedField === 'tags'
          ? suggestedTags.length > 0
          : selectedField === 'external_references'
            ? validFilledRefs.length > 0
            : effectiveNewValue.length > 0);

  const handleSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }

    let submittedValue: string | string[] | ExternalReferenceInput[] = effectiveNewValue;
    let submittedYearCalendar: 'solar' | 'gregorian' | null = null;

    if (!isFlag && selectedField === 'tags') {
      const cleanTags = Array.from(new Set(suggestedTags.map((t) => normalizeFarsi(t)).filter(Boolean)));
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
        title: normalizeFarsi(r.title) || undefined,
      }));
    } else if (!isFlag && INT_SUGGEST_FIELDS.has(selectedField)) {
      const pattern = selectedField === 'original_year' ? /^-?\d+$/ : /^\d+$/;
      const parsed = parseInt(effectiveNewValue, 10);
      if (!pattern.test(effectiveNewValue) || Number.isNaN(parsed)) {
        toast.error('لطفاً یک عدد صحیح معتبر وارد کنید.');
        return;
      }

      if (selectedField === 'original_year') {
        const normalizedYear = yearCalendar === 'bce' ? -Math.abs(parsed) : parsed;
        if (normalizedYear === 0 || normalizedYear < -1000 || normalizedYear > 2200) {
          toast.error('لطفاً یک سال نگارش معتبر وارد کنید.');
          return;
        }
        submittedValue = String(normalizedYear);
        submittedYearCalendar = normalizedYear < 0 || yearCalendar === 'bce' ? 'gregorian' : yearCalendar;
      }
    }

    setSubmitting(true);

    try {
      if (isFlag) {
        const isVerifiedAccount = Boolean(user?.id && user?.email_confirmed_at);
        if (isVerifiedAccount) {
          const result = await reportEditionFlag(edition.id, flagType, description.trim());
          invalidateModerationQueries(queryClient);
          invalidateCatalogQueries(queryClient);
          if (result.auto_hidden) {
            toast.success(
              'گزارش ثبت شد. به دلیل دریافت ۳ گزارش، این اثر تا بررسی ویراستاران به‌صورت خودکار مخفی شد.'
            );
          } else if (result.already_flagged) {
            toast.success('گزارش قبلی شما برای این اثر به‌روزرسانی شد.');
          } else {
            toast.success('گزارش شما ثبت شد و در کارتابل ویراستاران قرار گرفت.');
          }
        } else {
          const { error } = await supabase.from('pending_submissions').insert({
            action_type: 'flag',
            edition_id: edition.id,
            field_name: 'flag',
            submitted_by: user?.id || null,
            payload: {
              title_fa: edition.title_fa,
              flag_type: flagType,
              description: description.trim(),
            },
          });
          if (error) throw error;
          invalidateModerationQueries(queryClient);
          toast.success('گزارش شما برای بررسی ثبت شد. سپاس!');
        }
      } else {
        const fieldDef = SUGGESTABLE_FIELDS.find((f) => f.key === selectedField);
        const payload: Record<string, unknown> = {
          title_fa: edition.title_fa,
          field_label: fieldDef?.label || selectedField,
          current_value: String(getCurrentValue(selectedField)),
          new_value: submittedValue,
          note: note.trim() || null,
        };
        if (selectedField === 'original_year' && submittedYearCalendar) {
          payload.original_year_calendar = submittedYearCalendar;
        }
        const { error } = await supabase.from('pending_submissions').insert({
          action_type: 'edit_suggestion',
          edition_id: edition.id,
          field_name: selectedField,
          submitted_by: user?.id || null,
          payload,
        });
        if (error) throw error;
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
  const currentFieldValue = selectedField ? getCurrentValue(selectedField) : '';
  const isCompletingEmptyField = Boolean(selectedField && !currentFieldValue);

  const modalTitle = isFlag
    ? 'گزارش خطا'
    : selectedFieldMeta
      ? isCompletingEmptyField
        ? `تکمیل ${selectedFieldMeta.label}`
        : `اصلاح ${selectedFieldMeta.label}`
      : 'اصلاح اطلاعات اثر';

  return (
    <Modal
      onClose={onClose}
      title={modalTitle}
      subtitle={edition?.title_fa}
      maxWidth={selectedField === 'external_references' ? 'max-w-lg' : 'max-w-md'}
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
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
              >
                {FLAG_TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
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
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                placeholder="لطفاً خطای مشاهده شده را شرح دهید..."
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
                  فیلد انتخاب‌شده: <strong className="text-ink font-semibold">{selectedFieldMeta.label}</strong>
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
                  onChange={(e) => {
                    const nextField = e.target.value;
                    setSelectedField(nextField);
                    setNewValue('');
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
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
                >
                  <option value="">انتخاب کنید…</option>
                  {SUGGESTABLE_FIELD_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.fields
                        .filter(
                          (f) => !(edition?.publication_status === 'staged_unpublished' && f.key === 'cast_age_groups')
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
                  <label
                    htmlFor={
                      selectedField !== 'cast_age_groups' &&
                      selectedField !== 'tags' &&
                      selectedField !== 'external_references'
                        ? `${baseId}-new-value`
                        : undefined
                    }
                    className="block text-sm font-semibold text-ink mb-1.5"
                  >
                    {isCompletingEmptyField ? selectedFieldMeta?.label || 'مقدار جدید' : 'مقدار درست / جایگزین'}{' '}
                    <span className="text-danger">*</span>
                  </label>
              {selectedField === 'synopsis' ? (
                <textarea
                  id={`${baseId}-new-value`}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  rows={4}
                  className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                  placeholder="مقدار جدید را وارد کنید..."
                />
              ) : selectedField === 'source_language' ? (
                <select
                  id={`${baseId}-new-value`}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
                >
                  <option value="">انتخاب زبان اصلی...</option>
                  {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : selectedField === 'publication_status' ? (
                <select
                  id={`${baseId}-new-value`}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
                >
                  <option value="">انتخاب وضعیت انتشار...</option>
                  {PUBLICATION_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : selectedField === 'cast_age_groups' ? (
                <div className="flex flex-wrap gap-2">
                  {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                    const checked = selectedAgeGroups.includes(opt.value);
                    return (
                      <label
                        key={opt.value}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          checked
                            ? 'bg-accent-soft text-accent border-accent'
                            : 'bg-surface text-ink border-border-strong hover:border-accent/50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedAgeGroups((prev) =>
                              e.target.checked
                                ? [...prev, opt.value]
                                : prev.filter((v) => v !== opt.value)
                            );
                          }}
                          className="w-3.5 h-3.5 rounded accent-accent"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              ) : selectedField === 'tags' ? (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      id={`${baseId}-tag-draft`}
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = normalizeFarsi(tagDraft);
                          if (clean && !suggestedTags.includes(clean)) {
                            setSuggestedTags((prev) => [...prev, clean]);
                          }
                          setTagDraft('');
                        }
                      }}
                      placeholder="نام برچسب را وارد و Enter بزنید..."
                      className="flex-1 min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = normalizeFarsi(tagDraft);
                        if (clean && !suggestedTags.includes(clean)) {
                          setSuggestedTags((prev) => [...prev, clean]);
                        }
                        setTagDraft('');
                      }}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border text-xs font-semibold text-ink hover:text-accent cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>افزودن</span>
                    </button>
                  </div>
                  {suggestedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-subtle border border-border text-xs text-ink"
                        >
                          <bdi>{tag}</bdi>
                          <button
                            type="button"
                            onClick={() => setSuggestedTags((prev) => prev.filter((t) => t !== tag))}
                            aria-label={`حذف برچسب ${tag}`}
                            className="text-ink-muted hover:text-danger cursor-pointer"
                          >
                            <X className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : selectedField === 'external_references' ? (
                <div className="space-y-3">
                  {suggestedRefs.map((ref, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-subtle/50 border border-border space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          dir="ltr"
                          value={ref.url}
                          onChange={(e) => {
                            const next = [...suggestedRefs];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setSuggestedRefs(next);
                          }}
                          placeholder="https://..."
                          className="flex-1 min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg bg-surface text-ink text-xs"
                        />
                        {suggestedRefs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setSuggestedRefs((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="حذف لینک"
                            className="p-2 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={ref.ref_type}
                          onChange={(e) => {
                            const next = [...suggestedRefs];
                            next[idx] = { ...next[idx], ref_type: e.target.value };
                            setSuggestedRefs(next);
                          }}
                          className="min-h-[36px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs"
                        >
                          {REF_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={ref.title}
                          onChange={(e) => {
                            const next = [...suggestedRefs];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setSuggestedRefs(next);
                          }}
                          placeholder="عنوان لینک (اختیاری)"
                          className="min-h-[36px] px-2.5 py-1 border border-border-strong rounded-lg bg-surface text-ink text-xs"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSuggestedRefs((prev) => [...prev, { url: '', ref_type: 'other', title: '' }])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>افزودن لینک دیگر</span>
                  </button>
                </div>
              ) : selectedField === 'original_year' ? (
                <div className="space-y-3">
                  <div>
                    <label htmlFor={`${baseId}-year-calendar`} className="block text-xs font-medium text-ink-muted mb-1">
                      تقویم سال نگارش
                    </label>
                    <select
                      id={`${baseId}-year-calendar`}
                      value={yearCalendar}
                      onChange={(e) => setYearCalendar(e.target.value as YearCalendarSelection)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
                    >
                      <option value="solar">خورشیدی (ه‍.ش)</option>
                      <option value="gregorian">میلادی</option>
                      <option value="bce">پیش از میلاد</option>
                    </select>
                  </div>
                  <input
                    id={`${baseId}-new-value`}
                    type="text"
                    inputMode="numeric"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors tabular-nums"
                    placeholder={
                      yearCalendar === 'solar'
                        ? 'مثلاً ۱۳۴۲'
                        : yearCalendar === 'bce'
                          ? 'مثلاً ۴۴۱ (بدون علامت منفی)'
                          : 'مثلاً ۱۹۵۲'
                    }
                  />
                </div>
              ) : (
                <input
                  id={`${baseId}-new-value`}
                  type="text"
                  dir={selectedField === 'translator_latin' || selectedField === 'playwright_latin' || selectedField === 'title_en' ? 'ltr' : undefined}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                  placeholder="مقدار جدید را وارد کنید..."
                />
              )}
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                    placeholder="منبع یا توضیح کوتاه (مثلاً صفحهٔ شناسنامهٔ کتاب)…"
                  />
                </div>
              </>
            )}
          </>
        )}

        {/* Actions */}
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
