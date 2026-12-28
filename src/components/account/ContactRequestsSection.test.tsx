import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ContactRequestsSection from './ContactRequestsSection';
import type { PersonContactRequest } from '../../types';

const mockUseMyContactRequests = vi.fn();
const mockRespondContact = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../../hooks/useUserAccount', () => ({
  useMyContactRequests: (...args: unknown[]) => mockUseMyContactRequests(...args),
}));

vi.mock('./accountActions', () => ({
  isAccountMigrationMissingError: () => false,
  respondPersonContactRequest: (...args: unknown[]) => mockRespondContact(...args),
  updateEditionLendingStatus: vi.fn(),
}));

const SAMPLE_INCOMING: PersonContactRequest[] = [
  {
    id: 'req-1',
    requester_name: 'سارا کارگردان',
    requester_group: 'گروه تئاتر امروز',
    requester_contact: 'sara@theater.ir',
    person_name: 'نیلوفر رضایی',
    person_role: 'playwright',
    subject_type: 'stage_rights',
    edition_id: 'ed-unp-9',
    edition_title: 'آرشیو خاموش',
    message: 'مایل به مطالعهٔ نسخهٔ کامل برای اجرای پاییز هستیم.',
    status: 'pending',
    response_message: null,
    shared_contact: null,
    created_at: '2026-12-20T10:00:00Z',
    responded_at: null,
  },
  {
    id: 'req-2',
    requester_name: 'مهدی پژوهشگر',
    requester_group: null,
    requester_contact: null,
    person_name: 'نیلوفر رضایی',
    person_role: 'holder',
    subject_type: 'borrow_copy',
    edition_id: 'ed-book-2',
    edition_title: 'مرگ یزدگرد',
    message: 'امکان امانت این نسخه برای یک هفته هست؟',
    status: 'responded',
    response_message: 'بله، در دسترس است.',
    shared_contact: '@niloofar',
    created_at: '2026-12-18T10:00:00Z',
    responded_at: '2026-12-19T10:00:00Z',
  },
];

function renderSection() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ContactRequestsSection userId="u-playwright" approvedClaims={[]} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ContactRequestsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseMyContactRequests.mockReturnValue({
      data: { incoming: SAMPLE_INCOMING, outgoing: [] },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('links script inquiry editions to /play/:id, filters by status, and inserts quick reply templates', async () => {
    const user = userEvent.setup();
    mockRespondContact.mockResolvedValue({ success: true });

    renderSection();

    // Non-borrow script request links directly to the play page
    const scriptLink = screen.getByRole('link', { name: 'آرشیو خاموش' });
    expect(scriptLink.getAttribute('href')).toBe('/play/ed-unp-9');

    // Filter to pending only
    await user.click(screen.getByRole('button', { name: /در انتظار پاسخ/ }));
    expect(screen.getByText('سارا کارگردان')).toBeInTheDocument();
    expect(screen.queryByText('مهدی پژوهشگر')).not.toBeInTheDocument();

    // Open reply composer and use a one-tap Persian preset
    await user.click(screen.getByRole('button', { name: /پاسخ و ارسال راه ارتباطی/ }));
    await user.click(screen.getByRole('button', { name: 'آمادهٔ گفت‌وگو دربارهٔ اجرا' }));

    const textarea = screen.getByLabelText('پیام پاسخ شما') as HTMLTextAreaElement;
    expect(textarea.value).toContain('خوشحال می‌شوم دربارهٔ زمان اجرا');

    await user.click(screen.getByRole('button', { name: 'ارسال پاسخ' }));
    await waitFor(() => {
      expect(mockRespondContact).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: 'req-1',
          status: 'responded',
          responseMessage: expect.stringContaining('خوشحال می‌شوم'),
        })
      );
    });
  });

  it('requires inline confirmation before declining a request and sends optional polite note', async () => {
    const user = userEvent.setup();
    mockRespondContact.mockResolvedValue({ success: true });

    renderSection();

    await user.click(screen.getByRole('button', { name: 'رد درخواست' }));
    expect(mockRespondContact).not.toHaveBeenCalled();

    const noteInput = screen.getByLabelText(/توضیح کوتاه برای درخواست‌کننده/);
    await user.type(noteInput, 'فعلاً امکان اجرا نیست.');
    await user.click(screen.getByRole('button', { name: 'تأیید رد درخواست' }));

    await waitFor(() => {
      expect(mockRespondContact).toHaveBeenCalledWith({
        requestId: 'req-1',
        status: 'declined',
        responseMessage: 'فعلاً امکان اجرا نیست.',
        sharedContact: undefined,
      });
    });
  });
});
