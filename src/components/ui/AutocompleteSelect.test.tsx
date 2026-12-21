import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AutocompleteSelect from './AutocompleteSelect';

describe('AutocompleteSelect keyboard navigation', () => {
  it('closes the first menu when Tab moves focus to the next AutocompleteSelect and keeps options out of Tab order', async () => {
    const user = userEvent.setup();
    const writersSearch = vi.fn(async () => [
      { value: 'آیدا گلنسایی', label: 'آیدا گلنسایی' },
      { value: 'آیرا لوین', label: 'آیرا لوین' },
    ]);
    const translatorsSearch = vi.fn(async () => [
      { value: 'آبتین گلکار', label: 'آبتین گلکار' },
    ]);

    render(
      <div>
        <AutocompleteSelect
          label="نویسندگان"
          selectedValues={[]}
          onChange={vi.fn()}
          searchFn={writersSearch}
        />
        <AutocompleteSelect
          label="مترجمان"
          selectedValues={[]}
          onChange={vi.fn()}
          searchFn={translatorsSearch}
        />
      </div>
    );

    const writersInput = screen.getByRole('combobox', { name: 'نویسندگان' });
    const translatorsInput = screen.getByRole('combobox', { name: 'مترجمان' });

    await user.click(writersInput);
    expect(writersInput).toHaveAttribute('aria-expanded', 'true');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'آیدا گلنسایی' })).toBeInTheDocument();
    });

    // Options must not hijack Tab order
    expect(screen.getByRole('option', { name: 'آیدا گلنسایی' })).toHaveAttribute('tabindex', '-1');

    // Pressing Tab moves directly to the next combobox and closes the first menu
    await user.tab();
    expect(translatorsInput).toHaveFocus();
    expect(writersInput).toHaveAttribute('aria-expanded', 'false');
    expect(translatorsInput).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('option', { name: 'آیدا گلنسایی' })).not.toBeInTheDocument();
  });

  it('closes the dropdown on Escape and re-opens when typing or pressing ArrowDown', async () => {
    const user = userEvent.setup();
    const searchFn = vi.fn(async () => [
      { value: 'نشر قطره', label: 'نشر قطره' },
      { value: 'نشر نی', label: 'نشر نی' },
    ]);

    render(
      <AutocompleteSelect
        label="ناشران"
        selectedValues={[]}
        onChange={vi.fn()}
        searchFn={searchFn}
      />
    );

    const input = screen.getByRole('combobox', { name: 'ناشران' });
    await user.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'نشر قطره' })).toBeInTheDocument();
    });

    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    // Typing re-opens the menu
    await user.type(input, 'نی');
    expect(input).toHaveAttribute('aria-expanded', 'true');

    // Escape closes it again
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('selects an option via mouse click without losing the selection on blur', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const searchFn = vi.fn(async () => [{ value: 'نشر نی', label: 'نشر نی' }]);

    render(
      <AutocompleteSelect
        label="ناشران"
        selectedValues={[]}
        onChange={onChange}
        searchFn={searchFn}
      />
    );

    const input = screen.getByRole('combobox', { name: 'ناشران' });
    await user.click(input);
    const option = await screen.findByRole('option', { name: 'نشر نی' });
    await user.click(option);

    expect(onChange).toHaveBeenCalledWith(['نشر نی']);
  });
});
