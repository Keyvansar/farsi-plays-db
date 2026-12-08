import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import ExternalLinksSection from './ExternalLinksSection';

const toastErrorMock = vi.fn();
vi.mock('sonner', () => ({
  toast: {
    error: (...args: unknown[]) => toastErrorMock(...args),
    success: vi.fn(),
    info: vi.fn(),
  },
}));

function Wrapper() {
  const methods = useForm({
    defaultValues: {
      external_references: [],
    },
  });
  return (
    <FormProvider {...methods}>
      <ExternalLinksSection />
    </FormProvider>
  );
}

describe('ExternalLinksSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('adds a titled external link using a quick preset and allows removing it', async () => {
    const user = userEvent.setup();
    render(<Wrapper />);

    await user.click(screen.getByRole('button', { name: 'لینک فروش طاقچه' }));
    await user.type(screen.getByLabelText('نشانی اینترنتی لینک'), 'https://taaghche.com/book/12345');
    await user.click(screen.getByRole('button', { name: 'افزودن لینک' }));

    expect(screen.getByText('https://taaghche.com/book/12345')).toBeInTheDocument();
    expect(screen.getByLabelText('حذف لینک لینک فروش طاقچه')).toBeInTheDocument();

    await user.click(screen.getByLabelText('حذف لینک لینک فروش طاقچه'));
    expect(screen.queryByText('https://taaghche.com/book/12345')).not.toBeInTheDocument();
  });

  it('rejects non-http URLs and displays an error toast', async () => {
    const user = userEvent.setup();
    render(<Wrapper />);

    await user.type(screen.getByLabelText('نشانی اینترنتی لینک'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'افزودن لینک' }));

    expect(toastErrorMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('javascript:alert(1)')).not.toBeInTheDocument();
  });
});
