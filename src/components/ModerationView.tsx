import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  ChevronDown,
  ExternalLink,
  FileEdit,
  FilePlus2,
  Flag,
  Inbox,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { usePageMeta } from '../hooks/usePageMeta';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../utils/bilingual';
import { normalizeFarsi } from '../utils/textUtils';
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
import FirstPrintReviewTab from './moderation/FirstPrintReviewTab';
import type { FlaggedEditionItem, PendingSubmission, PersonProfileClaim } from '../types';

interface MutationResultItem {
  id: string;
  success: boolean;
  errorMessage: string | null;
}

interface ModerationContext {
  previousSubmissions?: PendingSubmission[];
}

interface TabItem {
  key: string;
  label: string;
  group: 'queue' | 'tools';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>;
}

const TABS: TabItem[] = [
  { key: 'all', label: 'همه درخواست‌ها', group: 'queue', icon: Inbox },
  { key: 'edit_suggestion', label: 'پیشنهاد ویرایش', group: 'queue', icon: FileEdit },
  { key: 'new_submission', label: 'ثبت جدید', group: 'queue', icon: FilePlus2 },
  { key: 'delete_suggestion', label: 'پیشنهاد حذف', group: 'queue', icon: Trash2 },
  { key: 'flag', label: 'گزارش خطا', group: 'queue', icon: Flag },
  { key: 'flagged_editions', label: 'اجراهای گزارش‌شده', group: 'queue', icon: AlertTriangle },
  { key: 'person_claims', label: 'اتصال پروفایل', group: 'queue', icon: UserCheck },
  { key: 'taxonomy', label: 'استانداردسازی برچسب‌ها', group: 'tools', icon: Tag },
  { key: 'first_print_review', label: 'سال چاپ اول (JSON)', group: 'tools', icon: CalendarCheck },
];

const QUEUE_TABS = TABS.filter((t) => t.group === 'queue');
const TOOL_TABS = TABS.filter((t) => t.group === 'tools');

const TYPE_STYLES: Record<string, { text: string; label: string }> = {
  direct_edit: { text: 'text-success', label: 'ویرایش مستقیم' },
  edit_suggestion: { text: 'text-accent', label: 'پیشنهاد ویرایش' },
  new_submission: { text: 'text-accent', label: 'ثبت اثر جدید' },
  delete_suggestion: { text: 'text-warning', label: 'پیشنهاد حذف' },
  flag: { text: 'text-danger', label: 'گزارش خطا' },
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

function getSubmissionRowMeta(sub: PendingSubmission) {
  const payload = sub.payload && typeof sub.payload === 'object' ? sub.payload : undefined;
  const bookTitle =
    payload?.book && typeof payload.book === 'object'
      ? (payload.book as { title_fa?: string }).title_fa
      : undefined;
  const stagedPlayTitle =
    payload?.play && typeof payload.play === 'object'
      ? (payload.play as { title_fa?: string }).title_fa
      : undefined;
  const bookEditTitle =
    typeof payload?.book_title === 'string' ? payload.book_title : undefined;
  const bookEditId =
    typeof payload?.book_id === 'string' ? payload.book_id : undefined;
  const isBookEditSub = payload?.submission_kind === 'book_edit';
  const isPersonEditSub = payload?.submission_kind === 'person_profile_edit';
  const personEditName =
    typeof payload?.person_name === 'string' ? payload.person_name : undefined;
  const submitterName =
    typeof payload?.submitter_name === 'string' ? payload.submitter_name.trim() : '';
  const submitterEmail =
    typeof payload?.submitter_email === 'string' ? payload.submitter_email.trim() : '';
  const fieldLabel =
    typeof payload?.field_label === 'string' ? payload.field_label.trim() : '';

  const rowTitle = String(
    personEditName ||
      payload?.title_fa ||
      stagedPlayTitle ||
      bookTitle ||
      bookEditTitle ||
      fieldLabel ||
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
      ? 'صفحهٔ پدیدآورنده'
      : isBookEditSub && bookEditId
        ? 'صفحهٔ کتاب'
        : 'صفحهٔ اثر';

  const typeStyle = TYPE_STYLES[sub.action_type] || TYPE_STYLES.new_submission;
  const typeLabel = isPersonEditSub
    ? 'مشخصات پدیدآورنده'
    : isBookEditSub
      ? 'ویرایش کتاب'
      : typeStyle.label;

  return {
    rowTitle,
    fieldLabel: fieldLabel || sub.field_name || '',
    submitterName,
    submitterEmail,
    targetPageHref,
    targetPageLabel,
    typeTextClass: typeStyle.text,
    typeLabel,
    hasInlineDiff:
      (sub.action_type === 'edit_suggestion' || sub.action_type === 'direct_edit') &&
      Boolean(payload?.current_value !== undefined || payload?.new_value !== undefined),
    currentValue: payload?.current_value,
    newValue: payload?.new_value,
  };
}

function formatCompactValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) return val.length === 0 ? '(خالی)' : val.map(String).join('، ');
  return String(val).trim() || '(خالی)';
}

