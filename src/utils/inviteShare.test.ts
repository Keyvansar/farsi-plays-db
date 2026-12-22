import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INVITE_INTRO,
  DEFAULT_INVITE_SUBJECT,
  buildFullInviteMessage,
  buildInviteUrl,
  buildMailtoHref,
  buildTelegramShareHref,
  buildWhatsAppShareHref,
  isValidEmailList,
  normalizeRecipientEmails,
} from './inviteShare';

describe('inviteShare', () => {
  it('builds clean home and guide invite URLs', () => {
    expect(buildInviteUrl('https://plays.example/', 'home')).toBe('https://plays.example/');
    expect(buildInviteUrl('https://plays.example/', 'guide')).toBe('https://plays.example/guide');
  });

  it('validates and normalizes single or comma-separated recipient emails', () => {
    expect(isValidEmailList('')).toBe(true);
    expect(isValidEmailList('reader@example.com')).toBe(true);
    expect(isValidEmailList('a@example.com، b@example.org')).toBe(true);
    expect(isValidEmailList('not-an-email')).toBe(false);
    expect(normalizeRecipientEmails('a@example.com، b@example.org')).toBe(
      'a@example.com,b@example.org'
    );
  });

  it('builds properly encoded mailto, Telegram, and WhatsApp invite links', () => {
    const url = 'https://plays.example/guide';
    const intro = DEFAULT_INVITE_INTRO.guide;

    const mailto = buildMailtoHref({
      recipients: 'friend@example.com',
      intro,
      url,
    });
    expect(mailto.startsWith('mailto:friend@example.com?')).toBe(true);
    expect(mailto).toContain(`subject=${encodeURIComponent(DEFAULT_INVITE_SUBJECT)}`);
    expect(mailto).toContain(encodeURIComponent(url));
    expect(mailto).not.toContain('+');

    const telegram = buildTelegramShareHref(intro, url);
    expect(telegram.startsWith('https://t.me/share/url?')).toBe(true);
    expect(telegram).toContain(`url=${encodeURIComponent(url)}`);

    const whatsapp = buildWhatsAppShareHref(intro, url);
    expect(whatsapp.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(whatsapp.split('?text=')[1].replace(/\+/g, ' '))).toBe(
      buildFullInviteMessage(intro, url)
    );
  });
});
