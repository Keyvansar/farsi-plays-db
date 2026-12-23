import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../utils/bilingual';
import { matchesFarsiSearch } from '../utils/textUtils';
import { invalidateAccountQueries, invalidateCatalogQueries } from '../utils/cacheInvalidation';
import {
  fetchPersonClaimsForModeration,
  isAccountMigrationMissingError,
  reviewPersonClaim,
} from './account/accountActions';
import { extractErrorMessage } from '../utils/formErrorUtils';
import { toast } from 'sonner';
import TaxonomyModerationTab from './moderation/TaxonomyModerationTab';
import FlaggedEditionsTab from './moderation/FlaggedEditionsTab';
import PersonClaimsTab from './moderation/PersonClaimsTab';
import FirstPrintReviewTab from './moderation/FirstPrintReviewTab';
import { MODERATION_TABS, getSubmissionRowMeta } from './moderation/moderationHelpers';
import {
  ModerationHeader,
  ModerationSkeleton,
  ModerationTabNav,
} from './moderation/ModerationNavAndHeader';
import ModerationSubmissionQueue from './moderation/ModerationSubmissionQueue';
import ModerationRejectModal from './moderation/ModerationRejectModal';
import type { FlaggedEditionItem, PendingSubmission, PersonProfileClaim } from '../types';

interface MutationResultItem {
  id: string;
  success: boolean;
  errorMessage: string | null;
}

interface ModerationContext {
  previousSubmissions?: PendingSubmission[];
}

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

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