function ModerationSkeleton() {
  return (
    <main className="surface-card rounded-xl p-5 sm:p-6" dir="rtl">
      <div role="status" aria-live="polite" className="space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded-lg bg-subtle animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-subtle animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
          <div className="hidden lg:block space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-subtle animate-pulse" />
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-xl border border-border bg-subtle/60 animate-pulse" />
            ))}
          </div>
        </div>
        <span className="sr-only">در حال بارگذاری کارتابل بررسی…</span>
      </div>
    </main>
  );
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

    const normQuery = normalizeFarsi(searchQuery.trim());
    if (!normQuery) return byTab;

    return byTab.filter((sub) => {
      const meta = getSubmissionRowMeta(sub);
      const haystack = normalizeFarsi(
        [meta.rowTitle, meta.typeLabel, meta.fieldLabel, meta.submitterName, meta.submitterEmail]
          .filter(Boolean)
          .join(' ')
      );
      return haystack.includes(normQuery);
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
    const idx = TABS.findIndex((t) => t.key === tabKey);
    if (idx === -1) return;
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (dir === 'next' || dir === 'prev') {
      e.preventDefault();
      const nextIdx = dir === 'next' ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
      handleTabSelect(TABS[nextIdx].key);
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

  const activeTabMeta = TABS.find((t) => t.key === activeTab) || TABS[0];

  const renderTabButton = (tab: TabItem, layout: 'sidebar' | 'mobile') => {
    const count = tabCounts[tab.key] || 0;
    const isSelected = activeTab === tab.key;
    const Icon = tab.icon;

    if (layout === 'mobile') {
      return (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={isSelected}
          onClick={() => handleTabSelect(tab.key)}
          onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer ${
            isSelected
              ? 'bg-accent text-accent-fg'
              : 'bg-subtle text-ink-muted hover:text-ink'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{tab.label}</span>
          {count > 0 && (
            <span
              className={`tabular-nums text-xs ${
                isSelected ? 'text-accent-fg/90 font-semibold' : 'text-ink-muted'
              }`}
            >
              ({formatPersianNumber(count)})
            </span>
          )}
        </button>
      );
    }

    return (
      <button
        key={tab.key}
        type="button"
        role="tab"
        aria-selected={isSelected}
        onClick={() => handleTabSelect(tab.key)}
        onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
        className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 text-start transition-colors duration-150 cursor-pointer whitespace-nowrap ${
          isSelected
            ? 'bg-accent-soft text-accent font-semibold'
            : 'text-ink-muted hover:text-ink hover:bg-subtle'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{tab.label}</span>
        </span>
        {count > 0 && (
          <span
            className={`text-xs tabular-nums shrink-0 ${
              isSelected ? 'text-accent font-bold' : 'text-ink-muted'
            }`}
          >
            {formatPersianNumber(count)}
          </span>
        )}
      </button>
    );
  };

  return (
    <main className="surface-card rounded-xl p-5 sm:p-6 space-y-6" dir="rtl">
      {/* Header & Refresh */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-ink text-balance">کارتابل بررسی</h1>
          <p className="text-sm text-ink-muted tabular-nums">
            {totalOpenTasks > 0
              ? `${formatPersianNumber(totalOpenTasks)} مورد باز در صف بررسی`
              : 'همهٔ صف‌های بررسی در حال حاضر خالی هستند.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted tabular-nums">
          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
            <span>
              درخواست‌ها: <strong className="text-ink font-semibold">{formatPersianNumber(submissions.length)}</strong>
            </span>
            <span aria-hidden="true" className="text-border-strong">·</span>
            <span>
              گزارش‌شده: <strong className={flaggedEditions.length > 0 ? 'text-danger font-semibold' : 'text-ink font-semibold'}>{formatPersianNumber(flaggedEditions.length)}</strong>
            </span>
            <span aria-hidden="true" className="text-border-strong">·</span>
            <span>
              اتصال پروفایل: <strong className="text-ink font-semibold">{formatPersianNumber(personClaims.length)}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isRefreshing}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface text-ink text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>به‌روزرسانی</span>
          </button>
        </div>
      </header>

      {/* Mobile horizontal tab strip */}
      {!isDesktop && (
        <div
          role="tablist"
          aria-label="بخش‌های کارتابل بررسی"
          className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1"
        >
          {TABS.map((tab) => renderTabButton(tab, 'mobile'))}
        </div>
      )}

      {/* Desktop 2-column workspace: sidebar rail + focused queue */}
      <div className={`grid gap-6 items-start ${isDesktop ? 'grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)]' : 'grid-cols-1'}`}>
        {isDesktop && (
          <aside className="sticky top-20 space-y-5" aria-label="ناوبری کارتابل بررسی">
            <div role="tablist" aria-orientation="vertical" aria-label="صف‌های بررسی" className="space-y-1">
              <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">صف‌های بررسی</p>
              {QUEUE_TABS.map((tab) => renderTabButton(tab, 'sidebar'))}
            </div>

            <div className="border-t border-border pt-4 space-y-1" role="tablist" aria-orientation="vertical" aria-label="ابزارهای ویراستاری">
              <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">ابزارهای ویراستاری</p>
              {TOOL_TABS.map((tab) => renderTabButton(tab, 'sidebar'))}
            </div>
          </aside>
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
            <>
              {/* Compact search + selection & bulk toolbar */}
              {tabCounts[activeTab] > 0 && (
                <div className="space-y-3 pb-3 border-b border-border">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search
                        className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="جستجو بر اساس عنوان، فیلد یا نام ثبت‌کننده…"
                        aria-label="جستجو در درخواست‌ها"
                        className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                      />
                    </div>

                    {filtered.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleExpandAll}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink-muted hover:text-ink hover:border-border-strong whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {allVisibleExpanded ? 'بستن جزئیات همه' : 'نمایش جزئیات همه'}
                      </button>
                    )}
                  </div>

                  {filtered.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer text-ink">
                        <input
                          type="checkbox"
                          checked={selectedIds.size === filtered.length && filtered.length > 0}
                          onChange={toggleSelectAll}
                          className="w-4 h-4 rounded accent-accent"
                        />
                        <span>انتخاب همه</span>
                      </label>

                      {selectedIds.size > 0 && (
                        <>
                          <span aria-hidden="true" className="text-border-strong">·</span>
                          <span className="text-ink font-semibold tabular-nums">
                            {formatPersianNumber(selectedIds.size)} انتخاب‌شده
                          </span>
                          <button
                            type="button"
                            onClick={() => bulkApprove([...selectedIds])}
                            disabled={processingIds.size > 0}
                            className="min-h-[34px] px-3 py-1 bg-success text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                          >
                            تایید انتخاب‌شده‌ها
                          </button>
                          <button
                            type="button"
                            onClick={() => bulkReject([...selectedIds])}
                            disabled={processingIds.size > 0}
                            className="min-h-[34px] px-3 py-1 bg-danger text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                          >
                            رد انتخاب‌شده‌ها
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            className="min-h-[34px] px-2.5 py-1 text-ink-muted hover:text-ink font-medium cursor-pointer"
                          >
                            لغو انتخاب
                          </button>
                        </>
                      )}

                      <div className="flex items-center gap-3 ms-auto">
                        <button
                          type="button"
                          onClick={() => bulkApprove(filtered.map((s) => s.id))}
                          disabled={processingIds.size > 0}
                          className="min-h-[34px] px-2.5 py-1 text-success hover:underline font-semibold disabled:opacity-50 cursor-pointer tabular-nums"
                        >
                          تایید همه ({formatPersianNumber(filtered.length)})
                        </button>
                        <button
                          type="button"
                          onClick={() => bulkReject(filtered.map((s) => s.id))}
                          disabled={processingIds.size > 0}
                          className="min-h-[34px] px-2.5 py-1 text-danger hover:underline font-semibold disabled:opacity-50 cursor-pointer tabular-nums"
                        >
                          رد همه ({formatPersianNumber(filtered.length)})
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {filtered.length === 0 ? (
                <div className="text-center py-12 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl space-y-2">
                  <p>{searchQuery.trim() ? 'درخواستی مطابق عبارت جستجو پیدا نشد.' : 'موردی برای بررسی وجود ندارد.'}</p>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-semibold text-accent hover:underline cursor-pointer"
                    >
                      پاک کردن جستجو
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
                  {filtered.map((sub) => {
                    const isExpanded = expandedIds.has(sub.id);
                    const isSelected = selectedIds.has(sub.id);
                    const isProcessing = processingIds.has(sub.id);
                    const meta = getSubmissionRowMeta(sub);

                    return (
                      <article
                        key={sub.id}
                        className={`p-4 transition-colors duration-150 ${
                          isSelected ? 'bg-accent-soft/25' : 'bg-surface hover:bg-subtle/35'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            aria-label={`انتخاب ${meta.rowTitle === '—' ? 'درخواست' : meta.rowTitle}`}
                            checked={isSelected}
                            onChange={() => toggleSelect(sub.id)}
                            className="w-4 h-4 mt-1 rounded accent-accent shrink-0 cursor-pointer"
                          />

                          <div className="min-w-0 flex-1 space-y-2.5">
                            {/* Header line: unboxed semantic type · title · date */}
                            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleExpand(sub.id)}
                                aria-expanded={isExpanded}
                                className="min-w-0 text-start cursor-pointer group"
                              >
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <span className={`text-xs font-semibold shrink-0 ${meta.typeTextClass}`}>
                                    {meta.typeLabel}
                                  </span>
                                  <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                                  <span className="font-bold text-ink text-sm sm:text-[15px] group-hover:text-accent transition-colors break-words">
                                    <bdi>{meta.rowTitle}</bdi>
                                  </span>
                                  {meta.fieldLabel && meta.fieldLabel !== meta.rowTitle && (
                                    <>
                                      <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                                      <span className="text-xs text-ink-muted">{meta.fieldLabel}</span>
                                    </>
                                  )}
                                </div>
                              </button>

                              <span className="text-xs text-ink-muted tabular-nums shrink-0">
                                {new Date(sub.submitted_at).toLocaleString('fa-IR')}
                              </span>
                            </div>

                            {/* Compact inline diff preview when collapsed */}
                            {!isExpanded && meta.hasInlineDiff && (
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs tabular-nums">
                                <span className="text-ink-muted line-through decoration-danger/60 break-words">
                                  {formatCompactValue(meta.currentValue)}
                                </span>
                                <span aria-hidden="true" className="text-border-strong">←</span>
                                <span className="text-success font-semibold break-words">
                                  {formatCompactValue(meta.newValue)}
                                </span>
                              </div>
                            )}

                            {/* Expanded full payload details */}
                            {isExpanded && (
                              <div className="pt-2 border-t border-border/70">
                                <SubmissionPayloadDetails submission={sub} />
                              </div>
                            )}

                            {/* Compact action bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => bulkApprove([sub.id])}
                                  disabled={isProcessing}
                                  className="min-h-[36px] px-3.5 py-1.5 bg-success text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                                  <span>{isProcessing ? 'در حال ثبت…' : 'تایید'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => bulkReject([sub.id])}
                                  disabled={isProcessing}
                                  className="min-h-[36px] px-3.5 py-1.5 bg-surface text-danger border border-danger/30 rounded-lg font-semibold hover:bg-danger-soft disabled:opacity-50 transition-colors text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                                  <span>{isProcessing ? 'در حال ثبت…' : 'رد'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(sub.id)}
                                  aria-expanded={isExpanded}
                                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <span>{isExpanded ? 'بستن جزئیات' : 'جزئیات'}</span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                {meta.submitterName && (
                                  <span className="text-ink-muted">
                                    ثبت‌کننده: <span className="text-ink font-medium">{meta.submitterName}</span>
                                  </span>
                                )}
                                {meta.targetPageHref && (
                                  <a
                                    href={meta.targetPageHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-accent font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                                    <span>{meta.targetPageLabel}</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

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