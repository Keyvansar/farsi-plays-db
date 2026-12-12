import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, RefreshCw, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { sanitizeUrl } from '../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear, mirrorHorizontalInRTL } from '../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getFlagTypeLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../constants/editionConstants';
import Modal from './ui/Modal';
import { invalidateCatalogQueries } from '../utils/cacheInvalidation';
import { toast } from 'sonner';
import type { PendingSubmission } from '../types';

interface MutationResultItem {
  id: string;
  success: boolean;
  errorMessage: string | null;
}

interface ModerationContext {
  previousSubmissions?: PendingSubmission[];
}

function formatDiffValue(
  fieldName: string | null | undefined,
  val: unknown,
  extra?: { calendar?: string | null }
): string {
  if (!val) return '(خالی)';
  const str = String(val).trim();
  if (!str) return '(خالی)';
  if (fieldName === 'publication_status') {
    return getPublicationStatusLabel(str);
  }
  if (fieldName === 'original_year' && /^-?\d+$/.test(str)) {
    const cal = extra?.calendar === 'solar' || extra?.calendar === 'gregorian' ? extra.calendar : null;
    return formatWrittenYear(Number(str), undefined, cal);
  }
  if (fieldName === 'original_year_calendar') {
    if (str === 'solar') return 'خورشیدی (ه‍.ش)';
    if (str === 'gregorian') return 'میلادی';
  }
  if (fieldName === 'cast_age_groups') {
    return str
      .split(/[,،]/)
      .map((item) => getCastAgeGroupLabel(item.trim()))
      .filter(Boolean)
      .join('، ');
  }
  return str;
}

const TABS = [
  { key: 'all', label: 'همه' },
  { key: 'edit_suggestion', label: 'پیشنهاد ویرایش' },
  { key: 'new_submission', label: 'ثبت جدید' },
  { key: 'delete_suggestion', label: 'پیشنهاد حذف' },
  { key: 'flag', label: 'گزارش خطا' },
];

const TYPE_STYLES: Record<string, { badge: string; border: string; label: string }> = {
  direct_edit: { badge: 'bg-success-soft text-success', border: 'border-border', label: 'ویرایش مستقیم' },
  edit_suggestion: { badge: 'bg-accent-soft text-accent', border: 'border-border', label: 'پیشنهاد ویرایش' },
  new_submission: { badge: 'bg-accent-soft text-accent', border: 'border-border', label: 'ثبت اثر جدید' },
  delete_suggestion: { badge: 'bg-warning-soft text-warning', border: 'border-border', label: 'پیشنهاد حذف' },
  flag: { badge: 'bg-danger-soft text-danger', border: 'border-border', label: 'گزارش خطا' },
};

// 🆕 Query key for cache management
const PENDING_QUERY_KEY = ['pending_submissions'];

// 🆕 Fetch function (extracted for useQuery)
async function fetchPendingSubmissions(): Promise<PendingSubmission[]> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase
    .from('pending_submissions')
    .select('*')
    .eq('status', 'pending')
    .order('submitted_at', { ascending: false });

  if (error) throw error;
  return (data || []) as PendingSubmission[];
}

