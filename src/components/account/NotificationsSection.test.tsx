import React from 'react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import NotificationsSection from './NotificationsSection';
import type { NotificationPreferences, NotificationsPageResponse } from '../../types';

const mockFetchMyNotifications = vi.fn();
const mockMarkAllNotificationsRead = vi.fn();
const mockDeleteNotification = vi.fn();
const mockFetchNotificationPreferences = vi.fn();
const mockUpdateNotificationPreferences = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {},
  initializationError: null,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../notifications/notificationActions', async () => {
  const actual = await vi.importActual<typeof import('../notifications/notificationActions')>(
    '../notifications/notificationActions',
  );
  return {
    ...actual,
    fetchMyNotifications: (...args: unknown[]) => mockFetchMyNotifications(...args),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: (...args: unknown[]) => mockMarkAllNotificationsRead(...args),
    deleteNotification: (...args: unknown[]) => mockDeleteNotification(...args),
    fetchNotificationPreferences: (...args: unknown[]) => mockFetchNotificationPreferences(...args),
    updateNotificationPreferences: (...args: unknown[]) =>
      mockUpdateNotificationPreferences(...args),
  };
});

const SAMPLE_PREFS: NotificationPreferences = {
  contact_borrow: true,
  moderation_outcome: true,
  person_claim: true,
  moderator_queue: true,
  lending_reminder: false,
  realtime_toasts: true,
  updated_at: '2026-12-29T00:00:00Z',
};

const SAMPLE_INBOX: NotificationsPageResponse = {
  success: true,
  items: [
    {
      id: 'n-1',
      user_id: 'user-42',
      category: 'lending_reminder',
      event_type: 'lending_overdue',
      title: 'گذشتن موعد بازگشت «شب هزارویکم»',
      body: '۲ روز از موعد بازگشت این نسخه گذشته است.',
      action_url: '/library?tab=lending',
      entity_type: 'user_library_entry',
      entity_id: 'le-1',
      metadata: {},
      is_read: false,
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
  unread_count: 1,
  total_count: 1,
  has_more: false,
};

function renderSection(canModerate: boolean, initialRoute = '/account?tab=notifications') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <NotificationsSection userId="user-42" canModerate={canModerate} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('NotificationsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyNotifications.mockResolvedValue(SAMPLE_INBOX);
    mockMarkAllNotificationsRead.mockResolvedValue({ updated_count: 1 });
    mockDeleteNotification.mockResolvedValue('n-1');
    mockFetchNotificationPreferences.mockResolvedValue(SAMPLE_PREFS);
    mockUpdateNotificationPreferences.mockResolvedValue({
      ...SAMPLE_PREFS,
      lending_reminder: true,
    });
  });

  it('hides moderator queue filter for regular users and allows filtering and deleting notifications', async () => {
    renderSection(false);

    expect(await screen.findByText('گذشتن موعد بازگشت «شب هزارویکم»')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'صف نظارت' })).not.toBeInTheDocument();

    // Filter by lending category
    fireEvent.click(screen.getByRole('button', { name: 'امانت‌ها' }));
    await waitFor(() => {
      expect(mockFetchMyNotifications).toHaveBeenCalledWith({
        category: 'lending_reminder',
        unreadOnly: false,
        limit: 20,
        offset: 0,
      });
    });

    // Delete notification
    const deleteBtn = await screen.findByRole('button', { name: 'حذف اعلان' });
    fireEvent.click(deleteBtn);
    await waitFor(() => {
      expect(mockDeleteNotification).toHaveBeenCalledWith('n-1');
    });
  });

  it('shows moderator queue category for moderators and toggles notification preferences', async () => {
    renderSection(true, '/account?tab=notifications&view=preferences');

    const queueSwitch = await screen.findByRole('switch', { name: 'صف نظارت' });
    expect(queueSwitch).toHaveAttribute('aria-checked', 'true');

    const lendingSwitch = screen.getByRole('switch', { name: 'یادآوری امانت' });
    await waitFor(() => {
      expect(lendingSwitch).toHaveAttribute('aria-checked', 'false');
    });

    fireEvent.click(lendingSwitch);
    await waitFor(() => {
      expect(mockUpdateNotificationPreferences).toHaveBeenCalledWith({
        lending_reminder: true,
      });
    });

    const toastSwitch = screen.getByRole('switch', { name: 'نمایش پیام لحظه‌ای هنگام مرور' });
    expect(toastSwitch).toHaveAttribute('aria-checked', 'true');
  });

  it('supports global and category-scoped mark-all-as-read bulk action and disables when all read', async () => {
    renderSection(false);

    expect(await screen.findByText('گذشتن موعد بازگشت «شب هزارویکم»')).toBeInTheDocument();

    // Global mark all as read
    const globalMarkAllBtn = screen.getByRole('button', {
      name: 'علامت‌گذاری همه به‌عنوان خوانده‌شده',
    });
    expect(globalMarkAllBtn).toBeEnabled();
    fireEvent.click(globalMarkAllBtn);
    await waitFor(() => {
      expect(mockMarkAllNotificationsRead).toHaveBeenCalledWith(null);
    });

    // Category-scoped mark all as read
    fireEvent.click(screen.getByRole('button', { name: 'امانت‌ها' }));
    const categoryMarkAllBtn = await screen.findByRole('button', {
      name: 'خواندن همه در «یادآوری امانت»',
    });
    await waitFor(() => {
      expect(categoryMarkAllBtn).toBeEnabled();
    });
    fireEvent.click(categoryMarkAllBtn);
    await waitFor(() => {
      expect(mockMarkAllNotificationsRead).toHaveBeenCalledWith('lending_reminder');
    });

    // Disabled when no unread items remain
    mockFetchMyNotifications.mockResolvedValue({
      ...SAMPLE_INBOX,
      unread_count: 0,
      scoped_unread_count: 0,
      items: [{ ...SAMPLE_INBOX.items[0], is_read: true, read_at: new Date().toISOString() }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'تماس و امانت' }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'خواندن همه در «تماس و امانت»' }),
      ).toBeDisabled();
    });
  });

  it('keeps category-scoped mark-all enabled when scoped_unread_count > 0 even if visible page items are read', async () => {
    mockFetchMyNotifications.mockResolvedValue({
      ...SAMPLE_INBOX,
      unread_count: 3,
      scoped_unread_count: 2,
      items: [{ ...SAMPLE_INBOX.items[0], is_read: true, read_at: new Date().toISOString() }],
    });

    renderSection(false);
    await screen.findByText('گذشتن موعد بازگشت «شب هزارویکم»');

    fireEvent.click(screen.getByRole('button', { name: 'امانت‌ها' }));
    const categoryMarkAllBtn = await screen.findByRole('button', {
      name: 'خواندن همه در «یادآوری امانت»',
    });
    await waitFor(() => {
      expect(categoryMarkAllBtn).toBeEnabled();
    });
  });

  it('renders preference switches with dir=ltr track wrappers for RTL & forced-colors compatibility', async () => {
    renderSection(false, '/account?tab=notifications&view=preferences');

    const toastSwitch = await screen.findByRole('switch', {
      name: 'نمایش پیام لحظه‌ای هنگام مرور',
    });
    const track = toastSwitch.querySelector('span[dir="ltr"]');
    expect(track).toBeInTheDocument();
  });
});
