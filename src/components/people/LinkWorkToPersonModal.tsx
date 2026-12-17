import React, { useEffect, useState } from 'react';
import { BookOpen, Link2, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianYear } from '../../utils/bilingual';
import {
  linkExistingEditionToPerson,
  searchEditionsForPersonLinking,
  type LinkableEditionCandidate,
} from './personActions';

export interface LinkWorkToPersonModalProps {
  personName: string;
  personLatin?: string | null;
  defaultRole?: 'playwright' | 'translator';
  onClose: () => void;
  onLinked: () => void;
}

export default function LinkWorkToPersonModal({
  personName,
  personLatin = null,
  defaultRole = 'playwright',
  onClose,
  onLinked,
}: LinkWorkToPersonModalProps) {
  const [role, setRole] = useState<'playwright' | 'translator'>(defaultRole);
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<LinkableEditionCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !linkingId) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, linkingId]);

  useEffect(() => {
    const clean = searchTerm.trim();
    if (clean.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      const rows = await searchEditionsForPersonLinking(clean);
      if (!cancelled) {
        setResults(rows);
        setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const handleLink = async (candidate: LinkableEditionCandidate) => {
    setErrorMsg('');
    setLinkingId(candidate.edition_id);
    try {
      const res = await linkExistingEditionToPerson(
        candidate.edition_id,
        personName,
        role,
        personLatin
      );
      if (!res.success) {
        setErrorMsg(res.error || 'خطا در الحاق اثر.');
        return;
      }
      toast.success(
        `«${candidate.title_fa}» به‌عنوان اثر ${role === 'playwright' ? 'نمایشنامه‌نویس' : 'مترجم'} به «${personName}» متصل شد.`
      );
      onLinked();
      onClose();
    } finally {
      setLinkingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!linkingId) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-work-person-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-surface border border-border rounded-2xl shadow-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-start gap-2.5">
            <Link2 className="w-5 h-5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 id="link-work-person-title" className="text-lg font-extrabold text-ink">
                الحاق اثر موجود به <bdi>{personName}</bdi>
              </h2>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                اثر یا چاپ ثبت‌شده در فهرست را جست‌وجو کنید و نقش پدیدآورنده را در آن بیفزایید.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(linkingId)}
            aria-label="بستن پنجره"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-border text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-sm text-danger font-medium">
              {errorMsg}
            </div>
          )}

          {/* Role Toggle */}
          <div>
            <span className="block text-xs font-semibold text-ink mb-1.5">نقش در اثر انتخابی</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('playwright')}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  role === 'playwright'
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-surface text-ink border-border-strong hover:bg-subtle'
                }`}
              >
                نمایشنامه‌نویس (اثر اصلی)
              </button>
              <button
                type="button"
                onClick={() => setRole('translator')}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  role === 'translator'
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-surface text-ink border-border-strong hover:bg-subtle'
                }`}
              >
                مترجم (نسخهٔ فارسی)
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div>
            <label htmlFor="link-edition-search" className="block text-xs font-semibold text-ink mb-1.5">
              جست‌وجوی عنوان نمایشنامه، عنوان اصلی یا نام نویسنده
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="link-edition-search"
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  const next = e.target.value;
                  setSearchTerm(next);
                  if (next.trim().length < 2) {
                    setResults([]);
                    setSearching(false);
                  }
                }}
                placeholder="حداقل ۲ حرف از عنوان نمایشنامه را بنویسید..."
                className="w-full min-h-[44px] ps-9 pe-3.5 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              />
            </div>
          </div>

          {/* Results */}
          <div className="min-h-[140px]">
            {searching ? (
              <p className="text-xs text-ink-muted py-6 text-center">در حال جست‌وجو در بایگانی…</p>
            ) : searchTerm.trim().length < 2 ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                عنوان اثر مورد نظر را جست‌وجو کنید تا نتایج نمایش داده شوند.
              </p>
            ) : results.length === 0 ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                اثری با این عنوان یافت نشد.
              </p>
            ) : (
              <ul className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                {results.map((item) => {
                  const isLinking = linkingId === item.edition_id;
                  return (
                    <li key={item.edition_id} className="p-3 bg-surface hover:bg-subtle/60 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink truncate flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <bdi>{item.title_fa}</bdi>
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5 truncate">
                          {item.work_playwright_fa?.length > 0 && (
                            <span>نویسنده: {item.work_playwright_fa.join('، ')}</span>
                          )}
                          {item.translator_fa?.length > 0 && (
                            <span> · مترجم: {item.translator_fa.join('، ')}</span>
                          )}
                          {item.publisher && <span> · {item.publisher}</span>}
                          {item.publication_year_solar && (
                            <span className="tabular-nums"> · {formatPersianYear(item.publication_year_solar)}</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(linkingId)}
                        onClick={() => void handleLink(item)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold shrink-0 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {isLinking ? 'در حال الحاق…' : 'الحاق'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
