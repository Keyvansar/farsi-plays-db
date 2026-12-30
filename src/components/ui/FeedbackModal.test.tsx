import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import FeedbackModal from './FeedbackModal';

const mockSubmitSiteFeedback = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: { rpc: vi.fn(), functions: { invoke: vi.fn() } },
}));

vi.mock('../../utils/feedbackIntake', async () => {
  const actual = await vi.importActual<typeof import('../../utils/feedbackIntake')>(
    '../../utils/feedbackIntake',
  );
  return {
    ...actual,
    submitSiteFeedback: (...args: unknown[]) => mockSubmitSiteFeedback(...args),
  };
});

describe('FeedbackModal', () => {
  beforeEach(() => {
    mockSubmitSiteFeedback.mockReset();
  });

  it('validates fields and submits member feature request with captured route', async () => {
    mockSubmitSiteFeedback.mockResolvedValueOnce({ ok: true, id: 'fb-100' });
    const onClose = vi.fn();
    const member = { id: 'member-1', email: 'member@example.com' } as SupabaseUser;

    render(
      <MemoryRouter>
        <FeedbackModal user={member} currentPath="/works?q=beyzaie" onClose={onClose} />
      </MemoryRouter>,
    );

    // Submit empty -> validation alert
    fireEvent.click(screen.getByRole('button', { name: /ارسال بازخورد/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('عنوان کوتاه');
    expect(mockSubmitSiteFeedback).not.toHaveBeenCalled();

    // Fill valid inputs & submit
    fireEvent.change(screen.getByLabelText(/عنوان کوتاه/i), {
      target: { value: 'افزودن خروجی BibTeX' },
    });
    fireEvent.change(screen.getByLabelText(/توضیحات/i), {
      target: { value: 'برای پژوهش‌های دانشگاهی خروجی ارجاع کتاب‌شناختی بسیار مفید است.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /ارسال بازخورد/i }));

    await waitFor(() => {
      expect(mockSubmitSiteFeedback).toHaveBeenCalledTimes(1);
    });
    expect(mockSubmitSiteFeedback.mock.calls[0][1]).toMatchObject({
      category: 'feature_request',
      title: 'افزودن خروجی BibTeX',
      pagePath: '/works?q=beyzaie',
      userId: 'member-1',
    });

    expect(await screen.findByText('پیام شما دریافت شد')).toBeInTheDocument();
  });

  it('allows guests to pick bug report, opt out of route attachment, and enter optional contact', async () => {
    mockSubmitSiteFeedback.mockResolvedValueOnce({ ok: true });
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <FeedbackModal user={null} currentPath="/play/abc" onClose={onClose} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /گزارش خطا و مشکل/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText(/عنوان کوتاه/i), {
      target: { value: 'مشکل باز شدن پنجرهٔ مقایسه' },
    });
    fireEvent.change(screen.getByLabelText(/توضیحات/i), {
      target: { value: 'در مرورگر سافاری موبایل پنجرهٔ مقایسه کامل اسکرول نمی‌شود.' },
    });
    fireEvent.change(screen.getByLabelText(/ایمیل یا راه تماس/i), {
      target: { value: 'guest@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /ارسال بازخورد/i }));

    await waitFor(() => {
      expect(mockSubmitSiteFeedback).toHaveBeenCalledTimes(1);
    });
    expect(mockSubmitSiteFeedback.mock.calls[0][1]).toMatchObject({
      category: 'bug_report',
      pagePath: null,
      guestContact: 'guest@example.com',
      userId: null,
    });
  });
});
