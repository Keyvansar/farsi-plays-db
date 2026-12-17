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
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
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
  });

  it('renders heading, inputs and submit button', () => {
    render(<LoginForm />);
    expect(screen.getByText('ورود به حساب کاربری')).toBeInTheDocument();

    expect(screen.getByLabelText('ایمیل')).toBeInTheDocument();
    expect(screen.getByLabelText('رمز عبور')).toBeInTheDocument();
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

  it('navigates to /submit on successful login', async () => {
    authMocks.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText('ایمیل'), 'test@example.com');
    await userEvent.type(screen.getByLabelText('رمز عبور'), 'password123');

    await userEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/submit');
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

  it('switches to contributor signup mode and shows email confirmation screen after signUp', async () => {
    authMocks.signUp.mockResolvedValue({ data: { user: { id: 'u-1' }, session: null }, error: null });
    render(<LoginForm />);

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
  });
});
