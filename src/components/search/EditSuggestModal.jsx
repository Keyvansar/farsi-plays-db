import React, { useId, useState, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { formatPersianNumber, formatPersianYear, formatWrittenYear, parseFlexibleDigits } from '../../utils/bilingual';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import {
  CAST_AGE_GROUP_OPTIONS,
  FLAG_TYPE_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
} from '../../constants/editionConstants';
import { reportEditionFlag } from '../submit/submitActions';
import { toast } from 'sonner';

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

// Fields that contributors can suggest edits for (must match approve RPC whitelist)
const SUGGESTABLE_FIELDS = [
  { key: 'title_fa', label: 'عنوان' },
  { key: 'original_title', label: 'عنوان به زبان اصلی' },
  { key: 'title_en', label: 'نام انگلیسی / شناخته‌شده' },
  { key: 'playwright_latin', label: 'نام لاتین نویسنده' },
  { key: 'translator_fa', label: 'مترجم' },
  { key: 'alternative_titles', label: 'نام‌های دیگر' },
  { key: 'publication_status', label: 'وضعیت انتشار' },
  { key: 'publisher', label: 'ناشر' },
  { key: 'collection_title', label: 'عنوان مجموعه' },
  { key: 'publication_year_solar', label: 'سال شمسی' },
  { key: 'publication_year_gregorian', label: 'سال میلادی' },
  { key: 'original_year', label: 'سال نگارش' },
  { key: 'isbn', label: 'شابک' },
  { key: 'page_count', label: 'تعداد صفحات' },
  { key: 'cast_men', label: 'بازیگر مرد' },
  { key: 'cast_women', label: 'بازیگر زن' },
  { key: 'cast_nonspecific', label: 'بازیگر نامشخص' },
  { key: 'cast_total', label: 'مجموع بازیگران' },
  { key: 'duration_minutes', label: 'زمان اجرا (دقیقه)' },
  { key: 'cast_age_groups', label: 'رده‌های سنی شخصیت‌ها' },
  { key: 'synopsis', label: 'خلاصه' },
];

function getDefaultYearCalendar(edition) {
  if (edition?.original_year != null && Number(edition.original_year) < 0) return 'bce';
  if (edition?.original_year_calendar === 'solar') return 'solar';
  if (edition?.original_year_calendar === 'gregorian') return 'gregorian';
  return edition?.works?.source_language === 'fa' ? 'solar' : 'gregorian';
}

export default function EditSuggestModal({ edition, user, mode = 'suggest', initialFlagType = 'wrong_info', onClose, onSubmitted }) {
  const queryClient = useQueryClient();
  const baseId = useId();
  const [selectedField, setSelectedField] = useState('');
  const [newValue, setNewValue] = useState('');
  const [yearCalendar, setYearCalendar] = useState(() => getDefaultYearCalendar(edition));
  const [selectedAgeGroups, setSelectedAgeGroups] = useState([]);
  const [note, setNote] = useState('');
  const [flagType, setFlagType] = useState(initialFlagType);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const isFlag = mode === 'flag';

  // Get current value of a field for display
  const getCurrentValue = (fieldKey) => {
    const ed = edition || {};
    const work = ed.works || {};
    switch (fieldKey) {
      case 'title_fa': return ed.title_fa || '';
      case 'original_title': return work.original_title || '';
      case 'title_en': return work.title_en || '';
      case 'playwright_latin': return Array.isArray(work.playwright_latin) ? work.playwright_latin.join('، ') : '';
      case 'translator_fa': return Array.isArray(ed.translator_fa) ? ed.translator_fa.join('، ') : (ed.translator_fa || '');
      case 'alternative_titles': return Array.isArray(work.alternative_titles) ? work.alternative_titles.join('، ') : (work.alternative_titles || '');
      case 'publication_status': return ed.publication_status ? getPublicationStatusLabel(ed.publication_status) : '';
      case 'publisher': return ed.publisher || '';
      case 'collection_title': return ed.collection_title || '';
      case 'publication_year_solar': return ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : '';
      case 'publication_year_gregorian': return ed.publication_year_gregorian ? formatPersianYear(ed.publication_year_gregorian) : '';
      case 'original_year': return ed.original_year != null ? formatWrittenYear(ed.original_year, work.source_language, ed.original_year_calendar) : '';
      case 'isbn': return ed.isbn || '';
      case 'page_count': return ed.page_count ? formatPersianNumber(ed.page_count) : '';
      case 'cast_men': return ed.cast_men != null ? formatPersianNumber(ed.cast_men) : '';
      case 'cast_women': return ed.cast_women != null ? formatPersianNumber(ed.cast_women) : '';
      case 'cast_nonspecific': return ed.cast_nonspecific != null ? formatPersianNumber(ed.cast_nonspecific) : '';
      case 'cast_total': return ed.cast_total != null ? formatPersianNumber(ed.cast_total) : '';
      case 'duration_minutes': return ed.duration_minutes ? formatPersianNumber(ed.duration_minutes) : '';
      case 'cast_age_groups': return Array.isArray(ed.cast_age_groups) ? ed.cast_age_groups.map(getCastAgeGroupLabel).join('، ') : '';
      case 'synopsis': return ed.synopsis || '';
      default: return '';
    }
  };

  const effectiveNewValue =
    selectedField === 'cast_age_groups'
      ? selectedAgeGroups.join(', ')
      : INT_SUGGEST_FIELDS.has(selectedField)
        ? parseFlexibleDigits(newValue.trim()).trim()
        : newValue.trim();

  const canSubmit = isFlag
    ? description.trim().length >= 3
    : selectedField && (selectedField === 'cast_age_groups' ? selectedAgeGroups.length > 0 : effectiveNewValue.length > 0);

  // ===== SUBMIT =====
  const handleSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }

    let submittedValue = effectiveNewValue;
    let submittedYearCalendar = null;

    if (!isFlag && INT_SUGGEST_FIELDS.has(selectedField)) {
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
        const fieldDef = SUGGESTABLE_FIELDS.find(f => f.key === selectedField);
        const payload = {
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
      toast.error(`خطا در ثبت: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={isFlag ? 'گزارش خطا' : 'پیشنهاد ویرایش'}
      subtitle={edition?.title_fa}
      maxWidth="max-w-md"
    >
      <div className="p-6 space-y-4">
        {isFlag ? (
          /* ===== FLAG MODE ===== */
          <>
            <div>
              <label htmlFor={`${baseId}-flag-type`} className="block text-sm font-semibold text-ink mb-1.5">نوع خطا</label>
              <select
                id={`${baseId}-flag-type`}
                value={flagType}
                onChange={(e) => setFlagType(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
              >
                {FLAG_TYPE_OPTIONS.map(t => (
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

            {!edition?.is_verified && edition?.publication_status === 'staged_unpublished' && (
              <p className="text-xs text-ink-muted bg-subtle border border-border rounded-lg p-3 leading-relaxed">
                {user?.id && user?.email_confirmed_at
                  ? 'در صورت دریافت ۳ گزارش از کاربران دارای ایمیل تأییدشده، این اثر تا بررسی ویراستاران به‌صورت خودکار مخفی می‌شود.'
                  : 'گزارش شما برای بررسی ویراستاران ثبت می‌شود. مخفی‌سازی خودکار ۳-گزارشه تنها برای حساب‌های دارای ایمیل تأییدشده فعال است.'}
              </p>
            )}
          </>
        ) : (
          /* ===== SUGGEST MODE ===== */
          <>
            <div>
              <label htmlFor={`${baseId}-field`} className="block text-sm font-semibold text-ink mb-1.5">
                فیلد مورد نظر <span className="text-danger">*</span>
              </label>
              <select
                id={`${baseId}-field`}
                value={selectedField}
                onChange={(e) => {
                  setSelectedField(e.target.value);
                  setNewValue('');
                  setYearCalendar(getDefaultYearCalendar(edition));
                  setSelectedAgeGroups([]);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink transition-colors"
              >
                <option value="">انتخاب کنید...</option>
                {SUGGESTABLE_FIELDS.map(f => (
                  <option key={f.key} value={f.key}>{f.label}</option>
                ))}
              </select>
            </div>

            {selectedField && (
              <div className="p-3 bg-subtle rounded-lg border border-border">
                <p className="text-xs text-ink-muted mb-1">مقدار فعلی:</p>
                <p className="text-sm text-ink break-words tabular-nums" dir="auto">
                  <bdi>{getCurrentValue(selectedField) || '(خالی)'}</bdi>
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor={selectedField !== 'cast_age_groups' ? `${baseId}-new-value` : undefined}
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                مقدار پیشنهادی <span className="text-danger">*</span>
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
              ) : selectedField === 'original_year' ? (
                <div className="space-y-3">
                  <div>
                    <label htmlFor={`${baseId}-year-calendar`} className="block text-xs font-medium text-ink-muted mb-1">
                      تقویم سال نگارش
                    </label>
                    <select
                      id={`${baseId}-year-calendar`}
                      value={yearCalendar}
                      onChange={(e) => setYearCalendar(e.target.value)}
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
                placeholder="توضیح یا منبع برای این پیشنهاد..."
              />
            </div>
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
            {submitting ? 'در حال ثبت...' : (isFlag ? 'ثبت گزارش' : 'ثبت پیشنهاد')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
