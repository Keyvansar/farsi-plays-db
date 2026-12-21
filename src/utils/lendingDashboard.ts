import { formatPersianYear } from './bilingual';
import { joinNamesFromArray, normalizeFarsi } from './textUtils';
import type {
  LendingStatus,
  PersonContactRequest,
  UserLibraryEntry,
} from '../types';

export type LendingInventoryFilter = 'all' | 'lent' | 'available' | 'private';
export type LendingCheckoutSort = 'longest_out' | 'recent' | 'title';

export interface CheckedOutCopyItem {
  entry: UserLibraryEntry;
  /** Matched latest responded incoming borrow_copy request for this edition, if any. */
  matchedRequest: PersonContactRequest | null;
  /** ISO date/timestamp representing when this copy was checked out (or last updated as lent). */
  checkedOutAt: string;
  /** Whole days elapsed since checkedOutAt (>= 0). */
  daysOut: number;
  /** True when the copy has been out for 30+ days as a gentle follow-up cue. */
  isLongLoan: boolean;
}

export interface LendingDashboardSummary {
  totalOwnedCount: number;
  checkedOutCount: number;
  availableCount: number;
  privateOwnedCount: number;
  pendingIncomingBorrowCount: number;
  outgoingActiveBorrowCount: number;
  longestDaysOut: number;
}

export interface LendingDashboardData {
  summary: LendingDashboardSummary;
  ownedPlays: UserLibraryEntry[];
  checkedOut: CheckedOutCopyItem[];
  available: UserLibraryEntry[];
  privateOwned: UserLibraryEntry[];
  incomingBorrowRequests: PersonContactRequest[];
  pendingIncomingBorrowRequests: PersonContactRequest[];
  outgoingBorrowRequests: PersonContactRequest[];
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const LONG_LOAN_THRESHOLD_DAYS = 30;

export function getEffectiveLendingStatus(entry: UserLibraryEntry): LendingStatus {
  if (!entry.is_owned) return 'private';
  if (entry.lending_status === 'available' || entry.lending_status === 'lent') {
    return entry.lending_status;
  }
  return 'private';
}

export function computeDaysElapsed(isoTimestamp: string | null | undefined, nowMs: number): number {
  if (!isoTimestamp) return 0;
  const parsed = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsed)) return 0;
  const diff = nowMs - parsed;
  if (diff <= 0) return 0;
  return Math.floor(diff / MS_PER_DAY);
}

export function isBorrowRequest(req: PersonContactRequest): boolean {
  return req.subject_type === 'borrow_copy' || req.person_role === 'holder';
}

/**
 * Pure dashboard aggregator for a user's physical play copies and borrow-copy relay requests.
 */
