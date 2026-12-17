import React, { useEffect, useState } from 'react';
import { Award, Globe, Link2, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { PersonProfile, PersonSocialLink } from '../../types';
import {
  isValidHttpUrl,
  sanitizeAliases,
  savePersonProfileUnified,
  submitPersonProfileSuggestion,
} from './personActions';

export interface PersonProfileEditModalProps {
  personName: string;
  initialProfile: PersonProfile | null;
  fallbackLatinName?: string;
  mode: 'direct' | 'suggest';
  isVerifiedOwner?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const inputClass =
  'w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

export default function PersonProfileEditModal({
  personName,
  initialProfile,
  fallbackLatinName = '',
  mode,
  isVerifiedOwner = false,
  onClose,
  onSaved,
}: PersonProfileEditModalProps) {
  const [bio, setBio] = useState(initialProfile?.bio || '');
  const [birthYear, setBirthYear] = useState(initialProfile?.birth_year || '');
  const [deathYear, setDeathYear] = useState(initialProfile?.death_year || '');
  const [nationality, setNationality] = useState(initialProfile?.nationality || '');
  const [latinName, setLatinName] = useState(initialProfile?.latin_name || fallbackLatinName || '');
  const [wikipediaUrl, setWikipediaUrl] = useState(initialProfile?.wikipedia_url || '');
  const [websiteUrl, setWebsiteUrl] = useState(initialProfile?.website_url || '');
  const [awards, setAwards] = useState(initialProfile?.awards || '');
  const [aliases, setAliases] = useState<string[]>(initialProfile?.aliases || []);
  const [aliasDraft, setAliasDraft] = useState('');
  const [socialLinks, setSocialLinks] = useState<PersonSocialLink[]>(
    Array.isArray(initialProfile?.social_links) ? initialProfile.social_links : []
  );
  const [suggestionNote, setSuggestionNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, saving]);

  const handleAddAlias = () => {
    const parts = aliasDraft
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const next = sanitizeAliases([...aliases, ...parts], personName);
    setAliases(next);
    setAliasDraft('');
  };

  const handleRemoveAlias = (target: string) => {
    setAliases((prev) => prev.filter((item) => item !== target));
  };

  const handleAddSocialLink = () => {
    if (socialLinks.length >= 8) return;
    setSocialLinks((prev) => [...prev, { label: '', url: '' }]);
  };

  const handleUpdateSocialLink = (index: number, field: 'label' | 'url', value: string) => {
    setSocialLinks((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };

  const handleRemoveSocialLink = (index: number) => {
    setSocialLinks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isValidHttpUrl(wikipediaUrl)) {
      setErrorMsg('نشانی ویکی‌پدیا باید با http:// یا https:// شروع شود.');
      return;
    }
    if (!isValidHttpUrl(websiteUrl)) {
      setErrorMsg('نشانی وب‌سایت باید با http:// یا https:// شروع شود.');
      return;
    }

    // Include any unsaved alias currently typed in the draft box
    const pendingAliases = aliasDraft.trim()
      ? sanitizeAliases([...aliases, ...aliasDraft.split(/[,،]/)], personName)
      : sanitizeAliases(aliases, personName);

    const payload = {
      bio: bio.trim() || null,
      birth_year: birthYear.trim() || null,
      death_year: deathYear.trim() || null,
      nationality: nationality.trim() || null,
      latin_name: latinName.trim() || null,
      wikipedia_url: wikipediaUrl.trim() || null,
      website_url: websiteUrl.trim() || null,
      aliases: pendingAliases,
      awards: awards.trim() || null,
      social_links: socialLinks,
    };

    setSaving(true);
    try {
      const result =
        mode === 'direct'
          ? await savePersonProfileUnified(personName, payload)
          : await submitPersonProfileSuggestion(personName, payload, suggestionNote);

      if (!result.success) {
        setErrorMsg(result.error || 'خطا در ثبت اطلاعات.');
        return;
      }

      if (mode === 'direct') {
        toast.success('مشخصات پدیدآورنده با موفقیت ذخیره شد.');
      } else {
        toast.success('پیشنهاد شما برای بررسی ناظران ثبت شد.');
      }
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const headingTitle =
    mode === 'suggest'
      ? `پیشنهاد تکمیل مشخصات ${personName}`
      : isVerifiedOwner
        ? `ویرایش صفحهٔ شخصی: ${personName}`
        : `ویرایش مشخصات ${personName}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="person-profile-edit-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-surface border border-border rounded-2xl shadow-lg p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div>
            <h2 id="person-profile-edit-title" className="text-lg font-extrabold text-ink">
              <bdi>{headingTitle}</bdi>
            </h2>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              {mode === 'suggest'
                ? 'اطلاعات پیشنهادی شما پس از تأیید ناظران در صفحهٔ پدیدآورنده منتشر خواهد شد.'
                : isVerifiedOwner
                  ? 'به‌عنوان مالک تأییدشدهٔ این صفحه، تغییرات شما مستقیماً در بایگانی نمایش داده می‌شود.'
                  : 'تغییرات مستقیماً در صفحهٔ یکپارچهٔ پدیدآورنده ذخیره می‌شود.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="بستن پنجره"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-border text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-5">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-sm text-danger font-medium">
              {errorMsg}
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="person-edit-latin" className="block text-xs font-semibold text-ink mb-1">
                نام لاتین
              </label>
              <input
                id="person-edit-latin"
                type="text"
                dir="ltr"
                value={latinName}
                onChange={(e) => setLatinName(e.target.value)}
                placeholder="e.g. Bahram Beyzaie"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="person-edit-nationality" className="block text-xs font-semibold text-ink mb-1">
                ملیت / خاستگاه
              </label>
              <input
                id="person-edit-nationality"
                type="text"
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                placeholder="مثلاً: ایران"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="person-edit-birth" className="block text-xs font-semibold text-ink mb-1">
                سال تولد
              </label>
              <input
                id="person-edit-birth"
                type="text"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="مثلاً: ۱۳۱۷ یا 1938"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="person-edit-death" className="block text-xs font-semibold text-ink mb-1">
                سال درگذشت (در صورت وجود)
              </label>
              <input
                id="person-edit-death"
                type="text"
                value={deathYear}
                onChange={(e) => setDeathYear(e.target.value)}
                placeholder="مثلاً: ۱۴۰۲ یا 2023"
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          {/* Bio */}
          <div>
            <label htmlFor="person-edit-bio" className="block text-xs font-semibold text-ink mb-1">
              زندگینامه و معرفی کوتاه
            </label>
            <textarea
              id="person-edit-bio"
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={5000}
              placeholder="خلاصه‌ای مستند از پیشینهٔ نمایشی، سبک و فعالیت‌های پدیدآورنده..."
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors leading-relaxed"
            />
          </div>

          {/* Awards */}
          <div>
            <label htmlFor="person-edit-awards" className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1">
              <Award className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>جوایز و افتخارات شاخص (اختیاری)</span>
            </label>
            <textarea
              id="person-edit-awards"
              rows={2}
              value={awards}
              onChange={(e) => setAwards(e.target.value)}
              maxLength={2000}
              placeholder="مثلاً: برگزیدهٔ نمایشنامه‌نویسی جشنواره تئاتر فجر ۱۳۸۹..."
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors leading-relaxed"
            />
          </div>

          {/* Alternate Spellings / Aliases */}
          <div className="pt-3 border-t border-border">
            <label htmlFor="person-edit-alias-input" className="block text-xs font-semibold text-ink mb-1">
              نام‌های جایگزین، مستعار یا املاهای دیگر (Aliases)
            </label>
            <p className="text-xs text-ink-muted mb-2 leading-relaxed">
              جست‌وجو یا باز کردن پیوند هر یک از این نام‌ها به همین صفحه هدایت می‌شود.
            </p>
            <div className="flex gap-2">
              <input
                id="person-edit-alias-input"
                type="text"
                value={aliasDraft}
                onChange={(e) => setAliasDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddAlias();
                  }
                }}
                placeholder="مثلاً: اکبر رادی (املای دیگر یا نام مستعار)..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={handleAddAlias}
                className="min-h-[42px] px-4 rounded-xl border border-border-strong bg-subtle hover:bg-accent-soft text-ink text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>افزودن</span>
              </button>
            </div>
            {aliases.length > 0 && (
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {aliases.map((alias) => (
                  <li
                    key={alias}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-subtle border border-border text-xs text-ink"
                  >
                    <bdi>{alias}</bdi>
                    <button
                      type="button"
                      onClick={() => handleRemoveAlias(alias)}
                      aria-label={`حذف نام جایگزین ${alias}`}
                      className="text-ink-muted hover:text-danger transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Primary Links */}
          <div className="pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="person-edit-wiki" className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1">
                <Globe className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>پیوند ویکی‌پدیا</span>
              </label>
              <input
                id="person-edit-wiki"
                type="url"
                dir="ltr"
                value={wikipediaUrl}
                onChange={(e) => setWikipediaUrl(e.target.value)}
                placeholder="https://fa.wikipedia.org/wiki/..."
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="person-edit-web" className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1">
                <Link2 className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>وب‌سایت رسمی</span>
              </label>
              <input
                id="person-edit-web"
                type="url"
                dir="ltr"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
          </div>

          {/* Additional External / Social Links */}
          <div className="pt-3 border-t border-border">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-ink">
                پیوندهای تکمیلی (ایران‌تئاتر، تیوال، صفحهٔ شخصی و...)
              </span>
              {socialLinks.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddSocialLink}
                  className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>افزودن پیوند</span>
                </button>
              )}
            </div>
            {socialLinks.length > 0 && (
              <div className="space-y-2">
                {socialLinks.map((link, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) => handleUpdateSocialLink(idx, 'label', e.target.value)}
                      placeholder="عنوان (مثلاً: ایران‌تئاتر)"
                      aria-label={`عنوان پیوند ${idx + 1}`}
                      className={`${inputClass} sm:col-span-4`}
                    />
                    <input
                      type="url"
                      dir="ltr"
                      value={link.url}
                      onChange={(e) => handleUpdateSocialLink(idx, 'url', e.target.value)}
                      placeholder="https://..."
                      aria-label={`نشانی پیوند ${idx + 1}`}
                      className={`${inputClass} sm:col-span-7`}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSocialLink(idx)}
                      aria-label={`حذف پیوند ${idx + 1}`}
                      className="min-h-[42px] inline-flex items-center justify-center rounded-xl border border-border text-ink-muted hover:text-danger hover:border-danger/40 sm:col-span-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {mode === 'suggest' && (
            <div className="pt-3 border-t border-border">
              <label htmlFor="person-suggest-note" className="block text-xs font-semibold text-ink mb-1">
                منبع یا توضیح کوتاه برای ناظر (اختیاری)
              </label>
              <input
                id="person-suggest-note"
                type="text"
                maxLength={600}
                value={suggestionNote}
                onChange={(e) => setSuggestionNote(e.target.value)}
                placeholder="مثلاً: بر اساس شناسنامهٔ کتاب یا صفحهٔ رسمی پدیدآورنده"
                className={inputClass}
              />
            </div>
          )}

          <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-sm font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving
                ? 'در حال ثبت...'
                : mode === 'suggest'
                  ? 'ارسال پیشنهاد ویرایش'
                  : 'ذخیرهٔ مشخصات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
