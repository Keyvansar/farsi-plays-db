import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from './Modal';
import { supabase } from '../../lib/supabase';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  FEEDBACK_CATEGORY_LABELS_FA,
  FEEDBACK_CONTACT_MAX,
  FEEDBACK_DESC_MAX,
  FEEDBACK_DESC_MIN,
  FEEDBACK_TITLE_MAX,
  FEEDBACK_TITLE_MIN,
  sanitizeFeedbackPagePath,
  submitSiteFeedback,
  type SiteFeedbackCategory,
} from '../../utils/feedbackIntake';

export interface FeedbackModalProps {
  user: SupabaseUser | null;
  currentPath: string;
  onClose: () => void;
  defaultCategory?: SiteFeedbackCategory;
}

interface CategoryOption {
  id: SiteFeedbackCategory;
  shortHint: string;
  titlePlaceholder: string;
  descPlaceholder: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>;
}

const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    id: 'feature_request',
    shortHint: 'ابزار، فیلتر یا امکان تازه‌ای که کارتان را آسان‌تر می‌کند',
    titlePlaceholder: 'مثلاً: فیلتر نمایشنامه‌ها بر اساس مدت‌زمان اجرا',
    descPlaceholder:
      'توضیح دهید چه مشکلی را حل می‌کند یا چگونه می‌خواهید از این قابلیت در پژوهش و کار خود استفاده کنید…',
    icon: Lightbulb,
  },
  {
    id: 'bug_report',
    shortHint: 'ایراد فنی، مشکل نمایش یا خطایی که هنگام استفاده دیده‌اید',
    titlePlaceholder: 'مثلاً: عدم نمایش نتایج هنگام انتخاب دو فیلتر هم‌زمان',
    descPlaceholder:
      'بگویید چه کاری انجام دادید، چه انتظاری داشتید و چه اتفاقی افتاد (در صورت نیاز نام مرورگر یا دستگاه را هم بنویسید)…',
    icon: Bug,
  },
  {
    id: 'general_idea',
    shortHint: 'پیشنهاد برای محتوا، تجربهٔ کاربری یا بهبود کلی پایگاه',
    titlePlaceholder: 'مثلاً: پیشنهادی برای سازمان‌دهی فهرست‌های موضوعی',
    descPlaceholder: 'ایده، دیدگاه یا پیشنهاد خود را برای بهبود پایگاه با ما در میان بگذارید…',
    icon: MessageSquarePlus,
  },
];

