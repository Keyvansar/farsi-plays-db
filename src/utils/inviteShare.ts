export type InviteTarget = 'home' | 'guide';

export const DEFAULT_INVITE_SUBJECT = 'دعوت به بانک اطلاعات نمایشنامه‌های فارسی';

export const DEFAULT_INVITE_INTRO: Record<InviteTarget, string> = {
  home: 'دعوتت می‌کنم به «بانک اطلاعات نمایشنامه‌های فارسی» سر بزنی؛ آرشیو آزاد و قابل جست‌وجوی نمایشنامه‌های فارسی با فیلترهای اجرایی، مقایسهٔ ترجمه‌ها و کتابخانهٔ شخصی:',
  guide:
    'این «بانک اطلاعات نمایشنامه‌های فارسی» است؛ آرشیو آزاد نمایشنامه‌های فارسی برای مطالعه، پژوهش و اجرا. از این راهنمای کوتاه تعاملی و صوتی می‌توانی در ۳ دقیقه با بخش‌هایش آشنا شوی:',
};

export function buildInviteUrl(origin: string, target: InviteTarget): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return target === 'guide' ? `${cleanOrigin}/guide` : `${cleanOrigin}/`;
}

export function buildFullInviteMessage(intro: string, url: string): string {
  const cleanIntro = intro.trim();
  return cleanIntro ? `${cleanIntro}\n${url}` : url;
}

export function normalizeRecipientEmails(raw: string): string {
  return raw
    .split(/[,،;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(',');
}

export function isValidEmailList(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // Optional recipient: user may pick contacts in their mail app
  const parts = trimmed
    .split(/[,،;\s]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return true;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return parts.every((email) => emailRegex.test(email));
}

export function buildMailtoHref(options: {
  recipients?: string;
  subject?: string;
  intro: string;
  url: string;
}): string {
  const to = options.recipients ? normalizeRecipientEmails(options.recipients) : '';
  const subject = (options.subject || DEFAULT_INVITE_SUBJECT).trim();
  const body = `${options.intro.trim()}\n\n${options.url}`.trim();
  const params = new URLSearchParams({ subject, body });
  // URLSearchParams encodes spaces as '+'; mailto clients prefer '%20'
  const query = params.toString().replace(/\+/g, '%20');
  return `mailto:${to}?${query}`;
}

export function buildTelegramShareHref(intro: string, url: string): string {
  const params = new URLSearchParams({
    url,
    text: intro.trim(),
  });
  return `https://t.me/share/url?${params.toString()}`;
}

export function buildWhatsAppShareHref(intro: string, url: string): string {
  const params = new URLSearchParams({
    text: buildFullInviteMessage(intro, url),
  });
  return `https://wa.me/?${params.toString()}`;
}
