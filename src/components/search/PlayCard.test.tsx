import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayCard from './PlayCard';
import type { Edition } from '../../types';

vi.mock('./detailModalLoaders', () => ({
  preloadPlayDetailModal: vi.fn(),
  preloadBookDetailModal: vi.fn(),
}));

describe('PlayCard', () => {
  const mockEdition: Edition = {
    id: 'ed-1',
    work_id: 'w-1',
    title_fa: 'پاورچین',
    is_verified: true,
    publication_status: 'published',
    publication_year_solar: 1390,
    publication_year_gregorian: null,
    original_year: null,
    publisher: 'نشر نی',
    page_count: 150,
    isbn: null,
    synopsis: null,
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    is_in_collection: false,
    collection_title: null,
    translator_fa: [],
    flag_count: 0,
    works: {
      id: 'w-1',
      original_title: null,
      playwright_fa: ['بهرام بیضایی'],
      source_language: 'fa',
      alternative_titles: [],
    },
    edition_tags: [
      { taxonomy_id: 't-1', taxonomy: { id: 't-1', label_fa: 'تراژدی' } },
      { taxonomy_id: 't-2', taxonomy: { id: 't-2', label_fa: 'کلاسیک' } },
    ],
  };

  it('renders the play title and author correctly', () => {
    render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
    expect(screen.getByText('پاورچین')).toBeInTheDocument();
    expect(screen.getByText(/بهرام بیضایی/)).toBeInTheDocument();
  });

  it('renders the verification badge if is_verified is true', () => {
    render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
    expect(screen.getByText('تأییدشده')).toBeInTheDocument();
  });

  it('renders explicit unverified badge if is_verified is false', () => {
    const unverifiedEdition: Edition = { ...mockEdition, is_verified: false };
    render(<PlayCard edition={unverifiedEdition} onClick={vi.fn()} />);
    expect(screen.getByText('تأییدنشده')).toBeInTheDocument();
  });

  it('renders staged unpublished kicker and premiere details for Phase 2 plays', () => {
    const stagedEdition: Edition = {
      ...mockEdition,
      publication_status: 'staged_unpublished',
      is_verified: false,
      publisher: null,
      publication_year_solar: null,
      productions: [
        {
          id: 'p-1',
          work_id: 'w-1',
          farsi_edition_id: 'ed-1',
          director_fa: ['آتیلا پسیانی'],
          city: 'تهران',
          venue: 'تئاتر شهر',
          year_solar: 1395,
          year_gregorian: null,
          theater_group: null,
          festival: null,
          source_url: null,
          notes: null,
          is_premiere: true,
          is_verified: false,
        },
      ],
    };
    render(<PlayCard edition={stagedEdition} onClick={vi.fn()} />);
    expect(screen.getByText('اجراشده (چاپ‌نشده)')).toBeInTheDocument();
    expect(screen.getByText('تأییدنشده')).toBeInTheDocument();
    expect(screen.getByText(/آتیلا پسیانی/)).toBeInTheDocument();
  });

  it('renders original badge if source_language is fa', () => {
    render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
    expect(screen.getByText('تألیفی')).toBeInTheDocument();
  });

  it('renders source language badge if source_language is NOT fa', () => {
    const translatedEdition: Edition = {
      ...mockEdition,
      works: { ...mockEdition.works!, source_language: 'en' },
    };
    render(<PlayCard edition={translatedEdition} onClick={vi.fn()} />);
    expect(screen.getByText('انگلیسی')).toBeInTheDocument();
  });

  it('shows matched-vs-total edition clarity and stacked edge when groupByWork is enabled', () => {
    const groupedEdition: Edition = {
      ...mockEdition,
      work_edition_count: 5,
      matched_edition_count: 2,
    };
    render(<PlayCard edition={groupedEdition} groupByWork onClick={vi.fn()} />);
    expect(screen.getByText(/۵ نسخه/)).toBeInTheDocument();
    expect(screen.getByText(/۲ مطابق فیلتر/)).toBeInTheDocument();
    expect(screen.getByTestId('grouped-card-stack-edge')).toBeInTheDocument();
  });

  it('shows "مشاهدهٔ همه" on grouped multi-edition cards when all editions match', () => {
    const groupedEdition: Edition = {
      ...mockEdition,
      work_edition_count: 4,
      matched_edition_count: 4,
    };
    render(<PlayCard edition={groupedEdition} groupByWork onClick={vi.fn()} />);
    expect(screen.getByRole('button', { name: /۴ نسخه \(مشاهدهٔ همه\)/ })).toBeInTheDocument();
    expect(screen.getByTestId('grouped-card-stack-edge')).toBeInTheDocument();
  });

  it('renders a plain inline compare link (and no stack edge) when groupByWork is disabled', async () => {
    const ungroupedEdition: Edition = {
      ...mockEdition,
      work_edition_count: 4,
      matched_edition_count: 4,
    };
    const onCompareWork = vi.fn();
    render(
      <PlayCard
        edition={ungroupedEdition}
        groupByWork={false}
        onClick={vi.fn()}
        onCompareWork={onCompareWork}
      />,
    );

    expect(screen.queryByTestId('grouped-card-stack-edge')).not.toBeInTheDocument();
    const compareLink = screen.getByRole('button', { name: 'مقایسه با ۳ نسخهٔ دیگر' });
    expect(compareLink).toBeInTheDocument();

    await userEvent.click(compareLink);
    expect(onCompareWork).toHaveBeenCalledTimes(1);
    expect(onCompareWork).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'w-1' }),
      'ed-1',
    );
  });

  it('has accessible button role and is focusable via keyboard', () => {
    render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
    const cardButton = screen.getByRole('button', {
      name: `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`,
    });
    expect(cardButton).toBeInTheDocument();
    expect(cardButton.tabIndex).toBe(0);
  });

  it('renders original and English titles right-aligned inside rtl paragraph with ltr bdi', () => {
    const bilingualEdition: Edition = {
      ...mockEdition,
      works: {
        ...mockEdition.works!,
        original_title: 'Вишнёвый сад',
        title_en: 'The Cherry Orchard',
      },
    };
    render(<PlayCard edition={bilingualEdition} onClick={vi.fn()} />);

    const origNode = screen.getByText('Вишнёвый сад');
    const enNode = screen.getByText('The Cherry Orchard');
    expect(origNode).toHaveAttribute('dir', 'ltr');
    expect(enNode).toHaveAttribute('dir', 'ltr');
    expect(origNode.closest('p')).toHaveAttribute('dir', 'rtl');
    expect(origNode.closest('p')).toHaveClass('text-start');
  });

  it('omits copy-link and open-page quick actions and renders only the library button when enabled', async () => {
    const onOpenLibrary = vi.fn();
    const mockOnClick = vi.fn();

    render(
      <PlayCard
        edition={mockEdition}
        onClick={mockOnClick}
        onOpenLibrary={onOpenLibrary}
      />,
    );

    expect(screen.queryByRole('link', { name: /باز کردن صفحهٔ اختصاصی/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /کپی پیوند/ })).not.toBeInTheDocument();

    const libraryBtn = screen.getByRole('button', { name: 'افزودن به کتابخانه' });
    await userEvent.click(libraryBtn);
    expect(onOpenLibrary).toHaveBeenCalledTimes(1);
    expect(onOpenLibrary).toHaveBeenCalledWith(mockEdition);
    expect(mockOnClick).not.toHaveBeenCalled();
  });

  it('renders correct aria-label for screen readers', () => {
    render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
    const cardButton = screen.getByRole('button', {
      name: `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`,
    });
    expect(cardButton).toHaveAttribute('aria-label', `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`);
  });

  it('triggers onClick when clicked with a mouse', async () => {
    const mockOnClick = vi.fn();
    render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
    const cardButton = screen.getByRole('button', {
      name: `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`,
    });
    await userEvent.click(cardButton);
    expect(mockOnClick).toHaveBeenCalledTimes(1);
    expect(mockOnClick).toHaveBeenCalledWith(mockEdition);
  });

  it('triggers onClick when Enter key is pressed', async () => {
    const mockOnClick = vi.fn();
    render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
    const cardButton = screen.getByRole('button', {
      name: `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`,
    });
    cardButton.focus();
    await userEvent.keyboard('{Enter}');
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it('triggers onClick when Space key is pressed', async () => {
    const mockOnClick = vi.fn();
    render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
    const cardButton = screen.getByRole('button', {
      name: `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`,
    });
    cardButton.focus();
    await userEvent.keyboard(' ');
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it('renders unproduced play metadata including duration, PDF sample, and secure contact indicator', () => {
    const unproducedEdition: Edition = {
      ...mockEdition,
      publication_status: 'unproduced',
      publisher: null,
      publication_year_solar: null,
      page_count: null,
      duration_minutes: 65,
      script_sample_path: 'samples/ed-1.pdf',
      script_sample_page_count: 10,
      allow_contact_requests: true,
    };

    render(<PlayCard edition={unproducedEdition} onClick={vi.fn()} />);

    expect(screen.getByText('اجرانشده')).toBeInTheDocument();
    expect(screen.getByText('۶۵ دقیقه')).toBeInTheDocument();
    expect(screen.getByText('نمونهٔ متن PDF (۱۰ ص)')).toBeInTheDocument();
    expect(screen.getByText('امکان تماس امن با نویسنده')).toBeInTheDocument();
  });
});

