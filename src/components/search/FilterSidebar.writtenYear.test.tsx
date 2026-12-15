import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FilterSidebar from './FilterSidebar';
import type { SearchFilters } from '../../types';

const mockRpc = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

const BASE_FILTERS: SearchFilters = {
  playwrights: [],
  translators: [],
  publishers: [],
  sourceType: 'all',
  sourceLanguage: 'all',
  castMin: '',
  castMax: '',
  castWomenMin: '',
  castWomenMax: '',
  castMenMin: '',
  castMenMax: '',
  castNonspecificMin: '',
  castNonspecificMax: '',
  durationMin: '',
  durationMax: '',
  ageGroups: [],
  yearMin: '',
  yearMax: '',
  writtenYearMin: '',
  writtenYearMax: '',
  writtenYearCalendar: 'gregorian',
  pageCountMin: '',
  pageCountMax: '',
  status: 'all',
  tags: [],
  monologueOnly: false,
  verifiedOnly: false,
  hasSynopsis: false,
  inCollection: false,
  hasLinks: false,
  multipleEditionsOnly: false,
  hasProductions: false,
  director: '',
  city: '',
  festival: '',
};

function SidebarHarness({
  initial,
  viewMode = 'editions',
}: {
  initial?: Partial<SearchFilters>;
  viewMode?: 'editions' | 'books' | 'productions';
}) {
  const [filters, setFilters] = useState<SearchFilters>({ ...BASE_FILTERS, ...initial });
  return (
    <div>
      <FilterSidebar
        filters={filters}
        setFilters={setFilters}
        onClearAll={() => setFilters(BASE_FILTERS)}
        activeCount={0}
        viewMode={viewMode}
      />
      <output data-testid="sidebar-state">{JSON.stringify(filters)}</output>
    </div>
  );
}

describe('FilterSidebar advanced filters', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockRpc.mockResolvedValue({ data: [{ name: 'نشر نی' }], error: null });
  });

  it('normalizes Persian digits and supports negative BCE years in Gregorian mode', () => {
    render(<SidebarHarness />);

    const minInput = screen.getByLabelText('حداقل سال نگارش');
    const maxInput = screen.getByLabelText('حداکثر سال نگارش');

    fireEvent.change(minInput, { target: { value: '-۴۲۹' } });
    fireEvent.change(maxInput, { target: { value: '۱۹۰۴' } });

    const state = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(state.writtenYearMin).toBe('-429');
    expect(state.writtenYearMax).toBe('1904');
    expect(state.writtenYearCalendar).toBe('gregorian');
  });

  it('switches to Solar calendar and strips negative signs from written years', () => {
    render(
      <SidebarHarness
        initial={{
          writtenYearMin: '-429',
          writtenYearMax: '-400',
          writtenYearCalendar: 'gregorian',
        }}
      />
    );

    const solarRadio = screen.getByRole('radio', { name: 'شمسی' });
    fireEvent.click(solarRadio);

    expect(solarRadio).toHaveAttribute('aria-checked', 'true');

    const state = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(state.writtenYearMin).toBe('429');
    expect(state.writtenYearMax).toBe('400');
    expect(state.writtenYearCalendar).toBe('solar');

    const minInput = screen.getByLabelText('حداقل سال نگارش');
    fireEvent.change(minInput, { target: { value: '-۱۳۵۰' } });

    const updated = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(updated.writtenYearMin).toBe('1350');
  });

  it('updates sourceLanguage, harmonizes conflicting sourceType, and updates pageCount and boolean toggles', () => {
    render(<SidebarHarness initial={{ sourceType: 'fa' }} />);

    // Selecting French while sourceType is 'fa' resets sourceType to 'all'
    const langSelect = screen.getByLabelText('زبان مبدأ');
    fireEvent.change(langSelect, { target: { value: 'fr' } });

    // Page count range normalizes Persian digits
    fireEvent.change(screen.getByLabelText('حداقل تعداد صفحات'), { target: { value: '۴۰' } });
    fireEvent.change(screen.getByLabelText('حداکثر تعداد صفحات'), { target: { value: '۱۲۰' } });

    // Toggle multiple editions and has productions
    fireEvent.click(screen.getByLabelText('دارای چند نسخه / ترجمه'));
    fireEvent.click(screen.getByLabelText('دارای سابقهٔ اجرا'));

    const state = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(state.sourceLanguage).toBe('fr');
    expect(state.sourceType).toBe('all');
    expect(state.pageCountMin).toBe('40');
    expect(state.pageCountMax).toBe('120');
    expect(state.multipleEditionsOnly).toBe(true);
    expect(state.hasProductions).toBe(true);

    // Switching sourceType back to 'fa' clears non-Persian sourceLanguage
    fireEvent.click(screen.getByRole('button', { name: 'تألیفی' }));
    const afterFa = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(afterFa.sourceType).toBe('fa');
    expect(afterFa.sourceLanguage).toBe('all');
  });

  it('searches and selects publishers via search_publishers RPC', async () => {
    render(<SidebarHarness />);

    const publisherInput = screen.getByPlaceholderText('نام ناشر…');
    fireEvent.focus(publisherInput);
    fireEvent.change(publisherInput, { target: { value: 'نی' } });

    await waitFor(() => {
      expect(mockRpc).toHaveBeenCalledWith('search_publishers', {
        search_term: 'نی',
        limit_val: 50,
      });
    });

    const option = await screen.findByText('نشر نی');
    fireEvent.click(option);

    const state = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(state.publishers).toEqual(['نشر نی']);
  });

  it('toggles relay translation checkbox to reveal intermediate language selector and resets cleanly', () => {
    render(<SidebarHarness initial={{ sourceLanguage: 'ru', sourceType: 'translated' }} />);

    expect(screen.queryByLabelText('زبان واسط (ترجمه از)')).not.toBeInTheDocument();

    const relayCheckbox = screen.getByLabelText('ترجمه از زبان غیراصلی');
    fireEvent.click(relayCheckbox);

    const relaySelect = screen.getByLabelText('زبان واسط (ترجمه از)') as HTMLSelectElement;
    expect(relaySelect).toBeInTheDocument();
    // Should exclude 'fa' and the chosen sourceLanguage ('ru')
    const optionValues = Array.from(relaySelect.options).map((o) => o.value);
    expect(optionValues).not.toContain('fa');
    expect(optionValues).not.toContain('ru');
    expect(optionValues).toContain('en');

    fireEvent.change(relaySelect, { target: { value: 'en' } });
    const withRelay = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(withRelay.relayTranslationOnly).toBe(true);
    expect(withRelay.translatedFromLanguage).toBe('en');

    // Switching to تألیفی resets relay filters
    fireEvent.click(screen.getByRole('button', { name: 'تألیفی' }));
    const afterOriginal = JSON.parse(screen.getByTestId('sidebar-state').textContent || '{}');
    expect(afterOriginal.relayTranslationOnly).toBe(false);
    expect(afterOriginal.translatedFromLanguage).toBe('all');
    expect(screen.queryByLabelText('زبان واسط (ترجمه از)')).not.toBeInTheDocument();
  });
});
