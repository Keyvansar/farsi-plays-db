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
    rpcMock.mockResolvedValue({ data: { success: false, error: 'Unauthorized field' }, error: null });

    renderModeration();

    expect(await screen.findByText('هملت')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تایید' }));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('approve_pending_submission', { submission_id: 'sub-1' });
      expect(toastErrorMock).toHaveBeenCalledWith(expect.stringContaining('Unauthorized field'));
    });

    // Item should remain visible after rollback
    expect(await screen.findByText('هملت')).toBeInTheDocument();
  });
});
