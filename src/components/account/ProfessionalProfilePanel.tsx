import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Save, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { THEATER_ROLE_OPTIONS } from '../../constants/editionConstants';
import { isAccountMigrationMissingError, upsertUserProfile } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { isValidHttpUrl } from '../../utils/textUtils';
import type { AccountOverviewResponse, UserAccountProfile } from '../../types';

export interface ProfilePanelUser {
  id: string;
  email?: string;
  user_metadata?: {
    display_name?: string;
    full_name?: string;
    profile_setup_completed?: boolean;
  };
}

interface ProfessionalProfilePanelProps {
  user: ProfilePanelUser;
  profile: UserAccountProfile | null;
}

function buildProfileSyncKey(profile: UserAccountProfile | null): string {
  if (!profile) return '';
  return `${profile.updated_at || ''}|${profile.display_name ?? ''}|${profile.city ?? ''}|${profile.bio ?? ''}|${(profile.theater_roles || []).join(',')}|${profile.website_url ?? ''}|${profile.social_url ?? ''}`;
}

function resolveDisplayName(
  profile: UserAccountProfile | null,
  userMetadata?: ProfilePanelUser['user_metadata']
): string {
  if (typeof profile?.display_name === 'string' && profile.display_name.trim()) {
    return profile.display_name;
  }
  const hasExplicitlyClearedMeta =
    userMetadata?.profile_setup_completed === true &&
    typeof userMetadata?.display_name === 'string' &&
    userMetadata.display_name.trim() === '';
  if (hasExplicitlyClearedMeta) {
    return '';
  }
  if (typeof userMetadata?.display_name === 'string' && userMetadata.display_name.trim()) {
    return userMetadata.display_name;
  }
  if (typeof userMetadata?.full_name === 'string' && userMetadata.full_name.trim()) {
    return userMetadata.full_name;
  }
  return '';
}

