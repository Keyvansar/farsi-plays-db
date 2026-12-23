import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from './Modal';
import {
  DEFAULT_INVITE_INTRO,
  DEFAULT_INVITE_SUBJECT,
  type InviteTarget,
  buildFullInviteMessage,
  buildInviteUrl,
  buildMailtoHref,
  buildTelegramShareHref,
  buildWhatsAppShareHref,
  isValidEmailList,
} from '../../utils/inviteShare';

export interface InviteModalProps {
  onClose: () => void;
  defaultTarget?: InviteTarget;
}

function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M21.9 4.6c.3-1.2-.5-1.7-1.5-1.3L2.8 10.1c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 10.5-6.6c.5-.3.9-.1.6.2l-8.5 7.7-.3 4.7c.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8L21.9 4.6Z" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.2-.7.8-.8 1-.2.2-.3.2-.6.1a6.7 6.7 0 0 1-2-1.2 7.4 7.4 0 0 1-1.4-1.7c-.1-.2 0-.4.1-.5l.4-.5c.1-.1.2-.3.3-.4.1-.2 0-.3 0-.4s-.6-1.4-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default function InviteModal({
  onClose,
  defaultTarget = 'home',
}: InviteModalProps) {
  const [target, setTarget] = useState<InviteTarget>(defaultTarget);
  const [introText, setIntroText] = useState<string>(DEFAULT_INVITE_INTRO[defaultTarget]);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [copiedState, setCopiedState] = useState<'none' | 'message' | 'link' | 'instagram' | 'email'>('none');
  const [instagramReady, setInstagramReady] = useState(false);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://farsiplays.ir';

  const inviteUrl = useMemo(() => buildInviteUrl(origin, target), [origin, target]);
  const fullMessage = useMemo(
    () => buildFullInviteMessage(introText, inviteUrl),
    [introText, inviteUrl]
  );

  const emailValid = isValidEmailList(recipientEmail);
  const mailtoHref = useMemo(
    () =>
      buildMailtoHref({
        recipients: emailValid ? recipientEmail : '',
        subject: DEFAULT_INVITE_SUBJECT,
        intro: introText,
        url: inviteUrl,
      }),
    [emailValid, recipientEmail, introText, inviteUrl]
  );
  const telegramHref = useMemo(
    () => buildTelegramShareHref(introText, inviteUrl),
    [introText, inviteUrl]
  );
  const whatsAppHref = useMemo(
    () => buildWhatsAppShareHref(introText, inviteUrl),
    [introText, inviteUrl]
  );

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleSelectTarget = (nextTarget: InviteTarget) => {
    const wasDefault = introText.trim() === DEFAULT_INVITE_INTRO[target].trim();
    setTarget(nextTarget);
    if (wasDefault) {
      setIntroText(DEFAULT_INVITE_INTRO[nextTarget]);
    }
  };

  const copyText = async (
    text: string,
    kind: 'message' | 'link' | 'instagram' | 'email',
    successMessage: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(kind);
      if (kind === 'instagram') {
        setInstagramReady(true);
      }
      toast.success(successMessage);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedState('none');
        copyTimerRef.current = null;
      }, 2400);
    } catch {
      toast.error('امکان کپی خودکار وجود نداشت؛ متن را دستی انتخاب و کپی کنید.');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: DEFAULT_INVITE_SUBJECT,
        text: introText.trim(),
        url: inviteUrl,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  const isCustomIntro = introText.trim() !== DEFAULT_INVITE_INTRO[target].trim();

  return (
    <Modal
      onClose={onClose}
      title="دعوت و اشتراک‌گذاری پایگاه"
      subtitle="بانک اطلاعات نمایشنامه‌های فارسی را با ایمیل یا پیوند و متن معرفی در تلگرام، واتساپ و اینستاگرام به دوستان و همکاران تئاتری معرفی کنید."
      maxWidth="max-w-lg"
    >
      <div dir="rtl" className="p-4 sm:p-6 space-y-5">
        {/* Destination Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-ink">صفحهٔ مقصد دعوت‌نامه</div>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-border bg-subtle/70 dark:bg-canvas/70">
            <button
              type="button"
              aria-pressed={target === 'home'}
              onClick={() => handleSelectTarget('home')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                target === 'home'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              صفحهٔ نخست پایگاه
            </button>
            <button
              type="button"
              aria-pressed={target === 'guide'}
              onClick={() => handleSelectTarget('guide')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                target === 'guide'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              راهنمای تعاملی و صوتی
            </button>
          </div>
        </div>

        {/* Short Introductory Text & Link Preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="invite-intro-textarea" className="text-xs font-semibold text-ink">
              متن کوتاه معرفی (قابل ویرایش)
            </label>
            {isCustomIntro && (
              <button
                type="button"
                onClick={() => setIntroText(DEFAULT_INVITE_INTRO[target])}
                className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-accent transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" strokeWidth={1.8} aria-hidden="true" />
                <span>متن پیش‌فرض</span>
              </button>
            )}
          </div>

          <textarea
            id="invite-intro-textarea"
            rows={3}
            value={introText}
            onChange={(e) => setIntroText(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs sm:text-sm text-ink leading-6 focus:outline-none focus:border-accent"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-subtle/60 dark:bg-canvas/65 px-3 py-2">
            <span dir="ltr" className="text-xs font-mono text-ink-muted truncate flex-1 min-w-0 text-left">
              {inviteUrl}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void copyText(inviteUrl, 'link', 'پیوند پایگاه کپی شد.')
                }
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border border-border bg-surface dark:bg-elevated text-[11px] font-semibold text-ink hover:border-accent hover:text-accent transition-colors cursor-pointer"
              >
                {copiedState === 'link' ? (
                  <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>{copiedState === 'link' ? 'کپی شد' : 'کپی پیوند'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void copyText(
                    fullMessage,
                    'message',
                    'متن معرفی همراه با پیوند کپی شد.'
                  )
                }
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-[11px] font-semibold transition-colors cursor-pointer"
              >
                {copiedState === 'message' ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>{copiedState === 'message' ? 'کپی شد' : 'کپی متن و پیوند'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Social Messengers: Telegram, WhatsApp, Instagram */}
        <section className="pt-4 border-t border-border/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-ink">ارسال در تلگرام، واتساپ و اینستاگرام</h3>
            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent hover:underline cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>اشتراک‌گذاری سریع دستگاه</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
            >
              <TelegramIcon className="w-4 h-4 text-accent shrink-0" />
              <span>تلگرام</span>
            </a>

            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
            >
              <WhatsAppIcon className="w-4 h-4 text-success shrink-0" />
              <span>واتساپ</span>
            </a>

            <button
              type="button"
              onClick={() =>
                void copyText(
                  fullMessage,
                  'instagram',
                  'متن معرفی و پیوند برای ارسال در دایرکت یا استوری اینستاگرام کپی شد.'
                )
              }
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
            >
              {copiedState === 'instagram' ? (
                <Check className="w-4 h-4 text-success shrink-0" strokeWidth={2} aria-hidden="true" />
              ) : (
                <InstagramIcon className="w-4 h-4 text-accent shrink-0" />
              )}
              <span>{copiedState === 'instagram' ? 'کپی شد (اینستاگرام)' : 'اینستاگرام'}</span>
            </button>
          </div>

          {instagramReady && (
            <div className="guide-item-enter rounded-xl border border-accent/35 bg-accent-soft/55 dark:bg-accent-soft/75 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-ink">
                متن و پیوند کپی شد؛ می‌توانید در دایرکت یا استوری اینستاگرام جای‌گذاری کنید.
              </span>
              <a
                href="https://www.instagram.com/direct/inbox/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline shrink-0"
              >
                <span>باز کردن دایرکت</span>
                <ExternalLink className="w-3 h-3" strokeWidth={1.9} aria-hidden="true" />
              </a>
            </div>
          )}
        </section>

        {/* Email Invite Section */}
        <section className="pt-4 border-t border-border/80 space-y-2.5">
          <div className="space-y-0.5">
            <h3 className="text-xs font-bold text-ink">دعوت با ایمیل</h3>
            <p className="text-[11px] text-ink-muted leading-5">
              نشانی ایمیل مخاطب را بنویسید (اختیاری؛ چند نشانی را با ویرگول جدا کنید) تا دعوت‌نامه با
              متن آماده در برنامهٔ ایمیل شما باز شود.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              inputMode="email"
              dir="ltr"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="friend@example.com"
              aria-label="نشانی ایمیل مخاطب"
              className={`flex-1 min-h-[40px] rounded-xl border bg-surface px-3 py-2 text-xs font-mono text-ink placeholder:text-ink-muted focus:outline-none ${
                emailValid
                  ? 'border-border focus:border-accent'
                  : 'border-danger focus:border-danger'
              }`}
            />

            <a
              href={emailValid ? mailtoHref : undefined}
              aria-disabled={!emailValid}
              onClick={(e) => {
                if (!emailValid) {
                  e.preventDefault();
                  toast.error('لطفاً نشانی ایمیل را به‌شکل صحیح وارد کنید.');
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                emailValid
                  ? 'bg-accent hover:bg-accent-hover text-accent-fg'
                  : 'bg-subtle text-ink-muted cursor-not-allowed'
              }`}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              <span>ارسال با ایمیل</span>
            </a>
          </div>

          {!emailValid && (
            <p role="alert" className="text-[11px] text-danger">
              قالب یک یا چند نشانی ایمیل نادرست است.
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-ink-muted">
            <span>از وب‌میل (جیمیل، یاهو و…) استفاده می‌کنید؟</span>
            <button
              type="button"
              onClick={() =>
                void copyText(
                  `موضوع: ${DEFAULT_INVITE_SUBJECT}\n\n${fullMessage}`,
                  'email',
                  'موضوع و متن کامل ایمیل کپی شد.'
                )
              }
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline cursor-pointer shrink-0"
            >
              {copiedState === 'email' ? (
                <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>{copiedState === 'email' ? 'متن ایمیل کپی شد' : 'کپی متن آمادهٔ ایمیل'}</span>
            </button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
