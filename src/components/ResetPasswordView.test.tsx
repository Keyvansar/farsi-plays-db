import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ResetPasswordView from './ResetPasswordView';

const { authMocks } = vi.hoisted(() => ({
  authMocks: {
    onAuthStateChange: vi.fn(),
    getSession: vi.fn(),
    verifyOtp: vi.fn(),
    setSession: vi.fn(),
    updateUser: vi.fn(),
  },
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: authMocks,
  },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe('ResetPasswordView PKCE & legacy fallback', () => {
  let authCallback: ((event: string, session: unknown) => void) | null = null;

  beforeEach(() => {
    authCallback = null;
    vi.clearAllMocks();
    window.history.replaceState(null, '', '/reset-password');
    authMocks.onAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
      authCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    authMocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    authMocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: null });
    authMocks.setSession.mockResolvedValue({ data: { session: null }, error: null });
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('accepts PKCE ?code= recovery session via onAuthStateChange and scrubs URL query', async () => {
    window.history.replaceState(null, '', '/reset-password?code=pkce-test-code');

    render(
      <MemoryRouter>
        <ResetPasswordView />
      </MemoryRouter>
    );

    expect(screen.getByText('در حال بررسی لینک بازیابی...')).toBeInTheDocument();

    act(() => {
      authCallback?.('PASSWORD_RECOVERY', { user: { id: 'u1' } });
    });

    await waitFor(() => {
      expect(screen.getByLabelText('رمز عبور جدید')).toBeInTheDocument();
    });
    expect(window.location.search).toBe('');
  });

  it('supports temporary legacy hash recovery fallback and scrubs URL fragment', async () => {
    window.history.replaceState(
      null,
      '',
      '/reset-password#access_token=legacy-access&refresh_token=legacy-refresh&type=recovery'
    );
    authMocks.setSession.mockResolvedValueOnce({
      data: { session: { user: { id: 'u2' } } },
      error: null,
    });

    render(
      <MemoryRouter>
        <ResetPasswordView />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(authMocks.setSession).toHaveBeenCalledWith({
        access_token: 'legacy-access',
        refresh_token: 'legacy-refresh',
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText('رمز عبور جدید')).toBeInTheDocument();
    });
    expect(window.location.hash).toBe('');
  });

  it('rejects visits without an active session or valid recovery params', async () => {
    render(
      <MemoryRouter>
        <ResetPasswordView />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('لینک بازیابی معتبر نیست');
    });
  });
});
