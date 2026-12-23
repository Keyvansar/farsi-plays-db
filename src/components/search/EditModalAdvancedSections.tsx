import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Layers } from 'lucide-react';
import { toast } from 'sonner';
import PlayItemsEditor from '../submit/PlayItemsEditor';
import {
  createEmptyPlayDraft,
  serializePlayDraftsForRpc,
  validatePlayDrafts,
  type CollectionPlayDraft,
} from '../submit/playDraftHelpers';
import {
  linkEditionToWork,
  searchWorksForLinking,
  type WorkLinkSearchResult,
} from '../submit/submitActions';
import { supabase } from '../../lib/supabase';
import { standardizePersianSpelling } from '../../utils/textUtils';
import { formatPersianNumber } from '../../utils/bilingual';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Edition } from '../../types';

interface EditModalAdvancedSectionsProps {
  edition: Edition;
  liveEdition: Edition;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function EditModalAdvancedSections({
  edition,
  liveEdition,
  onClose,
  onSubmitted,
}: EditModalAdvancedSectionsProps) {
  const queryClient = useQueryClient();

  // Work linking state
  const [showLinkSection, setShowLinkSection] = useState(false);
  const [linkSearchTerm, setLinkSearchTerm] = useState('');
  const [linkSearchResults, setLinkSearchResults] = useState<WorkLinkSearchResult[]>([]);
  const [linkSearching, setLinkSearching] = useState(false);
  const [linking, setLinking] = useState(false);

  // Convert to collection & extract plays state
  const [showExtractSection, setShowExtractSection] = useState(false);
  const [extractBookTitle, setExtractBookTitle] = useState(
    edition.collection_title || edition.title_fa || ''
  );
  const [replaceCurrentEdition, setReplaceCurrentEdition] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const defaultExtractAuthor = (edition.works?.playwright_fa || []).join('، ');
  const defaultExtractTranslator = (edition.translator_fa || []).join('، ');
  const defaultExtractLang = edition.works?.source_language || 'fa';
  const [extractPlays, setExtractPlays] = useState<CollectionPlayDraft[]>(() => [
    createEmptyPlayDraft({
      playwright_fa: defaultExtractAuthor,
      translator_fa: defaultExtractTranslator,
      source_language: defaultExtractLang,
    }),
    createEmptyPlayDraft({
      playwright_fa: defaultExtractAuthor,
      translator_fa: defaultExtractTranslator,
      source_language: defaultExtractLang,
    }),
  ]);

  const handleLinkSearch = async () => {
    if (!linkSearchTerm.trim()) return;
    setLinkSearching(true);
    try {
      const results = await searchWorksForLinking(linkSearchTerm.trim());
      setLinkSearchResults(results.filter((r) => r.id !== edition.id));
    } catch (err) {
      console.error('Link search error:', err);
      toast.error('خطا در جست‌وجوی آثار.');
    } finally {
      setLinkSearching(false);
    }
  };

  const handleLinkToWork = async (targetWorkId: string, targetTitle: string) => {
    setLinking(true);
    try {
      await linkEditionToWork(edition.id, targetWorkId);
      toast.success(`نسخه به «${targetTitle}» متصل شد.`);
      invalidateCatalogQueries(queryClient);
      onSubmitted?.();
      onClose();
    } catch (err) {
      console.error('Link error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در اتصال: ${message}`);
    } finally {
      setLinking(false);
    }
  };

  const handleExtractFromEdition = async () => {
    if (!supabase) return;
    const validationErr = validatePlayDrafts(extractPlays);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    const serialized = serializePlayDraftsForRpc(extractPlays);
    setExtracting(true);
    try {
      const { data, error } = await supabase.rpc('extract_plays_from_book', {
        p_book_id: edition.book_id || null,
        p_replace_edition_id: replaceCurrentEdition ? edition.id : null,
        p_book_title: standardizePersianSpelling(extractBookTitle) || edition.title_fa,
        p_plays: serialized,
      });
      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || 'خطا در تبدیل و استخراج نمایشنامه‌ها');
      }
      toast.success(
        `کتاب مجموعه با ${formatPersianNumber(data.play_count || serialized.length)} کارت نمایشنامهٔ مجزا ساخته شد.`
      );
      invalidateCatalogQueries(queryClient);
      onSubmitted?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تبدیل و استخراج نمایشنامه‌ها'));
    } finally {
      setExtracting(false);
    }
  };

