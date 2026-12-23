import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EditModal from './EditModal';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Edition } from '../../types';

const { mockRpc, mockToastError, mockToastSuccess, mockToastInfo } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastInfo: vi.fn(),
}));

vi.mock('../../lib/supabase', () => {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    neq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
    then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
      Promise.resolve({ data: [], error: null }).then(resolve),
  };
  return {
    supabase: {
      rpc: mockRpc,
      from: vi.fn(() => chain),
    },
  };
});

vi.mock('sonner', () => ({
  toast: {
    error: mockToastError,
    success: mockToastSuccess,
    info: mockToastInfo,
  },
}));

function renderEditModal(edition: Edition) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <EditModal
        edition={edition}
        user={{ id: 'admin-1', email: 'admin@example.com' }}
        canModerate
        onClose={vi.fn()}
        onSubmitted={vi.fn()}
      />
    </QueryClientProvider>
  );
}

const baseEdition: Edition = {
  id: 'ed-1',
  work_id: 'work-1',
  title_fa: 'هملت',
  publisher: 'نشر نی',
  publication_status: 'published',
  publication_year_solar: 1398,
  publication_year_gregorian: 2019,
  original_year: 1601,
  original_year_calendar: 'gregorian',
  page_count: 210,
  duration_minutes: 120,
  isbn: '978-964-123-456-7',
  synopsis: 'خلاصه اولیه',
  cast_men: 10,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 12,
  cast_age_groups: [],
  is_in_collection: false,
  collection_title: null,
  translator_fa: ['بهآذین'],
  translator_latin: [],
  translated_from_language: null,
  is_verified: true,
  flag_count: 0,
  works: {
    id: 'work-1',
    original_title: 'Hamlet',
    title_en: 'Hamlet',
    playwright_fa: ['ویلیام شکسپیر'],
    playwright_latin: ['William Shakespeare'],
    source_language: 'en',
    alternative_titles: [],
  },
  edition_tags: [],
  external_references: [],
};

describe('extractErrorMessage', () => {
  it('extracts message from Error, plain PostgrestError objects, and strings without [object Object]', () => {
    expect(extractErrorMessage(new Error('Network down'))).toBe('Network down');
    expect(
      extractErrorMessage({
        code: 'PGRST202',
        message: 'Could not find the function public.update_edition_direct',
        details: null,
        hint: null,
      })
    ).toBe('Could not find the function public.update_edition_direct');
    expect(extractErrorMessage({ hint: 'Apply pending migrations' })).toBe(
      'Apply pending migrations'
    );
    expect(extractErrorMessage({})).toBe('خطای ناشناخته');
    expect(extractErrorMessage(null, 'خطای پیش‌فرض')).toBe('خطای پیش‌فرض');
  });
});

describe('EditModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockImplementation((fnName: string) => {
      if (fnName === 'update_edition_direct') {
        return Promise.resolve({
          data: { success: true, edition_id: 'ed-1' },
          error: null,
        });
      }
      return Promise.resolve({ data: [], error: null });
    });
  });

  it('previews changes and submits update_edition_direct for an admin edit', async () => {
    const user = userEvent.setup();
    renderEditModal(baseEdition);

    const synopsisField = screen.getByLabelText('خلاصه اثر');
    await user.clear(synopsisField);
    await user.type(synopsisField, 'خلاصه ویرایش‌شده توسط مدیر');

    await user.click(screen.getByRole('button', { name: /پیش‌نمایش/ }));
    expect(await screen.findByText('تأیید تغییرات')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'تأیید و اعمال تغییرات' }));

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith(
        'update_edition_direct',
        expect.objectContaining({
          p_edition_id: 'ed-1',
          p_edition_updates: expect.objectContaining({
            synopsis: 'خلاصه ویرایش‌شده توسط مدیر',
          }),
        })
      );
    });
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it('allows unrelated edits even when legacy edition has 0 for page_count or duration_minutes', async () => {
    const user = userEvent.setup();
    renderEditModal({
      ...baseEdition,
      page_count: 0,
      duration_minutes: 0,
      original_year: 0,
    });

    const synopsisField = screen.getByLabelText('خلاصه اثر');
    await user.clear(synopsisField);
    await user.type(synopsisField, 'تغییر خلاصه روی رکورد قدیمی');

    await user.click(screen.getByRole('button', { name: /پیش‌نمایش/ }));
    expect(await screen.findByText('تأیید تغییرات')).toBeInTheDocument();
  });

  it('displays the actual Supabase PostgrestError message instead of [object Object] on RPC failure', async () => {
    const user = userEvent.setup();
    mockRpc.mockImplementation((fnName: string) => {
      if (fnName === 'update_edition_direct') {
        return Promise.resolve({
          data: null,
          error: {
            code: 'PGRST202',
            message: 'Could not find the function public.update_edition_direct',
            details: null,
            hint: null,
          },
        });
      }
      return Promise.resolve({ data: [], error: null });
    });

    renderEditModal(baseEdition);

    const synopsisField = screen.getByLabelText('خلاصه اثر');
    await user.clear(synopsisField);
    await user.type(synopsisField, 'تغییر برای تست خطای سرور');

    await user.click(screen.getByRole('button', { name: /پیش‌نمایش/ }));
    await user.click(await screen.findByRole('button', { name: 'تأیید و اعمال تغییرات' }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        'خطا در اعمال تغییرات: Could not find the function public.update_edition_direct'
      );
    });
    expect(mockToastError).not.toHaveBeenCalledWith(expect.stringContaining('[object Object]'));
  });
});
