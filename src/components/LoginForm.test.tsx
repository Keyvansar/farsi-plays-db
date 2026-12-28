import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginForm from './LoginForm';

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resend: vi.fn(),
      resetPasswordForEmail: vi.fn(),
    },
  },
}));

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
let mockLocation: { pathname: string; search: string; hash: string; state: unknown; key: string } = {
  pathname: '/login',
  search: '',
  hash: '',
  state: null,
  key: 'default',
};
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockLocation,
  };
});

import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

const authMocks = supabase!.auth as unknown as {
  signInWithPassword: Mock;
  signUp: Mock;
  resend: Mock;
  resetPasswordForEmail: Mock;
};

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocation = {
      pathname: '/login',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    };
  });

  it('renders heading, ARIA tabpanel wiring, inputs and submit button', () => {
    render(<LoginForm />);
    expect(screen.getByText('ورود به حساب کاربری')).toBeInTheDocument();

    const loginTab = screen.getByRole('tab', { name: 'ورود' });
    const panel = screen.getByRole('tabpanel');
    expect(loginTab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAttribute('aria-labelledby', loginTab.id);
    expect(loginTab.className).toContain('min-h-[44px]');
    expect(loginTab.className).toContain('dark:bg-elevated');

    const emailInput = screen.getByLabelText('ایمیل');
    const passwordInput = screen.getByLabelText('رمز عبور');
    expect(emailInput).toBeInTheDocument();
    expect(passwordInput).toBeInTheDocument();
    expect(emailInput.className).toContain('dark:bg-canvas/65');
    expect(passwordInput.className).toContain('dark:bg-canvas/65');

    const forgotBtn = screen.getByRole('button', { name: 'فراموشی رمز عبور؟' });
    expect(forgotBtn.className).toContain('min-h-[44px]');
    expect(screen.getByRole('button', { name: 'ورود' })).toBeInTheDocument();
  });

  it('calls signInWithPassword with correct credentials on valid submit', async () => {
    authMocks.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');

    const submitButton = screen.getByRole('button', { name: 'ورود' });
    await userEvent.click(submitButton);

    await waitFor(() => {
      expect(authMocks.signInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
    });
  });

  it('navigates to /submit by default on successful login', async () => {
    authMocks.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');

    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/submit', { replace: true });
    });
  });

  it('returns to intended internal destination from router state or ?next= and rejects external URLs', async () => {
    authMocks.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    mockLocation = {
      pathname: '/login',
      search: '',
      hash: '',
      state: { from: { pathname: '/library', search: '?tab=borrowed', hash: '' } },
      key: 'from-library',
    };
    const { unmount } = render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'reader@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/library?tab=borrowed', { replace: true });
    });
    unmount();

    // Unsafe protocol-relative ?next= must fall back to /submit
    vi.clearAllMocks();
    mockLocation = {
      pathname: '/login',
      search: '?next=//evil.example/phish',
      hash: '',
      state: null,
      key: 'unsafe-next',
    };
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'reader@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/submit', { replace: true });
    });
  });

  it('shows translated toast for invalid credentials', async () => {
    authMocks.signInWithPassword.mockResolvedValue({
      data: null,
      error: { message: 'Invalid login credentials' },
    });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'wrongpassword');

    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('ایمیل یا رمز عبور اشتباه است.');
    });
  });

  it('shows localized fallback toast instead of raw backend errors on unexpected auth failures', async () => {
    authMocks.signInWithPassword.mockResolvedValue({
      data: null,
      error: { message: 'Internal provider error 500' },
    });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');

    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('خطا در ورود به سامانه. لطفاً دوباره تلاش کنید.');
    });
  });

  it('switches to password recovery mode and calls resetPasswordForEmail with /reset-password redirect', async () => {
    authMocks.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    render(<LoginForm />);

    await userEvent.click(screen.getByRole('button', { name: 'فراموشی رمز عبور؟' }));
    expect(screen.getByText('بازیابی رمز عبور')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('ایمیل'), 'editor@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'ارسال لینک بازیابی' }));

    await waitFor(() => {
      expect(authMocks.resetPasswordForEmail).toHaveBeenCalledWith('editor@example.com', {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      expect(toast.success).toHaveBeenCalled();
    });

    await userEvent.click(screen.getByRole('button', { name: 'بازگشت به صفحه ورود' }));
    expect(screen.getByText('ورود به حساب کاربری')).toBeInTheDocument();
  });

  it('switches to contributor signup mode and shows neutral email confirmation screen for both new and existing emails', async () => {
    authMocks.signUp.mockResolvedValue({ data: { user: { id: 'u-1' }, session: null }, error: null });
    const { unmount } = render(<LoginForm />);

    await userEvent.click(screen.getByRole('tab', { name: 'ثبت‌نام مشارکت‌کننده' }));
    expect(screen.getByText('ساخت حساب مشارکت‌کننده')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/نام و نام خانوادگی/), 'سارا محمدی');
    await userEvent.type(screen.getByLabelText(/ایمیل/), 'sara@example.com');
    await userEvent.type(screen.getByLabelText(/^رمز عبور/), 'secret123');
    await userEvent.type(screen.getByLabelText(/تکرار رمز عبور/), 'secret123');

    await userEvent.click(screen.getByRole('button', { name: 'ثبت‌نام و ارسال ایمیل تأیید' }));

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledWith({
        email: 'sara@example.com',
        password: 'secret123',
        options: {
          data: { display_name: 'سارا محمدی' },
          emailRedirectTo: `${window.location.origin}/submit`,
        },
      });
      expect(screen.getByText('تأیید نشانی ایمیل')).toBeInTheDocument();
    });
    unmount();

    // Existing email must yield the exact same neutral confirmation screen (anti-enumeration)
    vi.clearAllMocks();
    authMocks.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'User already registered' },
    });
    render(<LoginForm />);

    await userEvent.click(screen.getByRole('tab', { name: 'ثبت‌نام مشارکت‌کننده' }));
    await userEvent.type(screen.getByLabelText(/نام و نام خانوادگی/), 'سارا محمدی');
    await userEvent.type(screen.getByLabelText(/ایمیل/), 'existing@example.com');
    await userEvent.type(screen.getByLabelText(/^رمز عبور/), 'secret123');
    await userEvent.type(screen.getByLabelText(/تکرار رمز عبور/), 'secret123');
    await userEvent.click(screen.getByRole('button', { name: 'ثبت‌نام و ارسال ایمیل تأیید' }));

    await waitFor(() => {
      expect(screen.getByText('تأیید نشانی ایمیل')).toBeInTheDocument();
      expect(toast.error).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalled();
    });
  });
});
