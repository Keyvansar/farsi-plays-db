import { Link } from 'react-router-dom';
import { useFormContext } from 'react-hook-form';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  ScrollText,
  Theater,
} from 'lucide-react';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import FieldError from '../ui/FieldError';

const SUBMIT_INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

interface DuplicateMatchItem {
  id: string;
  title_fa: string;
  works?: { playwright_fa?: string[] | null } | null;
}

interface PlaySubmitDraftBannerProps {
  onClearDraft: () => void;
}

export function PlaySubmitDraftBanner({ onClearDraft }: PlaySubmitDraftBannerProps) {
  return (
    <div className="p-3 rounded-xl border border-accent/25 dark:border-accent/45 bg-accent-soft/50 text-xs text-ink flex items-center justify-between gap-3 flex-wrap">
      <span>پیش‌نویس ذخیره‌شدهٔ قبلی شما بازیابی شد.</span>
      <button
        type="button"
        onClick={onClearDraft}
        className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 text-accent font-semibold hover:underline cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span>پاک کردن پیش‌نویس</span>
      </button>
    </div>
  );
}

interface PlaySubmitModeBannerProps {
  variant: 'staged' | 'unproduced';
  canModerate: boolean;
  canPublishDirect: boolean;
  hasUser: boolean;
}

