import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ProductionCard from './ProductionCard';
import type { Edition } from '../../types';

vi.mock('./detailModalLoaders', () => ({
  preloadPlayDetailModal: vi.fn(),
  preloadBookDetailModal: vi.fn(),
}));

const makeStagedEdition = (overrides: Partial<Edition> = {}): Edition => ({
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
  production_count: 1,
  productions: [
    {
      id: 'prod-1',
      work_id: 'w-1',
      farsi_edition_id: 'ed-1',
      director_fa: ['امیررضا کوهستانی'],
      venue: 'تماشاخانه ایرانشهر',
      city: 'تهران',
      year_solar: 1394,
      year_gregorian: null,
      theater_group: 'مهر',
      festival: null,
      source_url: null,
      notes: null,
      is_premiere: true,
      is_verified: true,
    },
  ],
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
  ...overrides,
});

describe('ProductionCard', () => {
  it('renders playwright Latin name next to Farsi playwright name', () => {
    render(<ProductionCard edition={makeStagedEdition()} onClick={vi.fn()} />);

    expect(screen.getByText('شنیدن')).toBeInTheDocument();
    expect(screen.getByText('امیررضا کوهستانی', { selector: 'p span bdi' })).toBeInTheDocument();
    expect(screen.getByText('(Amir Reza Koohestani)')).toBeInTheDocument();
  });

  it('renders translator Latin name next to Farsi translator name for translated staged plays', () => {
    const edition = makeStagedEdition({
      title_fa: 'باغ آلبالو',
      translator_fa: ['ناهید کاشی‌چی'],
      translator_latin: ['Nahid Kashichi'],
      works: {
        id: 'w-2',
        original_title: 'Вишнёвый сад',
        title_en: 'The Cherry Orchard',
        playwright_fa: ['آنتون چخوف'],
        playwright_latin: ['Anton Chekhov'],
        source_language: 'ru',
        alternative_titles: [],
      },
    });

    render(<ProductionCard edition={edition} onClick={vi.fn()} />);

    expect(screen.getByText('(Anton Chekhov)')).toBeInTheDocument();
    expect(screen.getByText('(Nahid Kashichi)')).toBeInTheDocument();
  });

  it('hides the edit button when canEdit is false', () => {
    render(<ProductionCard edition={makeStagedEdition()} onClick={vi.fn()} onEdit={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /ویرایش/ })).not.toBeInTheDocument();
  });

  it('shows edit button for moderators and calls onEdit without firing card onClick', () => {
    const onClick = vi.fn();
    const onEdit = vi.fn();
    const edition = makeStagedEdition();

    render(<ProductionCard edition={edition} onClick={onClick} canEdit onEdit={onEdit} />);

    const editBtn = screen.getByRole('button', { name: /ویرایش/ });
    fireEvent.click(editBtn);

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(edition);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows edit button for contributors when edition.can_edit_play is true', () => {
    const onEdit = vi.fn();
    const edition = makeStagedEdition({ is_verified: false, can_edit_play: true });

    render(<ProductionCard edition={edition} onClick={vi.fn()} canEdit={false} onEdit={onEdit} />);

    const editBtn = screen.getByRole('button', { name: /ویرایش/ });
    fireEvent.click(editBtn);

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(edition);
  });

  it('shows edit button for contributors when a production has can_edit true', () => {
    const onEdit = vi.fn();
    const base = makeStagedEdition({ is_verified: false, can_edit_play: false });
    const edition = makeStagedEdition({
      is_verified: false,
      can_edit_play: false,
      productions: [{ ...base.productions![0], is_verified: false, can_edit: true }],
    });

    render(<ProductionCard edition={edition} onClick={vi.fn()} canEdit={false} onEdit={onEdit} />);

    const editBtn = screen.getByRole('button', { name: /ویرایش/ });
    fireEvent.click(editBtn);

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(edition);
  });

  it('renders static language and stage metadata without rounded-full pills and preserves 44px mobile edit target', () => {
    const edition = makeStagedEdition({ production_count: 3 });
    const { container } = render(
      <ProductionCard edition={edition} onClick={vi.fn()} canEdit onEdit={vi.fn()} />,
    );

    expect(screen.getByText('تألیفی')).toBeInTheDocument();
    expect(screen.getByText('+۲ اجرای دیگر')).toBeInTheDocument();
    expect(container.querySelector('.rounded-full')).toBeNull();
    expect(screen.getByRole('button', { name: /ویرایش/ }).className).toContain('min-h-[44px]');
  });
});

