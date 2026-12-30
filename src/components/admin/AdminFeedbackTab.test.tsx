import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminFeedbackTab from './AdminFeedbackTab';
import type { AdminSiteFeedbackResponse } from './adminActions';

const mockUpdateAdminSiteFeedback = vi.fn();
const mockDeleteAdminSiteFeedback = vi.fn();

vi.mock('./adminActions', async () => {
  const actual = await vi.importActual<typeof import('./adminActions')>('./adminActions');
  return {
    ...actual,
    updateAdminSiteFeedback: (...args: unknown[]) => mockUpdateAdminSiteFeedback(...args),
    deleteAdminSiteFeedback: (...args: unknown[]) => mockDeleteAdminSiteFeedback(...args),
  };
});

const SAMPLE_DATA: AdminSiteFeedbackResponse = {
  success: true,
  total: 1,
  counts: {
    total: 1,
    new: 1,
    reviewing: 0,
    planned: 0,
    done: 0,
    declined: 0,
  },
  items: [
    {
      id: 'fb-1',
      category: 'feature_request',
      title: 'خروجی کتاب‌شناختی آثار',
      description: 'امکان کپی ارجاع علمی برای پژوهشگران تئاتر بسیار کارآمد خواهد بود.',
      page_path: '/works',
      status: 'new',
      user_id: 'user-99',
      submitter_name: 'سارا رضایی',
      submitter_email: 'sara@example.com',
      guest_contact: null,
      admin_reply: null,
      internal_notes: null,
      reviewed_by: null,
      reviewer_name: '',
      reviewed_at: null,
      created_at: '2026-12-30T08:00:00Z',
      updated_at: '2026-12-30T08:00:00Z',
    },
  ],
};

describe('AdminFeedbackTab', () => {
  beforeEach(() => {
    mockUpdateAdminSiteFeedback.mockReset();
    mockDeleteAdminSiteFeedback.mockReset();
  });

  it('expands a feedback row, saves triage status + reply, and notifies parent', async () => {
    mockUpdateAdminSiteFeedback.mockResolvedValueOnce({
      success: true,
      status: 'planned',
      notified_user: true,
    });
    const onUpdated = vi.fn();

    render(
      <MemoryRouter>
        <AdminFeedbackTab
          data={SAMPLE_DATA}
          loading={false}
          isError={false}
          statusFilter="all"
          categoryFilter="all"
          searchQuery=""
          page={1}
          pageSize={30}
          onStatusFilterChange={vi.fn()}
          onCategoryFilterChange={vi.fn()}
          onSearchChange={vi.fn()}
          onPageChange={vi.fn()}
          onRefetch={vi.fn()}
          onUpdated={onUpdated}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /خروجی کتاب‌شناختی آثار/i }));

    fireEvent.change(screen.getByLabelText(/وضعیت بررسی/i), {
      target: { value: 'planned' },
    });
    fireEvent.change(screen.getByLabelText(/پاسخ به کاربر/i), {
      target: { value: 'این پیشنهاد در برنامهٔ نسخهٔ آینده قرار گرفت.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /ذخیرهٔ تغییرات/i }));

    await waitFor(() => {
      expect(mockUpdateAdminSiteFeedback).toHaveBeenCalledWith({
        id: 'fb-1',
        status: 'planned',
        adminReply: 'این پیشنهاد در برنامهٔ نسخهٔ آینده قرار گرفت.',
        internalNotes: '',
      });
    });
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });

  it('requires two-step inline confirmation before deleting an entry', async () => {
    mockDeleteAdminSiteFeedback.mockResolvedValueOnce({ success: true });
    const onUpdated = vi.fn();

    render(
      <MemoryRouter>
        <AdminFeedbackTab
          data={SAMPLE_DATA}
          loading={false}
          isError={false}
          statusFilter="all"
          categoryFilter="all"
          searchQuery=""
          page={1}
          pageSize={30}
          onStatusFilterChange={vi.fn()}
          onCategoryFilterChange={vi.fn()}
          onSearchChange={vi.fn()}
          onPageChange={vi.fn()}
          onRefetch={vi.fn()}
          onUpdated={onUpdated}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /خروجی کتاب‌شناختی آثار/i }));
    fireEvent.click(screen.getByRole('button', { name: /^حذف$/i }));
    expect(mockDeleteAdminSiteFeedback).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /تأیید حذف/i }));

    await waitFor(() => {
      expect(mockDeleteAdminSiteFeedback).toHaveBeenCalledWith({ id: 'fb-1' });
    });
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});
