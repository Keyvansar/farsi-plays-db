import React, { useEffect, useId, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Layers, Library, Save } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import PlayItemsEditor from '../submit/PlayItemsEditor';
import {
  createEmptyPlayDraft,
  serializePlayDraftsForRpc,
  validatePlayDrafts,
  type CollectionPlayDraft,
} from '../submit/playDraftHelpers';
import { supabase } from '../../lib/supabase';
import { BOOK_PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber, mirrorHorizontalInRTL, parseFlexibleDigits } from '../../utils/bilingual';
import { canonicalizePublisher, standardizePersianSpelling } from '../../utils/textUtils';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Book } from '../../types';

interface BookEditModalProps {
  book: Book;
  onClose: () => void;
  onSaved?: () => void;
}

const inputCls =
  'w-full min-h-[42px] px-3.5 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';

const BOOK_EDIT_TABS = [
  { id: 'details' as const, label: 'مشخصات کتاب', Icon: BookOpen },
  { id: 'extract' as const, label: 'استخراج / افزودن نمایشنامه‌ها', Icon: Layers },
];

export default function BookEditModal({ book, onClose, onSaved }: BookEditModalProps) {
  const queryClient = useQueryClient();
  const plays = book.plays || [];
  const publisherListId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [activeTab, setActiveTab] = useState<'details' | 'extract'>('details');
  const [saving, setSaving] = useState(false);
  const [publisherSuggestions, setPublisherSuggestions] = useState<string[]>([]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % BOOK_EDIT_TABS.length
        : (idx - 1 + BOOK_EDIT_TABS.length) % BOOK_EDIT_TABS.length;
    setActiveTab(BOOK_EDIT_TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  // Book metadata fields
  const [titleFa, setTitleFa] = useState(book.title_fa || '');
  const [publisher, setPublisher] = useState(book.publisher || '');
  const [isbn, setIsbn] = useState(book.isbn || '');
  const [yearSolar, setYearSolar] = useState(book.publication_year_solar ? String(book.publication_year_solar) : '');
  const [yearGreg, setYearGreg] = useState(book.publication_year_gregorian ? String(book.publication_year_gregorian) : '');
  const [totalPages, setTotalPages] = useState(book.total_page_count ? String(book.total_page_count) : '');
  const [pubStatus, setPubStatus] = useState(book.publication_status || 'published');
  const [isCollection, setIsCollection] = useState(Boolean(book.is_collection));
  const [syncEditions, setSyncEditions] = useState(true);

  // Extract plays fields
  const defaultPlaywright = (book.playwrights_fa || plays[0]?.playwright_fa || []).join('، ');
  const defaultTranslator = (book.translators_fa || plays[0]?.translator_fa || []).join('، ');
  const defaultLang = plays[0]?.source_language || 'fa';

  const [extractBookTitle, setExtractBookTitle] = useState(book.title_fa || '');
  const [replaceSingleEdition, setReplaceSingleEdition] = useState(plays.length === 1);
  const [playDrafts, setPlayDrafts] = useState<CollectionPlayDraft[]>([
    createEmptyPlayDraft({
      playwright_fa: defaultPlaywright,
      translator_fa: defaultTranslator,
      source_language: defaultLang,
    }),
    createEmptyPlayDraft({
      playwright_fa: defaultPlaywright,
      translator_fa: defaultTranslator,
      source_language: defaultLang,
    }),
  ]);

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

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const cleanTitle = standardizePersianSpelling(titleFa);
    if (!cleanTitle) {
      toast.error('عنوان کتاب الزامی است.');
      return;
    }
    setSaving(true);
    try {
      const parseIntOrNull = (v: string) => {
        const cleaned = parseFlexibleDigits(v).trim();
        if (!cleaned) return null;
        const n = parseInt(cleaned, 10);
        return Number.isNaN(n) ? null : n;
      };
      const updates = {
        title_fa: cleanTitle,
        publisher: canonicalizePublisher(publisher) || null,
        isbn: isbn.trim() || null,
        publication_year_solar: parseIntOrNull(yearSolar),
        publication_year_gregorian: parseIntOrNull(yearGreg),
        total_page_count: parseIntOrNull(totalPages),
        publication_status: pubStatus,
        is_collection: isCollection,
      };
      const { data, error } = await supabase.rpc('update_book_details', {
        p_book_id: book.id,
        p_updates: updates,
        p_sync_editions: syncEditions,
      });
      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || 'خطا در ذخیرهٔ تغییرات کتاب');
      }
      toast.success('مشخصات کتاب با موفقیت به‌روزرسانی شد.');
      invalidateCatalogQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: ['book_detail', book.id] });
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ تغییرات کتاب'));
    } finally {
      setSaving(false);
    }
  };

  const handleExtractPlays = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const validationErr = validatePlayDrafts(playDrafts);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    const serialized = serializePlayDraftsForRpc(playDrafts);
    setSaving(true);
    try {
      const replaceId =
        replaceSingleEdition && plays.length === 1 ? plays[0].edition_id : null;
      const { data, error } = await supabase.rpc('extract_plays_from_book', {
        p_book_id: book.id,
        p_replace_edition_id: replaceId,
        p_book_title: standardizePersianSpelling(extractBookTitle) || book.title_fa,
        p_plays: serialized,
      });
      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || 'خطا در استخراج نمایشنامه‌ها');
      }
      toast.success(
        `${formatPersianNumber(data.play_count || serialized.length)} کارت نمایشنامهٔ مجزا برای این کتاب ساخته شد.`
      );
      invalidateCatalogQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: ['book_detail', book.id] });
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در استخراج نمایشنامه‌ها'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} title={`ویرایش کتاب: ${book.title_fa}`} maxWidth="max-w-2xl">
      <div className="space-y-5" dir="rtl">
        {/* Mode tabs */}
        <div
          className="grid grid-cols-2 gap-2 p-1 bg-subtle rounded-xl border border-border"
          role="tablist"
          aria-label="بخش‌های ویرایش کتاب"
        >
          {BOOK_EDIT_TABS.map(({ id, label, Icon }, idx) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                id={`book-edit-tab-${id}`}
                ref={(el) => { tabRefs.current[idx] = el; }}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`book-edit-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setActiveTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-surface text-accent shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'details' ? (
          <form
            id="book-edit-panel-details"
            role="tabpanel"
            aria-labelledby="book-edit-tab-details"
            onSubmit={handleSaveDetails}
            className="space-y-4"
          >
            <div>
              <label htmlFor="book-edit-title" className="block text-sm font-semibold text-ink mb-1.5">
                عنوان کتاب <span className="text-danger">*</span>
              </label>
              <input
                id="book-edit-title"
                type="text"
                value={titleFa}
                onChange={(e) => setTitleFa(e.target.value)}
                className={inputCls}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="book-edit-publisher" className="block text-sm font-semibold text-ink mb-1.5">
                  ناشر
                </label>
                <input
                  id="book-edit-publisher"
                  type="text"
                  list={publisherSuggestions.length > 0 ? publisherListId : undefined}
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  className={inputCls}
                  placeholder="مثال: نشر نی، نشر قطره"
                />
                {publisherSuggestions.length > 0 && (
                  <datalist id={publisherListId}>
                    {publisherSuggestions.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label htmlFor="book-edit-status" className="block text-sm font-semibold text-ink mb-1.5">
                  وضعیت انتشار
                </label>
                <select
                  id="book-edit-status"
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
                <label htmlFor="book-edit-isbn" className="block text-sm font-semibold text-ink mb-1.5">
                  شابک (ISBN)
                </label>
                <input
                  id="book-edit-isbn"
                  type="text"
                  dir="ltr"
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                  className={inputCls}
                  placeholder="978-..."
                />
              </div>

              <div>
                <label htmlFor="book-edit-pages" className="block text-sm font-semibold text-ink mb-1.5">
                  تعداد کل صفحات کتاب
                </label>
                <input
                  id="book-edit-pages"
                  type="text"
                  inputMode="numeric"
                  value={totalPages}
                  onChange={(e) => setTotalPages(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="book-edit-year-solar" className="block text-sm font-semibold text-ink mb-1.5">
                  سال چاپ اول (شمسی)
                </label>
                <input
                  id="book-edit-year-solar"
                  type="text"
                  inputMode="numeric"
                  value={yearSolar}
                  onChange={(e) => setYearSolar(e.target.value)}
                  className={inputCls}
                  placeholder="1403"
                />
              </div>

              <div>
                <label htmlFor="book-edit-year-greg" className="block text-sm font-semibold text-ink mb-1.5">
                  سال چاپ اول (میلادی)
                </label>
                <input
                  id="book-edit-year-greg"
                  type="text"
                  inputMode="numeric"
                  value={yearGreg}
                  onChange={(e) => setYearGreg(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            {/* Book type toggle: Single Play vs Collection */}
            <div className="p-3.5 rounded-xl bg-subtle/60 border border-border space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCollection}
                  disabled={plays.length >= 2}
                  onChange={(e) => setIsCollection(e.target.checked)}
                  className="mt-1 accent-accent w-4 h-4"
                />
                <div className="text-sm">
                  <span className="font-semibold text-ink inline-flex items-center gap-1.5">
                    <Library className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                    این کتاب یک «مجموعه نمایشنامه» است
                  </span>
                  {plays.length >= 2 ? (
                    <p className="text-xs text-ink-muted mt-0.5">
                      این کتاب دارای {formatPersianNumber(plays.length)} نمایشنامهٔ ثبت‌شده است و به‌طور خودکار مجموعه محسوب می‌شود.
                    </p>
                  ) : (
                    <p className="text-xs text-ink-muted mt-0.5">
                      برای تفکیک نمایشنامه‌های داخل این کتاب به کارت‌های جداگانه، به تب «استخراج / افزودن نمایشنامه‌ها» بروید.
                    </p>
                  )}
                </div>
              </label>

              <label className="flex items-center gap-2 text-xs text-ink-muted cursor-pointer pt-1 border-t border-border/60">
                <input
                  type="checkbox"
                  checked={syncEditions}
                  onChange={(e) => setSyncEditions(e.target.checked)}
                  className="accent-accent w-4 h-4"
                />
                <span>همگام‌سازی خودکار ناشر، شابک، سال چاپ اول و وضعیت مجموعه روی نمایشنامه‌های داخل کتاب</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink-muted hover:text-ink cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{saving ? 'در حال ذخیره...' : 'ذخیرهٔ تغییرات کتاب'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form
            id="book-edit-panel-extract"
            role="tabpanel"
            aria-labelledby="book-edit-tab-extract"
            onSubmit={handleExtractPlays}
            className="space-y-4"
          >
            <div className="p-3.5 rounded-xl bg-accent-soft/40 border border-accent/20 text-xs text-ink space-y-1.5">
              <p className="font-bold text-accent">
                ساخت کارت‌های مجزا برای هر نمایشنامهٔ این کتاب
              </p>
              <p className="text-ink-muted leading-relaxed">
                هر نمایشنامه‌ای که در زیر وارد کنید به‌صورت خودکار به یک کارت مستقل در بخش نمایشنامه‌ها تبدیل و به این کتاب متصل می‌شود.
              </p>
            </div>

            <div>
              <label htmlFor="extract-book-title" className="block text-sm font-semibold text-ink mb-1.5">
                عنوان کتاب مجموعه
              </label>
              <input
                id="extract-book-title"
                type="text"
                value={extractBookTitle}
                onChange={(e) => setExtractBookTitle(e.target.value)}
                className={inputCls}
              />
            </div>

            {plays.length === 1 && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-warning-soft/50 border border-warning/30 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={replaceSingleEdition}
                  onChange={(e) => setReplaceSingleEdition(e.target.checked)}
                  className="mt-0.5 accent-accent w-4 h-4"
                />
                <span className="text-ink leading-relaxed">
                  کارت تجمیعی فعلی («<strong>{plays[0].title_fa}</strong>») حذف و با نمایشنامه‌های مجزای زیر جایگزین شود (توصیه‌شده برای جلوگیری از تکرار).
                </span>
              </label>
            )}

            <PlayItemsEditor
              items={playDrafts}
              onChange={setPlayDrafts}
              defaultPlaywright={defaultPlaywright}
              defaultTranslator={defaultTranslator}
              defaultSourceLanguage={defaultLang}
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-border text-sm font-semibold text-ink-muted hover:text-ink cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
              >
                <Layers className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{saving ? 'در حال ساخت کارت‌ها...' : 'استخراج و ساخت کارت‌های نمایشنامه'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