export function PlaySubmitModeBanner({
  variant,
  canModerate,
  canPublishDirect,
  hasUser,
}: PlaySubmitModeBannerProps) {
  if (canModerate) {
    return (
      <div className="p-3.5 rounded-xl border border-success/30 dark:border-success/45 bg-success-soft text-success text-xs sm:text-sm flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
        <span>
          {variant === 'unproduced'
            ? 'به‌عنوان ویراستار، این نمایشنامهٔ اجرانشده بلافاصله به‌صورت تأییدشده منتشر خواهد شد.'
            : 'به‌عنوان ویراستار، این نمایشنامهٔ اجراشده بلافاصله به‌صورت تأییدشده منتشر خواهد شد.'}
        </span>
      </div>
    );
  }

  if (canPublishDirect) {
    return (
      <div className="p-3.5 rounded-xl border border-accent/25 dark:border-accent/45 bg-accent-soft text-ink text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
        {variant === 'unproduced' ? (
          <ScrollText className="w-4 h-4 shrink-0 mt-0.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Theater className="w-4 h-4 shrink-0 mt-0.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>
          {variant === 'unproduced' ? (
            <>
              حساب مشارکت‌کنندهٔ شما تأیید شده است. متن اجرانشده بلافاصله با برچسب{' '}
              <strong className="text-warning">«تأییدنشده»</strong> در ویترین کاتالوگ نمایش داده می‌شود و کارگردان‌ها می‌توانند از طریق سامانهٔ پیام امن با شما تماس بگیرند.
            </>
          ) : (
            <>
              حساب مشارکت‌کنندهٔ شما تأیید شده است. این نمایشنامه بلافاصله با برچسب{' '}
              <strong className="text-warning">«تأییدنشده»</strong> در تب «اجراها» و فهرست نمایشنامه‌ها نمایش داده می‌شود تا پس از بررسی ویراستاران تأیید نهایی شود.
            </>
          )}
        </span>
      </div>
    );
  }

  return (
    <div className="p-3.5 rounded-xl border border-warning/30 dark:border-warning/45 bg-warning-soft text-ink text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-warning" strokeWidth={1.75} aria-hidden="true" />
      <span>
        {hasUser ? (
          <>ایمیل حساب شما هنوز تأیید نشده است؛ ثبت شما به صف بررسی ویراستاران ارسال خواهد شد.</>
        ) : (
          <>
            {variant === 'unproduced'
              ? 'به‌عنوان مهمان ثبت می‌کنید (نیاز به بررسی ویراستاران). برای انتشار فوری در ویترین نمایشنامه‌نویسان، پیوست نمونهٔ PDF و دریافت درخواست مطالعهٔ متن، '
              : 'به‌عنوان مهمان ثبت می‌کنید (نیاز به بررسی ویراستاران). برای انتشار فوری نمایشنامه‌های اجراشده، '}
            <Link to="/login" className="text-accent font-semibold hover:underline">
              وارد شوید یا ثبت‌نام کنید
            </Link>
            .
          </>
        )}
      </span>
    </div>
  );
}

interface PlaySubmitIdentitySectionProps {
  idPrefix: 'staged' | 'unproduced';
  sourceLanguage: string;
  playwrightLatin?: string;
  translatorLatin?: string;
  playwrightSuggestions: string[];
  translatorSuggestions: string[];
  playwrightLatinAutoJoined?: string;
  translatorLatinAutoJoined?: string;
  isCheckingDuplicate: boolean;
  duplicateMatches: DuplicateMatchItem[];
  duplicateWarningText: string;
  playwrightLatinPlaceholder: string;
  yearPlaceholder: string;
}

export function PlaySubmitIdentitySection({
  idPrefix,
  sourceLanguage,
  playwrightLatin,
  translatorLatin,
  playwrightSuggestions,
  translatorSuggestions,
  playwrightLatinAutoJoined,
  translatorLatinAutoJoined,
  isCheckingDuplicate,
  duplicateMatches,
  duplicateWarningText,
  playwrightLatinPlaceholder,
  yearPlaceholder,
}: PlaySubmitIdentitySectionProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext();

  const fieldErrorMessage = (name: string): string | undefined => {
    const err = errors[name];
    return typeof err?.message === 'string' ? err.message : undefined;
  };

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
        ۱. مشخصات نمایشنامه
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-title-fa`}
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            عنوان نمایشنامه <span className="text-danger">*</span>
          </label>
          <input
            id={`${idPrefix}-title-fa`}
            type="text"
            {...register('title_fa')}
            className={SUBMIT_INPUT_CLASS}
            placeholder="عنوان فارسی نمایشنامه"
          />
          <FieldError id={`${idPrefix}-title-error`} message={fieldErrorMessage('title_fa')} />
          {isCheckingDuplicate && (
            <p role="status" className="mt-1 text-xs text-accent">
              در حال بررسی آثار مشابه…
            </p>
          )}
        </div>

        {duplicateMatches.length > 0 && (
          <div className="sm:col-span-2 p-3.5 rounded-xl border border-warning/35 dark:border-warning/50 bg-warning-soft/60 space-y-2">
            <p className="text-xs font-bold text-warning">{duplicateWarningText}</p>
            <ul className="space-y-1.5">
              {duplicateMatches.slice(0, 4).map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 text-xs bg-surface/80 dark:bg-elevated px-3 py-2 rounded-lg border border-border"
                >
                  <span
                    className="min-w-0 truncate text-ink"
                    title={[m.title_fa, m.works?.playwright_fa?.join('، ')].filter(Boolean).join(' · ')}
                  >
                    <strong>
                      <bdi>{m.title_fa}</bdi>
                    </strong>
                    {m.works?.playwright_fa?.length ? (
                      <span className="text-ink-muted">
                        {' '}
                        · <bdi>{m.works.playwright_fa.join('، ')}</bdi>
                      </span>
                    ) : null}
                  </span>
                  <Link
                    to={`/play/${m.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1 text-accent font-semibold hover:underline shrink-0"
                  >
                    <span>باز کردن اثر</span>
                    <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-playwright-fa`}
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            نمایشنامه‌نویس <span className="text-danger">*</span>
          </label>
          <input
            id={`${idPrefix}-playwright-fa`}
            type="text"
            list={`${idPrefix}-playwright-suggestions`}
            {...register('playwright_fa')}
            className={SUBMIT_INPUT_CLASS}
            placeholder="نام نویسنده (چند نویسنده با ویرگول)"
          />
          <datalist id={`${idPrefix}-playwright-suggestions`}>
            {playwrightSuggestions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </datalist>
          <FieldError
            id={`${idPrefix}-playwright-error`}
            message={fieldErrorMessage('playwright_fa')}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-playwright-latin`}
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            نام لاتین نویسنده{' '}
            <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
          </label>
          <input
            id={`${idPrefix}-playwright-latin`}
            type="text"
            dir="ltr"
            {...register('playwright_latin')}
            className={`${SUBMIT_INPUT_CLASS} text-start`}
            placeholder={playwrightLatinPlaceholder}
          />
          {playwrightLatinAutoJoined && playwrightLatin === playwrightLatinAutoJoined && (
            <p className="mt-1 text-xs text-success">
              نام لاتین به‌صورت خودکار از نمایهٔ ثبت‌شده وصل شد.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-source-lang`}
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            زبان اصلی اثر
          </label>
          <select
            id={`${idPrefix}-source-lang`}
            {...register('source_language')}
            className={SUBMIT_INPUT_CLASS}
          >
            {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {sourceLanguage !== 'fa' && (
          <div>
            <label
              htmlFor={`${idPrefix}-translator-fa`}
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              مترجم <span className="text-danger">*</span>
            </label>
            <input
              id={`${idPrefix}-translator-fa`}
              type="text"
              list={`${idPrefix}-translator-suggestions`}
              {...register('translator_fa')}
              className={SUBMIT_INPUT_CLASS}
              placeholder="نام مترجم"
            />
            <datalist id={`${idPrefix}-translator-suggestions`}>
              {translatorSuggestions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </datalist>
            <FieldError
              id={`${idPrefix}-translator-error`}
              message={fieldErrorMessage('translator_fa')}
            />
          </div>
        )}

        {sourceLanguage !== 'fa' && (
          <div>
            <label
              htmlFor={`${idPrefix}-translator-latin`}
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              نام لاتین مترجم{' '}
              <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
            </label>
            <input
              id={`${idPrefix}-translator-latin`}
              type="text"
              dir="ltr"
              {...register('translator_latin')}
              className={`${SUBMIT_INPUT_CLASS} text-start`}
              placeholder="e.g. Najaf Daryabandari"
            />
            {translatorLatinAutoJoined && translatorLatin === translatorLatinAutoJoined && (
              <p className="mt-1 text-xs text-success">
                نام لاتین به‌صورت خودکار از نمایهٔ ثبت‌شده وصل شد.
              </p>
            )}
          </div>
        )}

        {sourceLanguage !== 'fa' && (
          <div>
            <label
              htmlFor={`${idPrefix}-original-title`}
              className="block text-sm font-semibold text-ink mb-1.5"
            >
              عنوان اصلی (زبان مبدأ)
            </label>
            <input
              id={`${idPrefix}-original-title`}
              type="text"
              dir="auto"
              {...register('original_title')}
              className={SUBMIT_INPUT_CLASS}
              placeholder="Original Title"
            />
          </div>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-orig-year`}
            className="block text-sm font-semibold text-ink mb-1.5"
          >
            سال نگارش (اختیاری)
          </label>
          <div className="flex gap-2">
            <input
              id={`${idPrefix}-orig-year`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              {...register('original_year')}
              className={`${SUBMIT_INPUT_CLASS} tabular-nums text-center`}
              placeholder={yearPlaceholder}
            />
            <select
              aria-label="تقویم سال نگارش"
              {...register('original_year_calendar')}
              className="min-h-[44px] sm:min-h-[42px] px-2.5 border border-border-strong rounded-xl text-xs font-semibold bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 shrink-0"
            >
              <option value="solar">شمسی</option>
              <option value="gregorian">میلادی</option>
              <option value="bce">پیش از میلاد (ق.م)</option>
            </select>
          </div>
          <FieldError
            id={`${idPrefix}-orig-year-error`}
            message={fieldErrorMessage('original_year')}
          />
        </div>
      </div>
    </section>
  );
}

interface PlaySubmitCastGridProps {
  idPrefix: 'staged' | 'unproduced';
  disabled: boolean;
}

export function PlaySubmitCastGrid({ idPrefix, disabled }: PlaySubmitCastGridProps) {
  const { register } = useFormContext();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div>
        <label htmlFor={`${idPrefix}-cast-women`} className="block text-xs font-semibold text-ink mb-1">
          بازیگر زن
        </label>
        <input
          id={`${idPrefix}-cast-women`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          disabled={disabled}
          {...register('cast_women')}
          className={`${SUBMIT_INPUT_CLASS} tabular-nums text-center`}
          placeholder="۰"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-cast-men`} className="block text-xs font-semibold text-ink mb-1">
          بازیگر مرد
        </label>
        <input
          id={`${idPrefix}-cast-men`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          disabled={disabled}
          {...register('cast_men')}
          className={`${SUBMIT_INPUT_CLASS} tabular-nums text-center`}
          placeholder="۰"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-cast-nonsp`} className="block text-xs font-semibold text-ink mb-1">
          نامشخص
        </label>
        <input
          id={`${idPrefix}-cast-nonsp`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          disabled={disabled}
          {...register('cast_nonspecific')}
          className={`${SUBMIT_INPUT_CLASS} tabular-nums text-center`}
          placeholder="۰"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-cast-total`} className="block text-xs font-semibold text-ink mb-1">
          جمع کل
        </label>
        <input
          id={`${idPrefix}-cast-total`}
          type="text"
          inputMode="numeric"
          dir="ltr"
          disabled={disabled}
          {...register('cast_total')}
          className={`${SUBMIT_INPUT_CLASS} tabular-nums text-center font-semibold`}
          placeholder="خودکار"
        />
      </div>
    </div>
  );
}

interface PlaySubmitGuestAttributionProps {
  idPrefix: 'staged' | 'unproduced';
}

export function PlaySubmitGuestAttribution({ idPrefix }: PlaySubmitGuestAttributionProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext();
  const emailErr = errors.submitter_email;
  const emailErrMsg = typeof emailErr?.message === 'string' ? emailErr.message : undefined;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 dark:border-warning/45 rounded-xl">
      <div>
        <label htmlFor={`${idPrefix}-guest-name`} className="block text-sm font-semibold text-ink mb-1.5">
          نام شما (اختیاری)
        </label>
        <input
          id={`${idPrefix}-guest-name`}
          type="text"
          {...register('submitter_name')}
          className={SUBMIT_INPUT_CLASS}
          placeholder="نام و نام خانوادگی"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-guest-email`} className="block text-sm font-semibold text-ink mb-1.5">
          ایمیل شما (اختیاری)
        </label>
        <input
          id={`${idPrefix}-guest-email`}
          type="email"
          dir="ltr"
          {...register('submitter_email')}
          className={`${SUBMIT_INPUT_CLASS} text-start`}
          placeholder="example@email.com"
        />
        <FieldError id={`${idPrefix}-guest-email-error`} message={emailErrMsg} />
      </div>
    </div>
  );
}
