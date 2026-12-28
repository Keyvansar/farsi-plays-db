import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ModerationView from './ModerationView';

const rpcMock = vi.fn();
const selectOrderMock = vi.fn();
const toastErrorMock = vi.fn();
const toastSuccessMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    error: (...args: unknown[]) => toastErrorMock(...args),
    success: (...args: unknown[]) => toastSuccessMock(...args),
    warning: vi.fn(),
  },
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: () => selectOrderMock(),
        })),
      })),
    })),
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

function renderModeration() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ModerationView />
    </QueryClientProvider>
  );
}

const samplePending = [
  {
    id: 'sub-1',
    action_type: 'edit_suggestion',
    edition_id: 'ed-1',
    field_name: 'publisher',
    submitted_by: 'u-1',
    payload: {
      title_fa: 'هملت',
      field_label: 'ناشر',
      current_value: 'نشر قدیم',
      new_value: 'نشر نی',
    },
    status: 'pending',
    submitted_at: '2026-12-08T08:00:00Z',
  },
];

describe('ModerationView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectOrderMock.mockResolvedValue({ data: samplePending, error: null });
  });

  it('renders pending items and rolls back optimistically when approve RPC fails', async () => {
    const user = userEvent.setup();
    rpcMock.mockImplementation((fnName: string) => {
      if (fnName === 'get_flagged_editions') {
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: { success: false, error: 'Unauthorized field' }, error: null });
    });

    renderModeration();

    expect(await screen.findByText('هملت')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تأیید' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('approve_pending_submission', { submission_id: 'sub-1' });
      expect(toastErrorMock).toHaveBeenCalledWith(expect.stringContaining('Unauthorized field'));
    });

    // Item should remain visible after rollback
    expect(await screen.findByText('هملت')).toBeInTheDocument();
  });

  it('renders auto-hidden/unverified staged plays tab and triggers verify_restore moderation RPC', async () => {
    const user = userEvent.setup();
    rpcMock.mockImplementation((fnName: string) => {
      if (fnName === 'get_flagged_editions') {
        return Promise.resolve({
          data: [
            {
              edition_id: 'ed-staged-1',
              work_id: 'w-staged-1',
              title_fa: 'شب هزار و یکم (اجرا)',
              playwright_fa: ['بهرام بیضایی'],
              publication_status: 'staged_unpublished',
              is_verified: false,
              is_auto_hidden: true,
              auto_hidden_at: '2026-12-12T10:00:00Z',
              flag_count: 3,
              distinct_flagger_count: 3,
              submitted_by: 'u-contrib',
              created_at: '2026-12-11T10:00:00Z',
              premiere: {
                director_fa: ['کارگردان نمونه'],
                city: 'تهران',
                venue: 'تئاتر شهر',
                year_solar: 1402,
              },
              open_flags: [
                {
                  id: 'fl-1',
                  flag_type: 'wrong_info',
                  description: 'اطلاعات سال اجرا اشتباه است',
                  created_at: '2026-12-12T09:00:00Z',
                },
              ],
            },
          ],
          error: null,
        });
      }
      if (fnName === 'moderate_flagged_edition') {
        return Promise.resolve({ data: { success: true, action: 'verify_restore' }, error: null });
      }
      return Promise.resolve({ data: { success: true }, error: null });
    });

    renderModeration();

    const flaggedTab = await screen.findByRole('tab', { name: /اجراهای گزارش‌شده/ });
    await user.click(flaggedTab);

    expect(await screen.findByText('شب هزار و یکم (اجرا)')).toBeInTheDocument();
    expect(screen.getByText('مخفی‌شده خودکار')).toBeInTheDocument();

    const verifyButton = screen.getByRole('button', { name: 'تأیید و انتشار' });
    const keepHiddenButton = screen.getByRole('button', { name: 'مخفی نگه‌داشتن' });
    expect(verifyButton).toHaveClass('min-h-[44px]');
    expect(keepHiddenButton).toHaveClass('min-h-[44px]', 'dark:bg-elevated');

    await user.click(verifyButton);

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('moderate_flagged_edition', {
        p_edition_id: 'ed-staged-1',
        p_action: 'verify_restore',
      });
      expect(toastSuccessMock).toHaveBeenCalledWith('اثر تأیید و در فهرست عمومی منتشر شد.');
    });
  });

  it('applies 44px mobile touch targets and dark-mode surface contrast on queue controls', async () => {
    rpcMock.mockResolvedValue({ data: [], error: null });
    renderModeration();

    expect(await screen.findByText('هملت')).toBeInTheDocument();

    expect(screen.getByRole('searchbox', { name: 'جست‌وجو در درخواست‌ها' })).toHaveClass(
      'min-h-[44px]',
      'dark:bg-canvas/70'
    );
    expect(screen.getByRole('button', { name: 'تأیید' })).toHaveClass('min-h-[44px]');
    expect(screen.getByRole('button', { name: 'رد' })).toHaveClass(
      'min-h-[44px]',
      'dark:bg-elevated'
    );
    expect(screen.getByRole('button', { name: 'به‌روزرسانی' })).toHaveClass(
      'min-h-[44px]',
      'dark:bg-elevated'
    );
  });
});
