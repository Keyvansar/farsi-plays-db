import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublisherProfileHeader from './PublisherProfileHeader';

describe('PublisherProfileHeader', () => {
  it('renders zero-pill publisher kicker, typographic stats, and filter controls', () => {
    render(
      <MemoryRouter>
        <PublisherProfileHeader
          publisherName="نشر نی"
          displayPublisherName="نشر نی"
          pubProfile={{
            id: 'pub-1',
            publisher_name: 'نشر نی',
            publisher_name_norm: 'نشر نی',
            description: 'ناشر تخصصی آثار ادبی و نمایشی.',
            city: 'تهران',
            founded_year: '۱۳۶۳',
            website_url: 'https://nashreney.com',
          }}
          safeWebsiteUrl="https://nashreney.com"
          hasInfoContent
          canModerate
          isLoading={false}
          error={null}
          totalCount={42}
          distinctBooksCount={18}
          filteredCount={42}
          resultsCount={42}
          advancedSearchUrl="/works?publisher=%D9%86%D8%B4%D8%B1+%D9%86%DB%8C"
          filterText=""
          setFilterText={vi.fn()}
          filterStatus="all"
          setFilterStatus={vi.fn()}
          sortBy="newest"
          setSortBy={vi.fn()}
          hasActiveFilters={false}
          onResetFilters={vi.fn()}
          onOpenInfoModal={vi.fn()}
          onRefetch={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'نشر نی' })).toBeInTheDocument();
    const kicker = screen.getByText('ناشر').closest('span');
    expect(kicker?.className).not.toContain('rounded-full');
    expect(screen.getByText('۴۲ نمایشنامهٔ ثبت‌شده')).toBeInTheDocument();
    expect(screen.getByText('۱۸ کتاب')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ویرایش اطلاعات ناشر' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'جست‌وجو در آثار این ناشر' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'فیلتر متنی در آثار ناشر' })).toBeInTheDocument();
  });
});
