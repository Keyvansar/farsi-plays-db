import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import AccountView from './AccountView';
import type { AccountOverviewResponse } from '../types';

const fetchAccountOverviewMock = vi.fn();
const fetchMyLibraryMock = vi.fn();
const fetchMyContactRequestsMock = vi.fn();
const respondPersonContactRequestMock = vi.fn();
const fetchMySavedSearchesMock = vi.fn();
const fetchMyContributionsMock = vi.fn();
const submitPersonClaimMock = vi.fn();
const deletePersonClaimMock = vi.fn();
const upsertUserProfileMock = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('../hooks/useUserRole', () => ({
  useUserRole: () => ({ role: 'contributor', isLoading: false, canModerate: false }),
}));

vi.mock('../hooks/usePersonSuggestions', () => ({
  usePersonSuggestions: () => ['بهرام بیضایی', 'محمد چرمشیر'],
}));

vi.mock('./submit/submitActions', async () => {
  const actual = await vi.importActual<typeof import('./submit/submitActions')>('./submit/submitActions');
  return {
    ...actual,
    fetchMyContributions: () => fetchMyContributionsMock(),
  };
});

vi.mock('./account/accountActions', async () => {
  const actual = await vi.importActual<typeof import('./account/accountActions')>('./account/accountActions');
  return {
    ...actual,
    fetchAccountOverview: () => fetchAccountOverviewMock(),
    fetchMyLibrary: () => fetchMyLibraryMock(),
    fetchMyContactRequests: () => fetchMyContactRequestsMock(),
    respondPersonContactRequest: (...args: unknown[]) => respondPersonContactRequestMock(...args),
    fetchMySavedSearches: () => fetchMySavedSearchesMock(),
    submitPersonClaim: (...args: unknown[]) => submitPersonClaimMock(...args),
    deletePersonClaim: (...args: unknown[]) => deletePersonClaimMock(...args),
    upsertUserProfile: (...args: unknown[]) => upsertUserProfileMock(...args),
  };
});

const mockUser = {
  id: 'user-42',
  email: 'writer@example.com',
  email_confirmed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  user_metadata: { display_name: 'مریم رضایی' },
} as unknown as User;

const sampleOverview: AccountOverviewResponse = {
  success: true,
  profile: {
    user_id: 'user-42',
    display_name: 'مریم رضایی',
    theater_roles: ['playwright', 'director'],
    city: 'تهران',
    bio: 'نمایشنامه‌نویس و کارگردان تئاتر',
    website_url: null,
    social_url: null,
    theme_preference: 'light',
    default_view_mode: 'editions',
    default_group_by_work: false,
    default_page_size: 20,
    accept_contact_requests: true,
    contact_guidance: null,
  },
  library: {
    total: 4,
    owned: 2,
    want_to_read: 1,
    reading: 1,
    read: 2,
    dropped: 0,
    lists_count: 1,
  },
  saved_searches_count: 1,
  contributions: {
    submissions_total: 3,
    submissions_approved: 2,
    submissions_pending: 1,
    submissions_rejected: 0,
    staged_plays: 1,
    direct_edits: 5,
  },
  claims: [
    {
      id: 'claim-1',
      person_name: 'مریم رضایی',
      person_name_norm: 'مریم رضایی',
      role: 'playwright',
      verification_note: 'نویسنده آثار ثبت‌شده',
      verification_url: null,
      status: 'approved',
      review_notes: null,
      created_at: '2026-12-01T10:00:00Z',
    },
  ],
  contacts: {
    pending_incoming: 1,
    outgoing_total: 0,
  },
};

