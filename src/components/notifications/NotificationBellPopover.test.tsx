import React from 'react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NotificationBellPopover from './NotificationBellPopover';
import type { NotificationsPageResponse, UserNotification } from '../../types';

const mockFetchMyNotifications = vi.fn();
const mockMarkNotificationRead = vi.fn();
const mockMarkAllNotificationsRead = vi.fn();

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

vi.mock('./notificationActions', async () => {
  const actual = await vi.importActual<typeof import('./notificationActions')>('./notificationActions');
  return {
    ...actual,
    fetchMyNotifications: (...args: unknown[]) => mockFetchMyNotifications(...args),
    markNotificationRead: (...args: unknown[]) => mockMarkNotificationRead(...args),
    markAllNotificationsRead: (...args: unknown[]) => mockMarkAllNotificationsRead(...args),
    deleteNotification: vi.fn(),
    fetchNotificationPreferences: vi.fn(),
    updateNotificationPreferences: vi.fn(),
  };
});

const SAMPLE_ITEMS: UserNotification[] = [
  {
    id: 'n-unread-1',
    user_id: 'user-1',
    category: 'contact_borrow',
    event_type: 'borrow_request_received',
    title: 'درخواست جدید برای امانت «مرگ یزدگرد»',
    body: 'نیما حسینی درخواست امانت ثبت کرده است.',
    action_url: '/account?tab=contacts',
    entity_type: 'person_contact_request',
    entity_id: 'cr-1',
    metadata: {},
    is_read: false,
    read_at: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'n-read-1',
    user_id: 'user-1',
    category: 'moderation_outcome',
    event_type: 'submission_approved',
    title: 'پیشنهاد ویرایش شما تأیید شد',
    body: 'ویرایش شما روی نمایشنامهٔ هملت ثبت شد.',
    action_url: '/account?tab=contributions',
    entity_type: 'pending_submission',
    entity_id: 'sub-1',
    metadata: {},
    is_read: true,
    read_at: new Date().toISOString(),
    created_at: new Date(Date.now() - 3600_000).toISOString(),
  },
];

const SAMPLE_PAGE: NotificationsPageResponse = {
  success: true,
  items: SAMPLE_ITEMS,
  unread_count: 1,
  total_count: 2,
  has_more: false,
};

function renderPopover(props: Partial<React.ComponentProps<typeof NotificationBellPopover>> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onClose = props.onClose ?? vi.fn();
  const onToggle = props.onToggle ?? vi.fn();

  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/works']}>
        <Routes>
          <Route
            path="/works"
            element={
              <NotificationBellPopover
                userId="user-1"
                isHomePage={false}
                open={props.open ?? true}
                onClose={onClose}
                onToggle={onToggle}
              />
            }
          />
          <Route path="/account" element={<div>صفحهٔ حساب کاربری</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { ...view, onClose, onToggle };
}

describe('NotificationBellPopover', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyNotifications.mockResolvedValue(SAMPLE_PAGE);
    mockMarkNotificationRead.mockResolvedValue({ id: 'n-unread-1', is_read: true });
    mockMarkAllNotificationsRead.mockResolvedValue(1);
  });

  it('displays unread count badge, filters unread items, and marks all as read', async () => {
    renderPopover({ open: true });

    expect(await screen.findByText('درخواست جدید برای امانت «مرگ یزدگرد»')).toBeInTheDocument();
    expect(screen.getByText('پیشنهاد ویرایش شما تأیید شد')).toBeInTheDocument();

    const bellButton = screen.getByRole('button', { name: /اعلان‌ها \(۱ خوانده‌نشده\)/ });
    expect(bellButton).toHaveAttribute('aria-expanded', 'true');

    // Switch filter to unread only
    fireEvent.click(screen.getByRole('button', { name: /^خوانده‌نشده/ }));
    expect(screen.getByText('درخواست جدید برای امانت «مرگ یزدگرد»')).toBeInTheDocument();
    expect(screen.queryByText('پیشنهاد ویرایش شما تأیید شد')).not.toBeInTheDocument();

    // Mark all as read
    fireEvent.click(screen.getByRole('button', { name: 'خواندن همه' }));
    await waitFor(() => {
      expect(mockMarkAllNotificationsRead).toHaveBeenCalledWith(null);
    });
  });

  it('marks an unread notification as read, closes popover, and navigates on click', async () => {
    const onClose = vi.fn();
    renderPopover({ open: true, onClose });

    const unreadTitle = await screen.findByText('درخواست جدید برای امانت «مرگ یزدگرد»');
    fireEvent.click(unreadTitle);

    await waitFor(() => {
      expect(mockMarkNotificationRead).toHaveBeenCalledWith('n-unread-1', true);
      expect(onClose).toHaveBeenCalled();
      expect(screen.getByText('صفحهٔ حساب کاربری')).toBeInTheDocument();
    });
  });

  it('closes popover and restores focus to bell trigger on Escape key', async () => {
    const onClose = vi.fn();
    renderPopover({ open: true, onClose });

    await screen.findByText('درخواست جدید برای امانت «مرگ یزدگرد»');
    const bellButton = screen.getByRole('button', { name: /اعلان‌ها/ });

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
    expect(document.activeElement).toBe(bellButton);
  });

  it('renders graceful fallback message when notifications migration is missing', async () => {
    mockFetchMyNotifications.mockRejectedValue({
      code: 'PGRST202',
      message: 'Could not find the function public.get_my_notifications in the schema cache',
    });

    renderPopover({ open: true });

    expect(
      await screen.findByText('سیستم اعلان‌ها در انتظار به‌روزرسانی پایگاه داده'),
    ).toBeInTheDocument();
  });

  it('visually groups unread and read notifications with explicit data-unread markers and smooth open/closed state', async () => {
    const { rerender } = renderPopover({ open: true });

    const unreadTitle = await screen.findByText('درخواست جدید برای امانت «مرگ یزدگرد»');
    const readTitle = screen.getByText('پیشنهاد ویرایش شما تأیید شد');

    expect(unreadTitle.closest('li')).toHaveAttribute('data-unread', 'true');
    expect(readTitle.closest('li')).toHaveAttribute('data-unread', 'false');

    // Grouped section headers appear when both unread and read items exist in "all" mode
    const dialog = screen.getByRole('dialog', { name: 'فهرست اعلان‌ها' });
    expect(dialog).toHaveAttribute('data-open', 'true');
    expect(dialog).toHaveAttribute('aria-hidden', 'false');
    expect(screen.getByText('خوانده‌شده')).toBeInTheDocument();

    // When closed, panel transitions via data-open="false" and is hidden from assistive tech
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    rerender(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/works']}>
          <Routes>
            <Route
              path="/works"
              element={
                <NotificationBellPopover
                  userId="user-1"
                  isHomePage={false}
                  open={false}
                  onClose={vi.fn()}
                  onToggle={vi.fn()}
                />
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const closedPanel = document.getElementById('notifications-popover-panel');
    expect(closedPanel).toHaveAttribute('data-open', 'false');
    expect(closedPanel).toHaveAttribute('aria-hidden', 'true');
  });

  it('closes popover when keyboard focus moves outside container', async () => {
    const onClose = vi.fn();
    renderPopover({ open: true, onClose });

    await screen.findByText('درخواست جدید برای امانت «مرگ یزدگرد»');
    const bellButton = screen.getByRole('button', { name: /اعلان‌ها/ });

    // Moving focus outside the popover container dismisses it
    fireEvent.blur(bellButton, { relatedTarget: document.body });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
