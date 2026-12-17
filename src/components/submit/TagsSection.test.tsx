import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TagsSection from './TagsSection';

const mockFetchApprovedTaxonomyTags = vi.fn();

vi.mock('../moderation/taxonomyActions', () => ({
  fetchApprovedTaxonomyTags: (...args: unknown[]) => mockFetchApprovedTaxonomyTags(...args),
}));

function TagsHarness({ initialTags = [] }: { initialTags?: string[] }) {
  const methods = useForm({
    defaultValues: {
      tags: initialTags,
    },
  });
  const currentTags = useWatch({ control: methods.control, name: 'tags' });
  return (
    <FormProvider {...methods}>
      <TagsSection />
      <output data-testid="selected-tags-json">{JSON.stringify(currentTags)}</output>
    </FormProvider>
  );
}

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('TagsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchApprovedTaxonomyTags.mockResolvedValue([
      { id: '1', label_fa: 'تراژدی', category: 'genre', edition_count: 15 },
      { id: '2', label_fa: 'ابزورد', category: 'form', edition_count: 9 },
      { id: '3', label_fa: 'خانوادگی', category: 'theme', edition_count: 7 },
    ]);
  });

  it('displays grouped standard tags and allows toggling them', async () => {
    const user = userEvent.setup();
    renderWithQuery(<TagsHarness />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'تراژدی' })).toBeInTheDocument();
    });

    // Switch to 'قالب و سبک اجرایی' category tab
    await user.click(screen.getByRole('tab', { name: 'قالب و سبک اجرایی' }));
    expect(screen.getByRole('button', { name: 'ابزورد' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تراژدی' })).not.toBeInTheDocument();

    // Select 'ابزورد'
    await user.click(screen.getByRole('button', { name: 'ابزورد' }));
    expect(screen.getByTestId('selected-tags-json')).toHaveTextContent('["ابزورد"]');

    // Deselect via remove button
    await user.click(screen.getByRole('button', { name: 'حذف برچسب ابزورد' }));
    expect(screen.getByTestId('selected-tags-json')).toHaveTextContent('[]');
  });

  it('allows adding a custom tag and prevents Arabic/Persian duplicate variants', async () => {
    const user = userEvent.setup();
    renderWithQuery(<TagsHarness initialTags={['تراژدی']} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'تراژدی' })).toBeInTheDocument();
    });

    const input = screen.getByRole('textbox');
    // Type Arabic-ya variant of existing tag -> should not duplicate
    await user.type(input, 'تراژدي{Enter}');
    expect(screen.getByTestId('selected-tags-json')).toHaveTextContent('["تراژدی"]');

    // Type a new custom tag
    await user.type(input, 'تئاتر مستند{Enter}');
    expect(screen.getByTestId('selected-tags-json')).toHaveTextContent('["تراژدی","تئاتر مستند"]');
  });
});
