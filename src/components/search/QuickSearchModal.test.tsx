import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import QuickSearchModal from './QuickSearchModal';

const { mockRpc } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: mockRpc,
  },
}));

describe('QuickSearchModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows an inline error alert with retry button when all search RPCs fail', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'network failure' } });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <QuickSearchModal onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'هملت');

    await waitFor(
      () => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'خطا در اتصال به سرور جست‌وجو'
        );
      },
      { timeout: 2500 }
    );

    expect(screen.queryByText(/نتیجه‌ای برای/)).not.toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: 'تلاش مجدد' });
    expect(retryBtn).toBeInTheDocument();
    const callsBeforeRetry = mockRpc.mock.calls.length;
    await userEvent.click(retryBtn);

    await waitFor(() => {
      expect(mockRpc.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    });
  });
});
