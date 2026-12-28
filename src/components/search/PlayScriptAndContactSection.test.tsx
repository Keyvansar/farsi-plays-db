import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PlayScriptAndContactSection from './PlayScriptAndContactSection';
import type { Edition } from '../../types';

const useSignedScriptSampleUrlMock = vi.fn();
const useEditionContactStatusMock = vi.fn();

vi.mock('../../hooks/useSignedScriptSampleUrl', () => ({
  useSignedScriptSampleUrl: (...args: unknown[]) => useSignedScriptSampleUrlMock(...args),
}));

vi.mock('../../hooks/useUserAccount', () => ({
  useEditionContactStatus: (...args: unknown[]) => useEditionContactStatusMock(...args),
}));

const baseEdition: Edition = {
  id: 'ed-unp-9',
  work_id: 'w-unp-9',
  title_fa: 'اتاقی در زمستان',
  publisher: null,
  publication_status: 'unproduced',
  publication_year_solar: null,
  publication_year_gregorian: null,
  original_year: 1403,
  original_year_calendar: 'solar',
  page_count: null,
  isbn: null,
  synopsis: 'خلاصهٔ نمایشنامه.',
  cast_men: 1,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 3,
  script_sample_path: 'samples/ed-unp-9.pdf',
  script_sample_page_count: 14,
  script_sample_note: 'پردهٔ اول کامل',
  allow_contact_requests: true,
  is_in_collection: false,
  collection_title: null,
  translator_fa: [],
  is_verified: true,
  flag_count: 0,
  works: {
    id: 'w-unp-9',
    original_title: null,
    playwright_fa: ['آرش نوری'],
    source_language: 'fa',
    alternative_titles: [],
  },
  edition_tags: [],
  external_references: [],
};

function renderSection(user: { id?: string; email?: string; email_confirmed_at?: string | null } | null) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PlayScriptAndContactSection edition={baseEdition} user={user} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PlayScriptAndContactSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSignedScriptSampleUrlMock.mockReturnValue({
      hasSample: true,
      signedUrl: 'https://storage.example.com/signed-sample.pdf',
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it('links playwright owner directly to the contacts inbox tab', () => {
    useEditionContactStatusMock.mockReturnValue({
      data: {
        can_contact: true,
        is_self: true,
        person_name: 'آرش نوری',
        person_role: 'playwright',
        contact_guidance: null,
      },
    });

    renderSection({ id: 'owner-1', email: 'author@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' });

    const pdfLink = screen.getByRole('link', { name: /مشاهده \/ دریافت نمونهٔ PDF/ });
    expect(pdfLink).toHaveAttribute('href', 'https://storage.example.com/signed-sample.pdf');
    expect(screen.getByText(/۱۴ صفحه/)).toBeInTheDocument();

    const inboxLink = screen.getByRole('link', { name: 'مشاهدهٔ پیام‌ها' });
    expect(inboxLink).toHaveAttribute('href', '/account?tab=contacts');
  });

  it('opens ContactRequestModal with Persian character counter and readiness indicator for confirmed directors', async () => {
    useEditionContactStatusMock.mockReturnValue({
      data: {
        can_contact: true,
        is_self: false,
        person_name: 'آرش نوری',
        person_role: 'playwright',
        contact_guidance: 'لطفاً شهر و زمان تقریبی اجرا را ذکر کنید.',
      },
    });

    renderSection({ id: 'director-1', email: 'dir@example.com', email_confirmed_at: '2026-01-01T00:00:00Z' });

    expect(screen.getByText('لطفاً شهر و زمان تقریبی اجرا را ذکر کنید.')).toBeInTheDocument();

    const readScriptBtn = screen.getByRole('button', { name: 'درخواست مطالعهٔ متن' });
    await userEvent.click(readScriptBtn);

    const dialogTitle = await screen.findByRole('heading', { name: 'درخواست تماس با آرش نوری' });
    expect(dialogTitle).toBeInTheDocument();
    expect(screen.getByText('۰ / ۲٬۰۰۰')).toBeInTheDocument();

    const messageBox = screen.getByLabelText(/معرفی کوتاه و توضیح درخواست/);
    await userEvent.type(messageBox, 'ما گروه تئاتر باران در شیراز هستیم.');

    expect(screen.getByText('حداقل طول متن تکمیل شد')).toBeInTheDocument();
  });
});
