import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

export default function ResetPasswordView() {
  const navigate = useNavigate();
  const redirectTimerRef = useRef(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Check if we have a valid recovery session
  useEffect(() => {
    if (!supabase) {
      setIsValidSession(false);
      setIsChecking(false);
      return;
    }

    let settled = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        settled = true;
        setIsValidSession(true);
        setIsChecking(false);
      }
    });

    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (!settled) {
          if (!error && session) {
            settled = true;
            setIsValidSession(true);
            setIsChecking(false);
          } else {
            const hasAuthParams =
              window.location.hash.includes('access_token') ||
              window.location.hash.includes('type=recovery') ||
              window.location.search.includes('code=');
            if (!hasAuthParams) {
              settled = true;
              setIsValidSession(false);
              setIsChecking(false);
            }
          }
        }
      } catch (err) {
        console.error('Session check error:', err);
        if (!settled) {
          settled = true;
          setIsValidSession(false);
          setIsChecking(false);
        }
      }
    };

    checkSession();

    const fallbackTimer = setTimeout(() => {
      if (!settled) {
        setIsChecking(false);
      }
    }, 3000);

    return () => {
      clearTimeout(fallbackTimer);
      subscription?.unsubscribe?.();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error('رمز عبور باید حداقل ۶ کاراکتر باشد.');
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
        password: newPassword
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
      <main role="status" aria-live="polite" className="flex justify-center items-center min-h-[400px]">
        <p className="text-ink-muted">در حال بررسی لینک بازیابی...</p>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto" dir="rtl">
      <div className="surface-card rounded-2xl p-8">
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
            <div role="alert" className="p-3 rounded-lg text-sm border bg-danger-soft text-danger border-danger/25">
              لینک بازیابی معتبر نیست یا منقضی شده است. لطفاً دوباره درخواست بازیابی رمز عبور دهید.
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="min-h-[44px] px-6 py-2.5 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover transition-colors cursor-pointer"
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
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted placeholder:text-right focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                placeholder="حداقل ۶ کاراکتر"
                dir="ltr"
                required
                minLength={6}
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
                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted placeholder:text-right focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                placeholder="رمز عبور را دوباره وارد کنید"
                dir="ltr"
                required
                minLength={6}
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