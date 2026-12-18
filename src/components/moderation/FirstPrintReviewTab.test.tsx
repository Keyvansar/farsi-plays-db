import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FirstPrintReviewTab from './FirstPrintReviewTab';

describe('FirstPrintReviewTab', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loads a JSON report file and lets the user reject and accept changes', async () => {
    render(<FirstPrintReviewTab standalone />);

    const fileContent = JSON.stringify({
      source: 'ketab',
      total_candidates: 2,
      processed_count: 2,
      approved_count: 1,
      items: [
        {
          edition_id: '11111111-1111-1111-1111-111111111111',
          book_id: '22222222-2222-2222-2222-222222222222',
          title_fa: 'ایوانف',
          publisher: 'نشر قطره',
          playwright_fa: ['آنتون چخوف'],
          status: 'earlier_first_print',
          approved: true,
          current_year_solar: 1405,
          proposed_year_solar: 1382,
          confidence: 'title_author_publisher',
          sources: [
            {
              source: 'ketab',
              url: 'https://ketab.ir/book/test',
              title: 'ایوانف',
              publisher: 'نشر قطره',
              first_print_year: 1382,
              print_number: 1,
            },
          ],
        },
        {
          edition_id: '33333333-3333-3333-3333-333333333333',
          book_id: null,
          title_fa: 'در انتظار گودو',
          publisher: 'نشر بیدگل',
          playwright_fa: ['ساموئل بکت'],
          status: 'needs_review',
          approved: false,
          current_year_solar: 1387,
          proposed_year_solar: 1388,
          confidence: 'title_author_publisher',
          sources: [],
        },
      ],
    });

    const input = screen.getByLabelText('انتخاب فایل JSON گزارش سال چاپ اول');
    const file = new File([fileContent], 'first-print-test.json', { type: 'application/json' });
    await userEvent.upload(input, file);

    expect(await screen.findByText('ایوانف')).toBeInTheDocument();
    expect(screen.getByText('آمادهٔ خروجی: ۱ نسخه نمایشنامه و ۱ کتاب')).toBeInTheDocument();

    // Reject first item
    await userEvent.click(screen.getByRole('button', { name: 'رد' }));
    expect(screen.getByText('آمادهٔ خروجی: ۰ نسخه نمایشنامه و ۰ کتاب')).toBeInTheDocument();

    // Accept the second item
    const acceptButtons = screen.getAllByRole('button', { name: 'پذیرش' });
    await userEvent.click(acceptButtons[1]);
    expect(screen.getByText('آمادهٔ خروجی: ۱ نسخه نمایشنامه و ۰ کتاب')).toBeInTheDocument();
  });
});
