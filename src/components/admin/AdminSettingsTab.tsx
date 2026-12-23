import React, { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Megaphone,
  RefreshCw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  DEFAULT_SITE_BANNER,
  type SiteBannerConfig,
  type SiteBannerTone,
} from '../../hooks/usePublicAppSettings';
import { SiteBannerStrip } from '../layout/SiteAnnouncementBanner';
import {
  isAdminControlsMigrationMissingError,
  updateAdminSetting,
  type AdminSettingsResponse,
} from './adminActions';

const TaxonomyModerationTab = lazy(() => import('../moderation/TaxonomyModerationTab'));

interface AdminSettingsTabProps {
  data?: AdminSettingsResponse;
  loading: boolean;
  isError: boolean;
  error?: unknown;
  onRefetch: () => void;
  onSettingUpdated: () => void;
}

type SettingsSubView = 'platform' | 'taxonomy';

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseSettingsMap(data?: AdminSettingsResponse) {
  const map = new Map<string, unknown>();
  for (const item of data?.settings || []) {
    map.set(item.key, item.value);
  }
  const guestEnabled =
    typeof map.get('guest_submissions_enabled') === 'boolean'
      ? (map.get('guest_submissions_enabled') as boolean)
      : true;
  const relayPaused =
    typeof map.get('contact_relay_paused') === 'boolean'
      ? (map.get('contact_relay_paused') as boolean)
      : false;
  const rawThreshold = map.get('auto_hide_flag_threshold');
  const threshold =
    typeof rawThreshold === 'number' && Number.isFinite(rawThreshold)
      ? Math.min(20, Math.max(1, Math.round(rawThreshold)))
      : 3;

  const rawBanner = map.get('site_banner');
  const bannerObj =
    rawBanner && typeof rawBanner === 'object' && !Array.isArray(rawBanner)
      ? (rawBanner as Record<string, unknown>)
      : {};
  const toneRaw = typeof bannerObj.tone === 'string' ? bannerObj.tone : 'info';
  const tone: SiteBannerTone =
    toneRaw === 'warning' || toneRaw === 'success' ? toneRaw : 'info';

  const banner: SiteBannerConfig = {
    enabled: bannerObj.enabled === true,
    tone,
    message: typeof bannerObj.message === 'string' ? bannerObj.message : '',
    link_label: typeof bannerObj.link_label === 'string' ? bannerObj.link_label : '',
    link_url: typeof bannerObj.link_url === 'string' ? bannerObj.link_url : '',
    expires_at: typeof bannerObj.expires_at === 'string' && bannerObj.expires_at ? bannerObj.expires_at : null,
  };

  return { guestEnabled, relayPaused, threshold, banner };
}

