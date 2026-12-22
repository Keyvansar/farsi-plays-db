import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StatsView from './StatsView';

const mockRpc = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

function renderStats() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StatsView />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('StatsView written-year breakdown', () => {
  beforeEach(() => {
    mockRpc.mockReset();
  });

  it('renders historical written-year periods, summary span, and toggles to Solar writing decades with clickable search links', async () => {
    mockRpc.mockResolvedValue({
      data: {
        totals: {
          editions: 420,
          works: 300,
          books: 210,
          playwrights: 95,
          translators: 70,
          publishers: 35,
        },
        by_language: [
          { label: 'en', count: 140 },
          { label: 'fa', count: 120 },
        ],
        by_decade: [{ label: 'دههٔ 1390', count: 180, min_year: 1390, max_year: 1399 }],
        by_written_period: [
          { key: 'bce', label: 'پیش از میلاد (دوران باستان)', count: 12, min_year: null, max_year: 0 },
          { key: 'c19', label: 'سدهٔ ۱۹ میلادی', count: 48, min_year: 1800, max_year: 1899 },
          { key: 'c21', label: '۲۰۰۰ میلادی به بعد', count: 95, min_year: 2000, max_year: null },
        ],
        by_written_decade_solar: [
          { label: 'دههٔ 1350', count: 22, min_year: 1350, max_year: 1359 },
          { label: 'دههٔ 1390', count: 54, min_year: 1390, max_year: 1399 },
        ],
        written_year_summary: {
          works_with_year: 210,
          total_works: 300,
          earliest_year_greg: -472,
          latest_year_greg: 2024,
        },
        top_publishers: [{ label: 'نشر نیلا', count: 80 }],
        top_playwrights: [{ label: 'ویلیام شکسپیر', count: 35 }],
        top_translators: [{ label: 'بهرام بیضایی', count: 15 }],
      },
      error: null,
    });

    renderStats();

    expect(await screen.findByText('پراکندگی زمان نگارش آثار')).toBeInTheDocument();

    // Summary shows coverage and BCE-to-CE range
    expect(screen.getByText(/اثر دارای سال نگارش/)).toBeInTheDocument();
    expect(screen.getByText(/۴۷۲ ق\.م\. تا ۲۰۲۴ م\./)).toBeInTheDocument();

    // Historical period links wire into SearchView written-year query params
    const bceLink = screen.getByRole('link', { name: /پیش از میلاد \(دوران باستان\)\s*۱۲/ });
    expect(bceLink.getAttribute('href')).toBe('/works?grouped=1&wymax=0');

    const c19Link = screen.getByRole('link', { name: /سدهٔ ۱۹ میلادی\s*۴۸/ });
    expect(c19Link.getAttribute('href')).toBe('/works?grouped=1&wymin=1800&wymax=1899');

    const c21Link = screen.getByRole('link', { name: /۲۰۰۰ میلادی به بعد\s*۹۵/ });
    expect(c21Link.getAttribute('href')).toBe('/works?grouped=1&wymin=2000');

    // Toggle to Solar writing decades
    fireEvent.click(screen.getByRole('button', { name: 'دههٔ نگارش (شمسی)' }));

    await waitFor(() => {
      const solarLink = screen.getByRole('link', { name: /دههٔ ۱۳۵۰\s*۲۲/ });
      expect(solarLink.getAttribute('href')).toBe('/works?grouped=1&wycal=solar&wymin=1350&wymax=1359');
    });
  });

  it('gracefully handles pre-migration responses without written-year fields', async () => {
    mockRpc.mockResolvedValue({
      data: {
        totals: {
          editions: 100,
          works: 80,
          books: 50,
          playwrights: 20,
          translators: 15,
          publishers: 10,
        },
        by_language: [{ label: 'fa', count: 100 }],
        by_decade: [{ label: 'دههٔ 1380', count: 60 }],
        top_publishers: [],
        top_playwrights: [],
        top_translators: [],
      },
      error: null,
    });

    renderStats();

    expect(await screen.findByText('پراکندگی زمان نگارش آثار')).toBeInTheDocument();
    expect(screen.getByText('داده‌ای برای زمان نگارش آثار در دسترس نیست.')).toBeInTheDocument();

    // Publication decade link still falls back to parsing the 4-digit year from label
    const pubDecadeLink = screen.getByRole('link', { name: /دههٔ ۱۳۸۰\s*۶۰/ });
    expect(pubDecadeLink.getAttribute('href')).toBe('/works?ymin=1380&ymax=1389');
  });
});
