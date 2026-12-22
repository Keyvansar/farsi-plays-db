import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import InviteModal from './InviteModal';
import { DEFAULT_INVITE_INTRO } from '../../utils/inviteShare';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('InviteModal', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    if (typeof HTMLDialogElement !== 'undefined') {
      HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      });
      HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
        this.removeAttribute('open');
      });
    }
  });

  afterEach(() => {
    cleanup();
  });

  it('switches destination between home and guide and updates default intro and social links', () => {
    render(<InviteModal defaultTarget="home" onClose={vi.fn()} />);

    const introBox = screen.getByLabelText('متن کوتاه معرفی (قابل ویرایش)') as HTMLTextAreaElement;
    expect(introBox.value).toBe(DEFAULT_INVITE_INTRO.home);

    const telegramLink = screen.getByRole('link', { name: 'تلگرام' });
    const whatsappLink = screen.getByRole('link', { name: 'واتساپ' });
    expect(telegramLink.getAttribute('href')).toContain('https://t.me/share/url?');
    expect(whatsappLink.getAttribute('href')).toContain('https://wa.me/?text=');

    fireEvent.click(screen.getByRole('button', { name: 'راهنمای تعاملی و صوتی' }));
    expect(introBox.value).toBe(DEFAULT_INVITE_INTRO.guide);
    expect(telegramLink.getAttribute('href')).toContain(encodeURIComponent('/guide'));
    expect(whatsappLink.getAttribute('href')).toContain(encodeURIComponent('/guide'));
  });

  it('validates recipient email and builds a mailto link with custom intro text', () => {
    render(<InviteModal defaultTarget="home" onClose={vi.fn()} />);

    const introBox = screen.getByLabelText('متن کوتاه معرفی (قابل ویرایش)');
    fireEvent.change(introBox, { target: { value: 'این آرشیو نمایشنامه را ببین.' } });

    const emailInput = screen.getByLabelText('نشانی ایمیل مخاطب');
    fireEvent.change(emailInput, { target: { value: 'not-an-email' } });
    expect(screen.getByRole('alert')).toHaveTextContent('قالب یک یا چند نشانی ایمیل نادرست است.');

    const sendEmailLink = screen.getByText('ارسال با ایمیل').closest('a');
    expect(sendEmailLink?.getAttribute('href')).toBeNull();

    fireEvent.change(emailInput, { target: { value: 'a@example.com, b@example.org' } });
    expect(screen.queryByRole('alert')).toBeNull();
    const href = sendEmailLink?.getAttribute('href') || '';
    expect(href).toContain('mailto:a@example.com,b@example.org?');
    expect(href).toContain(encodeURIComponent('این آرشیو نمایشنامه را ببین.'));
  });

  it('copies formatted intro and link for Instagram and reveals Instagram Direct link', async () => {
    render(<InviteModal defaultTarget="guide" onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'اینستاگرام' }));

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    expect(writeTextMock.mock.calls[0][0]).toContain(DEFAULT_INVITE_INTRO.guide);
    expect(writeTextMock.mock.calls[0][0]).toContain('/guide');

    const dmLink = await screen.findByRole('link', { name: 'باز کردن دایرکت' });
    expect(dmLink.getAttribute('href')).toBe('https://www.instagram.com/direct/inbox/');
  });
});