export default function ModerationView() {
  const queryClient = useQueryClient();

  // 🆕 Data fetching with React Query
  const { data: submissions = [], isLoading: loading, isError, refetch } = useQuery({
    queryKey: PENDING_QUERY_KEY,
    queryFn: fetchPendingSubmissions,
  });

  // 🆕 Approve mutation
  const approveMutation = useMutation<MutationResultItem[], Error, string[], ModerationContext>({
    mutationFn: async (ids) => {
      if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست');
      const results: MutationResultItem[] = [];
      for (const id of ids) {
        const { data, error } = await supabase.rpc('approve_pending_submission', { submission_id: id });
        const ok = !error && Boolean(data?.success);
        if (!ok) {
          console.error('Approve RPC failed:', id, error?.message || data?.error);
        }
        results.push({ id, success: ok, errorMessage: error?.message || data?.error || null });
      }
      return results;
    },
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: PENDING_QUERY_KEY });
      const previousSubmissions = queryClient.getQueryData<PendingSubmission[]>(PENDING_QUERY_KEY);
      queryClient.setQueryData<PendingSubmission[]>(PENDING_QUERY_KEY, (old) =>
        (old || []).filter((s) => !ids.includes(s.id))
      );
      return { previousSubmissions };
    },
    onSuccess: (results, _ids, context) => {
      const failedIds = new Set(results.filter((r) => !r.success).map((r) => r.id));
      const successCount = results.length - failedIds.size;
      const errorCount = failedIds.size;

      if (failedIds.size > 0 && context?.previousSubmissions) {
        const failedItems = context.previousSubmissions.filter((s) => failedIds.has(s.id));
        queryClient.setQueryData<PendingSubmission[]>(PENDING_QUERY_KEY, (old) => [...failedItems, ...(old || [])]);
      }

      if (errorCount === 0) {
        toast.success(`${formatPersianNumber(successCount)} مورد با موفقیت تایید شد.`);
      } else if (successCount === 0) {
        const firstErr = results.find((r) => r.errorMessage)?.errorMessage;
        toast.error(firstErr ? `خطا در تایید: ${firstErr}` : 'تایید موارد انتخاب‌شده ناموفق بود.');
      } else {
        toast.warning(`${formatPersianNumber(successCount)} تایید شد، ${formatPersianNumber(errorCount)} خطا داشت.`);
      }
      setSelectedIds(new Set());
    },
    onError: (err, _ids, context) => {
      if (context?.previousSubmissions !== undefined) {
        queryClient.setQueryData(PENDING_QUERY_KEY, context.previousSubmissions);
      }
      console.error('Approve error:', err);
      toast.error('خطا در پردازش درخواست‌ها. لطفاً دوباره تلاش کنید.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: PENDING_QUERY_KEY });
      invalidateCatalogQueries(queryClient);
      setProcessingIds(new Set());
    },
  });

  // 🆕 Reject mutation
  const rejectMutation = useMutation<MutationResultItem[], Error, { ids: string[]; reason: string }, ModerationContext>({
    mutationFn: async ({ ids, reason }) => {
      if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست');
      const results: MutationResultItem[] = [];
      for (const id of ids) {
        const { data, error } = await supabase.rpc('reject_pending_submission', { submission_id: id, reason });
        const ok = !error && Boolean(data?.success);
        if (!ok) {
          console.error('Reject RPC failed:', id, error?.message || data?.error);
        }
        results.push({ id, success: ok, errorMessage: error?.message || data?.error || null });
      }
      return results;
    },
    onMutate: async ({ ids }) => {
      await queryClient.cancelQueries({ queryKey: PENDING_QUERY_KEY });
      const previousSubmissions = queryClient.getQueryData<PendingSubmission[]>(PENDING_QUERY_KEY);
      queryClient.setQueryData<PendingSubmission[]>(PENDING_QUERY_KEY, (old) =>
        (old || []).filter((s) => !ids.includes(s.id))
      );
      return { previousSubmissions };
    },
    onSuccess: (results, _variables, context) => {
      const failedIds = new Set(results.filter((r) => !r.success).map((r) => r.id));
      const successCount = results.length - failedIds.size;
      const errorCount = failedIds.size;

      if (failedIds.size > 0 && context?.previousSubmissions) {
        const failedItems = context.previousSubmissions.filter((s) => failedIds.has(s.id));
        queryClient.setQueryData<PendingSubmission[]>(PENDING_QUERY_KEY, (old) => [...failedItems, ...(old || [])]);
      }

      if (errorCount === 0) {
        toast.success(`${formatPersianNumber(successCount)} مورد رد شد.`);
      } else if (successCount === 0) {
        const firstErr = results.find((r) => r.errorMessage)?.errorMessage;
        toast.error(firstErr ? `خطا در رد درخواست: ${firstErr}` : 'رد کردن موارد انتخاب‌شده ناموفق بود.');
      } else {
        toast.warning(`${formatPersianNumber(successCount)} مورد رد شد، ${formatPersianNumber(errorCount)} مورد خطا داشت.`);
      }
      setSelectedIds(new Set());
    },
    onError: (err, _variables, context) => {
      if (context?.previousSubmissions !== undefined) {
        queryClient.setQueryData(PENDING_QUERY_KEY, context.previousSubmissions);
      }
      console.error('Reject error:', err);
      toast.error('خطا در رد کردن درخواست‌ها.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: PENDING_QUERY_KEY });
      setProcessingIds(new Set());
    },
  });

  // UI state
  const [activeTab, setActiveTab] = useState<string>('all');
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectModalIds, setRejectModalIds] = useState<string[] | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  const filtered = activeTab === 'all'
    ? submissions
    : submissions.filter((s) => s.action_type === activeTab);

  // ===== SELECTION =====
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((s) => s.id)));
  };

  // ===== BULK ACTIONS (using mutations) =====
  const bulkApprove = (ids: string[]) => {
    if (ids.length === 0) return;
    setProcessingIds(new Set(ids));
    approveMutation.mutate(ids);
  };

  const bulkReject = (ids: string[]) => {
    if (ids.length === 0) return;
    setRejectModalIds(ids);
    setRejectReason('');
  };

  const handleConfirmReject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rejectModalIds || rejectModalIds.length === 0) return;
    setProcessingIds(new Set(rejectModalIds));
    rejectMutation.mutate({ ids: rejectModalIds, reason: rejectReason.trim() });
    setRejectModalIds(null);
    setRejectReason('');
  };

  // ===== COMPREHENSIVE PAYLOAD RENDERER =====
  const renderPayload = (sub: PendingSubmission) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = sub.payload as Record<string, any> | null;
    if (!p) return null;

    const Field = ({ label, value, dir }: { label: string; value: unknown; dir?: string }) => {
      if (!value && value !== 0 && value !== false) return null;
      return (
        <div className="flex justify-between items-start py-1.5 border-b border-border last:border-0">
          <span className="text-xs text-ink-muted shrink-0">{label}:</span>
          <span className="text-sm text-ink font-medium text-end" dir={dir || 'auto'}>
            <bdi>{Array.isArray(value) ? value.join('، ') : String(value)}</bdi>
          </span>
        </div>
      );
    };

    if (sub.action_type === 'delete_suggestion') {
      const reasonLabels: Record<string, string> = { duplicate: 'تکراری', spam: 'اسپم', fake: 'جعلی', other: 'دلایل دیگر' };
      return (
        <div className="mt-3 p-4 bg-warning-soft rounded-lg border border-warning/30">
          <p className="text-sm font-bold text-warning mb-2">پیشنهاد حذف</p>
          <Field label="اثر" value={p.title_fa} />
          {p.delete_reasons?.length > 0 && (
            <Field label="دلایل" value={(p.delete_reasons as string[]).map((r) => reasonLabels[r] || r)} />
          )}
          {p.other_reason && <Field label="توضیحات" value={p.other_reason} />}
        </div>
      );
    }

    if (sub.action_type === 'flag') {
      return (
        <div className="mt-3 p-4 bg-danger-soft rounded-lg border border-border">
          <p className="text-sm font-bold text-danger mb-2">گزارش خطا</p>
          <Field label="نوع خطا" value={getFlagTypeLabel(p.flag_type || 'other')} />
          {p.description && <Field label="توضیحات" value={p.description} />}
          {p.field_name && <Field label="فیلد مربوطه" value={p.field_name} />}
          {p.current_value && <Field label="مقدار فعلی" value={String(p.current_value)} />}
        </div>
      );
    }

    if (sub.action_type === 'direct_edit' || sub.action_type === 'edit_suggestion') {
      return (
        <div className="mt-3">
          <p className="text-sm font-medium text-ink mb-2">
            فیلد: <strong>{p.field_label || sub.field_name}</strong>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
            <div className="p-3 bg-danger-soft rounded-lg border border-danger/25">
              <p className="text-xs text-danger font-medium mb-1">مقدار فعلی:</p>
              <p className="text-sm text-ink break-words">{formatDiffValue(sub.field_name, p.current_value)}</p>
            </div>
            <div className="p-3 bg-success-soft rounded-lg border border-success/25">
              <p className="text-xs text-success font-medium mb-1">مقدار پیشنهادی:</p>
              <p className="text-sm text-ink break-words">
                {formatDiffValue(sub.field_name, p.new_value, { calendar: p.original_year_calendar })}
              </p>
            </div>
          </div>
          {p.note && <p className="text-xs text-ink-muted mt-2">{p.note}</p>}
        </div>
      );
    }

    if (p.submission_kind === 'collection' && p.book && Array.isArray(p.plays)) {
      const colBook = p.book as Record<string, unknown>;
      const colPlays = p.plays as Array<Record<string, unknown>>;
      return (
        <div className="mt-3 space-y-3">
          <div className="bg-accent-soft/40 rounded-lg p-3 border border-accent/25">
            <p className="text-xs font-bold text-accent mb-2">
              کتاب مجموعه ({formatPersianNumber(colPlays.length)} نمایشنامهٔ مجزا ساخته می‌شود)
            </p>
            <Field label="عنوان کتاب" value={colBook.title_fa} />
            {Boolean(colBook.publisher) && <Field label="ناشر" value={colBook.publisher} />}
            {Boolean(colBook.publication_year_solar) && (
              <Field label="سال شمسی" value={formatPersianYear(colBook.publication_year_solar as number)} />
            )}
            {Boolean(colBook.isbn) && <Field label="شابک" value={colBook.isbn} dir="ltr" />}
            {Boolean(colBook.total_page_count) && (
              <Field label="کل صفحات" value={formatPersianNumber(colBook.total_page_count as number)} />
            )}
          </div>
          <div className="bg-subtle rounded-lg p-3 border border-border space-y-2">
            <p className="text-xs font-bold text-accent">نمایشنامه‌های داخل کتاب:</p>
            <ol className="space-y-1.5 text-sm">
              {colPlays.map((pl, idx) => (
                <li key={idx} className="p-2 rounded-lg bg-surface border border-border/70">
                  <span className="font-bold text-ink">
                    {formatPersianNumber(idx + 1)}. {String(pl.title_fa || '')}
                  </span>
                  <div className="text-xs text-ink-muted mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                    {Array.isArray(pl.playwright_fa) && pl.playwright_fa.length > 0 && (
                      <span>نویسنده: {(pl.playwright_fa as string[]).join('، ')}</span>
                    )}
                    {Array.isArray(pl.translator_fa) && pl.translator_fa.length > 0 && (
                      <span>مترجم: {(pl.translator_fa as string[]).join('، ')}</span>
                    )}
                    {Boolean(pl.page_range) && <span>صفحات: {String(pl.page_range)}</span>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-3 space-y-3">
        <div className="bg-subtle rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">اطلاعات اصلی</p>
          <Field label="عنوان" value={p.title_fa} />
          <Field label="نویسنده" value={p.playwright_fa} />
          {p.playwright_latin && p.playwright_latin.length > 0 && <Field label="نام لاتین نویسنده" value={p.playwright_latin} dir="ltr" />}
          <Field label="زبان اصلی" value={getSourceLanguageLabel(p.source_language)} />
          {p.translator_fa && p.translator_fa.length > 0 && <Field label="مترجم" value={p.translator_fa} />}
          {p.original_title && <Field label="عنوان به زبان اصلی" value={p.original_title} dir="auto" />}
          {p.title_en && <Field label="نام انگلیسی / شناخته‌شده" value={p.title_en} dir="ltr" />}
        </div>

        <div className="bg-subtle rounded-lg p-3 border border-border">
          <p className="text-xs font-bold text-accent mb-2">نشر</p>
          <Field label="وضعیت انتشار" value={getPublicationStatusLabel(p.publication_status)} />
          {p.publisher && <Field label="ناشر" value={p.publisher} />}
          {p.publication_year_solar && <Field label="سال شمسی" value={formatPersianYear(p.publication_year_solar)} />}
          {p.publication_year_gregorian && <Field label="سال میلادی" value={formatPersianYear(p.publication_year_gregorian)} />}
          {p.original_year && <Field label="تاریخ نگارش" value={formatWrittenYear(p.original_year, p.source_language, p.original_year_calendar)} />}
          {p.isbn && <Field label="شابک" value={p.isbn} dir="ltr" />}
          {p.page_count && <Field label="صفحات" value={formatPersianNumber(p.page_count)} />}
          {p.is_in_collection && <Field label="مجموعه" value={p.collection_title || 'بله'} />}
        </div>

        {(p.cast_men || p.cast_women || p.cast_nonspecific || p.cast_total || p.duration_minutes || p.cast_age_groups?.length > 0) && (
          <div className="bg-subtle rounded-lg p-3 border border-border">
            <p className="text-xs font-bold text-accent mb-2">بازیگران و اجرا</p>
            <div className="flex gap-4 text-sm flex-wrap tabular-nums">
              {p.cast_men != null && <span>مرد: <strong>{formatPersianNumber(p.cast_men)}</strong></span>}
              {p.cast_women != null && <span>زن: <strong>{formatPersianNumber(p.cast_women)}</strong></span>}
              {p.cast_nonspecific != null && <span>نامشخص: <strong>{formatPersianNumber(p.cast_nonspecific)}</strong></span>}
              {p.cast_total != null && <span>مجموع: <strong>{formatPersianNumber(p.cast_total)}</strong></span>}
              {p.duration_minutes != null && <span>زمان اجرا: <strong>{formatPersianNumber(p.duration_minutes)} دقیقه</strong></span>}
            </div>
            {p.cast_age_groups?.length > 0 && (
              <div className="mt-2">
                <Field label="رده‌های سنی" value={p.cast_age_groups.map(getCastAgeGroupLabel)} />
              </div>
            )}
          </div>
        )}

        {p.synopsis && (
          <div className="bg-subtle rounded-lg p-3 border border-border">
            <p className="text-xs font-bold text-accent mb-2">خلاصه</p>
            <p className="text-sm text-ink leading-relaxed">{p.synopsis}</p>
          </div>
        )}

        {p.tags?.length > 0 && (
          <div className="bg-subtle rounded-lg p-3 border border-border">
            <p className="text-xs font-bold text-accent mb-2">برچسب‌ها</p>
            <div className="flex flex-wrap gap-1.5">
              {p.tags.map((tag: string, i: number) => (
                <span key={i} className="px-2 py-0.5 bg-accent-soft text-accent rounded-full text-xs">{tag}</span>
              ))}
            </div>
          </div>
        )}

        {p.external_references?.length > 0 && (
          <div className="bg-subtle rounded-lg p-3 border border-border">
            <p className="text-xs font-bold text-accent mb-2">لینک‌های خارجی</p>
            <div className="space-y-1.5">
              {p.external_references.map((ref: { url: string; title?: string }, i: number) => {
                const safeHref = sanitizeUrl(ref.url);
                if (safeHref === 'about:blank') {
                  return (
                    <span key={i} className="block text-xs text-ink-muted truncate" dir="ltr">
                      {ref.url}
                    </span>
                  );
                }
                return (
                  <a
                    key={i}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block text-xs text-accent hover:underline truncate"
                  >
                    {ref.title ? (
                      <>
                        <span className="font-semibold text-ink">{ref.title}</span>
                        <span className="text-ink-muted mx-1.5" aria-hidden="true">•</span>
                        <bdi dir="ltr">{ref.url}</bdi>
                      </>
                    ) : (
                      <bdi dir="ltr">{ref.url}</bdi>
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {(p.submitter_name || p.submitter_email) && (
          <div className="bg-accent-soft rounded-lg p-3 border border-accent/25">
            <p className="text-xs font-bold text-accent mb-2">ثبت‌کننده</p>
            <Field label="نام" value={p.submitter_name} />
            {p.submitter_email && <Field label="ایمیل" value={p.submitter_email} dir="ltr" />}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <main role="status" aria-live="polite" className="text-center py-12 text-ink-muted">
        در حال بارگذاری...
      </main>
    );
  }

  if (isError) {
    return (
      <main role="alert" className="surface-card rounded-xl p-8 text-center space-y-4" dir="rtl">
        <p className="text-sm font-medium text-danger">
          خطا در بارگذاری کارتابل بررسی. لطفاً اتصال را بررسی کنید و دوباره تلاش کنید.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-medium transition-colors cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>تلاش مجدد</span>
        </button>
      </main>
    );
  }

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (dir === 'next' || dir === 'prev') {
      e.preventDefault();
      const nextIdx = dir === 'next' ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[nextIdx].key);
      setSelectedIds(new Set());
    }
  };

  return (
    <main className="surface-card rounded-xl p-5 sm:p-6" dir="rtl">
      <h1 className="text-2xl font-bold text-ink mb-6">کارتابل بررسی</h1>

      <div role="tablist" aria-label="فیلتر نوع درخواست‌ها" className="flex gap-2 mb-4 overflow-x-auto pb-2">
        {TABS.map((tab, idx) => {
          const count = tab.key === 'all'
            ? submissions.length
            : submissions.filter((s) => s.action_type === tab.key).length;
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => { setActiveTab(tab.key); setSelectedIds(new Set()); }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`min-h-[38px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${isSelected
                  ? 'bg-accent text-accent-fg'
                  : 'bg-subtle text-ink-muted hover:text-ink hover:bg-border/40'
                }`}
            >
              {tab.label}
              {count > 0 && (
                <span
                  className={`ms-1.5 px-1.5 py-0.5 rounded text-xs tabular-nums ${
                    isSelected ? 'bg-accent-fg/20' : 'bg-surface border border-border text-ink'
                  }`}
                >
                  {formatPersianNumber(count)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-subtle rounded-lg border border-border flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <input
              type="checkbox"
              checked={selectedIds.size === filtered.length && filtered.length > 0}
              onChange={toggleSelectAll}
              className="rounded accent-accent"
            />
            <span>انتخاب همه</span>
          </label>

          <span className="h-4 w-px bg-border-strong" aria-hidden="true" />
          <span className="text-sm text-ink-muted tabular-nums">{formatPersianNumber(selectedIds.size)} انتخاب شده</span>

          <div className="flex gap-2 ms-auto flex-wrap">
            {selectedIds.size > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => bulkApprove([...selectedIds])}
                  disabled={processingIds.size > 0}
                  className="min-h-[36px] px-3 py-1.5 bg-success text-accent-fg rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                >
                  تایید انتخاب‌شده‌ها ({formatPersianNumber(selectedIds.size)})
                </button>
                <button
                  type="button"
                  onClick={() => bulkReject([...selectedIds])}
                  disabled={processingIds.size > 0}
                  className="min-h-[36px] px-3 py-1.5 bg-danger text-accent-fg rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                >
                  رد انتخاب‌شده‌ها ({formatPersianNumber(selectedIds.size)})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[36px] px-3 py-1.5 bg-surface border border-border text-ink-muted hover:text-ink rounded-lg text-xs font-medium transition-colors cursor-pointer"
                >
                  لغو انتخاب
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => bulkApprove(filtered.map((s) => s.id))}
              disabled={processingIds.size > 0}
              className="min-h-[36px] px-3 py-1.5 bg-success-soft text-success border border-success/25 rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
            >
              تایید همه ({formatPersianNumber(filtered.length)})
            </button>
            <button
              type="button"
              onClick={() => bulkReject(filtered.map((s) => s.id))}
              disabled={processingIds.size > 0}
              className="min-h-[36px] px-3 py-1.5 bg-danger-soft text-danger border border-danger/25 rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
            >
              رد همه ({formatPersianNumber(filtered.length)})
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 && !loading && (
        <div className="text-center py-12 text-ink-muted border border-dashed border-border-strong rounded-xl">
          موردی برای بررسی وجود ندارد.
        </div>
      )}

      <div className="space-y-4">
        {filtered.map((sub) => {
          const style = TYPE_STYLES[sub.action_type] || TYPE_STYLES.new_submission;
          const isExpanded = expandedId === sub.id;
          const isSelected = selectedIds.has(sub.id);
          const isProcessing = processingIds.has(sub.id);

          const bookTitle =
            sub.payload?.book && typeof sub.payload.book === 'object'
              ? (sub.payload.book as { title_fa?: string }).title_fa
              : undefined;
          const rowTitle = String(
            sub.payload?.title_fa || bookTitle || sub.payload?.field_label || sub.field_name || '—'
          );

          return (
            <div key={sub.id} className={`border rounded-xl overflow-hidden transition-colors duration-150 ${style.border} ${isSelected ? 'ring-2 ring-accent' : ''}`}>
              <div className="p-4 bg-subtle flex items-center gap-3">
                <input
                  type="checkbox"
                  aria-label={`انتخاب ${rowTitle === '—' ? 'درخواست' : rowTitle}`}
                  checked={isSelected}
                  onChange={() => toggleSelect(sub.id)}
                  className="w-5 h-5 rounded text-accent border-border-strong focus:ring-accent shrink-0"
                />

                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                  aria-expanded={isExpanded}
                  className="flex-1 min-w-0 flex flex-wrap justify-between items-center gap-2 text-start cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${style.badge}`}>
                      {style.label}
                    </span>
                    <span className="font-bold text-ink text-sm truncate">
                      <bdi>{rowTitle}</bdi>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-ink-muted tabular-nums">{new Date(sub.submitted_at).toLocaleString('fa-IR')}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${isExpanded ? 'rotate-180 text-accent' : ''}`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </div>

              {isExpanded && (
                <div className="p-4 border-t border-border">
                  {renderPayload(sub)}
                </div>
              )}

              <div className="p-4 border-t border-border flex gap-3">
                <button
                  type="button"
                  onClick={() => bulkApprove([sub.id])}
                  disabled={isProcessing}
                  className="flex-1 min-h-[42px] py-2 bg-success text-accent-fg rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>{isProcessing ? 'در حال ثبت…' : 'تایید'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => bulkReject([sub.id])}
                  disabled={isProcessing}
                  className="flex-1 min-h-[42px] py-2 bg-surface text-danger border border-danger/30 rounded-lg font-bold hover:bg-danger-soft disabled:opacity-50 transition-colors text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>{isProcessing ? 'در حال ثبت…' : 'رد'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {rejectModalIds && (
        <Modal
          onClose={() => {
            setRejectModalIds(null);
            setRejectReason('');
          }}
          title={rejectModalIds.length > 1 ? `رد ${formatPersianNumber(rejectModalIds.length)} مورد انتخاب‌شده` : 'رد درخواست'}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleConfirmReject} className="p-6 space-y-4">
            <div>
              <label htmlFor="moderation-reject-reason" className="block text-sm font-medium text-ink mb-1.5">
                دلیل رد کردن (اختیاری)
              </label>
              <textarea
                id="moderation-reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="در صورت نیاز، توضیح کوتاهی بنویسید…"
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectModalIds(null);
                  setRejectReason('');
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-border text-sm font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-lg bg-danger text-accent-fg text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                تایید و رد درخواست
              </button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}