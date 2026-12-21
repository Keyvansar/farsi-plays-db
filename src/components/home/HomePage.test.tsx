import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import HomePage from './HomePage';

const rpcMock = vi.fn();
const fromMock = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}));

function LocationEcho() {
  const loc = useLocation();
  return <div data-testid="current-location">{`${loc.pathname}${loc.search}`}</div>;
}

function renderHome(initialEntry = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/works" element={<LocationEcho />} />
          <Route path="/people" element={<LocationEcho />} />
          <Route path="/publishers" element={<LocationEcho />} />
          <Route path="/play/:id" element={<LocationEcho />} />
          <Route path="/about" element={<LocationEcho />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('HomePage (Card Catalog)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();

    rpcMock.mockResolvedValue({
      data: {
        totals: {
          editions: 1240,
          works: 980,
          books: 610,
          playwrights: 260,
          translators: 120,
          publishers: 42,
        },
        by_language: [],
        by_decade: [],
        top_publishers: [],
        top_playwrights: [],
        top_translators: [],
      },
      error: null,
    });

    fromMock.mockImplementation(() => ({
      select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
        if (opts?.head) {
          return {
            gte: vi.fn(() => Promise.resolve({ count: 7, error: null })),
            then: (resolve: (val: { count: number; error: null }) => void) =>
              resolve({ count: 3, error: null }),
          };
        }
        return {
          order: () => ({
            limit: () =>
              Promise.resolve({
                data: [{ created_at: '2026-03-21T10:00:00Z' }],
                error: null,
              }),
            range: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: { id: 'play-rand-99' },
                  error: null,
                }),
            }),
          }),
          limit: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { id: 'play-rand-99' },
                error: null,
              }),
          }),
        };
      },
    }));
  });

  it('redirects legacy catalog query params on / cleanly to /works', () => {
    renderHome('/?q=%D9%87%D9%85%D9%84%D8%AA&src=translated');
    expect(screen.getByTestId('current-location')).toHaveTextContent(
      '/works?q=%D9%87%D9%85%D9%84%D8%AA&src=translated'
    );
  });

  it('renders live counters, sample queries for new visitors, and latest update ticker', async () => {
    renderHome('/');

    expect(
      screen.getByRole('heading', { name: 'بانک اطلاعات نمایشنامه‌های فارسی' })
    ).toBeInTheDocument();
    expect(screen.getByText('نمونه جست‌وجو:')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'بهرام بیضایی' })).toHaveAttribute(
      'href',
      `/works?q=${encodeURIComponent('بهرام بیضایی')}&scope=author`
    );
    expect(screen.getByRole('link', { name: 'فارسی تألیفی دههٔ ۱۳۵۰' })).toHaveAttribute(
      'href',
      '/works?src=fa&wymin=1350&wymax=1359&wycal=solar'
    );
    expect(screen.queryByRole('link', { name: 'فیلترها' })).not.toBeInTheDocument();

    expect(await screen.findByText(/۱٬۲۴۰ نمایشنامه/)).toBeInTheDocument();
    expect(screen.getByText(/۳۸۰ پدیدآورنده/)).toBeInTheDocument();
    expect(screen.getByText(/۴۲ ناشر/)).toBeInTheDocument();
    expect(await screen.findByText(/آخرین به‌روزرسانی:/)).toBeInTheDocument();
    expect(screen.getByText(/افزودن ۷ نمایشنامه در ۳۰ روز گذشته/)).toBeInTheDocument();
  });

  it('routes default works search strictly to title scope on /works', async () => {
    renderHome('/');

    const input = screen.getByRole('searchbox');
    await userEvent.type(input, 'مرگ یزدگرد');
    await userEvent.click(screen.getByRole('button', { name: 'جست‌وجو' }));

    expect(screen.getByTestId('current-location')).toHaveTextContent(
      `/works?q=${encodeURIComponent('مرگ یزدگرد').replace(/%20/g, '+')}&scope=title`
    );
  });

  it('routes scoped search to /people?q=... via inline scope menu and saves to recent searches', async () => {
    renderHome('/');

    await userEvent.click(screen.getByRole('button', { name: /دامنهٔ جست‌وجو/ }));
    await userEvent.click(screen.getByRole('option', { name: 'در پدیدآورندگان' }));

    const input = screen.getByRole('searchbox');
    await userEvent.type(input, 'بهرام بیضایی');
    await userEvent.click(screen.getByRole('button', { name: 'جست‌وجو' }));

    expect(screen.getByTestId('current-location')).toHaveTextContent(
      `/people?q=${encodeURIComponent('بهرام بیضایی').replace(/%20/g, '+')}`
    );

    const stored = JSON.parse(window.localStorage.getItem('fpdb_recent_searches') || '[]');
    expect(stored[0]).toEqual({ term: 'بهرام بیضایی', scope: 'people' });
  });

  it('shows recent searches for returning users and allows clearing them', async () => {
    window.localStorage.setItem(
      'fpdb_recent_searches',
      JSON.stringify([{ term: 'نشر نی', scope: 'publishers' }])
    );

    renderHome('/');

    expect(screen.getByText('جست‌وجوهای اخیر:')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ناشر: نشر نی/ })).toHaveAttribute(
      'href',
      `/publishers?q=${encodeURIComponent('نشر نی').replace(/%20/g, '+')}`
    );

    await userEvent.click(screen.getByRole('button', { name: 'پاک کردن' }));
    expect(screen.getByText('نمونه جست‌وجو:')).toBeInTheDocument();
  });

  it('focuses the primary search box when pressing "/" on the home page', async () => {
    renderHome('/');
    const input = screen.getByRole('searchbox');
    expect(input).not.toHaveFocus();

    await userEvent.keyboard('/');
    expect(input).toHaveFocus();
  });

  it('opens a random play via Supabase when clicking the random play doorway', async () => {
    renderHome('/');

    await userEvent.click(screen.getByRole('button', { name: /یک نمایشنامهٔ تصادفی/ }));
    await waitFor(() => {
      expect(screen.getByTestId('current-location')).toHaveTextContent('/play/play-rand-99');
    });
  });
});
