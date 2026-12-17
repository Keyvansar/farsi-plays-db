import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, ExternalLink, RefreshCw, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../utils/bilingual';
import { getPersonProfilePath } from '../constants/editionConstants';
import Modal from './ui/Modal';
import { invalidateAccountQueries, invalidateCatalogQueries } from '../utils/cacheInvalidation';
import {
  fetchPersonClaimsForModeration,
  isAccountMigrationMissingError,
  reviewPersonClaim,
} from './account/accountActions';
import { extractErrorMessage } from '../utils/formErrorUtils';
import { toast } from 'sonner';
import TaxonomyModerationTab from './moderation/TaxonomyModerationTab';
import SubmissionPayloadDetails from './moderation/SubmissionPayloadDetails';
import FlaggedEditionsTab from './moderation/FlaggedEditionsTab';
import PersonClaimsTab from './moderation/PersonClaimsTab';
import type { FlaggedEditionItem, PendingSubmission, PersonProfileClaim } from '../types';

interface MutationResultItem {
  id: string;
  success: boolean;
  errorMessage: string | null;
}

interface ModerationContext {
  previousSubmissions?: PendingSubmission[];
}

const TABS = [
  { key: 'all', label: 'همه' },
  { key: 'edit_suggestion', label: 'پیشنهاد ویرایش' },
  { key: 'new_submission', label: 'ثبت جدید' },
  { key: 'delete_suggestion', label: 'پیشنهاد حذف' },
  { key: 'flag', label: 'گزارش خطا' },
  { key: 'flagged_editions', label: 'آثار و اجراهای گزارش‌شده / تأییدنشده' },
  { key: 'person_claims', label: 'اتصال پروفایل نویسنده/مترجم' },
  { key: 'taxonomy', label: 'استانداردسازی برچسب‌ها' },
];

const TYPE_STYLES: Record<string, { badge: string; border: string; label: string }> = {
  direct_edit: { badge: 'bg-success-soft text-success', border: 'border-border', label: 'ویرایش مستقیم' },
  edit_suggestion: { badge: 'bg-accent-soft text-accent', border: 'border-border', label: 'پیشنهاد ویرایش' },
  new_submission: { badge: 'bg-accent-soft text-accent', border: 'border-border', label: 'ثبت اثر جدید' },
  delete_suggestion: { badge: 'bg-warning-soft text-warning', border: 'border-border', label: 'پیشنهاد حذف' },
  flag: { badge: 'bg-danger-soft text-danger', border: 'border-border', label: 'گزارش خطا' },
};

const PENDING_QUERY_KEY = ['pending_submissions'];
const FLAGGED_EDITIONS_QUERY_KEY = ['flagged_editions'];
const PERSON_CLAIMS_QUERY_KEY = ['person_claims_moderation'];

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

async function fetchFlaggedEditions(): Promise<FlaggedEditionItem[]> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const { data, error } = await supabase.rpc('get_flagged_editions');
  if (error) throw error;
  return (data || []) as FlaggedEditionItem[];
}

