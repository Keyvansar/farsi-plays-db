import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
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

  return (
    <main className="max-w-md mx-auto surface-card p-6 sm:p-8 rounded-2xl">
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
          <label htmlFor="login-password" className="block text-sm font-semibold text-ink mb-1.5">
            رمز عبور
          </label>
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
