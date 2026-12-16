import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Save,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { THEATER_ROLE_OPTIONS } from '../../constants/editionConstants';
import { usePersonSuggestions } from '../../hooks/usePersonSuggestions';
import { submitPersonClaim, upsertUserProfile } from './accountActions';
import { invalidateAccountQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { isValidHttpUrl } from '../../utils/textUtils';
import type { PersonProfileClaim, UserAccountProfile } from '../../types';

interface ProfileAndClaimsSectionProps {
  user: {
    id: string;
    email?: string;
    user_metadata?: { display_name?: string; full_name?: string };
  };
  profile: UserAccountProfile | null;
  claims: PersonProfileClaim[];
  initialClaimPerson?: string;
  initialClaimRole?: 'playwright' | 'translator';
}

function ClaimStatusBadge({ status }: { status: PersonProfileClaim['status'] }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>تأییدشده</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
        <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>ردشده</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>در انتظار بررسی</span>
    </span>
  );
}

export default function ProfileAndClaimsSection({
  user,
  profile,
  claims,
  initialClaimPerson = '',
  initialClaimRole = 'playwright',
}: ProfileAndClaimsSectionProps) {
  const queryClient = useQueryClient();
  const personListId = useId();

  // Professional profile state
  const [displayName, setDisplayName] = useState(
    profile?.display_name || user.user_metadata?.display_name || user.user_metadata?.full_name || ''
  );
  const [theaterRoles, setTheaterRoles] = useState<string[]>(profile?.theater_roles || []);
  const [city, setCity] = useState(profile?.city || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [websiteUrl, setWebsiteUrl] = useState(profile?.website_url || '');
  const [socialUrl, setSocialUrl] = useState(profile?.social_url || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Person claim state
  const [claimRole, setClaimRole] = useState<'playwright' | 'translator'>(initialClaimRole);
  const [claimPersonName, setClaimPersonName] = useState(initialClaimPerson);
  const [claimNote, setClaimNote] = useState('');
  const [claimUrl, setClaimUrl] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const personSuggestions = usePersonSuggestions(claimRole);

  const profileSyncKey = profile
    ? `${profile.updated_at || ''}|${profile.display_name || ''}|${profile.city || ''}|${profile.bio || ''}|${(profile.theater_roles || []).join(',')}|${profile.website_url || ''}|${profile.social_url || ''}`
    : '';
  const [prevProfileSyncKey, setPrevProfileSyncKey] = useState(profileSyncKey);
  if (prevProfileSyncKey !== profileSyncKey) {
    setPrevProfileSyncKey(profileSyncKey);
    if (profile) {
      setDisplayName(
        profile.display_name || user.user_metadata?.display_name || user.user_metadata?.full_name || ''
      );
      setTheaterRoles(profile.theater_roles || []);
      setCity(profile.city || '');
      setBio(profile.bio || '');
      setWebsiteUrl(profile.website_url || '');
      setSocialUrl(profile.social_url || '');
    }
  }

  const claimSyncKey = `${initialClaimPerson}|${initialClaimRole}`;
  const [prevClaimSyncKey, setPrevClaimSyncKey] = useState(claimSyncKey);
  if (prevClaimSyncKey !== claimSyncKey) {
    setPrevClaimSyncKey(claimSyncKey);
    if (initialClaimPerson) setClaimPersonName(initialClaimPerson);
    if (initialClaimRole) setClaimRole(initialClaimRole);
  }

  const toggleTheaterRole = (roleValue: string) => {
    setTheaterRoles((prev) =>
      prev.includes(roleValue) ? prev.filter((r) => r !== roleValue) : [...prev, roleValue]
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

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
      await upsertUserProfile({
        user_id: user.id,
        display_name: displayName.trim() || null,
        theater_roles: theaterRoles,
        city: city.trim() || null,
        bio: bio.trim() || null,
        website_url: cleanWeb || null,
        social_url: cleanSocial || null,
      });

      if (supabase && displayName.trim()) {
        await supabase.auth.updateUser({
          data: { display_name: displayName.trim() },
        });
      }

      invalidateAccountQueries(queryClient);
      toast.success('اطلاعات پروفایل حرفه‌ای ذخیره شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ پروفایل'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = claimPersonName.trim();
    const cleanNote = claimNote.trim();
    const cleanUrl = claimUrl.trim();

    if (cleanName.length < 2) {
      toast.error('لطفاً نام دقیق نویسنده یا مترجم را وارد کنید.');
      return;
    }
    if (cleanNote.length < 10) {
      toast.error('توضیح احراز هویت باید دست‌کم ۱۰ کاراکتر باشد.');
      return;
    }
    if (cleanUrl && !isValidHttpUrl(cleanUrl)) {
      toast.error('لینک مرجع باید با http:// یا https:// شروع شود.');
      return;
    }

    setSubmittingClaim(true);
    try {
      await submitPersonClaim({
        personName: cleanName,
        role: claimRole,
        verificationNote: cleanNote,
        verificationUrl: cleanUrl || undefined,
      });
      invalidateAccountQueries(queryClient);
      invalidateModerationQueries(queryClient);
      toast.success('درخواست اتصال حساب ثبت شد و برای بررسی ویراستاران ارسال گردید.');
      setClaimPersonName('');
      setClaimNote('');
      setClaimUrl('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ثبت درخواست اتصال'));
    } finally {
      setSubmittingClaim(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Professional Theater Profile */}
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
              <input
                id="profile-display-name"
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="نامی که در حساب کاربری نمایش داده می‌شود"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="profile-city" className="block text-xs font-semibold text-ink mb-1.5">
                شهر فعالیت
              </label>
              <input
                id="profile-city"
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="مثلاً تهران، اصفهان، مشهد"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent"
              />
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
              onChange={(e) => setBio(e.target.value)}
              placeholder="پیشینهٔ تئاتری، گروه نمایشی یا حوزه‌های پژوهشی خود را بنویسید…"
              className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent resize-y"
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
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent"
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
                onChange={(e) => setSocialUrl(e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{savingProfile ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Author / Translator Profile Claims */}
      <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="person-claim-heading">
        <div>
          <h2 id="person-claim-heading" className="text-lg font-bold text-ink flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>اتصال حساب به صفحهٔ نویسنده یا مترجم</span>
          </h2>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            اگر آثار یا ترجمه‌های شما در پایگاه نمایشنامه‌های فارسی ثبت شده است، می‌توانید درخواست اتصال حساب خود به صفحهٔ مربوطه را ارسال کنید. پس از تأیید ویراستار، نشان «عضو تاییدشده» روی صفحهٔ شما نمایش داده می‌شود و در صورت تمایل می‌توانید درخواست‌های تماس مخاطبان را دریافت کنید.
          </p>
        </div>

        {/* Existing claims */}
        {claims.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-ink-muted">درخواست‌های ثبت‌شدهٔ شما</h3>
            <ul className="divide-y divide-border rounded-xl border border-border bg-subtle/40 px-4">
              {claims.map((claim) => {
                const personPath = `/${claim.role}/${encodeURIComponent(claim.person_name)}`;
                return (
                  <li key={claim.id} className="py-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          to={personPath}
                          className="text-sm font-bold text-ink hover:text-accent inline-flex items-center gap-1"
                        >
                          <bdi>{claim.person_name}</bdi>
                          <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                        <span className="text-xs text-ink-muted tabular-nums">
                          · {claim.role === 'playwright' ? 'نمایشنامه‌نویس' : 'مترجم'} ·{' '}
                          {new Date(claim.created_at).toLocaleDateString('fa-IR')}
                        </span>
                      </div>
                      <ClaimStatusBadge status={claim.status} />
                    </div>

                    {claim.review_notes && (
                      <p className="text-xs text-ink-muted">
                        <span className="font-semibold text-ink me-1">یادداشت ویراستار:</span>
                        {claim.review_notes}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Submit new claim */}
        <form onSubmit={handleSubmitClaim} className="space-y-4 pt-2 border-t border-border">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="claim-role" className="block text-xs font-semibold text-ink mb-1.5">
                نقش در پایگاه
              </label>
              <select
                id="claim-role"
                value={claimRole}
                onChange={(e) => setClaimRole(e.target.value as 'playwright' | 'translator')}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent"
              >
                <option value="playwright">نمایشنامه‌نویس</option>
                <option value="translator">مترجم</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="claim-person-name" className="block text-xs font-semibold text-ink mb-1.5">
                نام دقیق در پایگاه <span className="text-danger">*</span>
              </label>
              <input
                id="claim-person-name"
                type="text"
                required
                list={personListId}
                value={claimPersonName}
                onChange={(e) => setClaimPersonName(e.target.value)}
                placeholder="جست‌وجو یا تایپ نام دقیق نویسنده / مترجم…"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent"
              />
              <datalist id={personListId}>
                {personSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="claim-note" className="block text-xs font-semibold text-ink mb-1.5">
              توضیح برای احراز هویت <span className="text-danger">*</span>
            </label>
            <textarea
              id="claim-note"
              required
              rows={3}
              maxLength={1000}
              value={claimNote}
              onChange={(e) => setClaimNote(e.target.value)}
              placeholder="مثلاً معرفی آثار منتشرشده یا راهی که ویراستاران می‌توانند هویت شما را تأیید کنند…"
              className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent resize-y"
            />
          </div>

          <div>
            <label htmlFor="claim-url" className="block text-xs font-semibold text-ink mb-1.5">
              لینک مرجع یا صفحهٔ رسمی (اختیاری)
            </label>
            <input
              id="claim-url"
              type="url"
              dir="ltr"
              value={claimUrl}
              onChange={(e) => setClaimUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submittingClaim}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <UserCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{submittingClaim ? 'در حال ثبت…' : 'ثبت درخواست اتصال'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
