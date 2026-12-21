import { normalizeFarsi } from './textUtils';
import { getTodayIsoDate } from './jalaliDate';
import type { PersonContactRequest } from '../types';

export type BorrowedStatusFilter = 'active' | 'returned' | 'all';
export type BorrowedSortMode = 'due_soon' | 'longest_held' | 'recent' | 'title';
export type BorrowedDueState = 'overdue' | 'due_soon' | 'on_track' | 'none';

export interface BorrowedCopyRecord {
  id: string;
  title_fa: string;
  edition_id: string | null;
  lender_name: string;
  lender_contact: string | null;
  borrowed_at: string; // YYYY-MM-DD
  due_date: string | null; // YYYY-MM-DD
  returned_at: string | null; // YYYY-MM-DD
  note: string | null;
  source_request_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComputedBorrowedCopyItem {
  record: BorrowedCopyRecord;
  isReturned: boolean;
  daysHeld: number;
  /** Whole days until due_date: negative = overdue, 0 = due today, positive = days left, null = no due date. */
  daysUntilDue: number | null;
  dueState: BorrowedDueState;
}

export interface BorrowedDashboardSummary {
  activeBorrowedCount: number;
  overdueCount: number;
  dueSoonCount: number;
  returnedCount: number;
  pendingRequestsCount: number;
  respondedRequestsCount: number;
  longestDaysHeld: number;
  nextDueDays: number | null;
}

export interface BorrowedDashboardData {
  summary: BorrowedDashboardSummary;
  items: ComputedBorrowedCopyItem[];
  activeItems: ComputedBorrowedCopyItem[];
  returnedItems: ComputedBorrowedCopyItem[];
  loggedRequestIds: Set<string>;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const DUE_SOON_THRESHOLD_DAYS = 3;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDateMidnight(isoDate: string | null | undefined): number | null {
  if (!isoDate) return null;
  const trimmed = isoDate.slice(0, 10);
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return Number.isFinite(ms) ? ms : null;
}

function getTodayUtcMidnight(now: Date): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

export function computeBorrowedDashboard(
  records: BorrowedCopyRecord[],
  outgoingBorrowRequests: PersonContactRequest[] = [],
  now: Date = new Date()
): BorrowedDashboardData {
  const todayMs = getTodayUtcMidnight(now);
  const loggedRequestIds = new Set<string>();
  const items: ComputedBorrowedCopyItem[] = [];

  for (const record of records) {
    if (record.source_request_id) {
      loggedRequestIds.add(record.source_request_id);
    }

    const isReturned = Boolean(record.returned_at);
    const startMs = parseUtcDateMidnight(record.borrowed_at);
    const endMs = isReturned ? parseUtcDateMidnight(record.returned_at) ?? todayMs : todayMs;
    const daysHeld =
      startMs !== null && endMs >= startMs ? Math.floor((endMs - startMs) / MS_PER_DAY) : 0;

    let daysUntilDue: number | null = null;
    let dueState: BorrowedDueState = 'none';

    if (!isReturned && record.due_date) {
      const dueMs = parseUtcDateMidnight(record.due_date);
      if (dueMs !== null) {
        daysUntilDue = Math.round((dueMs - todayMs) / MS_PER_DAY);
        if (daysUntilDue < 0) {
          dueState = 'overdue';
        } else if (daysUntilDue <= DUE_SOON_THRESHOLD_DAYS) {
          dueState = 'due_soon';
        } else {
          dueState = 'on_track';
        }
      }
    }

    items.push({
      record,
      isReturned,
      daysHeld,
      daysUntilDue,
      dueState,
    });
  }

  const activeItems = items.filter((i) => !i.isReturned);
  const returnedItems = items
    .filter((i) => i.isReturned)
    .sort((a, b) =>
      (b.record.returned_at || b.record.updated_at).localeCompare(
        a.record.returned_at || a.record.updated_at
      )
    );

  const overdueCount = activeItems.filter((i) => i.dueState === 'overdue').length;
  const dueSoonCount = activeItems.filter((i) => i.dueState === 'due_soon').length;
  const longestDaysHeld = activeItems.reduce((max, i) => Math.max(max, i.daysHeld), 0);

  let nextDueDays: number | null = null;
  for (const item of activeItems) {
    if (item.daysUntilDue !== null) {
      if (nextDueDays === null || item.daysUntilDue < nextDueDays) {
        nextDueDays = item.daysUntilDue;
      }
    }
  }

  const pendingRequestsCount = outgoingBorrowRequests.filter((r) => r.status === 'pending').length;
  const respondedRequestsCount = outgoingBorrowRequests.filter(
    (r) => r.status === 'responded'
  ).length;

  return {
    summary: {
      activeBorrowedCount: activeItems.length,
      overdueCount,
      dueSoonCount,
      returnedCount: returnedItems.length,
      pendingRequestsCount,
      respondedRequestsCount,
      longestDaysHeld,
      nextDueDays,
    },
    items,
    activeItems,
    returnedItems,
    loggedRequestIds,
  };
}

export function filterAndSortBorrowedCopies(
  items: ComputedBorrowedCopyItem[],
  statusFilter: BorrowedStatusFilter,
  searchTerm: string,
  sortMode: BorrowedSortMode
): ComputedBorrowedCopyItem[] {
  const q = normalizeFarsi(searchTerm).trim().toLowerCase();

  const filtered = items.filter(({ record, isReturned }) => {
    if (statusFilter === 'active' && isReturned) return false;
    if (statusFilter === 'returned' && !isReturned) return false;
    if (!q) return true;
    const hay = [
      record.title_fa,
      record.lender_name,
      record.lender_contact || '',
      record.note || '',
    ]
      .join(' ')
      .toLowerCase();
    return normalizeFarsi(hay).includes(q);
  });

  const sorted = [...filtered];

  if (sortMode === 'title') {
    sorted.sort((a, b) => a.record.title_fa.localeCompare(b.record.title_fa, 'fa'));
  } else if (sortMode === 'recent') {
    sorted.sort((a, b) =>
      (b.record.borrowed_at || b.record.created_at).localeCompare(
        a.record.borrowed_at || a.record.created_at
      )
    );
  } else if (sortMode === 'longest_held') {
    sorted.sort((a, b) => b.daysHeld - a.daysHeld);
  } else {
    // due_soon: active items with earliest due_date (overdue first) -> active without due date (longest held) -> returned
    sorted.sort((a, b) => {
      if (a.isReturned !== b.isReturned) return a.isReturned ? 1 : -1;
      if (!a.isReturned) {
        const aDue = a.daysUntilDue;
        const bDue = b.daysUntilDue;
        if (aDue !== null && bDue !== null) return aDue - bDue;
        if (aDue !== null) return -1;
        if (bDue !== null) return 1;
        return b.daysHeld - a.daysHeld;
      }
      return (b.record.returned_at || b.record.updated_at).localeCompare(
        a.record.returned_at || a.record.updated_at
      );
    });
  }

  return sorted;
}

export function createBorrowedCopyRecord(input: {
  titleFa: string;
  lenderName: string;
  editionId?: string | null;
  lenderContact?: string | null;
  borrowedAt?: string | null;
  dueDate?: string | null;
  note?: string | null;
  sourceRequestId?: string | null;
}): BorrowedCopyRecord {
  const nowIso = new Date().toISOString();
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `borrowed-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const borrowedAt =
    input.borrowedAt && ISO_DATE_RE.test(input.borrowedAt)
      ? input.borrowedAt
      : getTodayIsoDate();
  const dueDate = input.dueDate && ISO_DATE_RE.test(input.dueDate) ? input.dueDate : null;

  return {
    id,
    title_fa: normalizeFarsi(input.titleFa).trim(),
    edition_id: input.editionId || null,
    lender_name: normalizeFarsi(input.lenderName).trim(),
    lender_contact: input.lenderContact?.trim() || null,
    borrowed_at: borrowedAt,
    due_date: dueDate,
    returned_at: null,
    note: input.note ? normalizeFarsi(input.note).trim() || null : null,
    source_request_id: input.sourceRequestId || null,
    created_at: nowIso,
    updated_at: nowIso,
  };
}

function getStorageKey(userId: string): string {
  return `fpdb_borrowed_copies_v1:${userId}`;
}

function isValidBorrowedRecord(raw: unknown): raw is BorrowedCopyRecord {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.title_fa === 'string' &&
    typeof r.lender_name === 'string' &&
    typeof r.borrowed_at === 'string'
  );
}

export function loadBorrowedCopies(userId: string): BorrowedCopyRecord[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidBorrowedRecord);
  } catch {
    return [];
  }
}

export function saveBorrowedCopies(userId: string, records: BorrowedCopyRecord[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
