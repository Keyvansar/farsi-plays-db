import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

function LoginForm() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        if (error.message === 'Invalid login credentials') {
          toast.error('ایمیل یا رمز عبور اشتباه است.');
        } else {
          toast.error(error.message);
        }
      } else {
        toast.success('ورود موفقیت‌آمیز بود!');
        navigate('/submit');
      }
    } catch (err) {
      console.error('Login error:', err);
      toast.error('خطا در ورود به سامانه. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      toast.error('لطفاً نشانی ایمیل خود را وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        toast.error(error.message);
      } else {
        setResetSent(true);
        toast.success('لینک بازیابی رمز عبور به ایمیل شما ارسال شد.');
      }
    } catch (err) {
      console.error('Password reset request error:', err);
      toast.error('خطا در ارسال ایمیل بازیابی. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'reset') {
    return (
      <main className="max-w-md mx-auto surface-card p-6 sm:p-8 rounded-2xl" dir="rtl">
        <h1 className="text-xl font-bold text-ink mb-2 text-center">بازیابی رمز عبور</h1>
        <p className="text-sm text-ink-muted mb-6 text-center">
          نشانی ایمیل حساب خود را وارد کنید تا لینک تغییر رمز عبور برای شما ارسال شود.
        </p>

        {resetSent ? (
          <div className="space-y-4">
            <div
              role="status"
              aria-live="polite"
              className="p-3.5 rounded-xl text-sm border bg-success-soft text-success border-success/25 text-center leading-relaxed"
            >
              در صورتی که حسابی با این ایمیل ثبت شده باشد، لینک بازیابی رمز عبور ارسال شد. لطفاً صندوق ورودی یا پوشهٔ هرزنامهٔ خود را بررسی کنید.
            </div>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetSent(false);
              }}
              className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer"
            >
              بازگشت به صفحه ورود
            </button>
          </div>
        ) : (
          <form onSubmit={handleResetRequest} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-sm font-semibold text-ink mb-1.5">
                ایمیل
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent transition-colors duration-150 text-start"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'در حال ارسال…' : 'ارسال لینک بازیابی'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setResetSent(false);
              }}
              className="w-full min-h-[40px] py-2 text-sm font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              بازگشت به صفحه ورود
            </button>
          </form>
        )}
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto surface-card p-6 sm:p-8 rounded-2xl" dir="rtl">
      <h1 className="text-xl font-bold text-ink mb-2 text-center">ورود همکاران</h1>
      <p className="text-sm text-ink-muted mb-6 text-center">
        برای ثبت مستقیم آثار وارد شوید.
        <br />
        بدون حساب کاربری نیز می‌توانید اثر پیشنهاد دهید.
      </p>

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-ink mb-1.5">
            ایمیل
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            dir="ltr"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent transition-colors duration-150 text-start"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold text-ink">
              رمز عبور
            </label>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setResetSent(false);
              }}
              className="text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              فراموشی رمز عبور؟
            </button>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            dir="ltr"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink placeholder:text-ink-muted focus:border-accent transition-colors duration-150 text-start"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? 'در حال ورود…' : 'ورود'}
        </button>
      </form>
    </main>
  );
}

export default LoginForm;
