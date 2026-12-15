import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ProductionsSection from './ProductionsSection';
import type { Edition, Production } from '../../types';

const mockUpdateStagedProduction = vi.fn();
const mockDeleteStagedProduction = vi.fn();
const mockAddStagedProduction = vi.fn();

vi.mock('../submit/submitActions', () => ({
  addStagedProduction: (...args: unknown[]) => mockAddStagedProduction(...args),
  updateStagedProduction: (...args: unknown[]) => mockUpdateStagedProduction(...args),
  deleteStagedProduction: (...args: unknown[]) => mockDeleteStagedProduction(...args),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const makeProduction = (overrides: Partial<Production> = {}): Production => ({
  id: 'prod-1',
  work_id: 'w-1',
  farsi_edition_id: 'ed-1',
  director_fa: ['امیررضا کوهستانی'],
  cast_fa: ['الهام کردا'],
  crew: [{ role: 'طراح صحنه', name: 'امیررضا کوهستانی' }],
  venue: 'تماشاخانه ایرانشهر',
  city: 'تهران',
  year_solar: 1394,
  year_gregorian: 2015,
  theater_group: 'مهر',
  festival: null,
  source_url: 'https://www.tiwall.com/p/hearing',
  notes: null,
  is_premiere: true,
  is_verified: true,
  can_edit: false,
  ...overrides,
});

const makeEdition = (productions: Production[]): Edition => ({
  id: 'ed-1',
  work_id: 'w-1',
  title_fa: 'شنیدن',
  publisher: null,
  publication_status: 'staged_unpublished',
  publication_year_solar: null,
  publication_year_gregorian: null,
  original_year: 1394,
  original_year_calendar: 'solar',
  page_count: null,
  isbn: null,
  synopsis: null,
  cast_men: 0,
  cast_women: 4,
  cast_nonspecific: 0,
  cast_total: 4,
  duration_minutes: 75,
  cast_age_groups: [],
  is_in_collection: false,
  collection_title: null,
  translator_fa: [],
  translator_latin: [],
  is_verified: true,
  flag_count: 0,
  production_count: productions.length,
  productions,
  works: {
    id: 'w-1',
    original_title: null,
    title_en: 'Hearing',
    playwright_fa: ['امیررضا کوهستانی'],
    playwright_latin: ['Amir Reza Koohestani'],
    source_language: 'fa',
    alternative_titles: [],
  },
  edition_tags: [],
  external_references: [],
});

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('ProductionsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateStagedProduction.mockResolvedValue('prod-1');
    mockDeleteStagedProduction.mockResolvedValue('ed-1');
    mockAddStagedProduction.mockResolvedValue('prod-3');
  });

  it('allows moderators to edit a production inline and calls updateStagedProduction', async () => {
    const onChanged = vi.fn();
    const edition = makeEdition([makeProduction()]);

    renderWithQuery(
      <ProductionsSection
        edition={edition}
        canModerate
        onProductionChanged={onChanged}
      />
    );

    // Sole production on staged_unpublished should not show delete button
    expect(screen.queryByRole('button', { name: /حذف اجرای/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ویرایش اجرای/ }));

    const cityInput = screen.getByLabelText('شهر اجرا');
    const venueInput = screen.getByLabelText('سالن / تماشاخانه');
    expect(cityInput).toHaveValue('تهران');
    expect(venueInput).toHaveValue('تماشاخانه ایرانشهر');

    fireEvent.change(cityInput, { target: { value: 'شیراز' } });
    fireEvent.change(venueInput, { target: { value: 'تالار حافظ' } });

    fireEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ تغییرات اجرا' }));

    await waitFor(() => {
      expect(mockUpdateStagedProduction).toHaveBeenCalledTimes(1);
    });

    expect(mockUpdateStagedProduction).toHaveBeenCalledWith(
      'prod-1',
      expect.objectContaining({
        director_fa: 'امیررضا کوهستانی',
        city: 'شیراز',
        venue: 'تالار حافظ',
        year_solar: '1394',
      })
    );
    expect(onChanged).toHaveBeenCalledWith('ed-1');
  });

  it('allows moderators to delete a non-sole production via inline confirmation', async () => {
    const onChanged = vi.fn();
    const edition = makeEdition([
      makeProduction({ id: 'prod-1', is_premiere: true }),
      makeProduction({
        id: 'prod-2',
        director_fa: ['آرش دادگر'],
        venue: 'تئاتر شهر',
        year_solar: 1399,
        is_premiere: false,
      }),
    ]);

    renderWithQuery(
      <ProductionsSection
        edition={edition}
        canModerate
        onProductionChanged={onChanged}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'حذف اجرای آرش دادگر' }));
    expect(screen.getByText('آیا از حذف این اجرا مطمئن هستید؟')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تأیید حذف' }));

    await waitFor(() => {
      expect(mockDeleteStagedProduction).toHaveBeenCalledWith('prod-2');
    });
    expect(onChanged).toHaveBeenCalledWith('ed-1');
  });

  it('shows edit button only on productions with can_edit=true for contributors and hides delete', () => {
    const edition = makeEdition([
      makeProduction({
        id: 'prod-1',
        director_fa: ['کارگردان اول'],
        is_premiere: true,
        is_verified: true,
        can_edit: false,
      }),
      makeProduction({
        id: 'prod-2',
        director_fa: ['کارگردان دوم'],
        is_premiere: false,
        is_verified: false,
        can_edit: true,
      }),
    ]);

    renderWithQuery(
      <ProductionsSection
        edition={edition}
        user={{ id: 'user-1', email_confirmed_at: '2026-01-01T00:00:00Z' }}
        canModerate={false}
      />
    );

    expect(screen.queryByRole('button', { name: 'ویرایش اجرای کارگردان اول' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ویرایش اجرای کارگردان دوم' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف اجرای/ })).not.toBeInTheDocument();
  });

  it('blocks saving when director is cleared or source_url uses a non-http scheme', async () => {
    const edition = makeEdition([makeProduction()]);

    renderWithQuery(<ProductionsSection edition={edition} canModerate />);

    fireEvent.click(screen.getByRole('button', { name: /ویرایش اجرای/ }));

    fireEvent.change(screen.getByLabelText(/کارگردان/), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/لینک منبع/), {
      target: { value: 'javascript:alert(1)' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ تغییرات اجرا' }));

    await waitFor(() => {
      expect(screen.getByText(/نام کارگردان الزامی است/)).toBeInTheDocument();
    });
    expect(mockUpdateStagedProduction).not.toHaveBeenCalled();
  });
});
