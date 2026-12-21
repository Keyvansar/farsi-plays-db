import { describe, it, expect } from 'vitest';
import {
  computeBorrowedDashboard,
  createBorrowedCopyRecord,
  filterAndSortBorrowedCopies,
  type BorrowedCopyRecord,
} from './borrowedCopies';
import type { PersonContactRequest } from '../types';

function makeBorrowed(overrides: Partial<BorrowedCopyRecord> = {}): BorrowedCopyRecord {
  return {
    id: 'b-1',
    title_fa: 'مرگ یزدگرد',
    edition_id: 'ed-1',
    lender_name: 'سارا رضایی',
    lender_contact: 'sara@example.com',
    borrowed_at: '2026-12-01',
    due_date: '2026-12-25',
    returned_at: null,
    note: 'برای تمرین هفته آینده',
    source_request_id: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

function makeOutgoingRequest(overrides: Partial<PersonContactRequest> = {}): PersonContactRequest {
  return {
    id: 'out-1',
    person_name: 'کتابخانهٔ خانه تئاتر',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-99',
    edition_title: 'کلفت‌ها',
    requester_name: 'من',
    requester_group: null,
    requester_contact: null,
    message: 'برای مطالعه نیاز دارم',
    status: 'responded',
    response_message: 'بله، موجود است.',
    shared_contact: 'lib@example.com',
    responded_at: '2026-12-19T12:00:00Z',
    created_at: '2026-12-18T12:00:00Z',
    ...overrides,
  };
}

describe('borrowedCopies utilities', () => {
  const now = new Date('2026-12-21T12:00:00Z');

  it('computes active, overdue, due-soon, and returned summaries accurately', () => {
    const records: BorrowedCopyRecord[] = [
      makeBorrowed({
        id: 'b-overdue',
        title_fa: 'هملت',
        borrowed_at: '2026-11-20',
        due_date: '2026-12-18', // -3 days (overdue)
      }),
      makeBorrowed({
        id: 'b-soon',
        title_fa: 'باغ آلبالو',
        borrowed_at: '2026-12-10',
        due_date: '2026-12-23', // +2 days (due_soon)
        source_request_id: 'out-1',
      }),
      makeBorrowed({
        id: 'b-ontrack',
        title_fa: 'در انتظار گودو',
        borrowed_at: '2026-12-15',
        due_date: '2027-01-10', // on_track
      }),
      makeBorrowed({
        id: 'b-returned',
        title_fa: 'آرش',
        borrowed_at: '2026-11-01',
        due_date: '2026-11-15',
        returned_at: '2026-11-12',
      }),
    ];

    const outgoing: PersonContactRequest[] = [
      makeOutgoingRequest({ id: 'out-1', status: 'responded' }),
      makeOutgoingRequest({ id: 'out-2', status: 'pending' }),
    ];

    const dash = computeBorrowedDashboard(records, outgoing, now);

    expect(dash.summary).toEqual({
      activeBorrowedCount: 3,
      overdueCount: 1,
      dueSoonCount: 1,
      returnedCount: 1,
      pendingRequestsCount: 1,
      respondedRequestsCount: 1,
      longestDaysHeld: 31,
      nextDueDays: -3,
    });
    expect(dash.loggedRequestIds.has('out-1')).toBe(true);
    expect(dash.loggedRequestIds.has('out-2')).toBe(false);

    const overdueItem = dash.activeItems.find((i) => i.record.id === 'b-overdue');
    expect(overdueItem?.dueState).toBe('overdue');
    expect(overdueItem?.daysUntilDue).toBe(-3);
    expect(overdueItem?.daysHeld).toBe(31);

    const returnedItem = dash.returnedItems[0];
    expect(returnedItem.daysHeld).toBe(11);
    expect(returnedItem.dueState).toBe('none');
  });

  it('sorts by due_soon (overdue first), longest_held, recent, and title, and normalizes Persian search', () => {
    const records: BorrowedCopyRecord[] = [
      makeBorrowed({ id: 'b-no-due', title_fa: 'مکبث', lender_name: 'کتابخانه دانشکده', borrowed_at: '2026-12-01', due_date: null }),
      makeBorrowed({ id: 'b-soon', title_fa: 'باغ آلبالو', lender_name: 'سارا', borrowed_at: '2026-12-15', due_date: '2026-12-23' }),
      makeBorrowed({ id: 'b-overdue', title_fa: 'آرش', lender_name: 'علی', borrowed_at: '2026-12-10', due_date: '2026-12-19' }),
    ];

    const { items } = computeBorrowedDashboard(records, [], now);

    expect(filterAndSortBorrowedCopies(items, 'active', '', 'due_soon').map((i) => i.record.id)).toEqual([
      'b-overdue',
      'b-soon',
      'b-no-due',
    ]);
    expect(filterAndSortBorrowedCopies(items, 'active', '', 'longest_held').map((i) => i.record.id)).toEqual([
      'b-no-due',
      'b-overdue',
      'b-soon',
    ]);
    expect(filterAndSortBorrowedCopies(items, 'active', '', 'title').map((i) => i.record.id)).toEqual([
      'b-overdue',
      'b-soon',
      'b-no-due',
    ]);
    // Arabic kaf/yeh search normalization
    expect(filterAndSortBorrowedCopies(items, 'active', 'دانشكده', 'due_soon').map((i) => i.record.id)).toEqual([
      'b-no-due',
    ]);
  });

  it('creates normalized BorrowedCopyRecord objects with defaults', () => {
    const rec = createBorrowedCopyRecord({
      titleFa: '  مرگ يزدگرد  ',
      lenderName: '  كتابخانه  ',
      dueDate: '2026-12-30',
    });
    expect(rec.title_fa).toBe('مرگ یزدگرد');
    expect(rec.lender_name).toBe('کتابخانه');
    expect(rec.due_date).toBe('2026-12-30');
    expect(rec.returned_at).toBeNull();
    expect(rec.borrowed_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