export default function ModerationView() {
  const queryClient = useQueryClient();

  const { data: submissions = [], isLoading: loading, isError, refetch } = useQuery({
    queryKey: PENDING_QUERY_KEY,
    queryFn: fetchPendingSubmissions,
  });

  const {
    data: flaggedEditions = [],
    isLoading: loadingFlagged,
    isError: errorFlagged,
    refetch: refetchFlagged,
  } = useQuery({
    queryKey: FLAGGED_EDITIONS_QUERY_KEY,
    queryFn: fetchFlaggedEditions,
  });

  const {
    data: personClaims = [],
    isLoading: loadingClaims,
    isError: errorClaims,
    error: claimsErrorObj,
    refetch: refetchClaims,
  } = useQuery<PersonProfileClaim[]>({
    queryKey: PERSON_CLAIMS_QUERY_KEY,
    queryFn: fetchPersonClaimsForModeration,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });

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

  const moderateFlaggedMutation = useMutation<
    { success?: boolean; error?: string },
    Error,
    { editionId: string; action: 'verify_restore' | 'keep_hidden' | 'delete' }
  >({
    mutationFn: async ({ editionId, action }) => {
      if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست');
      const { data, error } = await supabase.rpc('moderate_flagged_edition', {
        p_edition_id: editionId,
        p_action: action,
      });
      if (error) throw error;
      const result = (data || {}) as { success?: boolean; error?: string };
      if (!result.success) {
        throw new Error(result.error || 'عملیات ناموفق بود.');
      }
      return result;
    },
    onSuccess: (_data, { action }) => {
      if (action === 'verify_restore') {
        toast.success('اثر تأیید و در فهرست عمومی منتشر شد.');
      } else if (action === 'keep_hidden') {
        toast.success('اثر در حالت مخفی نگه داشته شد.');
      } else {
        toast.success('اثر با موفقیت حذف شد.');
      }
      setConfirmDeleteEditionId(null);
      queryClient.invalidateQueries({ queryKey: FLAGGED_EDITIONS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PENDING_QUERY_KEY });
      invalidateCatalogQueries(queryClient);
    },
    onError: (err) => {
      console.error('Moderate flagged edition error:', err);
      toast.error(err.message || 'خطا در اعمال عملیات.');
    },
    onSettled: () => {
      setModeratingEditionId(null);
    },
  });

  const reviewClaimMutation = useMutation<
    void,
    Error,
    { claimId: string; decision: 'approved' | 'rejected'; reviewNotes?: string }
  >({
    mutationFn: reviewPersonClaim,
    onSuccess: (_data, { decision }) => {
      toast.success(
        decision === 'approved'
          ? 'اتصال پروفایل تأیید شد.'
          : 'درخواست اتصال پروفایل رد شد.'
      );
      queryClient.invalidateQueries({ queryKey: PERSON_CLAIMS_QUERY_KEY });
      invalidateAccountQueries(queryClient);
    },
    onError: (err) => {
      toast.error(extractErrorMessage(err, 'خطا در بررسی درخواست اتصال'));
    },
    onSettled: () => {
      setReviewingClaimId(null);
    },
  });

  const [activeTab, setActiveTab] = useState<string>('all');
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectModalIds, setRejectModalIds] = useState<string[] | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [moderatingEditionId, setModeratingEditionId] = useState<string | null>(null);
  const [confirmDeleteEditionId, setConfirmDeleteEditionId] = useState<string | null>(null);
  const [reviewingClaimId, setReviewingClaimId] = useState<string | null>(null);
  const [claimNotesMap, setClaimNotesMap] = useState<Record<string, string>>({});

  const filtered =
    activeTab === 'all'
      ? submissions
      : activeTab === 'flagged_editions' || activeTab === 'person_claims'
        ? []
        : submissions.filter((s) => s.action_type === activeTab);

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
          const count =
            tab.key === 'all'
              ? submissions.length
              : tab.key === 'flagged_editions'
                ? flaggedEditions.length
                : tab.key === 'person_claims'
                  ? personClaims.length
                  : tab.key === 'taxonomy'
                    ? 0
                    : submissions.filter((s) => s.action_type === tab.key).length;
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveTab(tab.key);
                setSelectedIds(new Set());
              }}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`min-h-[38px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isSelected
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

      {activeTab === 'flagged_editions' ? (
        <FlaggedEditionsTab
          flaggedEditions={flaggedEditions}
          loading={loadingFlagged}
          isError={errorFlagged}
          onRefetch={() => refetchFlagged()}
          moderatingEditionId={moderatingEditionId}
          confirmDeleteEditionId={confirmDeleteEditionId}
          onRequestDeleteConfirm={(editionId) => setConfirmDeleteEditionId(editionId)}
          onCancelDeleteConfirm={() => setConfirmDeleteEditionId(null)}
          onModerate={(editionId, action) => {
            setModeratingEditionId(editionId);
            moderateFlaggedMutation.mutate({ editionId, action });
          }}
        />
      ) : activeTab === 'person_claims' ? (
        <PersonClaimsTab
          personClaims={personClaims}
          loading={loadingClaims}
          isError={errorClaims}
          errorObj={claimsErrorObj}
          onRefetch={() => refetchClaims()}
          reviewingClaimId={reviewingClaimId}
          claimNotesMap={claimNotesMap}
          onNoteChange={(claimId, value) =>
            setClaimNotesMap((prev) => ({ ...prev, [claimId]: value }))
          }
          onReview={(claimId, decision, reviewNotes) => {
            setReviewingClaimId(claimId);
            reviewClaimMutation.mutate({ claimId, decision, reviewNotes });
          }}
        />
      ) : activeTab === 'taxonomy' ? (
        <TaxonomyModerationTab />
      ) : (
        <>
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
              <span className="text-sm text-ink-muted tabular-nums">
                {formatPersianNumber(selectedIds.size)} انتخاب شده
              </span>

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
              const stagedPlayTitle =
                sub.payload?.play && typeof sub.payload.play === 'object'
                  ? (sub.payload.play as { title_fa?: string }).title_fa
                  : undefined;
              const bookEditTitle =
                typeof sub.payload?.book_title === 'string' ? sub.payload.book_title : undefined;
              const bookEditId =
                typeof sub.payload?.book_id === 'string' ? sub.payload.book_id : undefined;
              const isBookEditSub = sub.payload?.submission_kind === 'book_edit';
              const isPersonEditSub = sub.payload?.submission_kind === 'person_profile_edit';
              const personEditName =
                typeof sub.payload?.person_name === 'string' ? sub.payload.person_name : undefined;
              const rowTitle = String(
                personEditName ||
                  sub.payload?.title_fa ||
                  stagedPlayTitle ||
                  bookTitle ||
                  bookEditTitle ||
                  sub.payload?.field_label ||
                  sub.field_name ||
                  '—'
              );

              const targetPageHref =
                isPersonEditSub && personEditName
                  ? getPersonProfilePath(personEditName)
                  : isBookEditSub && bookEditId
                    ? `/book/${bookEditId}`
                    : sub.edition_id
                      ? `/play/${sub.edition_id}`
                      : null;
              const targetPageLabel =
                isPersonEditSub && personEditName
                  ? 'مشاهدهٔ صفحهٔ پدیدآورنده'
                  : isBookEditSub && bookEditId
                    ? 'مشاهدهٔ صفحهٔ کتاب'
                    : 'مشاهدهٔ صفحهٔ اثر';

              return (
                <div
                  key={sub.id}
                  className={`border rounded-xl overflow-hidden transition-colors duration-150 ${style.border} ${isSelected ? 'ring-2 ring-accent' : ''}`}
                >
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
                          {isPersonEditSub ? 'مشخصات پدیدآورنده' : isBookEditSub ? 'ویرایش کتاب' : style.label}
                        </span>
                        <span className="font-bold text-ink text-sm truncate">
                          <bdi>{rowTitle}</bdi>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-ink-muted tabular-nums">
                          {new Date(sub.submitted_at).toLocaleString('fa-IR')}
                        </span>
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
                      <SubmissionPayloadDetails submission={sub} />
                    </div>
                  )}

                  <div className="p-4 border-t border-border flex flex-wrap gap-3 items-center">
                    <button
                      type="button"
                      onClick={() => bulkApprove([sub.id])}
                      disabled={isProcessing}
                      className="flex-1 min-h-[42px] py-2 px-3 bg-success text-accent-fg rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                      <span>{isProcessing ? 'در حال ثبت…' : 'تایید'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => bulkReject([sub.id])}
                      disabled={isProcessing}
                      className="flex-1 min-h-[42px] py-2 px-3 bg-surface text-danger border border-danger/30 rounded-lg font-bold hover:bg-danger-soft disabled:opacity-50 transition-colors text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                      <span>{isProcessing ? 'در حال ثبت…' : 'رد'}</span>
                    </button>
                    {targetPageHref && (
                      <a
                        href={targetPageHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3.5 py-2 rounded-lg bg-surface border border-border-strong text-accent text-xs font-semibold hover:bg-accent-soft inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{targetPageLabel}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {rejectModalIds && (
        <Modal
          onClose={() => {
            setRejectModalIds(null);
            setRejectReason('');
          }}
          title={
            rejectModalIds.length > 1
              ? `رد ${formatPersianNumber(rejectModalIds.length)} مورد انتخاب‌شده`
              : 'رد درخواست'
          }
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