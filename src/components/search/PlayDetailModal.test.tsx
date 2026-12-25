import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PlayDetailModal, { type PlayDetailModalProps } from './PlayDetailModal';
import type { Edition } from '../../types';

vi.mock('../../lib/supabase', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    neq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
  };
  return {
    supabase: {
      from: vi.fn(() => chain),
    },
  };
});

function renderModal(props: PlayDetailModalProps) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <PlayDetailModal {...props} />
    </QueryClientProvider>
  );
}

const sampleEdition: Edition = {
  id: 'ed-1',
  work_id: 'work-1',
  title_fa: 'هملت',
  publisher: 'نشر نی',
  publication_status: 'published',
  publication_year_solar: 1398,
  publication_year_gregorian: 2019,
  original_year: null,
  page_count: 210,
  isbn: '978-964-123-456-7',
  synopsis: null,
  cast_men: null,
  cast_women: null,
  cast_nonspecific: null,
  cast_total: null,
  is_in_collection: false,
  collection_title: null,
  translator_fa: ['بهآذین'],
  is_verified: true,
  flag_count: 0,
  works: {
    id: 'work-1',
    original_title: 'Hamlet',
    playwright_fa: ['ویلیام شکسپیر'],
    source_language: 'en',
    alternative_titles: [],
  },
  edition_tags: [{ taxonomy_id: 't-1', taxonomy: { id: 't-1', label_fa: 'تراژدی' } }],
  external_references: [
    { id: 'ref-safe', url: 'https://example.com/hamlet', ref_type: 'review', title: 'صفحه در سایت ناشر' },
    { id: 'ref-xss', url: 'javascript:alert(1)', ref_type: 'other' },
  ],
};

describe('PlayDetailModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides direct edit button for non-moderators and renders localized labels', () => {
    renderModal({
      edition: sampleEdition,
      canModerate: false,
      onClose: vi.fn(),
      onEdit: vi.fn(),
      onSuggest: vi.fn(),
      onFlag: vi.fn(),
      onDelete: vi.fn(),
    });

    expect(screen.queryByRole('button', { name: /ویرایش/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /پیشنهاد/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /تکمیل اطلاعات/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^گزارش$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^حذف$/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'گزینه‌های بیشتر' })).toBeInTheDocument();

    expect(screen.getAllByText('انگلیسی').length).toBeGreaterThan(0);
    expect(screen.getByText('منتشرشده')).toBeInTheDocument();
  });

  it('shows direct edit button for moderators and calls onEdit when clicked', async () => {
    const onClose = vi.fn();
    const onEdit = vi.fn();

    renderModal({
      edition: sampleEdition,
      canModerate: true,
      onClose,
      onEdit,
      onSuggest: vi.fn(),
      onFlag: vi.fn(),
      onDelete: vi.fn(),
    });

    const editBtn = screen.getByRole('button', { name: /ویرایش/ });
    expect(editBtn).toBeInTheDocument();

    await userEvent.click(editBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(sampleEdition);
  });

  it('suppresses unsafe external reference URLs and displays link titles', () => {
    renderModal({
      edition: sampleEdition,
      canModerate: false,
      onClose: vi.fn(),
    });

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://example.com/hamlet');
    expect(screen.getByText('صفحه در سایت ناشر')).toBeInTheDocument();
  });

  it('displays initial registration date at the bottom for non-moderators', () => {
    renderModal({
      edition: { ...sampleEdition, created_at: '2026-03-21T10:00:00Z' },
      canModerate: false,
      onClose: vi.fn(),
    });

    expect(screen.getByText('تاریخ ثبت اولیه')).toBeInTheDocument();
    expect(screen.getByText(/۱۴۰۵/)).toBeInTheDocument();
  });

  it('displays initial registration date in edit history header and timeline for moderators', async () => {
    renderModal({
      edition: { ...sampleEdition, created_at: '2026-03-21T10:00:00Z' },
      canModerate: true,
      onClose: vi.fn(),
    });

    const toggle = screen.getByRole('button', { name: /تاریخچهٔ تغییرات/ });
    expect(toggle).toHaveTextContent('ثبت اولیه:');

    await userEvent.click(toggle);
    expect(await screen.findByText('ثبت اولیه در پایگاه')).toBeInTheDocument();
  });

  it('opens the mobile overflow menu with secondary actions and triggers report callback', async () => {
    const onClose = vi.fn();
    const onFlag = vi.fn();

    renderModal({
      edition: sampleEdition,
      canModerate: false,
      onClose,
      onFlag,
      onSuggest: vi.fn(),
      onDelete: vi.fn(),
    });

    const moreBtn = screen.getByRole('button', { name: 'گزینه‌های بیشتر' });
    await userEvent.click(moreBtn);

    const reportItem = screen.getByRole('menuitem', { name: 'گزارش خطا' });
    expect(reportItem).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'کپی لینک مستقیم' })).toBeInTheDocument();

    await userEvent.click(reportItem);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onFlag).toHaveBeenCalledWith(sampleEdition);
  });

  it('clamps long synopses to 6 lines in modal with expand/collapse toggle and hides zero cast/duration', async () => {
    const longSynopsis = 'این خلاصهٔ بسیار بلند یک نمایشنامهٔ فارسی است.\n'.repeat(12);
    renderModal({
      edition: {
        ...sampleEdition,
        synopsis: longSynopsis,
        cast_total: 0,
        duration_minutes: 0,
      },
      canModerate: false,
      onClose: vi.fn(),
    });

    expect(screen.queryByText('تعداد بازیگران')).not.toBeInTheDocument();
    expect(screen.queryByText('مدت اجرا')).not.toBeInTheDocument();

    const expandBtn = screen.getByRole('button', { name: 'نمایش کامل خلاصه' });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(expandBtn);
    const collapseBtn = screen.getByRole('button', { name: 'نمایش کمتر' });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
  });
});
