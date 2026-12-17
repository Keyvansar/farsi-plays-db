import React, { useEffect, useState } from 'react';
import { AlertTriangle, GitMerge, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  renameOrMergePerson,
  searchPeopleForMerge,
  type PeopleDirectoryCandidate,
} from './personActions';

export interface PersonMergeRenameModalProps {
  sourceName: string;
  counts: {
    playwrightWorks: number;
    translatorEditions: number;
    directorProductions: number;
  };
  onClose: () => void;
  onMerged: (targetName: string) => void;
}

export default function PersonMergeRenameModal({
  sourceName,
  counts,
  onClose,
  onMerged,
}: PersonMergeRenameModalProps) {
  const [targetName, setTargetName] = useState('');
  const [keepSourceAsAlias, setKeepSourceAsAlias] = useState(true);
  const [suggestions, setSuggestions] = useState<PeopleDirectoryCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, submitting]);

  useEffect(() => {
    const clean = targetName.trim();
    if (clean.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      const rows = await searchPeopleForMerge(clean, sourceName);
      if (!cancelled) {
        setSuggestions(rows);
        setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [targetName, sourceName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanTarget = targetName.trim();
    if (!cleanTarget) {
      setErrorMsg('نام جدید یا پدیدآورندهٔ مقصد را وارد کنید.');
      return;
    }
    if (cleanTarget === sourceName.trim()) {
      setErrorMsg('نام مقصد نمی‌تواند دقیقاً با نام فعلی یکسان باشد.');
      return;
    }
    if (!confirmed) {
      setErrorMsg('لطفاً تیک تأیید نهایی تغییر نام / ادغام را فعال کنید.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await renameOrMergePerson(sourceName, cleanTarget, keepSourceAsAlias);
      if (!res.success) {
        setErrorMsg(res.error || 'عملیات تغییر نام یا ادغام ناموفق بود.');
        return;
      }

      const summaryParts: string[] = [];
      if (res.works_updated) summaryParts.push(`${formatPersianNumber(res.works_updated)} اثر`);
      if (res.editions_updated) summaryParts.push(`${formatPersianNumber(res.editions_updated)} ترجمه`);
      if (res.productions_updated) summaryParts.push(`${formatPersianNumber(res.productions_updated)} اجرا`);

      toast.success(
        summaryParts.length > 0
          ? `«${sourceName}» به «${res.target_person_name || cleanTarget}» منتقل شد (${summaryParts.join('، ')}).`
          : `نام پدیدآورنده به «${res.target_person_name || cleanTarget}» به‌روزرسانی شد.`
      );
      onMerged(res.target_person_name || cleanTarget);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-merge-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-surface border border-border rounded-2xl shadow-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-start gap-2.5">
            <GitMerge className="w-5 h-5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 id="person-merge-title" className="text-lg font-extrabold text-ink">
                تغییر نام یا ادغام پدیدآورنده
              </h2>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                همهٔ آثار، ترجمه‌ها، اجراها، زندگینامه و ادعاهای «<bdi className="font-semibold text-ink">{sourceName}</bdi>» به‌صورت یکجا به نام مقصد منتقل می‌شوند.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="بستن پنجره"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-border text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {/* Impact Summary */}
        <div className="mt-4 p-3.5 rounded-xl bg-subtle border border-border">
          <p className="text-xs font-semibold text-ink-muted mb-1">رکوردهای متأثر از این تغییر:</p>
          <p className="text-sm font-semibold text-ink tabular-nums">
            {formatPersianNumber(counts.playwrightWorks)} اثر تألیفی
            {' · '}
            {formatPersianNumber(counts.translatorEditions)} نسخهٔ ترجمه
            {' · '}
            {formatPersianNumber(counts.directorProductions)} اجرای صحنه‌ای
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-sm text-danger font-medium">
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="merge-target-name" className="block text-xs font-semibold text-ink mb-1.5">
              نام جدید یا پدیدآورندهٔ مقصد برای ادغام
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                id="merge-target-name"
                type="text"
                value={targetName}
                onChange={(e) => {
                  const next = e.target.value;
                  setTargetName(next);
                  setConfirmed(false);
                  if (next.trim().length < 2) {
                    setSuggestions([]);
                    setSearching(false);
                  }
                }}
                placeholder="نام استاندارد جدید را بنویسید یا از فهرست موجود انتخاب کنید..."
                className="w-full min-h-[44px] ps-9 pe-3.5 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              />
            </div>

            {searching && <p className="text-xs text-ink-muted mt-1.5">در حال جست‌وجوی پدیدآورندگان موجود…</p>}

            {suggestions.length > 0 && (
              <div className="mt-2 border border-border rounded-xl bg-subtle/60 divide-y divide-border max-h-48 overflow-y-auto">
                {suggestions.map((cand) => (
                  <button
                    key={cand.person_name}
                    type="button"
                    onClick={() => {
                      setTargetName(cand.person_name);
                      setSuggestions([]);
                    }}
                    className="w-full px-3 py-2 text-start hover:bg-accent-soft transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">
                        <bdi>{cand.person_name}</bdi>
                      </p>
                      {cand.latin_names.length > 0 && (
                        <p className="text-xs text-ink-muted truncate" dir="ltr">
                          {cand.latin_names.join(' / ')}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-ink-muted tabular-nums shrink-0">
                      {formatPersianNumber(cand.work_count)} اثر
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-subtle/60 border border-border cursor-pointer">
            <input
              type="checkbox"
              checked={keepSourceAsAlias}
              onChange={(e) => setKeepSourceAsAlias(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-accent border-border-strong focus:ring-accent"
            />
            <span className="text-xs text-ink leading-relaxed">
              <strong className="font-semibold">نگه‌داشتن «<bdi>{sourceName}</bdi>» به‌عنوان نام جایگزین (Alias)</strong>
              <span className="block text-ink-muted mt-0.5">
                با فعال بودن این گزینه، پیوندها و جست‌وجوهای قدیمی به صفحهٔ مقصد هدایت می‌شوند.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-warning-soft border border-warning/30 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-accent border-border-strong focus:ring-accent"
            />
            <span className="text-xs text-ink leading-relaxed flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
              <span>
                تأیید می‌کنم که تغییر نام / ادغام در سراسر پایگاه داده اعمال شود و تاریخچهٔ آن ثبت گردد.
              </span>
            </span>
          </label>

          <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-sm font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting || !targetName.trim() || !confirmed}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'در حال اعمال...' : 'اجرای تغییر نام / ادغام'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
