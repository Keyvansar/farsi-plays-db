import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import MissingFieldsPrompt from './MissingFieldsPrompt';
import type { Edition } from '../../types';

function makeBaseEdition(overrides: Partial<Edition> = {}): Edition {
  return {
    id: 'ed-1',
    work_id: 'w-1',
    title_fa: 'چهارصندوق',
    publisher: 'انتشارات روشنگران',
    publication_status: 'published',
    publication_year_solar: 1358,
    publication_year_gregorian: 1979,
    original_year: null,
    original_year_calendar: null,
    page_count: 112,
    isbn: '978-964-00-0000-0',
    synopsis: null,
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    duration_minutes: null,
    cast_age_groups: [],
    is_in_collection: false,
    collection_title: null,
    translator_fa: [],
    is_verified: true,
    flag_count: 0,
    works: {
      id: 'w-1',
      original_title: null,
      playwright_fa: ['بهرام بیضایی'],
      source_language: 'fa',
      alternative_titles: [],
    },
    edition_tags: [],
    external_references: [],
    ...overrides,
  };
}

describe('MissingFieldsPrompt', () => {
  it('starts collapsed and reveals missing fields only when the toggle button is clicked', () => {
    const onCompleteField = vi.fn();
    render(
      <MissingFieldsPrompt
        edition={makeBaseEdition()}
        onCompleteField={onCompleteField}
      />
    );

    const toggleBtn = screen.getByRole('button', { name: /تکمیل اطلاعات/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'خلاصهٔ داستان' })).not.toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    const synopsisBtn = screen.getByRole('button', { name: 'خلاصهٔ داستان' });
    expect(synopsisBtn).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'سال نگارش' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تعداد بازیگران' })).toBeInTheDocument();
    // Already-filled published fields should not appear
    expect(screen.queryByRole('button', { name: 'تعداد صفحات' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'شابک' })).not.toBeInTheDocument();

    fireEvent.click(synopsisBtn);
    expect(onCompleteField).toHaveBeenCalledWith('synopsis');
  });

  it('shows a quiet correction button when all tracked fields are populated and onCorrectExisting is provided', () => {
    const onCorrectExisting = vi.fn();
    const completeEdition = makeBaseEdition({
      synopsis: 'خلاصه کامل نمایشنامه.',
      original_year: 1346,
      original_year_calendar: 'solar',
      cast_total: 5,
      duration_minutes: 90,
      cast_age_groups: ['young_adult'],
      edition_tags: [{ taxonomy_id: 't1', taxonomy: { id: 't1', label_fa: 'سیاسی' } }],
      external_references: [{ id: 'r1', url: 'https://example.com', title: 'منبع', ref_type: 'article' }],
    });

    const { rerender, container } = render(
      <MissingFieldsPrompt edition={completeEdition} onCompleteField={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <MissingFieldsPrompt
        edition={completeEdition}
        onCompleteField={vi.fn()}
        onCorrectExisting={onCorrectExisting}
      />
    );
    const correctBtn = screen.getByRole('button', { name: /اصلاح اطلاعات این صفحه/i });
    fireEvent.click(correctBtn);
    expect(onCorrectExisting).toHaveBeenCalledTimes(1);
  });

  it('reveals existing-field correction link inside expanded missing-fields panel', () => {
    const onCorrectExisting = vi.fn();
    render(
      <MissingFieldsPrompt
        edition={makeBaseEdition()}
        onCompleteField={vi.fn()}
        onCorrectExisting={onCorrectExisting}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /تکمیل اطلاعات/i }));
    const correctBtn = screen.getByRole('button', { name: /اصلاح اطلاعات ثبت‌شده/i });
    fireEvent.click(correctBtn);
    expect(onCorrectExisting).toHaveBeenCalledTimes(1);
  });
});