export default function AdminSettingsTab({
  data,
  loading,
  isError,
  error,
  onRefetch,
  onSettingUpdated,
}: AdminSettingsTabProps) {
  const [subView, setSubView] = useState<SettingsSubView>('platform');

  const parsed = parseSettingsMap(data);
  const [thresholdOverride, setThresholdOverride] = useState<number | null>(null);
  const [bannerOverride, setBannerOverride] = useState<SiteBannerConfig | null>(null);
  const [bannerExpiresOverride, setBannerExpiresOverride] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const thresholdInput = thresholdOverride ?? parsed.threshold;
  const bannerDraft = bannerOverride ?? parsed.banner;
  const bannerExpiresLocal =
    bannerExpiresOverride ?? toDatetimeLocalValue(parsed.banner.expires_at);

  const updateBannerDraft = (updater: (prev: SiteBannerConfig) => SiteBannerConfig) => {
    setBannerOverride((prev) => updater(prev ?? parsed.banner));
  };

  const handleToggleBooleanSetting = async (key: 'guest_submissions_enabled' | 'contact_relay_paused', nextVal: boolean) => {
    setSavingKey(key);
    try {
      await updateAdminSetting({ key, value: nextVal });
      toast.success(
        key === 'guest_submissions_enabled'
          ? nextVal
            ? 'ثبت اثر توسط کاربران مهمان فعال شد.'
            : 'ثبت اثر توسط کاربران مهمان موقتاً غیرفعال شد.'
          : nextVal
            ? 'ارسال ایمیل و درخواست‌های ارتباط امن موقتاً متوقف شد.'
            : 'ارتباط امن دوباره فعال شد.'
      );
      onSettingUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ذخیرهٔ تنظیم انجام نشد.'));
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveThreshold = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clamped = Math.min(20, Math.max(1, Math.round(Number(thresholdInput) || 3)));
    setSavingKey('auto_hide_flag_threshold');
    try {
      await updateAdminSetting({
        key: 'auto_hide_flag_threshold',
        value: clamped,
      });
      toast.success(`آستانهٔ مخفی‌سازی خودکار روی ${formatPersianNumber(clamped)} گزارش معتبر ذخیره شد.`);
      setThresholdOverride(null);
      onSettingUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ذخیرهٔ آستانه انجام نشد.'));
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (bannerDraft.enabled && !bannerDraft.message.trim()) {
      toast.error('برای فعال کردن اعلان سراسری، متن پیام را وارد کنید.');
      return;
    }

    let expiresIso: string | null = null;
    if (bannerExpiresLocal.trim()) {
      const parsedDate = new Date(bannerExpiresLocal);
      if (Number.isNaN(parsedDate.getTime())) {
        toast.error('تاریخ انقضای واردشده معتبر نیست.');
        return;
      }
      expiresIso = parsedDate.toISOString();
    }

    setSavingKey('site_banner');
    try {
      await updateAdminSetting({
        key: 'site_banner',
        value: {
          ...bannerDraft,
          message: bannerDraft.message.trim(),
          link_label: bannerDraft.link_label.trim(),
          link_url: bannerDraft.link_url.trim(),
          expires_at: expiresIso,
        },
      });
      toast.success('تنظیمات اعلان سراسری ذخیره شد.');
      setBannerOverride(null);
      setBannerExpiresOverride(null);
      onSettingUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ذخیرهٔ اعلان سراسری انجام نشد.'));
    } finally {
      setSavingKey(null);
    }
  };

  const migrationMissing = isAdminControlsMigrationMissingError(error);

  return (
    <div className="space-y-5">
      {/* Sub-navigation between Platform Settings and Structural Taxonomy Hub */}
      <div
        role="group"
        aria-label="زیربخش‌های تنظیمات و ساختار"
        className="grid grid-cols-1 sm:inline-flex items-center gap-1 p-1 bg-subtle rounded-lg w-full sm:w-auto max-w-full"
      >
        <button
          type="button"
          aria-pressed={subView === 'platform'}
          onClick={() => setSubView('platform')}
          className={`min-h-[40px] px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            subView === 'platform'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>تنظیمات سامانه و اعلان سراسری</span>
        </button>
        <button
          type="button"
          aria-pressed={subView === 'taxonomy'}
          onClick={() => setSubView('taxonomy')}
          className={`min-h-[40px] px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
            subView === 'taxonomy'
              ? 'bg-surface text-ink shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>برچسب‌های استاندارد و مراجع</span>
        </button>
      </div>

      {subView === 'taxonomy' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-border bg-subtle/40 text-xs">
            <p className="text-ink-muted leading-6">
              مدیریت برچسب‌های استاندارد کاتالوگ و دسترسی سریع به فهرست مراجع ناشران و پدیدآورندگان.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/publishers"
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-ink font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5"
              >
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>فهرست ناشران</span>
              </Link>
              <Link
                to="/people"
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-ink font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>فهرست پدیدآورندگان</span>
              </Link>
            </div>
          </div>

          <Suspense
            fallback={
              <div role="status" className="p-8 text-center text-xs text-ink-muted border border-border rounded-xl">
                در حال بارگذاری مدیریت برچسب‌ها…
              </div>
            }
          >
            <TaxonomyModerationTab />
          </Suspense>
        </div>
      ) : loading ? (
        <div role="status" aria-live="polite" className="space-y-4">
          <div className="h-40 rounded-xl border border-border bg-subtle/60 animate-pulse" />
          <div className="h-56 rounded-xl border border-border bg-subtle/60 animate-pulse" />
          <span className="sr-only">در حال بارگذاری تنظیمات سامانه…</span>
        </div>
      ) : migrationMissing ? (
        <div
          role="alert"
          className="border border-warning/40 bg-warning-soft/30 rounded-xl p-6 space-y-2.5"
        >
          <h3 className="text-sm font-bold text-ink">
            مهاجرت تنظیمات و کنترل‌های جدید مدیریت هنوز اجرا نشده است
          </h3>
          <p className="text-xs text-ink-muted leading-6">
            برای فعال شدن تنظیمات سامانه، اعلان سراسری و تعلیق کاربران، فایل مهاجرت زیر را روی Supabase اجرا کنید:
          </p>
          <code dir="ltr" className="block w-fit max-w-full overflow-x-auto break-all px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-ink">
            supabase/migrations/20261223020000_admin_controls_and_settings.sql
          </code>
        </div>
      ) : isError ? (
        <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-danger">خطا در دریافت تنظیمات سامانه.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: Access Kill Switches & Abuse Thresholds */}
          <section className="border border-border rounded-xl bg-surface p-5 space-y-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <ShieldAlert className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-ink">کلیدهای اضطراری و آستانه‌های امنیتی</h3>
                <p className="text-xs text-ink-muted">
                  تغییرات بلافاصله در سطح پایگاه داده اعمال شده و در تاریخچهٔ مدیریت ثبت می‌شوند.
                </p>
              </div>
            </div>

            <div className="divide-y divide-border">
              {/* Guest submissions toggle */}
              <div className="py-3.5 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink">ثبت اثر توسط کاربران مهمان</p>
                  <p className="text-xs text-ink-muted leading-6">
                    در صورت غیرفعال‌سازی، کاربران واردنشده نمی‌توانند اثر یا پیشنهاد ویرایش ثبت کنند (اعضای واردشده همچنان مجازند).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={parsed.guestEnabled}
                  aria-label="ثبت اثر توسط کاربران مهمان"
                  disabled={savingKey === 'guest_submissions_enabled'}
                  onClick={() =>
                    void handleToggleBooleanSetting('guest_submissions_enabled', !parsed.guestEnabled)
                  }
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                    parsed.guestEnabled
                      ? 'border-success/40 bg-success-soft/50 text-success'
                      : 'border-warning/50 bg-warning-soft/50 text-ink'
                  }`}
                >
                  {savingKey === 'guest_submissions_enabled'
                    ? 'در حال ذخیره…'
                    : parsed.guestEnabled
                      ? 'فعال'
                      : 'غیرفعال (متوقف)'}
                </button>
              </div>

              {/* Contact relay pause toggle */}
              <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-ink">توقف موقت ارتباط امن و ارسال ایمیل</p>
                  <p className="text-xs text-ink-muted leading-6">
                    در صورت بروز مشکل در سرویس ایمیل یا هرزنامه، ارسال درخواست‌های تماس جدید و ایمیل‌های اعلان موقتاً متوقف می‌شود.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={parsed.relayPaused}
                  aria-label="توقف موقت ارتباط امن و ارسال ایمیل"
                  disabled={savingKey === 'contact_relay_paused'}
                  onClick={() =>
                    void handleToggleBooleanSetting('contact_relay_paused', !parsed.relayPaused)
                  }
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-60 ${
                    parsed.relayPaused
                      ? 'border-danger/50 bg-danger-soft/50 text-danger'
                      : 'border-border-strong bg-subtle/60 text-ink'
                  }`}
                >
                  {savingKey === 'contact_relay_paused'
                    ? 'در حال ذخیره…'
                    : parsed.relayPaused
                      ? 'متوقف (اضطراری)'
                      : 'عادی (در حال کار)'}
                </button>
              </div>

              {/* Auto-hide flag threshold */}
              <form
                onSubmit={handleSaveThreshold}
                className="pt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <label htmlFor="admin-auto-hide-threshold" className="block text-sm font-semibold text-ink">
                    آستانهٔ مخفی‌سازی خودکار گزارش‌ها (۱ تا ۲۰)
                  </label>
                  <p className="text-xs text-ink-muted leading-6">
                    تعداد گزارش از حساب‌های معتبر (تأییدشده با قدمت بیش از ۲۴ ساعت یا ناظران) که باعث مخفی شدن موقت اثر تأییدنشده می‌شود.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    id="admin-auto-hide-threshold"
                    type="number"
                    min={1}
                    max={20}
                    value={thresholdInput}
                    onChange={(e) => setThresholdOverride(Number(e.target.value))}
                    className="w-20 min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink text-center tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                  <button
                    type="submit"
                    disabled={savingKey === 'auto_hide_flag_threshold' || thresholdInput === parsed.threshold}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingKey === 'auto_hide_flag_threshold' ? 'ذخیره…' : 'ذخیره'}</span>
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Section 2: Site-Wide Announcement / Maintenance Banner */}
          <section className="border border-border rounded-xl bg-surface p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Megaphone className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-ink">نوار اعلان سراسری سامانه</h3>
                <p className="text-xs text-ink-muted">
                  نمایش اطلاعیهٔ نگهداری، فراخوان مشارکت یا خبر مهم در بالای همهٔ صفحات سامانه.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveBanner} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bannerDraft.enabled}
                    onChange={(e) =>
                      updateBannerDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                    }
                    className="w-4 h-4 accent-accent rounded"
                  />
                  <span>نمایش نوار اعلان برای همهٔ بازدیدکنندگان</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="لحن نوار اعلان">
                  {(
                    [
                      { key: 'info', label: 'اطلاع‌رسانی' },
                      { key: 'warning', label: 'هشدار / نگهداری' },
                      { key: 'success', label: 'خبر خوب' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={bannerDraft.tone === item.key}
                      onClick={() => updateBannerDraft((prev) => ({ ...prev, tone: item.key }))}
                      className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        bannerDraft.tone === item.key
                          ? 'border-accent bg-accent-soft/60 text-accent font-semibold'
                          : 'border-border bg-subtle/40 text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="admin-banner-message" className="block text-xs font-semibold text-ink mb-1.5">
                  متن پیام (حداکثر ۴۰۰ کاراکتر)
                </label>
                <textarea
                  id="admin-banner-message"
                  rows={3}
                  maxLength={400}
                  value={bannerDraft.message}
                  onChange={(e) => updateBannerDraft((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="مثلاً: نسخهٔ جدید راهنمای تعاملی پایگاه منتشر شد…"
                  className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="admin-banner-link-label" className="block text-xs font-semibold text-ink mb-1">
                    عنوان لینک (اختیاری)
                  </label>
                  <input
                    id="admin-banner-link-label"
                    type="text"
                    maxLength={80}
                    value={bannerDraft.link_label}
                    onChange={(e) => updateBannerDraft((prev) => ({ ...prev, link_label: e.target.value }))}
                    placeholder="مثلاً: مشاهدهٔ راهنما"
                    className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                </div>
                <div>
                  <label htmlFor="admin-banner-link-url" className="block text-xs font-semibold text-ink mb-1">
                    نشانی لینک (مسیر داخلی یا https)
                  </label>
                  <input
                    id="admin-banner-link-url"
                    type="text"
                    dir="ltr"
                    value={bannerDraft.link_url}
                    onChange={(e) => updateBannerDraft((prev) => ({ ...prev, link_url: e.target.value }))}
                    placeholder="/guide"
                    className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                </div>
                <div>
                  <label htmlFor="admin-banner-expires" className="block text-xs font-semibold text-ink mb-1">
                    انقضای خودکار (اختیاری)
                  </label>
                  <input
                    id="admin-banner-expires"
                    type="datetime-local"
                    dir="ltr"
                    value={bannerExpiresLocal}
                    onChange={(e) => setBannerExpiresOverride(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-lg bg-canvas text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                </div>
              </div>

              {bannerDraft.message.trim() && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-ink-muted">پیش‌نمایش نوار اعلان:</p>
                  <div className="rounded-lg overflow-hidden border border-border">
                    <SiteBannerStrip
                      banner={{
                        ...DEFAULT_SITE_BANNER,
                        ...bannerDraft,
                        enabled: true,
                      }}
                      dismissible={false}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingKey === 'site_banner'}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingKey === 'site_banner' ? 'در حال ذخیره…' : 'ذخیرهٔ اعلان سراسری'}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
