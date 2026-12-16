import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PeopleDirectoryView from './PeopleDirectoryView';

const rpcMock = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}));

vi.mock('../../hooks/useSearchSuggestions', () => ({
  useSearchSuggestions: () => ({ suggestions: [] }),
}));

function renderDirectory(initialRoute = '/people') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <PeopleDirectoryView />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PeopleDirectoryView pagination & creator limits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates server-side beyond 200 creators and displays total count and range', async () => {
    const user = userEvent.setup();

    rpcMock.mockImplementation(async (_fn: string, params: Record<string, unknown>) => {
      const offset = Number(params.p_offset || 0);
      if (offset === 0) {
        return {
          data: Array.from({ length: 60 }, (_, idx) => ({
            person_name: `پدیدآورنده ${idx + 1}`,
            latin_names: [],
            roles: ['playwright'],
            work_count: 3,
            edition_count: 4,
            production_count: 0,
            total_count: 740,
          })),
          error: null,
        };
      }
      return {
        data: [
          {
            person_name: 'پدیدآورنده صفحه دوم',
            latin_names: [],
            roles: ['translator'],
            work_count: 2,
            edition_count: 2,
            production_count: 0,
            total_count: 740,
          },
        ],
        error: null,
      };
    });

    renderDirectory('/people');

    expect(await screen.findByText('پدیدآورنده 1')).toBeInTheDocument();
    expect(screen.getByText(/۷۴۰ پدیدآورنده و هنرمند/)).toBeInTheDocument();
    expect(screen.getByText(/نمایش ۱ تا ۶۰ از ۷۴۰/)).toBeInTheDocument();
    expect(rpcMock).toHaveBeenCalledWith('list_people_directory', {
      p_role: 'all',
      p_search: '',
      p_limit: 60,
      p_offset: 0,
    });

    await user.click(screen.getByRole('button', { name: 'بعدی' }));

    expect(await screen.findByText('پدیدآورنده صفحه دوم')).toBeInTheDocument();
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith('list_people_directory', {
        p_role: 'all',
        p_search: '',
        p_limit: 60,
        p_offset: 60,
      });
    });
  });

  it('falls back gracefully to 3-arg RPC with p_limit 500 when 4-arg paginated RPC is missing', async () => {
    const fallbackRows = Array.from({ length: 240 }, (_, idx) => ({
      person_name: `هنرمند ${idx + 1}`,
      latin_names: [],
      roles: ['playwright'],
      work_count: 1,
      edition_count: 1,
      production_count: 0,
    }));

    rpcMock.mockImplementation(async (_fn: string, params: Record<string, unknown>) => {
      if ('p_offset' in params) {
        return {
          data: null,
          error: {
            code: 'PGRST202',
            message: 'Could not find the function public.list_people_directory(p_limit, p_offset, p_role, p_search)',
          },
        };
      }
      return { data: fallbackRows, error: null };
    });

    renderDirectory('/people');

    expect(await screen.findByText('هنرمند 1')).toBeInTheDocument();
    expect(screen.getByText(/۲۴۰ پدیدآورنده و هنرمند/)).toBeInTheDocument();
    expect(rpcMock).toHaveBeenCalledWith('list_people_directory', {
      p_role: 'all',
      p_search: '',
      p_limit: 500,
    });
  });
});
