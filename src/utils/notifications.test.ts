import { describe, expect, it } from 'vitest';
import {
  formatRelativePersianTime,
  formatUnreadBadgeCount,
  getLendingDueState,
  getNotificationCategoryLabel,
  isSafeNotificationPath,
  resolveNotificationActionUrl,
  upsertNotificationInList,
} from './notifications';
import type { UserNotification } from '../types';

function makeNotification(overrides: Partial<UserNotification> = {}): UserNotification {
  return {
    id: 'n-1',
    user_id: 'user-1',
    category: 'contact_borrow',
    event_type: 'contact_request_received',
    title: 'درخواست جدید',
    body: 'متن اعلان',
    action_url: '/account?tab=contacts',
    entity_type: 'person_contact_request',
    entity_id: 'cr-1',
    metadata: {},
    is_read: false,
    read_at: null,
    created_at: '2026-12-28T10:00:00Z',
    ...overrides,
  };
}

describe('notifications utilities', () => {
  it('validates internal action paths and rejects external or protocol-relative URLs', () => {
    expect(isSafeNotificationPath('/account?tab=contacts')).toBe(true);
    expect(isSafeNotificationPath('/play/abc-123')).toBe(true);
    expect(isSafeNotificationPath('/moderate')).toBe(true);
    expect(isSafeNotificationPath('https://evil.example.com/phish')).toBe(false);
    expect(isSafeNotificationPath('//evil.example.com')).toBe(false);
    expect(isSafeNotificationPath('javascript:alert(1)')).toBe(false);
    expect(isSafeNotificationPath('')).toBe(false);
    expect(isSafeNotificationPath(null)).toBe(false);
  });

  it('resolves safe action_url or falls back by notification category', () => {
    expect(
      resolveNotificationActionUrl({
        category: 'moderation_outcome',
        action_url: '/play/ed-9',
      }),
    ).toBe('/play/ed-9');

    expect(
      resolveNotificationActionUrl({
        category: 'contact_borrow',
        action_url: 'https://external.invalid',
      }),
    ).toBe('/account?tab=contacts');

    expect(
      resolveNotificationActionUrl({
        category: 'moderation_outcome',
        action_url: null,
      }),
    ).toBe('/account?tab=contributions');

    expect(
      resolveNotificationActionUrl({
        category: 'person_claim',
        action_url: null,
      }),
    ).toBe('/account?tab=profile');

    expect(
      resolveNotificationActionUrl({
        category: 'moderator_queue',
        action_url: null,
      }),
    ).toBe('/moderate');

    expect(
      resolveNotificationActionUrl({
        category: 'lending_reminder',
        action_url: null,
      }),
    ).toBe('/library?tab=lending');
  });

  it('returns Persian labels for categories and formats unread badge counts', () => {
    expect(getNotificationCategoryLabel('contact_borrow')).toBe('تماس و امانت');
    expect(getNotificationCategoryLabel('moderator_queue')).toBe('صف نظارت');

    expect(formatUnreadBadgeCount(0)).toBe('');
    expect(formatUnreadBadgeCount(-2)).toBe('');
    expect(formatUnreadBadgeCount(5)).toBe('۵');
    expect(formatUnreadBadgeCount(99)).toBe('۹۹');
    expect(formatUnreadBadgeCount(120)).toBe('+۹۹');
  });

  it('formats relative Persian timestamps cleanly', () => {
    const now = new Date('2026-12-29T12:00:00Z');
    expect(formatRelativePersianTime('2026-12-29T11:59:30Z', now)).toBe('لحظاتی پیش');
    expect(formatRelativePersianTime('2026-12-29T11:45:00Z', now)).toBe('۱۵ دقیقه پیش');
    expect(formatRelativePersianTime('2026-12-29T09:00:00Z', now)).toBe('۳ ساعت پیش');
    expect(formatRelativePersianTime('2026-12-28T11:00:00Z', now)).toBe('دیروز');
    expect(formatRelativePersianTime('2026-12-25T11:00:00Z', now)).toBe('۴ روز پیش');
    expect(formatRelativePersianTime('invalid-date', now)).toBe('');
  });

  it('computes lending due states accurately for overdue, today, soon, scheduled, and empty dates', () => {
    const now = new Date(2026, 11, 29, 10, 0, 0); // 2026-12-29 local

    expect(getLendingDueState(null, now)).toEqual({ kind: 'none' });
    expect(getLendingDueState('not-a-date', now)).toEqual({ kind: 'none' });

    const overdue = getLendingDueState('2026-12-26', now);
    expect(overdue.kind).toBe('overdue');
    if (overdue.kind === 'overdue') {
      expect(overdue.daysOverdue).toBe(3);
      expect(overdue.label).toContain('۳ روز گذشته از موعد');
    }

    const dueToday = getLendingDueState('2026-12-29', now);
    expect(dueToday.kind).toBe('due_soon');
    if (dueToday.kind === 'due_soon') {
      expect(dueToday.daysRemaining).toBe(0);
      expect(dueToday.label).toContain('موعد بازگشت امروز');
    }

    const dueSoon = getLendingDueState('2026-12-31', now);
    expect(dueSoon.kind).toBe('due_soon');
    if (dueSoon.kind === 'due_soon') {
      expect(dueSoon.daysRemaining).toBe(2);
      expect(dueSoon.label).toContain('۲ روز تا موعد بازگشت');
    }

    const scheduled = getLendingDueState('2027-01-10', now);
    expect(scheduled.kind).toBe('scheduled');
    if (scheduled.kind === 'scheduled') {
      expect(scheduled.daysRemaining).toBe(12);
      expect(scheduled.label).toContain('موعد بازگشت:');
    }
  });

  it('upserts realtime notifications idempotently in newest-first order with optional cap', () => {
    const n1 = makeNotification({ id: 'n-1', created_at: '2026-12-28T10:00:00Z' });
    const n2 = makeNotification({ id: 'n-2', created_at: '2026-12-28T12:00:00Z' });
    const n3 = makeNotification({ id: 'n-3', created_at: '2026-12-28T14:00:00Z' });

    const inserted = upsertNotificationInList([n2, n1], n3, 2);
    expect(inserted.map((item) => item.id)).toEqual(['n-3', 'n-2']);

    const updated = upsertNotificationInList(inserted, { ...n2, is_read: true });
    expect(updated).toHaveLength(2);
    expect(updated[1].is_read).toBe(true);
  });
});
