import { describe, it, expect } from 'vitest';
import {
  computeLendingDashboard,
  filterAndSortCheckedOut,
  filterOwnedInventory,
} from './lendingDashboard';
import type { PersonContactRequest, UserLibraryEntry } from '../types';

function makeEntry(overrides: Partial<UserLibraryEntry> = {}): UserLibraryEntry {
  return {
    id: 'entry-1',
    edition_id: 'ed-1',
    reading_status: 'read',
    is_owned: true,
    lending_status: 'private',
    lending_terms: null,
    borrower_note: null,
    personal_note: null,
    started_at: null,
    finished_at: null,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    title_fa: 'مرگ یزدگرد',
    publisher: 'روشنگران',
    publication_year_solar: 1380,
    publication_year_gregorian: 2001,
    publication_status: 'published',
    translator_fa: null,
    page_count: 96,
    cast_total: 6,
    duration_minutes: 90,
    playwright_fa: ['بهرام بیضایی'],
    original_title: null,
    source_language: 'fa',
    list_ids: [],
    tag_ids: [],
    ...overrides,
  };
}

function makeRequest(overrides: Partial<PersonContactRequest> = {}): PersonContactRequest {
  return {
    id: 'req-1',
    person_name: 'صاحب نسخه',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-1',
    edition_title: 'مرگ یزدگرد',
    requester_name: 'سارا رضایی',
    requester_group: 'گروه تئاتر شهر',
    requester_contact: 'sara@example.com',
    message: 'برای تمرین گروه لازم داریم.',
    status: 'responded',
    response_message: 'حتماً، هماهنگ می‌کنیم.',
    shared_contact: 'owner@example.com',
    responded_at: '2026-11-15T10:00:00Z',
    created_at: '2026-11-14T10:00:00Z',
    ...overrides,
  };
}

