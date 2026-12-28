import React, { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MailCheck, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';
import { resolveSafeRedirectTarget } from '../utils/authRedirect';
import { usePageMeta } from '../hooks/usePageMeta';
import { toast } from 'sonner';

type AuthMode = 'login' | 'signup' | 'reset';

function mapAuthError(message: string | undefined, fallback: string): string {
  const msg = (message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'ایمیل یا رمز عبور اشتباه است.';
  }
  if (msg.includes('email not confirmed')) {
    return 'لطفاً ابتدا ایمیل خود را از طریق لینک ارسال‌شده تأیید کنید.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً چند دقیقه دیگر دوباره تلاش کنید.';
  }
  if (msg.includes('password should be at least') || msg.includes('weak password')) {
    return 'رمز عبور انتخاب‌شده ضعیف است. لطفاً رمز عبور قوی‌تری انتخاب کنید.';
  }
  return fallback;
}

function LoginForm() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [signupConfirmationEmail, setSignupConfirmationEmail] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const loginTabRef = useRef<HTMLButtonElement>(null);
  const signupTabRef = useRef<HTMLButtonElement>(null);
  const redirectTarget = resolveSafeRedirectTarget(location.state, location.search, '/submit');

  usePageMeta({
    title: mode === 'signup' ? 'ثبت‌نام' : mode === 'reset' ? 'بازیابی رمز عبور' : 'ورود به حساب کاربری',
    description: 'ورود یا ایجاد حساب کاربری در بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast.error(mapAuthError(error.message, 'خطا در ورود به سامانه. لطفاً دوباره تلاش کنید.'));
      } else {
        toast.success('ورود موفقیت‌آمیز بود!');
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      console.error('Login error:', err);
      toast.error('خطا در ورود به سامانه. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }

    const normalizedName = normalizeFarsi(displayName);
    const trimmedEmail = email.trim();

    if (normalizedName.length < 3) {
      toast.error('لطفاً نام و نام خانوادگی خود را به‌صورت کامل (حداقل ۳ حرف) وارد کنید.');
      return;
    }
    if (!trimmedEmail) {
      toast.error('لطفاً نشانی ایمیل معتبر وارد کنید.');
      return;
    }
    if (password.length < 8) {
      toast.error('رمز عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (password !== passwordConfirm) {
      toast.error('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: { display_name: normalizedName },
          emailRedirectTo: `${window.location.origin}/submit`,
        },
      });

      if (error) {
        if (/already registered/i.test(error.message)) {
          // Neutral anti-enumeration response matching fresh-signup confirmation UX
          setSignupConfirmationEmail(trimmedEmail);
          toast.success(
            'اگر این نشانی ایمیل جدید باشد، لینک تأیید حساب ارسال شد؛ در غیر این صورت می‌توانید وارد شوید یا رمز عبور را بازیابی کنید.',
          );
        } else {
          toast.error(mapAuthError(error.message, 'خطا در ثبت‌نام. لطفاً دوباره تلاش کنید.'));
        }
        return;
      }

      if (data?.session) {
        toast.success('ثبت‌نام موفقیت‌آمیز بود! خوش آمدید.');
        navigate(redirectTarget, { replace: true });
      } else {
        setSignupConfirmationEmail(trimmedEmail);
        toast.success(
          'اگر این نشانی ایمیل جدید باشد، لینک تأیید حساب ارسال شد؛ در غیر این صورت می‌توانید وارد شوید یا رمز عبور را بازیابی کنید.',
        );
      }
    } catch (err) {
      console.error('Signup error:', err);
      toast.error('خطا در ثبت‌نام. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!supabase || !signupConfirmationEmail || resending) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: signupConfirmationEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/submit`,
        },
      });
      if (error) {
        toast.error(mapAuthError(error.message, 'خطا در ارسال مجدد ایمیل تأیید.'));
      } else {
        toast.success('ایمیل تأیید مجدداً ارسال شد.');
      }
    } catch (err) {
      console.error('Resend confirmation error:', err);
      toast.error('خطا در ارسال مجدد ایمیل تأیید.');
    } finally {
      setResending(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent<HTMLFormElement>) => {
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
        toast.error(mapAuthError(error.message, 'خطا در ارسال ایمیل بازیابی. لطفاً دوباره تلاش کنید.'));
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

  if (signupConfirmationEmail) {
    return (
      <main className="max-w-md mx-auto surface-card p-5 sm:p-8 rounded-2xl text-center space-y-4" dir="rtl">
        <div className="w-12 h-12 rounded-full bg-success-soft text-success inline-flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-ink">تأیید نشانی ایمیل</h1>
        <p className="text-sm text-ink-muted leading-relaxed">
          در صورتی که نشانی{' '}
          <strong className="text-ink" dir="ltr">
            {signupConfirmationEmail}
          </strong>{' '}
          پیش‌تر ثبت نشده باشد، لینک فعال‌سازی حساب ارسال شد. اگر قبلاً با این ایمیل حساب ساخته‌اید، از بخش ورود یا بازیابی رمز عبور استفاده کنید.
        </p>
        <div className="pt-2 space-y-2.5">
          <button
            type="button"
            onClick={handleResendConfirmation}
            disabled={resending}
            className="w-full min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-sm font-semibold text-ink transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} strokeWidth={1.75} aria-hidden="true" />
            <span>{resending ? 'در حال ارسال مجدد…' : 'ارسال مجدد ایمیل تأیید'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSignupConfirmationEmail('');
              setMode('login');
            }}
            className="w-full min-h-[44px] sm:min-h-[42px] py-2 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg text-sm transition-colors cursor-pointer"
          >
            بازگشت به صفحه ورود
          </button>
        </div>
      </main>
    );
  }

  if (mode === 'reset') {
    return (
      <main className="max-w-md mx-auto surface-card p-5 sm:p-8 rounded-2xl" dir="rtl">
        <h1 className="text-xl font-bold text-ink mb-2 text-center">بازیابی رمز عبور</h1>
        <p className="text-sm text-ink-muted mb-6 text-center">
          نشانی ایمیل حساب خود را وارد کنید تا لینک تغییر رمز عبور برای شما ارسال شود.
        </p>

        {resetSent ? (
          <div className="space-y-4">
            <div
              role="status"
              aria-live="polite"
              className="p-3.5 rounded-xl text-sm border bg-success-soft text-success border-success/25 dark:border-success/45 text-center leading-relaxed"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors duration-150 text-start"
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
              className="w-full min-h-[44px] sm:min-h-[40px] py-2 text-sm font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              بازگشت به صفحه ورود
            </button>
          </form>
        )}
      </main>
    );
  }

  const isSignup = mode === 'signup';
  const activeTabId = isSignup ? 'auth-tab-signup' : 'auth-tab-login';
  const activePanelId = isSignup ? 'auth-panel-signup' : 'auth-panel-login';

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const nextMode: AuthMode = isSignup ? 'login' : 'signup';
      setMode(nextMode);
      (nextMode === 'signup' ? signupTabRef : loginTabRef).current?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setMode('login');
      loginTabRef.current?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setMode('signup');
      signupTabRef.current?.focus();
    }
  };

  return (
    <main className="max-w-md mx-auto surface-card p-5 sm:p-8 rounded-2xl" dir="rtl">
      <div
        role="tablist"
        aria-label="ورود یا ثبت‌نام"
        className="grid grid-cols-2 gap-1.5 p-1 bg-subtle dark:bg-canvas/75 rounded-xl border border-border mb-6"
      >
        <button
          ref={loginTabRef}
          id="auth-tab-login"
          type="button"
          role="tab"
          aria-selected={!isSignup}
          aria-controls="auth-panel-login"
          tabIndex={!isSignup ? 0 : -1}
          onClick={() => setMode('login')}
          onKeyDown={handleTabKeyDown}
          className={`min-h-[44px] sm:min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            !isSignup ? 'bg-surface dark:bg-elevated text-accent shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          ورود
        </button>
        <button
          ref={signupTabRef}
          id="auth-tab-signup"
          type="button"
          role="tab"
          aria-selected={isSignup}
          aria-controls="auth-panel-signup"
          tabIndex={isSignup ? 0 : -1}
          onClick={() => setMode('signup')}
          onKeyDown={handleTabKeyDown}
          className={`min-h-[44px] sm:min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            isSignup ? 'bg-surface dark:bg-elevated text-accent shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          ثبت‌نام مشارکت‌کننده
        </button>
      </div>

      <div id={activePanelId} role="tabpanel" aria-labelledby={activeTabId}>
        <h1 className="text-xl font-bold text-ink mb-2 text-center">
          {isSignup ? 'ساخت حساب مشارکت‌کننده' : 'ورود به حساب کاربری'}
        </h1>
        <p className="text-sm text-ink-muted mb-6 text-center leading-relaxed">
          {isSignup ? (
            <>
              با تأیید ایمیل می‌توانید نمایشنامه‌های اجراشدهٔ چاپ‌نشده را مستقیماً ثبت کنید و تاریخچهٔ اجراها را تکمیل نمایید.
            </>
          ) : (
            <>
              برای ثبت آثار یا ورود به کارتابل ویراستاران وارد شوید.
              <br />
              بدون حساب کاربری نیز می‌توانید اثر پیشنهاد دهید.
            </>
          )}
        </p>

        <form onSubmit={isSignup ? handleSignup : handleLogin} className="space-y-4">
        {isSignup && (
          <div>
            <label htmlFor="signup-name" className="block text-sm font-semibold text-ink mb-1.5">
              نام و نام خانوادگی <span className="text-danger">*</span>
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="مثال: سارا محمدی"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors duration-150"
            />
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-ink mb-1.5">
            ایمیل {isSignup && <span className="text-danger">*</span>}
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
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors duration-150 text-start"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-semibold text-ink">
              رمز عبور {isSignup && <span className="text-danger">*</span>}
            </label>
            {!isSignup && (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setResetSent(false);
                }}
                className="min-h-[44px] sm:min-h-[40px] px-1.5 inline-flex items-center text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                فراموشی رمز عبور؟
              </button>
            )}
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            placeholder={isSignup ? 'حداقل ۸ کاراکتر' : '••••••••'}
            dir="ltr"
            required
            minLength={isSignup ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors duration-150 text-start"
          />
        </div>

        {isSignup && (
          <div>
            <label htmlFor="signup-password-confirm" className="block text-sm font-semibold text-ink mb-1.5">
              تکرار رمز عبور <span className="text-danger">*</span>
            </label>
            <input
              id="signup-password-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="تکرار رمز عبور"
              dir="ltr"
              required
              minLength={8}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors duration-150 text-start"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading
            ? isSignup
              ? 'در حال ثبت‌نام…'
              : 'در حال ورود…'
            : isSignup
              ? 'ثبت‌نام و ارسال ایمیل تأیید'
              : 'ورود'}
        </button>
        </form>
      </div>
    </main>
  );
}

export default LoginForm;
