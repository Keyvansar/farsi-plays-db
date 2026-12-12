import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FormErrorSummary from './FormErrorSummary';
import { extractFormErrorItems } from '../../utils/formErrorUtils';

describe('FormErrorSummary', () => {
  it('renders nothing when items is empty', () => {
    const { container } = render(<FormErrorSummary items={[]} focusTrigger={0} />);
    expect(container.firstChild).toBeNull();
  });

  it('uses tabIndex={-1} without role="alert" and programmatically focuses when focusTrigger increments', () => {
    const { rerender } = render(
      <FormErrorSummary
        items={[{ fieldId: 'title_fa', message: 'عنوان فارسی الزامی است' }]}
        focusTrigger={0}
      />
    );

    const heading = screen.getByText('لطفاً خطاهای زیر را بررسی و اصلاح کنید:');
    const summaryContainer = heading.closest('[tabindex="-1"]');
    expect(summaryContainer).not.toBeNull();
    expect(summaryContainer).not.toHaveAttribute('role', 'alert');
    expect(document.activeElement).not.toBe(summaryContainer);

    rerender(
      <FormErrorSummary
        items={[{ fieldId: 'title_fa', message: 'عنوان فارسی الزامی است' }]}
        focusTrigger={1}
      />
    );
    expect(document.activeElement).toBe(summaryContainer);
  });

  it('focuses the target field when clicking an error summary link', async () => {
    const user = userEvent.setup();
    const onBeforeFocusField = vi.fn();

    render(
      <div>
        <FormErrorSummary
          items={[{ fieldId: 'title_fa', message: 'عنوان فارسی الزامی است' }]}
          focusTrigger={1}
          onBeforeFocusField={onBeforeFocusField}
        />
        <input id="title_fa" type="text" aria-label="عنوان فارسی" />
      </div>
    );

    await user.click(screen.getByRole('link', { name: 'عنوان فارسی الزامی است' }));
    expect(onBeforeFocusField).toHaveBeenCalledWith('title_fa');
    expect(document.activeElement).toBe(screen.getByLabelText('عنوان فارسی'));
  });
});

describe('extractFormErrorItems', () => {
  it('extracts flat and nested array errors with custom ID mappings', () => {
    const items = extractFormErrorItems(
      {
        title_fa: { type: 'too_small', message: 'عنوان فارسی الزامی است' },
        synopsis: { type: 'too_big', message: 'خلاصه بسیار طولانی است' },
        external_references: [
          { url: { type: 'custom', message: 'لینک نامعتبر است' } },
        ] as never,
      },
      { synopsis: 'submit-synopsis' }
    );

    expect(items).toEqual([
      { fieldId: 'title_fa', message: 'عنوان فارسی الزامی است' },
      { fieldId: 'submit-synopsis', message: 'خلاصه بسیار طولانی است' },
      { fieldId: 'external_references', message: 'لینک نامعتبر است' },
    ]);
  });
});
