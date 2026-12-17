import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Library, RotateCcw, Send } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import {
  BOOK_PUBLICATION_STATUS_OPTIONS,
  SOURCE_LANGUAGE_OPTIONS,
} from '../../constants/editionConstants';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { canonicalizePublisher, isValidHttpUrl, normalizeFarsi } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { useDuplicateDetection } from '../../hooks/useDuplicateDetection';
import PlayItemsEditor from './PlayItemsEditor';
import FormErrorSummary from '../ui/FormErrorSummary';
import { extractErrorMessage, type FormErrorItem } from '../../utils/formErrorUtils';
import {
  createEmptyPlayDraft,
  serializePlayDraftsForRpc,
  validatePlayDrafts,
  type CollectionPlayDraft,
} from './playDraftHelpers';

const COLLECTION_DRAFT_KEY = 'farsi_plays_collection_draft_v1';

interface StoredCollectionDraft {
  bookTitle?: string;
  publisher?: string;
  pubStatus?: string;
  isbn?: string;
  yearSolar?: string;
  yearGreg?: string;
  totalPages?: string;
  refUrl?: string;
  refTitle?: string;
  defaultPlaywright?: string;
  defaultTranslator?: string;
  defaultLang?: string;
  plays?: CollectionPlayDraft[];
}

function readCollectionDraft(): { draft: StoredCollectionDraft | null; restored: boolean } {
  try {
    const raw = localStorage.getItem(COLLECTION_DRAFT_KEY);
    if (!raw) return { draft: null, restored: false };
    const parsed = JSON.parse(raw) as StoredCollectionDraft;
    const hasData = Boolean(
      (typeof parsed.bookTitle === 'string' && parsed.bookTitle.trim()) ||
        (typeof parsed.publisher === 'string' && parsed.publisher.trim()) ||
        (Array.isArray(parsed.plays) && parsed.plays.some((p) => p?.title_fa?.trim()))
    );
    return hasData ? { draft: parsed, restored: true } : { draft: null, restored: false };
  } catch {
    return { draft: null, restored: false };
  }
}

interface CollectionSubmitFormProps {
  user: { id?: string; email?: string } | null;
  canModerate: boolean;
}

const inputCls =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors text-sm';