describe('lendingDashboard utilities', () => {
  const now = new Date('2026-12-21T12:00:00Z');

  it('classifies owned plays into lent, available, and private while ignoring non-owned plays', () => {
    const entries: UserLibraryEntry[] = [
      makeEntry({
        id: 'e-lent-long',
        edition_id: 'ed-1',
        title_fa: 'مرگ یزدگرد',
        lending_status: 'lent',
        borrower_note: 'نزد سارا تا آخر دی',
        updated_at: '2026-11-10T12:00:00Z', // 41 days
      }),
      makeEntry({
        id: 'e-lent-short',
        edition_id: 'ed-2',
        title_fa: 'باغ آلبالو',
        lending_status: 'lent',
        updated_at: '2026-12-16T12:00:00Z', // 5 days
      }),
      makeEntry({
        id: 'e-avail',
        edition_id: 'ed-3',
        title_fa: 'در انتظار گودو',
        lending_status: 'available',
        lending_terms: 'تحویل در تهران',
      }),
      makeEntry({
        id: 'e-priv',
        edition_id: 'ed-4',
        title_fa: 'آرش',
        lending_status: 'private',
      }),
      makeEntry({
        id: 'e-not-owned',
        edition_id: 'ed-5',
        title_fa: 'هملت',
        is_owned: false,
        lending_status: 'private',
      }),
    ];

    const incoming: PersonContactRequest[] = [
      makeRequest({
        id: 'req-old',
        edition_id: 'ed-1',
        requester_name: 'کاربر قبلی',
        responded_at: '2026-10-01T10:00:00Z',
      }),
      makeRequest({
        id: 'req-latest',
        edition_id: 'ed-1',
        requester_name: 'سارا رضایی',
        responded_at: '2026-11-10T11:00:00Z',
      }),
      makeRequest({
        id: 'req-pending',
        edition_id: 'ed-3',
        edition_title: 'در انتظار گودو',
        requester_name: 'علی محمدی',
        status: 'pending',
        responded_at: null,
        created_at: '2026-12-20T10:00:00Z',
      }),
      // Non-borrow contact request should be excluded from lending counts
      makeRequest({
        id: 'req-author',
        person_role: 'playwright',
        subject_type: 'stage_rights',
        status: 'pending',
      }),
    ];

    const outgoing: PersonContactRequest[] = [
      makeRequest({
        id: 'out-1',
        edition_id: 'ed-9',
        edition_title: 'کلفت‌ها',
        person_name: 'کتابخانهٔ دانشگاه',
        status: 'pending',
      }),
    ];

    const dashboard = computeLendingDashboard(entries, incoming, outgoing, now);

    expect(dashboard.summary).toEqual({
      totalOwnedCount: 4,
      checkedOutCount: 2,
      availableCount: 1,
      privateOwnedCount: 1,
      pendingIncomingBorrowCount: 1,
      outgoingActiveBorrowCount: 1,
      longestDaysOut: 41,
    });

    // Checked out sorted longest-out first by default
    expect(dashboard.checkedOut.map((c) => c.entry.edition_id)).toEqual(['ed-1', 'ed-2']);
    expect(dashboard.checkedOut[0].daysOut).toBe(41);
    expect(dashboard.checkedOut[0].isLongLoan).toBe(true);
    expect(dashboard.checkedOut[0].matchedRequest?.requester_name).toBe('سارا رضایی');

    expect(dashboard.checkedOut[1].daysOut).toBe(5);
    expect(dashboard.checkedOut[1].isLongLoan).toBe(false);
    expect(dashboard.checkedOut[1].matchedRequest).toBeNull();
  });

  it('filters checked-out copies by borrower name, note, or play title and supports all sort modes', () => {
    const entries = [
      makeEntry({
        id: 'e1',
        edition_id: 'ed-1',
        title_fa: 'مرگ یزدگرد',
        lending_status: 'lent',
        borrower_note: 'دانشکده هنرهای زیبا',
        updated_at: '2026-11-15T12:00:00Z',
      }),
      makeEntry({
        id: 'e2',
        edition_id: 'ed-2',
        title_fa: 'آرش',
        lending_status: 'lent',
        updated_at: '2026-12-18T12:00:00Z',
      }),
    ];

    const incoming = [
      makeRequest({
        id: 'r1',
        edition_id: 'ed-1',
        requester_name: 'مریم کاظمی',
      }),
    ];

    const { checkedOut } = computeLendingDashboard(entries, incoming, [], now);

    // Search by matched borrower name
    expect(filterAndSortCheckedOut(checkedOut, 'مریم', 'longest_out').map((i) => i.entry.edition_id)).toEqual([
      'ed-1',
    ]);
    // Search by lending note with Arabic kaf/yeh normalization
    expect(filterAndSortCheckedOut(checkedOut, 'دانشكده', 'longest_out').map((i) => i.entry.edition_id)).toEqual([
      'ed-1',
    ]);

    // Sort modes
    expect(filterAndSortCheckedOut(checkedOut, '', 'recent').map((i) => i.entry.edition_id)).toEqual([
      'ed-2',
      'ed-1',
    ]);
    expect(filterAndSortCheckedOut(checkedOut, '', 'title').map((i) => i.entry.edition_id)).toEqual([
      'ed-2',
      'ed-1',
    ]);
  });

  it('filters physical inventory by lending status and search term', () => {
    const entries = [
      makeEntry({ id: 'e1', edition_id: 'ed-1', title_fa: 'مرگ یزدگرد', lending_status: 'lent' }),
      makeEntry({ id: 'e2', edition_id: 'ed-2', title_fa: 'باغ آلبالو', lending_status: 'available' }),
      makeEntry({ id: 'e3', edition_id: 'ed-3', title_fa: 'آرش', lending_status: 'private' }),
    ];

    expect(filterOwnedInventory(entries, 'available', '').map((e) => e.edition_id)).toEqual(['ed-2']);
    expect(filterOwnedInventory(entries, 'private', '').map((e) => e.edition_id)).toEqual(['ed-3']);
    expect(filterOwnedInventory(entries, 'all', 'آلبالو').map((e) => e.edition_id)).toEqual(['ed-2']);
  });
});
