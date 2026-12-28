import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

function scrubRecoveryUrlParams() {
  if (typeof window === 'undefined') return;
  if (window.location.search || window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

function parseLegacyRecoveryHash(hash: string): { accessToken: string; refreshToken: string } | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const type = params.get('type');
  if (accessToken && refreshToken && (!type || type === 'recovery')) {
    return { accessToken, refreshToken };
  }
  return null;
}

export default function ResetPasswordView() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);
  const [isChecking, setIsChecking] = useState(Boolean(supabase));

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let settled = false;
    let unmounted = false;

    const finish = (valid: boolean) => {
      if (settled || unmounted) return;
      settled = true;
      if (valid) {
        scrubRecoveryUrlParams();
      }
      setIsValidSession(valid);
      setIsChecking(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        finish(true);
      }
    });

    const checkSession = async () => {
      if (!supabase) return;
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (settled || unmounted) return;

        if (!error && session) {
          finish(true);
          return;
        }

        const searchParams = new URLSearchParams(window.location.search);
        const pkceCode = searchParams.get('code');
        const tokenHash = searchParams.get('token_hash');
        const queryType = searchParams.get('type');

        // Support token_hash recovery links (e.g. custom GoTrue email templates)
        if (tokenHash && queryType === 'recovery') {
          const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: 'recovery',
          });
          finish(!otpErr && Boolean(otpData.session));
          return;
        }

        // Primary PKCE path: ?code= is exchanged automatically by detectSessionInUrl,
        // triggering onAuthStateChange above; wait briefly for that exchange to settle.
        if (pkceCode) {
          return;
        }

        // Temporary legacy fallback for in-flight implicit-flow recovery emails
        // sent before PKCE was enabled (scrubs fragment immediately after handoff).
        const legacyTokens = parseLegacyRecoveryHash(window.location.hash);
        if (legacyTokens) {
          scrubRecoveryUrlParams();
          const { data: legacyData, error: legacyErr } = await supabase.auth.setSession({
            access_token: legacyTokens.accessToken,
            refresh_token: legacyTokens.refreshToken,
          });
          finish(!legacyErr && Boolean(legacyData.session));
          return;
        }

        finish(false);
      } catch (err) {
        console.error('Session check error:', err);
        finish(false);
      }
    };

    checkSession();

    const fallbackTimer = setTimeout(() => {
      if (!settled && !unmounted) {
        setIsChecking(false);
      }
    }, 3000);

    return () => {
      unmounted = true;
      clearTimeout(fallbackTimer);
      subscription?.unsubscribe?.();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      toast.error('رمز عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    if (!supabase) {
      toast.error('اتصال به سرور در دسترس نیست.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      toast.success('رمز عبور با موفقیت تغییر کرد. در حال انتقال به صفحه اصلی...');

      redirectTimerRef.current = setTimeout(() => {
        navigate('/');
      }, 2000);
    } catch (err) {
      console.error('Password reset error:', err);
      toast.error('خطا در تغییر رمز عبور. لطفاً دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isChecking) {
    return (
      <main className="flex justify-center items-center min-h-[400px]" dir="rtl">
        <div role="status" aria-live="polite">
          <p className="text-ink-muted">در حال بررسی لینک بازیابی...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto" dir="rtl">
      <div className="surface-card rounded-2xl p-5 sm:p-8">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-accent-soft text-accent rounded-full flex items-center justify-center mx-auto mb-4">
            <KeyRound className="w-8 h-8" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-ink">بازیابی رمز عبور</h1>
          <p className="text-sm text-ink-muted mt-2">
            رمز عبور جدید خود را وارد کنید
          </p>
        </div>

        {!isValidSession ? (
          <div className="text-center space-y-4">
            <div role="alert" className="p-3 rounded-lg text-sm border bg-danger-soft text-danger border-danger/25 dark:border-danger/45">
              لینک بازیابی معتبر نیست یا منقضی شده است. لطفاً دوباره درخواست بازیابی رمز عبور دهید.
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover transition-colors cursor-pointer"
            >
              بازگشت به صفحه ورود
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-new-password" className="block text-sm font-semibold text-ink mb-1.5">
                رمز عبور جدید
              </label>
              <input
                id="reset-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted placeholder:text-end focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                placeholder="حداقل ۸ کاراکتر"
                dir="ltr"
                required
                minLength={8}
              />
            </div>
            <div>
              <label htmlFor="reset-confirm-password" className="block text-sm font-semibold text-ink mb-1.5">
                تکرار رمز عبور جدید
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted placeholder:text-end focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                placeholder="رمز عبور را دوباره وارد کنید"
                dir="ltr"
                required
                minLength={8}
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="w-full min-h-[44px] py-3 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'در حال ذخیره...' : 'ذخیره رمز عبور جدید'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
