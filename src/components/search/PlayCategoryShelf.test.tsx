import React, { useState } from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlayCategoryShelf from './PlayCategoryShelf';

function ShelfHarness({ initialStatus = 'all' }: { initialStatus?: string }) {
  const [status, setStatus] = useState(initialStatus);
  return <PlayCategoryShelf status={status} onChangeStatus={setStatus} />;
}

describe('PlayCategoryShelf', () => {
  it('opens unpublished subcategories on first click, closes on second click, and reopens on third click', async () => {
    render(<ShelfHarness />);

    const unpublishedBtn = screen.getByRole('button', { name: 'منتشرنشده' });
    expect(unpublishedBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('play-category-unpublished-subcategories')).not.toBeInTheDocument();

    // Open
    await userEvent.click(unpublishedBtn);
    expect(unpublishedBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('play-category-unpublished-subcategories')).toBeInTheDocument();

    // Close
    await userEvent.click(unpublishedBtn);
    expect(unpublishedBtn).toHaveAttribute('aria-expanded', 'false');
    expect(unpublishedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('play-category-unpublished-subcategories')).not.toBeInTheDocument();

    // Reopen
    await userEvent.click(unpublishedBtn);
    expect(unpublishedBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('play-category-unpublished-subcategories')).toBeInTheDocument();
  });

  it('shows the active subcategory in the button label when collapsed and closes on Escape', async () => {
    render(<ShelfHarness initialStatus="unproduced" />);

    expect(screen.getByTestId('play-category-unpublished-subcategories')).toBeInTheDocument();

    const unpublishedBtn = screen.getByRole('button', { name: 'منتشرنشده' });
    unpublishedBtn.focus();
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByTestId('play-category-unpublished-subcategories')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'منتشرنشده · اجرانشده' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