  return (
    <>
      {/* WORK LINKING SECTION */}
      <div className="border-t border-border pt-4">
        <button
          type="button"
          aria-expanded={showLinkSection}
          onClick={() => setShowLinkSection(!showLinkSection)}
          className="w-full min-h-[42px] py-2 px-4 bg-subtle hover:bg-accent-soft border border-border rounded-xl text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150 flex items-center justify-between cursor-pointer"
        >
          <span>اتصال به نسخه‌های دیگر</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${showLinkSection ? 'rotate-180' : ''}`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        {showLinkSection && (
          <div className="mt-3 p-4 bg-subtle/50 rounded-xl border border-border space-y-3">
            {/* Current work info */}
            <div className="p-3 bg-surface rounded-lg border border-border">
              <p className="text-xs text-ink-muted mb-1">اثر فعلی:</p>
              <p className="text-sm font-bold text-ink">
                {edition.works?.original_title || edition.title_fa}
                {edition.works?.playwright_fa && edition.works.playwright_fa.length > 0 && (
                  <span className="font-normal text-ink-muted">
                    {' '}
                    — {edition.works.playwright_fa.join('، ')}
                  </span>
                )}
              </p>
            </div>

            {/* Search for another work */}
            <div>
              <label
                htmlFor="edit-link-work-search"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                جست‌وجوی اثر برای اتصال:
              </label>
              <div className="flex gap-2">
                <input
                  id="edit-link-work-search"
                  type="text"
                  value={linkSearchTerm}
                  onChange={(e) => setLinkSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleLinkSearch();
                    }
                  }}
                  className="flex-1 min-h-[40px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                  placeholder="عنوان اثر یا نام نویسنده..."
                />
                <button
                  type="button"
                  onClick={() => void handleLinkSearch()}
                  disabled={linkSearching || !linkSearchTerm.trim()}
                  className="min-h-[40px] px-4 py-2 bg-accent text-accent-fg rounded-xl text-sm font-semibold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {linkSearching ? '…' : 'جست‌وجو'}
                </button>
              </div>
            </div>

            {/* Search results */}
            {linkSearchResults.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-ink-muted">نتایج یافت‌شده:</p>
                {linkSearchResults.map((result) => (
                  <div
                    key={result.id}
                    className="p-3 bg-surface rounded-lg border border-border hover:border-accent transition-colors"
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">{result.title_fa}</p>
                        <p className="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-1.5">
                          {result.works?.playwright_fa?.length > 0 && (
                            <span>{result.works.playwright_fa.join('، ')}</span>
                          )}
                          {result.works?.original_title && (
                            <>
                              {result.works?.playwright_fa?.length > 0 && (
                                <span aria-hidden="true">•</span>
                              )}
                              <bdi dir="auto">{result.works.original_title}</bdi>
                            </>
                          )}
                          {result.publisher && (
                            <>
                              {(result.works?.playwright_fa?.length > 0 ||
                                result.works?.original_title) && <span aria-hidden="true">•</span>}
                              <span>{result.publisher}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleLinkToWork(result.works?.id, result.title_fa)}
                        disabled={linking}
                        className="shrink-0 min-h-[34px] px-3 py-1.5 bg-success text-accent-fg rounded-lg text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                      >
                        {linking ? '…' : 'اتصال'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {linkSearchResults.length === 0 && linkSearchTerm.trim() && !linkSearching && (
              <p className="text-xs text-ink-muted text-center py-2">اثری یافت نشد.</p>
            )}
          </div>
        )}
      </div>

      {/* Convert Play -> Collection Book & Extract Plays (published/printed plays only) */}
      {liveEdition.publication_status !== 'staged_unpublished' &&
        liveEdition.publication_status !== 'unproduced' && (
          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowExtractSection((prev) => !prev)}
              aria-expanded={showExtractSection}
              className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 bg-subtle hover:bg-subtle/80 border border-border rounded-xl text-sm font-semibold text-ink transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Layers className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>تبدیل به کتاب مجموعه و استخراج نمایشنامه‌ها</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${showExtractSection ? 'rotate-180' : ''}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            {showExtractSection && (
              <div className="mt-3 p-4 rounded-xl bg-subtle/50 border border-border space-y-4">
                <p className="text-xs text-ink-muted leading-relaxed">
                  اگر این اثر در واقع یک کتاب مجموعه با چند نمایشنامه است، عنوان هر نمایشنامه را در
                  زیر وارد کنید تا به‌صورت خودکار یک کتاب مجموعه و کارت‌های مجزا برای هر نمایشنامه
                  ساخته شود.
                </p>

                <div>
                  <label
                    htmlFor="edit-extract-book-title"
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    عنوان کتاب مجموعه
                  </label>
                  <input
                    id="edit-extract-book-title"
                    type="text"
                    value={extractBookTitle}
                    onChange={(e) => setExtractBookTitle(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink focus:border-accent focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-warning-soft/50 border border-warning/30 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceCurrentEdition}
                    onChange={(e) => setReplaceCurrentEdition(e.target.checked)}
                    className="mt-0.5 accent-accent w-4 h-4"
                  />
                  <span className="text-ink leading-relaxed">
                    کارت فعلی («<strong>{edition.title_fa}</strong>») حذف و با نمایشنامه‌های مجزای
                    زیر جایگزین شود (توصیه‌شده برای جلوگیری از تکرار).
                  </span>
                </label>

                <PlayItemsEditor
                  items={extractPlays}
                  onChange={setExtractPlays}
                  defaultPlaywright={defaultExtractAuthor}
                  defaultTranslator={defaultExtractTranslator}
                  defaultSourceLanguage={defaultExtractLang}
                  compact
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleExtractFromEdition()}
                    disabled={extracting}
                    className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {extracting
                        ? 'در حال تبدیل و ساخت کارت‌ها...'
                        : 'تبدیل به مجموعه و ساخت کارت‌های مجزا'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
    </>
  );
}
