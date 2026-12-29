import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Save,
  Shield,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { upsertUserProfile } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { applyThemePreference, type ThemeMode } from '../../utils/theme';
import { formatPersianNumber } from '../../utils/bilingual';
import type { PersonProfileClaim, ThemePreference, UserAccountProfile } from '../../types';

interface SettingsAndSecuritySectionProps {
  user: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
  };
  profile: UserAccountProfile | null;
  approvedClaims: PersonProfileClaim[];
  onThemeApplied?: (resolved: ThemeMode) => void;
  onSignOut: () => Promise<void>;
}

const PAGE_SIZES: Array<20 | 50 | 100> = [20, 50, 100];

export default function SettingsAndSecuritySection({
  user,
  profile,
  approvedClaims,
  onThemeApplied,
  onSignOut,
}: SettingsAndSecuritySectionProps) {
  const queryClient = useQueryClient();
  const hasVerifiedProfile = approvedClaims.length > 0;

  // Preferences state
  const [themePref, setThemePref] = useState<ThemePreference>(
    profile?.theme_preference || 'system'
  );
  const [defaultViewMode, setDefaultViewMode] = useState<'editions' | 'books' | 'productions'>(
    profile?.default_view_mode || 'editions'
  );
  const [defaultGroupByWork, setDefaultGroupByWork] = useState<boolean>(
    profile?.default_group_by_work ?? true
  );
  const [defaultPageSize, setDefaultPageSize] = useState<20 | 50 | 100>(
    profile?.default_page_size || 20
  );
  const [acceptContactRequests, setAcceptContactRequests] = useState<boolean>(
    profile?.accept_contact_requests ?? true
  );
  const [contactGuidance, setContactGuidance] = useState<string>(profile?.contact_guidance || '');
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Security state
  const [newEmail, setNewEmail] = useState('');
  const [changingEmail, setChangingEmail] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const profileSyncKey = profile
    ? `${profile.updated_at || ''}|${profile.theme_preference}|${profile.default_view_mode}|${profile.default_group_by_work}|${profile.default_page_size}|${profile.accept_contact_requests}|${profile.contact_guidance || ''}`
    : '';
  const [prevProfileSyncKey, setPrevProfileSyncKey] = useState(profileSyncKey);
  if (prevProfileSyncKey !== profileSyncKey) {
    setPrevProfileSyncKey(profileSyncKey);
    if (profile) {
      setThemePref(profile.theme_preference || 'system');
      setDefaultViewMode(profile.default_view_mode || 'editions');
      setDefaultGroupByWork(profile.default_group_by_work ?? true);
      setDefaultPageSize(profile.default_page_size || 20);
      setAcceptContactRequests(profile.accept_contact_requests ?? true);
      setContactGuidance(profile.contact_guidance || '');
    }
  }

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await upsertUserProfile({
        user_id: user.id,
        theme_preference: themePref,
        default_view_mode: defaultViewMode,
        default_group_by_work: defaultGroupByWork,
        default_page_size: defaultPageSize,
        accept_contact_requests: acceptContactRequests,
        contact_guidance: contactGuidance.trim() || null,
      });

      const resolved = applyThemePreference(themePref);
      onThemeApplied?.(resolved);

      invalidateAccountQueries(queryClient);
      toast.success('تنظیمات شخصی شما ذخیره شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ تنظیمات'));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleResendVerification = async () => {
    if (!supabase || !user.email) return;
    setResendingVerify(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: user.email,
      });
      if (error) throw error;
      toast.success('ایمیل تأیید مجدداً ارسال شد. صندوق ورودی یا هرزنامه را بررسی کنید.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ارسال مجدد ایمیل تأیید'));
    } finally {
      setResendingVerify(false);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const target = newEmail.trim();
    if (!target || !target.includes('@')) {
      toast.error('لطفاً نشانی ایمیل معتبر وارد کنید.');
      return;
    }
    if (target.toLowerCase() === user.email?.toLowerCase()) {
      toast.error('ایمیل جدید با ایمیل فعلی یکسان است.');
      return;
    }

    setChangingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: target });
      if (error) throw error;
      setNewEmail('');
      toast.success('لینک تأیید به ایمیل جدید ارسال شد. پس از تأیید، نشانی شما به‌روزرسانی می‌شود.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در درخواست تغییر ایمیل'));
    } finally {
      setChangingEmail(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) {
      toast.error('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }

    setChangingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      toast.success('رمز عبور شما با موفقیت تغییر یافت.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر رمز عبور'));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSignOutAllDevices = async () => {
    if (!supabase) return;
    setSigningOutAll(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      if (error) throw error;
      toast.success('خروج از همهٔ دستگاه‌ها انجام شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در خروج از همهٔ دستگاه‌ها'));
    } finally {
      setSigningOutAll(false);
    }
  };

  const isEmailConfirmed = Boolean(user.email_confirmed_at);

  return (
    <div className="space-y-6">
      {/* Personal Preferences */}
      <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="prefs-heading">
        <div>
          <h2 id="prefs-heading" className="text-lg font-bold text-ink">
            تنظیمات نمایش و مرور فهرست
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
            تنظیمات شما در حساب کاربری ذخیره می‌شود و در تمام دستگاه‌ها اعمال می‌گردد.
          </p>
        </div>

        <form onSubmit={handleSavePreferences} className="space-y-5">
          {/* Theme selector */}
          <fieldset>
            <legend className="text-xs font-semibold text-ink mb-2">حالت نمایش (پوسته)</legend>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'system' as const, label: 'هماهنگ با سیستم', icon: Monitor },
                { value: 'light' as const, label: 'روشن', icon: Sun },
                { value: 'dark' as const, label: 'تیره', icon: Moon },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = themePref === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setThemePref(opt.value)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Default Catalog Mode & Page Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pref-view-mode" className="block text-xs font-semibold text-ink mb-1.5">
                نمای پیش‌فرض صفحهٔ اصلی
              </label>
              <select
                id="pref-view-mode"
                value={defaultViewMode}
                onChange={(e) =>
                  setDefaultViewMode(e.target.value as 'editions' | 'books' | 'productions')
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              >
                <option value="editions">نمایشنامه‌ها</option>
                <option value="books">کتاب‌ها و مجموعه‌ها</option>
                <option value="productions">اجراهای صحنه‌ای</option>
              </select>
            </div>

            <div>
              <label htmlFor="pref-page-size" className="block text-xs font-semibold text-ink mb-1.5">
                تعداد نتایج در هر صفحه
              </label>
              <select
                id="pref-page-size"
                value={defaultPageSize}
                onChange={(e) => setDefaultPageSize(Number(e.target.value) as 20 | 50 | 100)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {formatPersianNumber(size)} مورد در هر صفحه
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={defaultGroupByWork}
              onChange={(e) => setDefaultGroupByWork(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-accent rounded cursor-pointer shrink-0"
            />
            <span className="text-xs text-ink leading-relaxed">
              تجمیع خودکار ترجمه‌ها و چاپ‌های یک نمایشنامه (گروه‌بندی بر اساس اثر) به‌طور پیش‌فرض فعال باشد
            </span>
          </label>

          {/* Verified Author/Translator Contact Preferences */}
          {hasVerifiedProfile && (
            <div className="pt-4 border-t border-border space-y-3.5">
              <div>
                <h3 className="text-sm font-bold text-ink">تنظیمات دریافت درخواست تماس</h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  شما به صفحهٔ{' '}
                  {approvedClaims.map((c) => c.person_name).join('، ')}{' '}
                  متصل هستید.
                </p>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptContactRequests}
                  onChange={(e) => setAcceptContactRequests(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-accent rounded cursor-pointer shrink-0"
                />
                <span className="text-xs text-ink leading-relaxed">
                  امکان ارسال «درخواست تماس» روی صفحهٔ من فعال باشد (ایمیل شما نمایش داده نمی‌شود و هر درخواست را جداگانه بررسی و پاسخ می‌دهید)
                </span>
              </label>

              {acceptContactRequests && (
                <div>
                  <label htmlFor="pref-contact-guidance" className="block text-xs font-semibold text-ink mb-1.5">
                    یادداشت کوتاه برای تماس‌گیرندگان (اختیاری)
                  </label>
                  <textarea
                    id="pref-contact-guidance"
                    rows={3}
                    maxLength={400}
                    value={contactGuidance}
                    onChange={(e) => setContactGuidance(e.target.value)}
                    placeholder="مثلاً: لطفاً در درخواست‌های مجوز اجرا، شهر و زمان تقریبی اجرا را ذکر کنید."
                    className="w-full px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-y"
                  />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={savingPrefs}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{savingPrefs ? 'در حال ذخیره…' : 'ذخیرهٔ تنظیمات'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Notification Preferences Shortcut */}
      <section className="surface-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-sm font-bold text-ink flex items-center gap-2">
            <Bell className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>تنظیمات دریافت اعلان‌ها</span>
          </h2>
          <p className="text-xs text-ink-muted leading-relaxed">
            انتخاب دسته‌های اعلان (تماس و امانت، بررسی مشارکت‌ها، پروفایل هنری و یادآوری امانت) و پیام‌های لحظه‌ای.
          </p>
        </div>
        <Link
          to="/account?tab=notifications&view=preferences"
          className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center justify-center transition-colors whitespace-nowrap shrink-0"
        >
          مدیریت اعلان‌ها
        </Link>
      </section>

      {/* Account Security */}
      <section className="surface-card rounded-xl p-6 space-y-6" aria-labelledby="security-heading">
        <div>
          <h2 id="security-heading" className="text-lg font-bold text-ink flex items-center gap-2">
            <Shield className="w-5 h-5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>امنیت حساب و نشست‌ها</span>
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            مدیریت نشانی ایمیل، رمز عبور و نشست‌های فعال حساب شما.
          </p>
        </div>

        {/* Email verification status & change email */}
        <div className="space-y-4 pb-5 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-ink-muted">نشانی ایمیل فعلی</p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-ink" dir="ltr">
                  {user.email}
                </span>
                {isEmailConfirmed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>تأییدشده</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-warning">در انتظار تأیید</span>
                )}
              </div>
            </div>

            {!isEmailConfirmed && (
              <button
                type="button"
                disabled={resendingVerify}
                onClick={handleResendVerification}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                {resendingVerify ? 'در حال ارسال…' : 'ارسال مجدد ایمیل تأیید'}
              </button>
            )}
          </div>

          <form onSubmit={handleChangeEmail} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
            <div className="flex-1">
              <label htmlFor="security-new-email" className="block text-xs font-semibold text-ink mb-1.5">
                تغییر نشانی ایمیل
              </label>
              <input
                id="security-new-email"
                type="email"
                dir="ltr"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="new-email@example.com"
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
            <button
              type="submit"
              disabled={changingEmail || !newEmail.trim()}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{changingEmail ? 'در حال ارسال…' : 'ارسال لینک تغییر ایمیل'}</span>
            </button>
          </form>
        </div>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="space-y-4 pb-5 border-b border-border">
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            <span>تغییر رمز عبور</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sec-new-password" className="block text-xs font-semibold text-ink mb-1.5">
                رمز عبور جدید (حداقل ۸ کاراکتر)
              </label>
              <input
                id="sec-new-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div>
              <label htmlFor="sec-confirm-password" className="block text-xs font-semibold text-ink mb-1.5">
                تکرار رمز عبور جدید
              </label>
              <input
                id="sec-confirm-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={changingPassword || !newPassword || !confirmPassword}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {changingPassword ? 'در حال ذخیره…' : 'به‌روزرسانی رمز عبور'}
            </button>
          </div>
        </form>

        {/* Sessions & Sign out */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-ink">مدیریت نشست‌ها</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              خروج از همین دستگاه یا بستن تمام نشست‌های فعال در مرورگرهای دیگر.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[38px] px-4 py-1.5 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>خروج از این دستگاه</span>
            </button>
            <button
              type="button"
              disabled={signingOutAll}
              onClick={handleSignOutAllDevices}
              className="min-h-[38px] px-4 py-1.5 rounded-xl border border-danger/40 bg-danger-soft/40 hover:bg-danger-soft text-xs font-semibold text-danger inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{signingOutAll ? 'در حال خروج…' : 'خروج از همهٔ دستگاه‌ها'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