export function computeLendingDashboard(
  entries: UserLibraryEntry[],
  incomingRequests: PersonContactRequest[] = [],
  outgoingRequests: PersonContactRequest[] = [],
  now: Date = new Date()
): LendingDashboardData {
  const nowMs = now.getTime();
  const ownedPlays = entries.filter((e) => e.is_owned);

  const incomingBorrowRequests = incomingRequests
    .filter((r) => r.subject_type === 'borrow_copy')
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const pendingIncomingBorrowRequests = incomingBorrowRequests.filter(
    (r) => r.status === 'pending'
  );

  const outgoingBorrowRequests = outgoingRequests
    .filter(isBorrowRequest)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  // Map edition_id -> most recently responded incoming borrow request
  const latestRespondedByEdition = new Map<string, PersonContactRequest>();
  for (const req of incomingBorrowRequests) {
    if (req.status !== 'responded' || !req.edition_id) continue;
    const key = String(req.edition_id);
    const existing = latestRespondedByEdition.get(key);
    const reqTime = req.responded_at || req.created_at;
    const existingTime = existing
      ? existing.responded_at || existing.created_at
      : '';
    if (!existing || reqTime > existingTime) {
      latestRespondedByEdition.set(key, req);
    }
  }

  const checkedOut: CheckedOutCopyItem[] = [];
  const available: UserLibraryEntry[] = [];
  const privateOwned: UserLibraryEntry[] = [];

  for (const entry of ownedPlays) {
    const status = getEffectiveLendingStatus(entry);
    if (status === 'lent') {
      const matchedRequest = latestRespondedByEdition.get(String(entry.edition_id)) || null;
      const checkedOutAt = entry.updated_at || matchedRequest?.responded_at || entry.created_at;
      const daysOut = computeDaysElapsed(checkedOutAt, nowMs);
      checkedOut.push({
        entry,
        matchedRequest,
        checkedOutAt,
        daysOut,
        isLongLoan: daysOut >= LONG_LOAN_THRESHOLD_DAYS,
      });
    } else if (status === 'available') {
      available.push(entry);
    } else {
      privateOwned.push(entry);
    }
  }

  checkedOut.sort((a, b) => b.daysOut - a.daysOut || b.checkedOutAt.localeCompare(a.checkedOutAt));
  available.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  privateOwned.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const longestDaysOut = checkedOut.reduce((max, item) => Math.max(max, item.daysOut), 0);
  const outgoingActiveBorrowCount = outgoingBorrowRequests.filter(
    (r) => r.status === 'pending' || r.status === 'responded'
  ).length;

  return {
    summary: {
      totalOwnedCount: ownedPlays.length,
      checkedOutCount: checkedOut.length,
      availableCount: available.length,
      privateOwnedCount: privateOwned.length,
      pendingIncomingBorrowCount: pendingIncomingBorrowRequests.length,
      outgoingActiveBorrowCount,
      longestDaysOut,
    },
    ownedPlays,
    checkedOut,
    available,
    privateOwned,
    incomingBorrowRequests,
    pendingIncomingBorrowRequests,
    outgoingBorrowRequests,
  };
}

export function filterAndSortCheckedOut(
  items: CheckedOutCopyItem[],
  searchTerm: string,
  sortMode: LendingCheckoutSort
): CheckedOutCopyItem[] {
  const q = normalizeFarsi(searchTerm).trim().toLowerCase();
  const filtered = q
    ? items.filter(({ entry, matchedRequest }) => {
        const hay = [
          entry.title_fa,
          ...(entry.playwright_fa || []),
          ...(entry.translator_fa || []),
          entry.publisher || '',
          entry.lending_note || '',
          entry.personal_note || '',
          matchedRequest?.requester_name || '',
          matchedRequest?.requester_group || '',
        ]
          .join(' ')
          .toLowerCase();
        return normalizeFarsi(hay).includes(q);
      })
    : items;

  const sorted = [...filtered];
  if (sortMode === 'title') {
    sorted.sort((a, b) => a.entry.title_fa.localeCompare(b.entry.title_fa, 'fa'));
  } else if (sortMode === 'recent') {
    sorted.sort((a, b) => b.checkedOutAt.localeCompare(a.checkedOutAt));
  } else {
    sorted.sort((a, b) => b.daysOut - a.daysOut || a.checkedOutAt.localeCompare(b.checkedOutAt));
  }
  return sorted;
}

export function filterOwnedInventory(
  entries: UserLibraryEntry[],
  statusFilter: LendingInventoryFilter,
  searchTerm: string
): UserLibraryEntry[] {
  const q = normalizeFarsi(searchTerm).trim().toLowerCase();
  return entries.filter((entry) => {
    const status = getEffectiveLendingStatus(entry);
    if (statusFilter !== 'all' && status !== statusFilter) return false;
    if (!q) return true;
    const hay = [
      entry.title_fa,
      ...(entry.playwright_fa || []),
      ...(entry.translator_fa || []),
      entry.publisher || '',
      entry.lending_note || '',
      entry.personal_note || '',
    ]
      .join(' ')
      .toLowerCase();
    return normalizeFarsi(hay).includes(q);
  });
}

export function formatBibliographicLine(entry: UserLibraryEntry): string {
  return [
    entry.playwright_fa?.length ? joinNamesFromArray(entry.playwright_fa) : null,
    entry.translator_fa?.length ? `ترجمه: ${joinNamesFromArray(entry.translator_fa)}` : null,
    entry.publisher || null,
    entry.publication_year_solar ? formatPersianYear(entry.publication_year_solar) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