export default function CollectionSubmitForm({ user, canModerate }: CollectionSubmitFormProps) {
  const queryClient = useQueryClient();
  const publisherListId = useId();
  const [{ draft: initialDraft, restored: initialRestored }] = useState(readCollectionDraft);
  const [publisherSuggestions, setPublisherSuggestions] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<FormErrorItem[]>([]);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const [draftRestored, setDraftRestored] = useState(initialRestored);

  // Shared book fields
  const [bookTitle, setBookTitle] = useState(() =>
    typeof initialDraft?.bookTitle === 'string' ? initialDraft.bookTitle : ''
  );
  const [publisher, setPublisher] = useState(() =>
    typeof initialDraft?.publisher === 'string' ? initialDraft.publisher : ''
  );
  const [pubStatus, setPubStatus] = useState(() =>
    typeof initialDraft?.pubStatus === 'string' &&
    initialDraft.pubStatus !== 'staged_unpublished' &&
    initialDraft.pubStatus !== 'unproduced'
      ? initialDraft.pubStatus
      : 'published'
  );
  const [isbn, setIsbn] = useState(() =>
    typeof initialDraft?.isbn === 'string' ? initialDraft.isbn : ''
  );
  const [yearSolar, setYearSolar] = useState(() =>
    typeof initialDraft?.yearSolar === 'string' ? initialDraft.yearSolar : ''
  );
  const [yearGreg, setYearGreg] = useState(() =>
    typeof initialDraft?.yearGreg === 'string' ? initialDraft.yearGreg : ''
  );
  const [totalPages, setTotalPages] = useState(() =>
    typeof initialDraft?.totalPages === 'string' ? initialDraft.totalPages : ''
  );
  const [refUrl, setRefUrl] = useState(() =>
    typeof initialDraft?.refUrl === 'string' ? initialDraft.refUrl : ''
  );
  const [refTitle, setRefTitle] = useState(() =>
    typeof initialDraft?.refTitle === 'string' ? initialDraft.refTitle : 'صفحه در سایت ناشر'
  );

  // Guest contact (optional; not persisted to localStorage)
  const [submitterName, setSubmitterName] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');

  // Optional defaults for quick fill across plays
  const [defaultPlaywright, setDefaultPlaywright] = useState(() =>
    typeof initialDraft?.defaultPlaywright === 'string' ? initialDraft.defaultPlaywright : ''
  );
  const [defaultTranslator, setDefaultTranslator] = useState(() =>
    typeof initialDraft?.defaultTranslator === 'string' ? initialDraft.defaultTranslator : ''
  );
  const [defaultLang, setDefaultLang] = useState(() =>
    typeof initialDraft?.defaultLang === 'string' ? initialDraft.defaultLang : 'fa'
  );

  const [plays, setPlays] = useState<CollectionPlayDraft[]>(() =>
    Array.isArray(initialDraft?.plays) && initialDraft.plays.length > 0
      ? initialDraft.plays
      : [createEmptyPlayDraft(), createEmptyPlayDraft()]
  );

  const dup = useDuplicateDetection(bookTitle);

  // Auto-save draft to localStorage (excluding guest PII)
  useEffect(() => {
    const hasContent = Boolean(
      bookTitle.trim() ||
        publisher.trim() ||
        isbn.trim() ||
        plays.some((p) => p.title_fa?.trim() || p.playwright_fa?.trim())
    );
    if (!hasContent) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(
          COLLECTION_DRAFT_KEY,
          JSON.stringify({
            bookTitle,
            publisher,
            pubStatus,
            isbn,
            yearSolar,
            yearGreg,
            totalPages,
            refUrl,
            refTitle,
            defaultPlaywright,
            defaultTranslator,
            defaultLang,
            plays,
          })
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [
    bookTitle,
    publisher,
    pubStatus,
    isbn,
    yearSolar,
    yearGreg,
    totalPages,
    refUrl,
    refTitle,
    defaultPlaywright,
    defaultTranslator,
    defaultLang,
    plays,
  ]);

  const clearCollectionForm = () => {
    try {
      localStorage.removeItem(COLLECTION_DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
    setDraftRestored(false);
    setBookTitle('');
    setPublisher('');
    setPubStatus('published');
    setIsbn('');
    setYearSolar('');
    setYearGreg('');
    setTotalPages('');
    setRefUrl('');
    setRefTitle('صفحه در سایت ناشر');
    setSubmitterName('');
    setSubmitterEmail('');
    setDefaultPlaywright('');
    setDefaultTranslator('');
    setDefaultLang('fa');
    setPlays([createEmptyPlayDraft(), createEmptyPlayDraft()]);
    setValidationErrors([]);
  };

  useEffect(() => {
    if (!supabase || typeof supabase.rpc !== 'function') return;
    let active = true;
    supabase
      .rpc('search_publishers', { search_term: '', limit_val: 200 })
      .then(
        ({ data, error }) => {
          if (!active || error || !Array.isArray(data)) return;
          setPublisherSuggestions(data.map((r: { name?: string }) => r.name || '').filter(Boolean));
        },
        () => {}
      );
    return () => {
      active = false;
    };
  }, []);

  const applyDefaultsToPlays = () => {
    setPlays((prev) =>
      prev.map((p) => ({
        ...p,
        playwright_fa: p.playwright_fa || defaultPlaywright,
        translator_fa: p.translator_fa || (defaultLang === 'fa' ? '' : defaultTranslator),
        source_language: p.playwright_fa ? p.source_language : defaultLang,
        original_year_calendar:
          p.playwright_fa ? p.original_year_calendar : defaultLang === 'fa' ? 'solar' : 'gregorian',
      }))
    );
    toast.success('نویسنده/مترجم پیش‌فرض روی ردیف‌های خالی اعمال شد.');
  };

  const clearFieldError = (fieldId: string) => {
    setValidationErrors((prev) => (prev.length === 0 ? prev : prev.filter((item) => item.fieldId !== fieldId)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      toast.error('اتصال به سرور برقرار نیست.');
      return;
    }
    const cleanTitle = normalizeFarsi(bookTitle);
    const errors: FormErrorItem[] = [];
    if (!cleanTitle) {
      errors.push({ fieldId: 'col-book-title', message: 'عنوان کتاب مجموعه الزامی است.' });
    }
    if (refUrl.trim() && !isValidHttpUrl(refUrl.trim())) {
      errors.push({
        fieldId: 'col-ref-url',
        message: 'لینک خارجی واردشده معتبر نیست (باید با http:// یا https:// شروع شود).',
      });
    }
    if (!user && submitterEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submitterEmail.trim())) {
      errors.push({
        fieldId: 'col-guest-email',
        message: 'نشانی ایمیل واردشده معتبر نیست.',
      });
    }
    const playErr = validatePlayDrafts(plays);
    if (playErr) {
      errors.push({ fieldId: 'col-plays-section', message: playErr });
    }
    if (errors.length > 0) {
      setValidationErrors(errors);
      setErrorFocusTrigger((prev) => prev + 1);
      return;
    }
    setValidationErrors([]);

    const parseIntOrNull = (v: string) => {
      const cleaned = parseFlexibleDigits(v).trim();
      if (!cleaned) return null;
      const n = parseInt(cleaned, 10);
      return Number.isNaN(n) ? null : n;
    };

    const bookPayload = {
      title_fa: cleanTitle,
      publisher: canonicalizePublisher(publisher) || null,
      publication_status: pubStatus,
      isbn: isbn.trim() || null,
      publication_year_solar: parseIntOrNull(yearSolar),
      publication_year_gregorian: parseIntOrNull(yearGreg),
      total_page_count: parseIntOrNull(totalPages),
      external_references: refUrl.trim()
        ? [{ url: refUrl.trim(), ref_type: 'other', title: normalizeFarsi(refTitle) || 'صفحه در سایت ناشر' }]
        : [],
    };
    const playsPayload = serializePlayDraftsForRpc(plays);

    setSubmitting(true);
    try {
      if (canModerate) {
        const { data, error } = await supabase.rpc('create_collection_book', {
          p_book: bookPayload,
          p_plays: playsPayload,
        });
        if (error || !data?.success) {
          throw new Error(error?.message || data?.error || 'خطا در ثبت کتاب مجموعه');
        }
        toast.success(
          `کتاب مجموعه «${cleanTitle}» همراه با ${formatPersianNumber(data.play_count || playsPayload.length)} کارت نمایشنامهٔ مجزا با موفقیت ثبت شد.`
        );
        invalidateCatalogQueries(queryClient);
      } else {
        const { error } = await supabase.from('pending_submissions').insert({
          action_type: 'new_submission',
          submitted_by: user?.id || null,
          status: 'pending',
          payload: {
            submission_kind: 'collection',
            title_fa: cleanTitle,
            publisher: bookPayload.publisher,
            book: bookPayload,
            plays: playsPayload,
            submitter_name: !user ? normalizeFarsi(submitterName) || null : null,
            submitter_email: !user ? submitterEmail.trim() || null : null,
          },
        });
        if (error) throw error;
        toast.success(
          `کتاب مجموعه «${cleanTitle}» (${formatPersianNumber(playsPayload.length)} نمایشنامه) برای بررسی ناظر ارسال شد.`
        );
        invalidateModerationQueries(queryClient);
      }

      // Reset form & clear saved draft
      clearCollectionForm();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ثبت کتاب مجموعه'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-6" dir="rtl">
      <FormErrorSummary items={validationErrors} focusTrigger={errorFocusTrigger} />

      {draftRestored && (
        <div className="p-3 rounded-xl border border-accent/25 bg-accent-soft/50 text-xs text-ink flex items-center justify-between gap-3 flex-wrap">
          <span>پیش‌نویس ذخیره‌شدهٔ کتاب مجموعه بازیابی شد.</span>
          <button
            type="button"
            onClick={() => {
              clearCollectionForm();
              toast.info('پیش‌نویس پاک شد.');
            }}
            className="inline-flex items-center gap-1 text-accent font-semibold hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>پاک کردن پیش‌نویس</span>
          </button>
        </div>
      )}

      <div className="p-4 rounded-xl bg-accent-soft/40 border border-accent/20 flex items-start gap-3">
        <Library className="w-5 h-5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
        <div className="text-xs sm:text-sm text-ink space-y-1">
          <p className="font-bold text-accent">ثبت کتاب مجموعه و ساخت خودکار کارت‌های نمایشنامه</p>
          <p className="text-ink-muted leading-relaxed">
            مشخصات مشترک کتاب را یک‌بار وارد کنید و سپس نمایشنامه‌های داخل کتاب را اضافه کنید. پس از ثبت، هم یک کارت در بخش «کتاب‌ها» و هم کارت‌های مجزا برای تک‌تک نمایشنامه‌ها ساخته می‌شود.
          </p>
        </div>
      </div>

      {/* Section 1: Book shared metadata */}
      <div className="space-y-4 p-4 sm:p-5 rounded-xl bg-subtle/40 border border-border">
        <h3 className="text-sm font-bold text-accent">۱. مشخصات مشترک کتاب مجموعه</h3>

        <div>
          <label htmlFor="col-book-title" className="block text-sm font-semibold text-ink mb-1.5">
            عنوان کتاب مجموعه <span className="text-danger">*</span>
          </label>
          <input
            id="col-book-title"
            type="text"
            value={bookTitle}
            onChange={(e) => {
              setBookTitle(e.target.value);
              clearFieldError('col-book-title');
            }}
            aria-invalid={validationErrors.some((item) => item.fieldId === 'col-book-title') || undefined}
            className={inputCls}
            placeholder="مثال: آسید کاظم و تیغ و ترنا"
            required
          />
          {dup.isCheckingDuplicate && (
            <p role="status" className="mt-1 text-xs text-accent">در حال بررسی آثار مشابه…</p>
          )}
        </div>

        {dup.duplicateMatches.length > 0 && (
          <div className="p-3.5 rounded-xl border border-warning/35 bg-warning-soft/60 space-y-2">
            <p className="text-xs font-bold text-warning">
              آثار مشابهی با این عنوان در پایگاه داده ثبت شده است:
            </p>
            <ul className="space-y-1.5">
              {dup.duplicateMatches.slice(0, 4).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 text-xs bg-surface/80 px-3 py-2 rounded-lg border border-border">
                  <span className="min-w-0 truncate text-ink">
                    <strong><bdi>{m.title_fa}</bdi></strong>
                    {m.publisher ? (
                      <span className="text-ink-muted"> · <bdi>{m.publisher}</bdi></span>
                    ) : null}
                  </span>
                  <Link
                    to={m.book_id ? `/book/${m.book_id}` : `/play/${m.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-accent font-semibold hover:underline shrink-0"
                  >
                    <span>مشاهده</span>
                    <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="col-publisher" className="block text-sm font-semibold text-ink mb-1.5">
              ناشر
            </label>
            <input
              id="col-publisher"
              type="text"
              list={publisherSuggestions.length > 0 ? publisherListId : undefined}
              value={publisher}
              onChange={(e) => setPublisher(e.target.value)}
              className={inputCls}
              placeholder="مثال: نشر چشمه، انتشارات نیلا"
            />
            {publisherSuggestions.length > 0 && (
              <datalist id={publisherListId}>
                {publisherSuggestions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label htmlFor="col-status" className="block text-sm font-semibold text-ink mb-1.5">
              وضعیت انتشار
            </label>
            <select
              id="col-status"
              value={pubStatus}
              onChange={(e) => setPubStatus(e.target.value)}
              className={inputCls}
            >
              {BOOK_PUBLICATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="col-isbn" className="block text-sm font-semibold text-ink mb-1.5">
              شابک (ISBN)
            </label>
            <input
              id="col-isbn"
              type="text"
              dir="ltr"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              className={inputCls}
              placeholder="978-..."
            />
          </div>

          <div>
            <label htmlFor="col-pages" className="block text-sm font-semibold text-ink mb-1.5">
              تعداد کل صفحات کتاب
            </label>
            <input
              id="col-pages"
              type="text"
              inputMode="numeric"
              value={totalPages}
              onChange={(e) => setTotalPages(e.target.value)}
              className={inputCls}
              placeholder="مثال: ۱۸۰"
            />
          </div>

          <div>
            <label htmlFor="col-year-solar" className="block text-sm font-semibold text-ink mb-1.5">
              سال نشر (شمسی)
            </label>
            <input
              id="col-year-solar"
              type="text"
              inputMode="numeric"
              value={yearSolar}
              onChange={(e) => setYearSolar(e.target.value)}
              className={inputCls}
              placeholder="مثال: ۱۴۰۳"
            />
          </div>

          <div>
            <label htmlFor="col-year-greg" className="block text-sm font-semibold text-ink mb-1.5">
              سال نشر (میلادی - اختیاری)
            </label>
            <input
              id="col-year-greg"
              type="text"
              inputMode="numeric"
              value={yearGreg}
              onChange={(e) => setYearGreg(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="col-ref-title" className="block text-sm font-semibold text-ink mb-1.5">
              عنوان لینک خارجی (اختیاری)
            </label>
            <input
              id="col-ref-title"
              type="text"
              value={refTitle}
              onChange={(e) => setRefTitle(e.target.value)}
              className={inputCls}
              placeholder="صفحه در سایت ناشر"
            />
          </div>

          <div>
            <label htmlFor="col-ref-url" className="block text-sm font-semibold text-ink mb-1.5">
              نشانی لینک خارجی (اختیاری)
            </label>
            <input
              id="col-ref-url"
              type="url"
              dir="ltr"
              value={refUrl}
              onChange={(e) => {
                setRefUrl(e.target.value);
                clearFieldError('col-ref-url');
              }}
              aria-invalid={validationErrors.some((item) => item.fieldId === 'col-ref-url') || undefined}
              className={inputCls}
              placeholder="https://..."
            />
          </div>
        </div>
      </div>

      {/* Section 2: Optional default author/translator */}
      <div className="space-y-3 p-4 rounded-xl bg-subtle/40 border border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-accent">۲. نویسنده و مترجم پیش‌فرض (اختیاری — برای پرکردن سریع)</h3>
          <button
            type="button"
            onClick={applyDefaultsToPlays}
            className="text-xs font-semibold text-accent hover:underline cursor-pointer"
          >
            اعمال روی ردیف‌های خالی
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="col-default-playwright" className="block text-xs font-semibold text-ink-muted mb-1">
              نویسندهٔ پیش‌فرض
            </label>
            <input
              id="col-default-playwright"
              type="text"
              value={defaultPlaywright}
              onChange={(e) => setDefaultPlaywright(e.target.value)}
              className={inputCls}
              placeholder="نویسندهٔ پیش‌فرض"
            />
          </div>
          <div>
            <label htmlFor="col-default-lang" className="block text-xs font-semibold text-ink-muted mb-1">
              زبان اصلی پیش‌فرض
            </label>
            <select
              id="col-default-lang"
              value={defaultLang}
              onChange={(e) => setDefaultLang(e.target.value)}
              className={inputCls}
            >
              {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="col-default-translator" className="block text-xs font-semibold text-ink-muted mb-1">
              مترجم پیش‌فرض
            </label>
            <input
              id="col-default-translator"
              type="text"
              value={defaultTranslator}
              onChange={(e) => setDefaultTranslator(e.target.value)}
              disabled={defaultLang === 'fa'}
              className={`${inputCls} ${defaultLang === 'fa' ? 'opacity-50 cursor-not-allowed' : ''}`}
              placeholder="مترجم پیش‌فرض (برای آثار ترجمه‌ای)"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Individual plays inside the book */}
      <div id="col-plays-section" tabIndex={-1} className="space-y-3 focus:outline-none">
        <h3 className="text-sm font-bold text-accent">
          ۳. فهرست نمایشنامه‌های داخل این کتاب ({formatPersianNumber(plays.length)} نمایشنامه)
        </h3>
        <PlayItemsEditor
          items={plays}
          onChange={(nextPlays) => {
            setPlays(nextPlays);
            clearFieldError('col-plays-section');
          }}
          defaultPlaywright={defaultPlaywright}
          defaultTranslator={defaultTranslator}
          defaultSourceLanguage={defaultLang}
        />
      </div>

      {/* Guest Attribution */}
      {!user && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 rounded-xl">
          <div>
            <label htmlFor="col-guest-name" className="block text-sm font-semibold text-ink mb-1.5">
              نام شما (اختیاری)
            </label>
            <input
              id="col-guest-name"
              type="text"
              value={submitterName}
              onChange={(e) => setSubmitterName(e.target.value)}
              className={inputCls}
              placeholder="نام و نام خانوادگی"
            />
          </div>
          <div>
            <label htmlFor="col-guest-email" className="block text-sm font-semibold text-ink mb-1.5">
              ایمیل شما (اختیاری)
            </label>
            <input
              id="col-guest-email"
              type="email"
              dir="ltr"
              value={submitterEmail}
              onChange={(e) => {
                setSubmitterEmail(e.target.value);
                clearFieldError('col-guest-email');
              }}
              aria-invalid={validationErrors.some((item) => item.fieldId === 'col-guest-email') || undefined}
              className={`${inputCls} text-start`}
              placeholder="example@email.com"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => {
            clearCollectionForm();
            toast.info('فرم پاک شد.');
          }}
          className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
        >
          پاک کردن فرم
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="flex-1 sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-accent text-accent-fg font-bold text-sm hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
        >
          <Send className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
          <span>
            {submitting
              ? 'در حال ثبت...'
              : canModerate
                ? 'ثبت مستقیم کتاب مجموعه و ساخت کارت‌های نمایشنامه'
                : 'ارسال کتاب مجموعه برای بررسی ناظر'}
          </span>
        </button>
      </div>
    </form>
  );
}