export default function ProfessionalProfilePanel({
  user,
  profile,
}: ProfessionalProfilePanelProps) {
  const queryClient = useQueryClient();
  const displayNameInputRef = useRef<HTMLInputElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(() =>
    resolveDisplayName(profile, user.user_metadata)
  );
  const [theaterRoles, setTheaterRoles] = useState<string[]>(profile?.theater_roles || []);
  const [city, setCity] = useState(profile?.city || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [websiteUrl, setWebsiteUrl] = useState(profile?.website_url || '');
  const [socialUrl, setSocialUrl] = useState(profile?.social_url || '');
  const [isProfileDirty, setIsProfileDirty] = useState(false);
  const [clearedDisplayNameLocally, setClearedDisplayNameLocally] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [clearingProfile, setClearingProfile] = useState(false);
  const [confirmClearProfile, setConfirmClearProfile] = useState(false);

  const profileSyncKey = buildProfileSyncKey(profile);
  const [prevProfileSyncKey, setPrevProfileSyncKey] = useState(profileSyncKey);
  if (prevProfileSyncKey !== profileSyncKey) {
    setPrevProfileSyncKey(profileSyncKey);
    if (profile && !isProfileDirty) {
      const nextDisplayName =
        profile.display_name != null
          ? profile.display_name
          : clearedDisplayNameLocally
            ? ''
            : resolveDisplayName(profile, user.user_metadata);
      setDisplayName(nextDisplayName);
      setTheaterRoles(profile.theater_roles || []);
      setCity(profile.city || '');
      setBio(profile.bio || '');
      setWebsiteUrl(profile.website_url || '');
      setSocialUrl(profile.social_url || '');
    }
  }

  const toggleTheaterRole = (roleValue: string) => {
    setIsProfileDirty(true);
    setTheaterRoles((prev) =>
      prev.includes(roleValue) ? prev.filter((r) => r !== roleValue) : [...prev, roleValue]
    );
  };

  const syncAuthDisplayName = async (cleanDisplayName: string) => {
    if (!supabase) return;
    const { error } = await supabase.auth.updateUser({
      data: {
        display_name: cleanDisplayName,
        full_name: cleanDisplayName,
        profile_setup_completed: true,
      },
    });
    if (error) throw error;
  };

  const updateCachedOverviewProfile = (savedProfile: UserAccountProfile) => {
    queryClient.setQueryData<AccountOverviewResponse | undefined>(
      ['account_overview', user.id],
      (prev) => (prev ? { ...prev, profile: savedProfile } : prev)
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanDisplayName = displayName.trim();
    const cleanCity = city.trim();
    const cleanBio = bio.trim();
    const cleanWeb = websiteUrl.trim();
    const cleanSocial = socialUrl.trim();

    if (cleanWeb && !isValidHttpUrl(cleanWeb)) {
      toast.error('آدرس وب‌سایت باید با http:// یا https:// شروع شود.');
      return;
    }
    if (cleanSocial && !isValidHttpUrl(cleanSocial)) {
      toast.error('آدرس شبکهٔ اجتماعی باید با http:// یا https:// شروع شود.');
      return;
    }

    setSavingProfile(true);
    try {
      let savedProfile: UserAccountProfile | null = null;
      let migrationMissing = false;

      try {
        savedProfile = await upsertUserProfile({
          user_id: user.id,
          display_name: cleanDisplayName || null,
          theater_roles: theaterRoles,
          city: cleanCity || null,
          bio: cleanBio || null,
          website_url: cleanWeb || null,
          social_url: cleanSocial || null,
        });
      } catch (err) {
        if (isAccountMigrationMissingError(err) && supabase) {
          migrationMissing = true;
        } else {
          throw err;
        }
      }

      try {
        await syncAuthDisplayName(cleanDisplayName);
      } catch (authErr) {
        if (!savedProfile) throw authErr;
      }

      setClearedDisplayNameLocally(!cleanDisplayName);
      setIsProfileDirty(false);
      setConfirmClearProfile(false);

      if (savedProfile) {
        setDisplayName(savedProfile.display_name ?? '');
        setCity(savedProfile.city ?? '');
        setBio(savedProfile.bio ?? '');
        setTheaterRoles(savedProfile.theater_roles || []);
        setWebsiteUrl(savedProfile.website_url ?? '');
        setSocialUrl(savedProfile.social_url ?? '');
        setPrevProfileSyncKey(buildProfileSyncKey(savedProfile));
        updateCachedOverviewProfile(savedProfile);
      } else {
        setDisplayName(cleanDisplayName);
      }

      invalidateAccountQueries(queryClient);
      toast.success(
        migrationMissing
          ? 'نام نمایشی شما ذخیره شد.'
          : 'اطلاعات پروفایل حرفه‌ای ذخیره شد.'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ پروفایل'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleClearProfile = async () => {
    setClearingProfile(true);
    try {
      let savedProfile: UserAccountProfile | null = null;

      try {
        savedProfile = await upsertUserProfile({
          user_id: user.id,
          display_name: null,
          theater_roles: [],
          city: null,
          bio: null,
          website_url: null,
          social_url: null,
        });
      } catch (err) {
        if (!(isAccountMigrationMissingError(err) && supabase)) {
          throw err;
        }
      }

      try {
        await syncAuthDisplayName('');
      } catch (authErr) {
        if (!savedProfile) throw authErr;
      }

      setClearedDisplayNameLocally(true);
      setDisplayName('');
      setCity('');
      setTheaterRoles([]);
      setBio('');
      setWebsiteUrl('');
      setSocialUrl('');
      setIsProfileDirty(false);
      setConfirmClearProfile(false);

      if (savedProfile) {
        setPrevProfileSyncKey(buildProfileSyncKey(savedProfile));
        updateCachedOverviewProfile(savedProfile);
      }

      invalidateAccountQueries(queryClient);
      toast.success('اطلاعات پروفایل حرفه‌ای پاک شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در پاک کردن اطلاعات پروفایل'));
    } finally {
      setClearingProfile(false);
    }
  };

  const hasAnyProfileValue = Boolean(
    displayName.trim() ||
      city.trim() ||
      theaterRoles.length > 0 ||
      bio.trim() ||
      websiteUrl.trim() ||
      socialUrl.trim() ||
      profile?.display_name ||
      profile?.city ||
      (profile?.theater_roles && profile.theater_roles.length > 0) ||
      profile?.bio ||
      profile?.website_url ||
      profile?.social_url
  );

  return (
    <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="pro-profile-heading">
      <div>
        <h2 id="pro-profile-heading" className="text-lg font-bold text-ink">
          پروفایل حرفه‌ای و نقش تئاتری
        </h2>
        <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
          معرفی فعالیت تئاتری و نقش‌های حرفه‌ای شما در سامانه.
        </p>
      </div>

      <form onSubmit={handleSaveProfile} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-display-name" className="block text-xs font-semibold text-ink mb-1.5">
              نام نمایشی
            </label>
            <div className="relative">
              <input
                ref={displayNameInputRef}
                id="profile-display-name"
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setIsProfileDirty(true);
                }}
                placeholder="نامی که در حساب کاربری نمایش داده می‌شود"
                className={`w-full min-h-[42px] ps-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
                  displayName ? 'pe-10' : 'pe-3'
                }`}
              />
              {displayName && (
                <button
                  type="button"
                  onClick={() => {
                    setDisplayName('');
                    setIsProfileDirty(true);
                    displayNameInputRef.current?.focus();
                  }}
                  aria-label="پاک کردن نام نمایشی"
                  title="پاک کردن نام نمایشی"
                  className="absolute inset-y-1 end-1.5 w-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="profile-city" className="block text-xs font-semibold text-ink mb-1.5">
              شهر فعالیت
            </label>
            <div className="relative">
              <input
                ref={cityInputRef}
                id="profile-city"
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setIsProfileDirty(true);
                }}
                placeholder="مثلاً تهران، اصفهان، مشهد"
                className={`w-full min-h-[42px] ps-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 ${
                  city ? 'pe-10' : 'pe-3'
                }`}
              />
              {city && (
                <button
                  type="button"
                  onClick={() => {
                    setCity('');
                    setIsProfileDirty(true);
                    cityInputRef.current?.focus();
                  }}
                  aria-label="پاک کردن شهر فعالیت"
                  title="پاک کردن شهر فعالیت"
                  className="absolute inset-y-1 end-1.5 w-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        <fieldset>
          <legend className="text-xs font-semibold text-ink mb-2">
            نقش‌های تئاتری شما
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEATER_ROLE_OPTIONS.map((role) => {
              const selected = theaterRoles.includes(role.value);
              return (
                <label
                  key={role.value}
                  className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                    selected
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-border bg-surface text-ink hover:border-border-strong'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleTheaterRole(role.value)}
                    className="w-4 h-4 accent-accent rounded cursor-pointer shrink-0"
                  />
                  <span className="truncate">{role.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="profile-bio" className="block text-xs font-semibold text-ink mb-1.5">
            معرفی کوتاه
          </label>
          <textarea
            id="profile-bio"
            rows={3}
            maxLength={800}
            value={bio}
            onChange={(e) => {
              setBio(e.target.value);
              setIsProfileDirty(true);
            }}
            placeholder="پیشینهٔ تئاتری، گروه نمایشی یا حوزه‌های پژوهشی خود را بنویسید…"
            className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-website" className="block text-xs font-semibold text-ink mb-1.5">
              وب‌سایت شخصی یا گروه (اختیاری)
            </label>
            <input
              id="profile-website"
              type="url"
              dir="ltr"
              value={websiteUrl}
              onChange={(e) => {
                setWebsiteUrl(e.target.value);
                setIsProfileDirty(true);
              }}
              placeholder="https://example.com"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          <div>
            <label htmlFor="profile-social" className="block text-xs font-semibold text-ink mb-1.5">
              صفحهٔ شبکهٔ اجتماعی (اختیاری)
            </label>
            <input
              id="profile-social"
              type="url"
              dir="ltr"
              value={socialUrl}
              onChange={(e) => {
                setSocialUrl(e.target.value);
                setIsProfileDirty(true);
              }}
              placeholder="https://instagram.com/..."
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
          <div>
            {hasAnyProfileValue && !confirmClearProfile && (
              <button
                type="button"
                disabled={savingProfile || clearingProfile}
                onClick={() => setConfirmClearProfile(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-danger/35 bg-danger-soft/40 hover:bg-danger-soft text-danger text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>پاک کردن اطلاعات پروفایل</span>
              </button>
            )}

            {confirmClearProfile && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-danger">
                  اطلاعات پروفایل حذف شود؟
                </span>
                <button
                  type="button"
                  disabled={clearingProfile}
                  onClick={() => {
                    void handleClearProfile();
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-danger text-accent-fg text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
                >
                  {clearingProfile ? 'در حال حذف…' : 'تأیید حذف'}
                </button>
                <button
                  type="button"
                  disabled={clearingProfile}
                  onClick={() => setConfirmClearProfile(false)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
                >
                  انصراف
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile || clearingProfile}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{savingProfile ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
