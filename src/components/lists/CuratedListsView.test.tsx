import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CuratedListsView from './CuratedListsView';
import { DEFAULT_CURATED_LISTS, type CuratedList } from '../../utils/curatedLists';

const fetchCuratedListsMock = vi.fn();

vi.mock('../../utils/curatedLists', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/curatedLists')>();
  return {
    ...actual,
    fetchCuratedLists: (...args: unknown[]) => fetchCuratedListsMock(...args),
  };
});

function renderView(canModerate = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/lists']}>
        <CuratedListsView user={null} canModerate={canModerate} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('CuratedListsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dynamic and editorial lists and filters by category', async () => {
    const editorialList: CuratedList = {
      id: 'ed-list-1',
      slug: 'essential-iranian-plays',
      title: 'ده نمایشنامهٔ کلیدی تئاتر ایران',
      subtitle: 'گزینش پیشنهادی هیئت تحریریه برای ورود به تاریخ نمایشنامه‌نویسی ایران',
      description: null,
      category: 'editorial',
      list_type: 'editorial',
      owner_type: 'editorial',
      filter_params: {},
      is_published: true,
      is_featured: true,
      display_order: 1,
      item_count: 10,
      is_fallback: false,
    };

    fetchCuratedListsMock.mockResolvedValue({
      lists: [editorialList, ...DEFAULT_CURATED_LISTS.slice(0, 3)],
      isFallback: false,
    });

    renderView(false);

    await waitFor(() => {
      expect(screen.getByText('نمایشنامه‌های ایرانی دههٔ ۱۳۵۰')).toBeInTheDocument();
    });
    expect(screen.getByText('ده نمایشنامهٔ کلیدی تئاتر ایران')).toBeInTheDocument();

    // Non-moderators should not see the create list button
    expect(screen.queryByRole('button', { name: /ساخت فهرست جدید/i })).not.toBeInTheDocument();

    // Filter to editorial category
    fireEvent.click(screen.getByRole('button', { name: /منتخب ویراستاران/i }));
    expect(screen.getByText('ده نمایشنامهٔ کلیدی تئاتر ایران')).toBeInTheDocument();
    expect(screen.queryByText('نمایشنامه‌های ایرانی دههٔ ۱۳۵۰')).not.toBeInTheDocument();
  });

  it('shows the create list button for moderators when database schema is active', async () => {
    fetchCuratedListsMock.mockResolvedValue({
      lists: DEFAULT_CURATED_LISTS.slice(0, 2).map((l) => ({ ...l, is_fallback: false })),
      isFallback: false,
    });

    renderView(true);

    const createBtn = await screen.findByRole('button', { name: /ساخت فهرست جدید/i });
    expect(createBtn).toBeEnabled();
  });

  it('uses 44px mobile filter targets and renders dynamic criteria as clean unboxed text', async () => {
    fetchCuratedListsMock.mockResolvedValue({
      lists: DEFAULT_CURATED_LISTS.slice(0, 2).map((l) => ({ ...l, is_fallback: false })),
      isFallback: false,
    });

    const { container } = renderView(false);

    const allButton = await screen.findByRole('button', { name: /همه/i });
    expect(allButton.className).toContain('min-h-[44px]');
    expect(container.querySelector('.rounded-full')).toBeNull();
  });
});

