import React, { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { normalizeFarsi } from '../../utils/textUtils';
import Modal from '../ui/Modal';

interface ProfileSetupGateProps {
  onSignOut: () => Promise<void>;
}

export default function ProfileSetupGate({ onSignOut }: ProfileSetupGateProps) {
  const [setupName, setSetupName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPasswordConfirm, setSetupPasswordConfirm] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSetupError, setProfileSetupError] = useState('');

  const handleProfileSetup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileSetupError('');

    const normalizedName = normalizeFarsi(setupName);

    if (normalizedName.length < 3) {
      setProfileSetupError('لطفاً نام و نام خانوادگی خود را به‌صورت کامل وارد کنید.');
      return;
    }

    if (setupPassword.length < 8) {
      setProfileSetupError('رمز عبور باید حداقل ۸ کاراکتر باشد.');
      return;
    }

    if (setupPassword !== setupPasswordConfirm) {
      setProfileSetupError('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    setIsUpdatingProfile(true);

    try {
      if (!supabase) {
        throw new Error('Supabase client unavailable');
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: setupPassword,
        data: { display_name: normalizedName, profile_setup_completed: true },
      });
      if (updateError) throw updateError;

      toast.success('اطلاعات با موفقیت ذخیره شد. به سامانه خوش آمدید!');
    } catch (err) {
      console.error('Error during profile setup:', err);
      const errorMsg = 'خطا در ثبت اطلاعات. لطفاً دوباره تلاش کنید.';
      setProfileSetupError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  return (
    <Modal
      onClose={() => {}}
      title="تکمیل حساب کاربری"
      subtitle="نام شما در سوابق ثبت و ویرایش آثار نمایش داده خواهد شد."
      maxWidth="max-w-md"
      hideClose
    >
      <div className="p-4 sm:p-6">
        {profileSetupError && (
          <div
            role="alert"
            className="p-3 mb-4 bg-danger-soft text-danger rounded-lg text-sm border border-danger/25 dark:border-danger/45"
          >
            {profileSetupError}
          </div>
        )}
        <form onSubmit={handleProfileSetup} className="space-y-4">
          <div>
            <label htmlFor="setup-name" className="block text-sm font-semibold text-ink mb-1.5">
              نام و نام خانوادگی <span className="text-danger">*</span>
            </label>
            <input
              id="setup-name"
              type="text"
              autoComplete="name"
              required
              value={setupName}
              onChange={(e) => setSetupName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors"
              placeholder="مثال: بهرام بیضایی"
            />
          </div>

          <div>
            <label htmlFor="setup-password" className="block text-sm font-semibold text-ink mb-1.5">
              تنظیم رمز عبور <span className="text-danger">*</span>
            </label>
            <input
              id="setup-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={setupPassword}
              onChange={(e) => setSetupPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors"
              placeholder="حداقل ۸ کاراکتر"
              dir="ltr"
            />
          </div>

          <div>
            <label htmlFor="setup-password-confirm" className="block text-sm font-semibold text-ink mb-1.5">
              تکرار رمز عبور <span className="text-danger">*</span>
            </label>
            <input
              id="setup-password-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={setupPasswordConfirm}
              onChange={(e) => setSetupPasswordConfirm(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors"
              placeholder="تکرار رمز عبور"
              dir="ltr"
            />
          </div>

          <button
            type="submit"
            disabled={isUpdatingProfile}
            aria-busy={isUpdatingProfile}
            className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isUpdatingProfile ? 'در حال ثبت…' : 'ذخیره و ورود به سامانه'}
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            disabled={isUpdatingProfile}
            className="w-full min-h-[44px] sm:min-h-[40px] py-2 text-xs font-medium text-ink-muted hover:text-danger transition-colors cursor-pointer disabled:opacity-60"
          >
            خروج از این حساب کاربری
          </button>
        </form>
      </div>
    </Modal>
  );
}