function renderAccount(initialRoute = '/account') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AccountView user={mockUser} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AccountView Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchAccountOverviewMock.mockResolvedValue(sampleOverview);
    fetchMyLibraryMock.mockResolvedValue({ success: true, lists: [], entries: [] });
    fetchMyContributionsMock.mockResolvedValue({ submissions: [], staged_editions: [] });
    fetchMySavedSearchesMock.mockResolvedValue([
      {
        id: 'ss-1',
        user_id: 'user-42',
        name: 'مونولوگ‌های کوتاه',
        view_mode: 'editions',
        query_string: 'mono=1',
        filters_json: { monologueOnly: true },
        created_at: '2026-12-10T10:00:00Z',
        updated_at: '2026-12-10T10:00:00Z',
      },
    ]);
    fetchMyContactRequestsMock.mockResolvedValue({
      incoming: [
        {
          id: 'cr-1',
          person_name: 'مریم رضایی',
          person_role: 'playwright',
          edition_id: null,
          edition_title: null,
          subject_type: 'stage_rights',
          requester_name: 'علی حسینی',
          requester_group: 'گروه تئاتر باران',
          requester_contact: 'ali@example.com',
          message: 'برای اجرای اثر شما در شیراز درخواست مجوز داریم.',
          status: 'pending',
          response_message: null,
          shared_contact: null,
          created_at: '2026-12-15T10:00:00Z',
          responded_at: null,
        },
      ],
      outgoing: [],
    });
    respondPersonContactRequestMock.mockResolvedValue(undefined);
    submitPersonClaimMock.mockResolvedValue('claim-new');
    deletePersonClaimMock.mockResolvedValue(undefined);
    upsertUserProfileMock.mockImplementation(async (input: Record<string, unknown>) => ({
      ...sampleOverview.profile,
      ...input,
      updated_at: '2026-12-16T12:00:00Z',
    }));
  });

  it('renders overview identity, verified claim link, and navigates to saved searches', async () => {
    const user = userEvent.setup();
    renderAccount('/account');

    expect(await screen.findByText('عضو تأییدشده')).toBeInTheDocument();
    expect(screen.getByText('تهران')).toBeInTheDocument();

    // Switch to saved searches tab via button
    const searchTabButtons = screen.getAllByRole('tab', { name: /جست‌وجوهای ذخیره‌شده/ });
    await user.click(searchTabButtons[0]);

    expect(await screen.findByText('مونولوگ‌های کوتاه')).toBeInTheDocument();
  });

  it('loads contacts tab via URL query and lets verified author reply to an incoming contact request', async () => {
    const user = userEvent.setup();
    renderAccount('/account?tab=contacts');

    expect(await screen.findByText('علی حسینی')).toBeInTheDocument();
    expect(screen.getByText(/برای اجرای اثر شما در شیراز/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'پاسخ و ارسال راه ارتباطی' }));
    await user.type(screen.getByLabelText('پیام پاسخ شما'), 'با سلام، لطفاً ایمیل بفرستید.');
    await user.type(
      screen.getByLabelText(/اطلاعات تماس برای اشتراک‌گذاری/),
      'maryam.theater@example.com'
    );
    await user.click(screen.getByRole('button', { name: 'ارسال پاسخ' }));

    await waitFor(() => {
      expect(respondPersonContactRequestMock).toHaveBeenCalledWith({
        requestId: 'cr-1',
        status: 'responded',
        responseMessage: 'با سلام، لطفاً ایمیل بفرستید.',
        sharedContact: 'maryam.theater@example.com',
      });
    });
  });

  it('loads profile tab with prefilled claim params and submits a person claim', async () => {
    const user = userEvent.setup();
    renderAccount('/account?tab=profile&claimPerson=%D8%A8%D9%87%D8%B1%D8%A7%D9%85%20%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C&claimRole=playwright');

    const nameInput = await screen.findByLabelText(/نام دقیق در پایگاه/);
    expect(nameInput).toHaveValue('بهرام بیضایی');

    await user.type(
      screen.getByLabelText(/توضیح برای احراز هویت/),
      'من نویسندهٔ این آثار هستم و ایمیل رسمی من در سامانه ثبت شده است.'
    );
    await user.click(screen.getByRole('button', { name: 'ثبت درخواست اتصال' }));

    await waitFor(() => {
      expect(submitPersonClaimMock).toHaveBeenCalledWith(
        expect.objectContaining({
          personName: 'بهرام بیضایی',
          role: 'playwright',
        })
      );
    });
  });

  it('allows editing display name and city and persists updated profile', async () => {
    const user = userEvent.setup();
    fetchAccountOverviewMock
      .mockResolvedValueOnce(sampleOverview)
      .mockResolvedValue({
        ...sampleOverview,
        profile: {
          ...sampleOverview.profile!,
          display_name: 'سارا مرادی',
          city: 'شیراز',
          updated_at: '2026-12-16T12:00:00Z',
        },
      });

    renderAccount('/account?tab=profile');

    const displayNameInput = await screen.findByLabelText('نام نمایشی');
    const cityInput = screen.getByLabelText('شهر فعالیت');

    await waitFor(() => {
      expect(cityInput).toHaveValue('تهران');
    });

    await user.clear(displayNameInput);
    await user.type(displayNameInput, 'سارا مرادی');
    await user.clear(cityInput);
    await user.type(cityInput, 'شیراز');
    await user.click(screen.getByRole('button', { name: 'ذخیرهٔ پروفایل' }));

    await waitFor(() => {
      expect(upsertUserProfileMock).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-42',
          display_name: 'سارا مرادی',
          city: 'شیراز',
        })
      );
    });
    expect(displayNameInput).toHaveValue('سارا مرادی');
    expect(cityInput).toHaveValue('شیراز');
  });

  it('allows clearing display name and city via inline clear buttons without snapping back after refetch', async () => {
    const user = userEvent.setup();
    fetchAccountOverviewMock
      .mockResolvedValueOnce(sampleOverview)
      .mockResolvedValue({
        ...sampleOverview,
        profile: {
          ...sampleOverview.profile!,
          display_name: null,
          city: null,
          updated_at: '2026-12-16T12:05:00Z',
        },
      });

    renderAccount('/account?tab=profile');

    const displayNameInput = await screen.findByLabelText('نام نمایشی');
    const cityInput = screen.getByLabelText('شهر فعالیت');

    await waitFor(() => {
      expect(cityInput).toHaveValue('تهران');
    });

    await user.click(screen.getByRole('button', { name: 'پاک کردن نام نمایشی' }));
    await user.click(screen.getByRole('button', { name: 'پاک کردن شهر فعالیت' }));
    expect(displayNameInput).toHaveValue('');
    expect(cityInput).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'ذخیرهٔ پروفایل' }));

    await waitFor(() => {
      expect(upsertUserProfileMock).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'user-42',
          display_name: null,
          city: null,
        })
      );
    });

    // Must remain cleared even after overview refetch completes
    await waitFor(() => {
      expect(fetchAccountOverviewMock).toHaveBeenCalledTimes(2);
    });
    expect(displayNameInput).toHaveValue('');
    expect(cityInput).toHaveValue('');
  });

  it('allows clearing all professional profile fields via inline confirmation', async () => {
    const user = userEvent.setup();
    fetchAccountOverviewMock
      .mockResolvedValueOnce(sampleOverview)
      .mockResolvedValue({
        ...sampleOverview,
        profile: {
          ...sampleOverview.profile!,
          display_name: null,
          city: null,
          bio: null,
          theater_roles: [],
          website_url: null,
          social_url: null,
          updated_at: '2026-12-16T12:10:00Z',
        },
      });

    renderAccount('/account?tab=profile');

    const cityInput = await screen.findByLabelText('شهر فعالیت');
    await waitFor(() => {
      expect(cityInput).toHaveValue('تهران');
    });

    await user.click(screen.getByRole('button', { name: 'پاک کردن اطلاعات پروفایل' }));
    await user.click(screen.getByRole('button', { name: 'تأیید حذف' }));

    await waitFor(() => {
      expect(upsertUserProfileMock).toHaveBeenCalledWith({
        user_id: 'user-42',
        display_name: null,
        theater_roles: [],
        city: null,
        bio: null,
        website_url: null,
        social_url: null,
      });
    });

    expect(screen.getByLabelText('نام نمایشی')).toHaveValue('');
    expect(cityInput).toHaveValue('');
    expect(screen.getByLabelText('معرفی کوتاه')).toHaveValue('');
  });

  it('allows disconnecting an existing approved person claim via inline confirmation', async () => {
    const user = userEvent.setup();
    fetchAccountOverviewMock
      .mockResolvedValueOnce(sampleOverview)
      .mockResolvedValue({
        ...sampleOverview,
        claims: [],
      });

    renderAccount('/account?tab=profile');

    const disconnectBtn = await screen.findByRole('button', { name: /قطع اتصال مریم رضایی/ });
    await user.click(disconnectBtn);
    await user.click(screen.getByRole('button', { name: 'تأیید قطع اتصال' }));

    await waitFor(() => {
      expect(deletePersonClaimMock).toHaveBeenCalledWith('claim-1');
    });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /قطع اتصال مریم رضایی/ })).not.toBeInTheDocument();
    });
  });
});