export default function ModerationView() {
  const isDesktop = useIsDesktop();
  const queryClient = useQueryClient();

  usePageMeta({
    title: 'کارتابل بررسی',
    description: 'بررسی و تأیید آثار ارسالی، پیشنهادهای ویرایش و گزارش‌های خطا.',
  });

  const {
    data: submissions = [],
    isLoading: loading,
    isFetching: fetchingPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: PENDING_QUERY_KEY,
    queryFn: fetchPendingSubmissions,
  });

  const {
    data: flaggedEditions = [],
    isLoading: loadingFlagged,
    isFetching: fetchingFlagged,
    isError: errorFlagged,
    refetch: refetchFlagged,
  } = useQuery({
    queryKey: FLAGGED_EDITIONS_QUERY_KEY,
    queryFn: fetchFlaggedEditions,
  });

  const {
    data: personClaims = [],
    isLoading: loadingClaims,
    isFetching: fetchingClaims,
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
        toast.success(`${formatPersianNumber(successCount)} مورد با موفقیت تأیید شد.`);
      } else if (successCount === 0) {
        const firstErr = results.find((r) => r.errorMessage)?.errorMessage;
        toast.error(firstErr ? `خطا در تأیید: ${firstErr}` : 'تأیید موارد انتخاب‌شده ناموفق بود.');
      } else {
        toast.warning(`${formatPersianNumber(successCount)} تأیید شد، ${formatPersianNumber(errorCount)} خطا داشت.`);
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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectModalIds, setRejectModalIds] = useState<string[] | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');
  const [moderatingEditionId, setModeratingEditionId] = useState<string | null>(null);
  const [confirmDeleteEditionId, setConfirmDeleteEditionId] = useState<string | null>(null);
  const [reviewingClaimId, setReviewingClaimId] = useState<string | null>(null);
  const [claimNotesMap, setClaimNotesMap] = useState<Record<string, string>>({});

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: submissions.length,
      flagged_editions: flaggedEditions.length,
      person_claims: personClaims.length,
      taxonomy: 0,
      first_print_review: 0,
    };
    for (const sub of submissions) {
      counts[sub.action_type] = (counts[sub.action_type] || 0) + 1;
    }
    return counts;
  }, [flaggedEditions.length, personClaims.length, submissions]);

  const filtered = useMemo(() => {
    const byTab =
      activeTab === 'all'
        ? submissions
        : activeTab === 'flagged_editions' ||
            activeTab === 'person_claims' ||
            activeTab === 'taxonomy' ||
            activeTab === 'first_print_review'
          ? []
          : submissions.filter((s) => s.action_type === activeTab);

    const queryRaw = searchQuery.trim();
    if (!queryRaw) return byTab;

    return byTab.filter((sub) => {
      const meta = getSubmissionRowMeta(sub);
      const haystack = [
        meta.rowTitle,
        meta.typeLabel,
        meta.fieldLabel,
        meta.submitterName,
        meta.submitterEmail,
      ]
        .filter(Boolean)
        .join(' ');
      return matchesFarsiSearch(haystack, queryRaw);
    });
  }, [activeTab, searchQuery, submissions]);

  const totalOpenTasks = submissions.length + flaggedEditions.length + personClaims.length;
  const isRefreshing = fetchingPending || fetchingFlagged || fetchingClaims;

  const handleRefreshAll = () => {
    void Promise.all([refetch(), refetchFlagged(), refetchClaims()]);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) setSelectedIds(new Set());
    else setSelectedIds(new Set(filtered.map((s) => s.id)));
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleExpanded =
    filtered.length > 0 && filtered.every((sub) => expandedIds.has(sub.id));

  const toggleExpandAll = () => {
    if (allVisibleExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(filtered.map((sub) => sub.id)));
    }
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

  const handleTabSelect = (tabKey: string) => {
    setActiveTab(tabKey);
    setSelectedIds(new Set());
    setSearchQuery('');
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, tabKey: string) => {
    const idx = MODERATION_TABS.findIndex((t) => t.key === tabKey);
    if (idx === -1) return;
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (dir === 'next' || dir === 'prev') {
      e.preventDefault();
      const nextIdx =
        dir === 'next'
          ? (idx + 1) % MODERATION_TABS.length
          : (idx - 1 + MODERATION_TABS.length) % MODERATION_TABS.length;
      handleTabSelect(MODERATION_TABS[nextIdx].key);
    }
  };

  if (loading) {
    return <ModerationSkeleton />;
  }

  if (isError) {
    return (
      <main className="surface-card rounded-xl p-8 text-center" dir="rtl">
        <div role="alert" className="space-y-4">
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
        </div>
      </main>
    );
  }

  const activeTabMeta = MODERATION_TABS.find((t) => t.key === activeTab) || MODERATION_TABS[0];

  return (
    <main className="surface-card rounded-xl p-5 sm:p-6 space-y-6" dir="rtl">
      <ModerationHeader
        totalOpenTasks={totalOpenTasks}
        submissionsCount={submissions.length}
        flaggedEditionsCount={flaggedEditions.length}
        personClaimsCount={personClaims.length}
        isRefreshing={isRefreshing}
        onRefreshAll={handleRefreshAll}
      />

      {!isDesktop && (
        <ModerationTabNav
          layout="mobile"
          activeTab={activeTab}
          tabCounts={tabCounts}
          onSelectTab={handleTabSelect}
          onTabKeyDown={handleTabKeyDown}
        />
      )}

      <div
        className={`grid gap-6 items-start ${
          isDesktop ? 'grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)]' : 'grid-cols-1'
        }`}
      >
        {isDesktop && (
          <ModerationTabNav
            layout="sidebar"
            activeTab={activeTab}
            tabCounts={tabCounts}
            onSelectTab={handleTabSelect}
            onTabKeyDown={handleTabKeyDown}
          />
        )}

        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">{activeTabMeta.label}</h2>
            {activeTabMeta.group === 'queue' &&
              activeTab !== 'flagged_editions' &&
              activeTab !== 'person_claims' && (
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatPersianNumber(filtered.length)} مورد
                </span>
              )}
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
          ) : activeTab === 'first_print_review' ? (
            <FirstPrintReviewTab />
          ) : (
            <ModerationSubmissionQueue
              activeTabCount={tabCounts[activeTab] || 0}
              filtered={filtered}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              allVisibleExpanded={allVisibleExpanded}
              onToggleExpandAll={toggleExpandAll}
              selectedIds={selectedIds}
              expandedIds={expandedIds}
              processingIds={processingIds}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={toggleSelectAll}
              onClearSelection={() => setSelectedIds(new Set())}
              onToggleExpand={toggleExpand}
              onBulkApprove={bulkApprove}
              onBulkReject={bulkReject}
            />
          )}
        </section>
      </div>

      {rejectModalIds && (
        <ModerationRejectModal
          rejectCount={rejectModalIds.length}
          rejectReason={rejectReason}
          onReasonChange={setRejectReason}
          onClose={() => {
            setRejectModalIds(null);
            setRejectReason('');
          }}
          onSubmit={handleConfirmReject}
        />
      )}
    </main>
  );
}