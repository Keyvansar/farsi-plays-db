import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayCard from './PlayCard';

describe('PlayCard', () => {
    const mockEdition = {
        id: 1,
        title_fa: 'پاورچین',
        is_verified: true,
        publication_year_solar: '1390',
        publisher: 'نشر نی',
        page_count: '150',
        works: {
            playwright_fa: ['بهرام بیضایی'],
            source_language: 'fa'
        },
        edition_tags: [
            { taxonomy: { label_fa: 'تراژدی' } },
            { taxonomy: { label_fa: 'کلاسیک' } }
        ]
    };

    it('renders the play title and author correctly', () => {
        render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
        expect(screen.getByText('پاورچین')).toBeInTheDocument();
        expect(screen.getByText(/بهرام بیضایی/)).toBeInTheDocument();
    });

    it('renders the verification badge if is_verified is true', () => {
        render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
        expect(screen.getByText('تایید شده')).toBeInTheDocument();
    });

    it('renders explicit unverified badge if is_verified is false', () => {
        const unverifiedEdition = { ...mockEdition, is_verified: false };
        render(<PlayCard edition={unverifiedEdition} onClick={vi.fn()} />);
        expect(screen.getByText('تأییدنشده')).toBeInTheDocument();
    });

    it('renders staged unpublished kicker and premiere details for Phase 2 plays', () => {
        const stagedEdition = {
            ...mockEdition,
            publication_status: 'staged_unpublished',
            is_verified: false,
            publisher: null,
            publication_year_solar: null,
            productions: [
                {
                    id: 'p-1',
                    director_fa: ['آتیلا پسیانی'],
                    city: 'تهران',
                    venue: 'تئاتر شهر',
                    year_solar: 1395,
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
        const translatedEdition = { ...mockEdition, works: { ...mockEdition.works, source_language: 'en' } };
        render(<PlayCard edition={translatedEdition} onClick={vi.fn()} />);
        expect(screen.getByText('انگلیسی')).toBeInTheDocument();
    });

    it('has accessible button role and is focusable via keyboard', () => {
        render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
        const cardButton = screen.getByRole('button');
        expect(cardButton).toBeInTheDocument();
        expect(cardButton.tabIndex).toBe(0);
    });

    it('renders correct aria-label for screen readers', () => {
        render(<PlayCard edition={mockEdition} onClick={vi.fn()} />);
        const cardButton = screen.getByRole('button');
        expect(cardButton).toHaveAttribute('aria-label', `نمایش جزئیات نمایشنامه ${mockEdition.title_fa}`);
    });

    it('triggers onClick when clicked with a mouse', async () => {
        const mockOnClick = vi.fn();
        render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
        const cardButton = screen.getByRole('button');
        await userEvent.click(cardButton);
        expect(mockOnClick).toHaveBeenCalledTimes(1);
        expect(mockOnClick).toHaveBeenCalledWith(mockEdition);
    });

    it('triggers onClick when Enter key is pressed', async () => {
        const mockOnClick = vi.fn();
        render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
        const cardButton = screen.getByRole('button');
        cardButton.focus();
        await userEvent.keyboard('{Enter}');
        expect(mockOnClick).toHaveBeenCalledTimes(1);
    });

    it('triggers onClick when Space key is pressed', async () => {
        const mockOnClick = vi.fn();
        render(<PlayCard edition={mockEdition} onClick={mockOnClick} />);
        const cardButton = screen.getByRole('button');
        cardButton.focus();
        await userEvent.keyboard(' ');
        expect(mockOnClick).toHaveBeenCalledTimes(1);
    });
});