import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import UnproducedPlaySubmitForm from './UnproducedPlaySubmitForm';

const createUnproducedDirectMock = vi.fn();
const queueUnproducedMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
    info: vi.fn(),
  },
}));

vi.mock('./submitActions', () => ({
  createUnproducedPlayDirect: (...args: unknown[]) => createUnproducedDirectMock(...args),
  queueUnproducedPlay: (...args: unknown[]) => queueUnproducedMock(...args),
}));

vi.mock('../../hooks/useDuplicateDetection', () => ({
  useDuplicateDetection: () => ({
    isCheckingDuplicate: false,
    duplicateMatches: [],
  }),
}));

vi.mock('../../hooks/usePersonSuggestions', () => ({
  usePersonSuggestions: () => [],
  useResolvedLatinNames: () => ({ latinJoined: '' }),
}));

vi.mock('./TagsSection', () => ({
  default: () => <div data-testid="tags-section" />,
}));

function renderForm(props: {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <UnproducedPlaySubmitForm user={props.user} canModerate={props.canModerate ?? false} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const LONG_SYNOPSIS =
  'نمایشنامه‌ای در دو پرده دربارهٔ سه پژوهشگر جوان که در آرشیو قدیمی یک تئاتر متروکه نسخهٔ گمشده‌ای را کشف می‌کنند.';

describe('UnproducedPlaySubmitForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('blocks submission when synopsis is shorter than 40 characters', async () => {
    const user = userEvent.setup();
    renderForm({
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'writer@example.com',
        email_confirmed_at: '2026-12-10T00:00:00Z',
      },
    });

    await user.type(screen.getByLabelText(/عنوان نمایشنامه/), 'پنجرهٔ بسته');
    await user.type(screen.getByLabelText(/^نمایشنامه‌نویس/), 'نیلوفر رضایی');
    await user.type(screen.getByLabelText(/خلاصهٔ داستان/), 'خیلی کوتاه');

    await user.click(screen.getByRole('button', { name: /انتشار در ویترین آثار اجرانشده/ }));

    const errorNodes = await screen.findAllByText(/دست‌کم ۴۰ کاراکتر/);
    expect(errorNodes.length).toBeGreaterThanOrEqual(1);
    expect(createUnproducedDirectMock).not.toHaveBeenCalled();
  });

  it('submits directly via createUnproducedPlayDirect for an email-confirmed contributor', async () => {
    const user = userEvent.setup();
    createUnproducedDirectMock.mockResolvedValue({
      success: true,
      edition_id: 'ed-unp-1',
      is_verified: false,
    });

    renderForm({
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        email: 'writer@example.com',
        email_confirmed_at: '2026-12-10T00:00:00Z',
      },
    });

    await user.type(screen.getByLabelText(/عنوان نمایشنامه/), 'آرشیو خاموش');
    await user.type(screen.getByLabelText(/^نمایشنامه‌نویس/), 'نیلوفر رضایی');
    await user.type(screen.getByLabelText(/خلاصهٔ داستان/), LONG_SYNOPSIS);

    await user.click(screen.getByRole('button', { name: /انتشار در ویترین آثار اجرانشده/ }));

    await waitFor(() => {
      expect(createUnproducedDirectMock).toHaveBeenCalledTimes(1);
      expect(toastSuccessMock).toHaveBeenCalledWith(
        expect.stringContaining('تأییدنشده')
      );
    });

    const playLink = await screen.findByRole('link', { name: /مشاهدهٔ صفحهٔ نمایشنامه/ });
    expect(playLink.getAttribute('href')).toBe('/play/ed-unp-1');
    expect(
      screen.getByRole('link', { name: /مدیریت و ویرایش اثر/ }).getAttribute('href')
    ).toBe('/account?tab=contributions');
  }, 15000);

  it('queues submission for moderation when user is a guest', async () => {
    const user = userEvent.setup();
    queueUnproducedMock.mockResolvedValue(undefined);

    renderForm({ user: null });

    await user.type(screen.getByLabelText(/عنوان نمایشنامه/), 'سفر بی‌بازگشت');
    await user.type(screen.getByLabelText(/^نمایشنامه‌نویس/), 'امیر حسینی');
    await user.type(screen.getByLabelText(/خلاصهٔ داستان/), LONG_SYNOPSIS);

    await user.click(screen.getByRole('button', { name: /ارسال برای بررسی ویراستاران/ }));

    await waitFor(() => {
      expect(queueUnproducedMock).toHaveBeenCalledTimes(1);
      expect(toastSuccessMock).toHaveBeenCalledWith(
        expect.stringContaining('بررسی ویراستاران')
      );
    });
  }, 15000);
});
