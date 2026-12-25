import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Pagination from './Pagination';

describe('Pagination', () => {
  it('returns null when totalPages <= 1', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('disables next button and clamps navigation when page exceeds totalPages', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={999} totalPages={5} onPageChange={onPageChange} />);

    const nextBtn = screen.getByRole('button', { name: 'بعدی' });
    const prevBtn = screen.getByRole('button', { name: 'قبلی' });
    expect(nextBtn).toBeDisabled();
    expect(prevBtn).not.toBeDisabled();

    await userEvent.click(prevBtn);
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it('disables previous button and clamps navigation when page is below 1', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={0} totalPages={5} onPageChange={onPageChange} />);

    const prevBtn = screen.getByRole('button', { name: 'قبلی' });
    const nextBtn = screen.getByRole('button', { name: 'بعدی' });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    await userEvent.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});