export default function FeedbackModal({
  user,
  currentPath,
  onClose,
  defaultCategory = 'feature_request',
}: FeedbackModalProps) {
  const formId = useId();
  const titleInputId = useId();
  const descInputId = useId();
  const contactInputId = useId();
  const pageToggleId = useId();

  const safeRoute = sanitizeFeedbackPagePath(currentPath);

  const [category, setCategory] = useState<SiteFeedbackCategory>(defaultCategory);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [includePagePath, setIncludePagePath] = useState<boolean>(Boolean(safeRoute));
  const [guestContact, setGuestContact] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const activeCategory =
    CATEGORY_OPTIONS.find((item) => item.id === category) || CATEGORY_OPTIONS[0];
  const trimmedTitleLen = title.trim().length;
  const trimmedDescLen = description.trim().length;

  const handleReset = () => {
    setTitle('');
    setDescription('');
    setErrorMessage(null);
    setSubmitted(false);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedContact = guestContact.trim();

    if (trimmedTitle.length < FEEDBACK_TITLE_MIN) {
      setErrorMessage(
        `عنوان کوتاه باید دست‌کم ${formatPersianNumber(FEEDBACK_TITLE_MIN)} نویسه باشد.`,
      );
      return;
    }
    if (trimmedTitle.length > FEEDBACK_TITLE_MAX) {
      setErrorMessage(
        `عنوان کوتاه نباید بیش از ${formatPersianNumber(FEEDBACK_TITLE_MAX)} نویسه باشد.`,
      );
      return;
    }
    if (trimmedDesc.length < FEEDBACK_DESC_MIN) {
      setErrorMessage(
        `توضیحات باید دست‌کم ${formatPersianNumber(FEEDBACK_DESC_MIN)} نویسه باشد.`,
      );
      return;
    }
    if (trimmedDesc.length > FEEDBACK_DESC_MAX) {
      setErrorMessage(
        `توضیحات نباید بیش از ${formatPersianNumber(FEEDBACK_DESC_MAX)} نویسه باشد.`,
      );
      return;
    }
    if (!user && trimmedContact.length > FEEDBACK_CONTACT_MAX) {
      setErrorMessage(
        `نشانی تماس نباید بیش از ${formatPersianNumber(FEEDBACK_CONTACT_MAX)} نویسه باشد.`,
      );
      return;
    }

    if (!supabase) {
      setErrorMessage('اتصال به سرور برقرار نیست. لطفاً لحظاتی دیگر دوباره تلاش کنید.');
      return;
    }

    setSubmitting(true);
    try {
      await submitSiteFeedback(supabase, {
        category,
        title: trimmedTitle,
        description: trimmedDesc,
        pagePath: includePagePath ? safeRoute : null,
        guestContact: !user ? trimmedContact || null : null,
        honeypot: !user ? honeypot : '',
        userId: user?.id ?? null,
      });
      setSubmitted(true);
      toast.success('بازخورد شما با موفقیت ثبت شد. سپاس از همراهی شما.');
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message.trim()
          : 'ثبت بازخورد انجام نشد. لطفاً لحظاتی دیگر دوباره تلاش کنید.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const modalFooter = submitted ? (
    <div dir="rtl" className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={handleReset}
        className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink text-sm font-semibold hover:border-accent hover:text-accent transition-colors cursor-pointer"
      >
        ارسال مورد دیگر
      </button>
      <button
        type="button"
        onClick={onClose}
        className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors cursor-pointer"
      >
        بستن
      </button>
    </div>
  ) : (
    <div dir="rtl" className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={onClose}
        disabled={submitting}
        className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:border-border-strong text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
      >
        انصراف
      </button>
      <button
        type="submit"
        form={formId}
        disabled={submitting}
        className="min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} aria-hidden="true" />
            <span>در حال ارسال…</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4 icon-mirror" strokeWidth={1.85} aria-hidden="true" />
            <span>ارسال بازخورد</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <Modal
      onClose={onClose}
      title="پیشنهاد قابلیت و بازخورد"
      subtitle="پیشنهادها، گزارش خطاها و ایده‌های شما مستقیم در پنل مدیریت بررسی می‌شوند."
      maxWidth="max-w-lg"
      footer={modalFooter}
    >
      {submitted ? (
        <div className="p-6 sm:p-8 text-center space-y-4" dir="rtl">
          <div className="w-12 h-12 rounded-xl bg-success-soft text-success border border-success/25 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" strokeWidth={1.85} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-ink">پیام شما دریافت شد</h3>
            <p className="text-sm text-ink-muted leading-relaxed max-w-md mx-auto">
              {user
                ? 'بازخورد شما ثبت شد و به اطلاع مدیران رسید. هر زمان وضعیت آن تغییر کند یا پاسخی ثبت شود، در بخش اعلان‌های حسابتان آگاه خواهید شد.'
                : 'بازخورد شما ثبت شد و در صف بررسی مدیران قرار گرفت. از وقتی که برای بهبود پایگاه گذاشتید سپاسگزاریم.'}
            </p>
          </div>
        </div>
      ) : (
        <form
          id={formId}
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-5"
          dir="rtl"
          noValidate
        >
          {/* Category selector */}
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-ink">نوع پیام</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CATEGORY_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = category === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={submitting}
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(option.id);
                      setErrorMessage(null);
                    }}
                    className={`min-h-[48px] sm:min-h-[44px] px-3.5 py-3 rounded-xl border text-start flex items-center sm:flex-col sm:items-start gap-2.5 sm:gap-2 transition-colors duration-150 cursor-pointer disabled:opacity-60 ${
                      active
                        ? 'border-accent bg-accent-soft/65 dark:bg-accent-soft/50 text-accent shadow-xs'
                        : 'border-border bg-surface dark:bg-elevated/70 hover:border-border-strong hover:bg-subtle/60 text-ink'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-accent' : 'text-ink-muted'}`}
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold leading-snug">
                      {FEEDBACK_CATEGORY_LABELS_FA[option.id]}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">{activeCategory.shortHint}</p>
          </fieldset>

          {/* Title */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={titleInputId} className="text-xs font-semibold text-ink">
                عنوان کوتاه <span className="text-danger">*</span>
              </label>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {formatPersianNumber(trimmedTitleLen)} از {formatPersianNumber(FEEDBACK_TITLE_MAX)}
              </span>
            </div>
            <input
              id={titleInputId}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={FEEDBACK_TITLE_MAX}
              disabled={submitting}
              required
              placeholder={activeCategory.titlePlaceholder}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-border bg-surface dark:bg-elevated/60 text-sm text-ink placeholder:text-ink-muted/80 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-[border-color,box-shadow] duration-150 disabled:opacity-60"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={descInputId} className="text-xs font-semibold text-ink">
                توضیحات <span className="text-danger">*</span>
              </label>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {formatPersianNumber(trimmedDescLen)} از {formatPersianNumber(FEEDBACK_DESC_MAX)}
              </span>
            </div>
            <textarea
              id={descInputId}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={FEEDBACK_DESC_MAX}
              disabled={submitting}
              required
              placeholder={activeCategory.descPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface dark:bg-elevated/60 text-sm text-ink leading-relaxed placeholder:text-ink-muted/80 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-[border-color,box-shadow] duration-150 resize-y min-h-[112px] disabled:opacity-60"
            />
          </div>

          {/* Optional current route attachment */}
          {safeRoute && (
            <label
              htmlFor={pageToggleId}
              className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-subtle/50 dark:bg-canvas/55 px-3.5 py-3 cursor-pointer select-none"
            >
              <input
                id={pageToggleId}
                type="checkbox"
                checked={includePagePath}
                onChange={(e) => setIncludePagePath(e.target.checked)}
                disabled={submitting}
                className="mt-0.5 w-4 h-4 accent-accent rounded cursor-pointer shrink-0"
              />
              <span className="text-xs text-ink-muted leading-relaxed min-w-0">
                <span className="text-ink font-medium">ثبت آدرس صفحهٔ فعلی</span> برای کمک به
                بررسی:{' '}
                {safeRoute === '/' ? (
                  <span className="text-ink font-medium">صفحهٔ نخست (/)</span>
                ) : (
                  <code
                    dir="ltr"
                    className="inline-block max-w-full truncate align-bottom font-mono text-[11px] text-ink px-1.5 py-0.5 rounded bg-surface dark:bg-elevated border border-border/70"
                  >
                    <bdi>{safeRoute}</bdi>
                  </code>
                )}
              </span>
            </label>
          )}

          {/* Guest contact & honeypot vs signed-in notification note */}
          {!user ? (
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <label htmlFor={contactInputId} className="text-xs font-semibold text-ink">
                  ایمیل یا راه تماس برای پیگیری{' '}
                  <span className="text-ink-muted font-normal">(اختیاری)</span>
                </label>
                <input
                  id={contactInputId}
                  type="text"
                  dir="auto"
                  value={guestContact}
                  onChange={(e) => setGuestContact(e.target.value)}
                  maxLength={FEEDBACK_CONTACT_MAX}
                  disabled={submitting}
                  placeholder="name@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-border bg-surface dark:bg-elevated/60 text-sm text-ink placeholder:text-ink-muted/80 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-[border-color,box-shadow] duration-150 disabled:opacity-60"
                />
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  فقط برای مدیران قابل مشاهده است. برای دریافت خودکار اعلانِ وضعیت بررسی، می‌توانید{' '}
                  <Link
                    to="/login"
                    onClick={onClose}
                    className="text-accent hover:underline font-medium"
                  >
                    وارد حساب کاربری شوید
                  </Link>
                  .
                </p>
              </div>

              {/* Hidden honeypot input for automated spam bots */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="feedback-website-field">Website</label>
                <input
                  id="feedback-website-field"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted leading-relaxed">
              پس از بررسی مدیران، نتیجه و پاسخ احتمالی در بخش «اعلان‌ها» برای شما ارسال خواهد شد.
            </p>
          )}

          {/* Error alert */}
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-danger/35 bg-danger-soft/60 px-3.5 py-2.5 text-xs text-danger flex items-start gap-2 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.85} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}
