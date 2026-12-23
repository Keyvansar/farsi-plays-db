import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FirstPrintReviewTab from './FirstPrintReviewTab';
import {
  DEFAULT_SQL_RULES,
  SAMPLE_WORKBENCH_REPORT,
  buildWorkbenchReviewedJson,
  buildWorkbenchSql,
  evaluateSqlEligibility,
  getSqlPreviewSnippet,
  hydrateWorkbenchItems,
  isUnusualIsbn,
} from './firstPrintWorkbenchData';

function renderTab(props: { standalone?: boolean; theme?: 'light' | 'dark' } = { standalone: true, theme: 'light' }) {
  return render(
    <MemoryRouter>
      <FirstPrintReviewTab standalone={props.standalone} theme={props.theme} />
    </MemoryRouter>
  );
}

function renderWithSample() {
  const utils = renderTab({ standalone: true, theme: 'light' });
  fireEvent.click(screen.getByRole('button', { name: /بارگذاری نمونهٔ آزمایشی/ }));
  return utils;
}

describe('FirstPrintReviewTab', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('starts on a safe empty upload state and loads a JSON file via upload input', async () => {
    renderTab({ standalone: true });

    expect(
      screen.getByRole('heading', { name: 'فایل JSON گزارش سال چاپ اول را انتخاب کنید' })
    ).toBeInTheDocument();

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
          gisoom_search_url: 'https://www.gisoom.com/book/?keyword=ایوانف',
          sources: [
            {
              source: 'gisoom',
              url: 'https://www.gisoom.com/book/123/',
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
    const file = {
      name: 'first-print-test.json',
      text: async () => fileContent,
    };
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByRole('heading', { name: 'ایوانف' })).toBeInTheDocument();
    expect(screen.getByText(/۱ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    // Expanded drawer shows Gisoom source and search links
    const firstCard = screen.getByRole('heading', { name: 'ایوانف' }).closest('article')!;
    fireEvent.click(within(firstCard).getByRole('button', { name: /جزئیات و منابع/ }));
    expect(within(firstCard).getByRole('link', { name: 'گیسوم' })).toHaveAttribute(
      'href',
      'https://www.gisoom.com/book/123/'
    );
    expect(within(firstCard).getByRole('link', { name: 'جست‌وجو در گیسوم' })).toBeInTheDocument();

    // Reject first item (stays visible, SQL drops to 0)
    fireEvent.click(within(firstCard).getByRole('button', { name: 'رد شدن' }));
    expect(screen.getByRole('heading', { name: 'ایوانف' })).toBeInTheDocument();
    expect(screen.getByText(/۰ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    // Accept the second item
    const secondCard = screen.getByRole('heading', { name: 'در انتظار گودو' }).closest('article')!;
    fireEvent.click(within(secondCard).getByRole('button', { name: 'پذیرش' }));
    expect(screen.getByText(/۱ مورد وارد SQL می‌شود/)).toBeInTheDocument();
  });

  it('keeps a rejected card visible in-place inside the Accepted tab with an Undo option', () => {
    renderWithSample();

    fireEvent.click(screen.getByRole('button', { name: /فهرست پذیرفتنی‌ها/ }));
    expect(screen.getByRole('heading', { name: 'دست من' })).toBeInTheDocument();

    const firstCard = screen.getByRole('heading', { name: 'دست من' }).closest('article')!;
    fireEvent.click(within(firstCard).getByRole('button', { name: 'رد شدن' }));

    expect(screen.getByRole('heading', { name: 'دست من' })).toBeInTheDocument();
    expect(firstCard).toHaveAttribute('data-decision', 'rejected');
    expect(within(firstCard).getByText('دلیل رد (اختیاری):')).toBeInTheDocument();
    expect(screen.getByText(/۱ مورد تازه جابه‌جا شده/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'واگرد' }));
    expect(firstCard).toHaveAttribute('data-decision', 'accepted');
  });

  it('does not show the change/Undo banner when clicking an already-active decision', () => {
    renderWithSample();

    const acceptedCard = screen.getByRole('heading', { name: 'دست من' }).closest('article')!;
    fireEvent.click(within(acceptedCard).getByRole('button', { name: 'پذیرفته' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    const rejectedCard = screen.getByRole('heading', { name: 'قبیله‌ها' }).closest('article')!;
    fireEvent.click(within(rejectedCard).getByRole('button', { name: 'ردشده' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('preserves medium source confidence when accepting from a source drawer', () => {
    renderWithSample();

    const card = screen.getByRole('heading', { name: 'کلبهٔ عمو تم' }).closest('article')!;
    fireEvent.click(within(card).getByRole('button', { name: 'رد شدن' }));
    fireEvent.click(within(card).getByRole('button', { name: /جزئیات و منابع/ }));
    fireEvent.click(within(card).getByRole('button', { name: 'پذیرش با ۱۳۸۵' }));

    fireEvent.change(screen.getByLabelText('حداقل سطح اطمینان'), {
      target: { value: 'high' },
    });
    expect(within(card).getByText(/بیرون از SQL: سطح اطمینان کمتر از حد مجاز است/)).toBeInTheDocument();
  });

  it('filters live SQL via presets, target scope, and renders direct play link', () => {
    renderWithSample();

    expect(screen.getByText(/۷ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    const firstCard = screen.getByRole('heading', { name: 'دست من' }).closest('article')!;
    fireEvent.click(within(firstCard).getByRole('button', { name: /جزئیات و منابع/ }));
    const playLink = within(firstCard).getByRole('link', { name: 'مشاهدهٔ صفحهٔ نمایشنامه در بانک' });
    expect(playLink).toHaveAttribute('href', '/play/1681ed61-917c-4d30-ab03-1f164c627a6b');

    fireEvent.click(screen.getByRole('button', { name: /فقط سال‌های خالی/ }));
    expect(screen.getByText(/۲ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /حالت امن/ }));
    expect(screen.getByText(/۲ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('دامنهٔ جداول خروجی'), {
      target: { value: 'editions_only' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'SQL کامل' }));
    const dialog = screen.getByRole('dialog');
    const sqlText = within(dialog).getByText(/ROLLBACK;/).textContent || '';
    expect(sqlText).toContain('UPDATE public.farsi_editions');
    expect(sqlText).not.toContain('UPDATE public.books');
  });

  it('marks exported SQL items as done, excludes them from the next SQL, protects them from bulk reject, and supports Undo', () => {
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      renderWithSample();

      // Switch to fill-only so only 2 items are eligible for SQL batch 1
      fireEvent.click(screen.getByRole('button', { name: /فقط سال‌های خالی/ }));
      expect(screen.getByText(/۲ مورد وارد SQL می‌شود/)).toBeInTheDocument();

      // Download SQL -> triggers inline confirmation prompt
      fireEvent.click(screen.getByRole('button', { name: 'دانلود فایل SQL نهایی' }));
      const promptBanner = screen.getByRole('region', {
        name: 'تأیید انتقال موارد خروجی‌گرفته‌شده به انجام‌شده',
      });
      expect(promptBanner).toBeInTheDocument();

      // Confirm moving those 2 items to Done
      fireEvent.click(within(promptBanner).getByRole('button', { name: 'انتقال به انجام‌شده' }));

      // Those 2 items are now done (خروجی ۱) and excluded from SQL
      expect(screen.getByText(/۰ مورد وارد SQL می‌شود/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /انجام‌شده/ })).toHaveTextContent('۲');
      expect(screen.getByRole('button', { name: 'دانلود فایل SQL نهایی' })).toBeDisabled();

      // Switch back to all presets -> only 5 remaining accepted items enter SQL (not 7!)
      fireEvent.click(screen.getByRole('button', { name: /همهٔ پذیرفتنی‌ها/ }));
      expect(screen.getByText(/۵ مورد وارد SQL می‌شود/)).toBeInTheDocument();

      // Bulk reject from All tab must SKIP the 2 done items
      fireEvent.click(screen.getByRole('button', { name: 'رد فیلترشده‌ها' }));
      const doneCard = screen.getByRole('heading', { name: 'پزشک نازنین' }).closest('article')!;
      expect(doneCard).toHaveAttribute('data-decision', 'done');
      expect(within(doneCard).getByText('خروجی ۱')).toBeInTheDocument();

      // Split view shows collapsible Done section
      fireEvent.click(screen.getByRole('button', { name: /دو ستون پذیرفتنی \/ نپذیرفتنی/ }));
      expect(screen.getByText('انجام‌شده (۲)')).toBeInTheDocument();

      // Undo restores bulk reject first, then Undo restores the 2 done items back to accepted!
      fireEvent.click(screen.getByRole('button', { name: /واگرد/ }));
      fireEvent.click(screen.getByRole('button', { name: /واگرد/ }));
      const restoredCard = screen.getByRole('heading', { name: 'پزشک نازنین' }).closest('article')!;
      expect(restoredCard).toHaveAttribute('data-decision', 'accepted');
      expect(screen.getByText(/۷ مورد وارد SQL می‌شود/)).toBeInTheDocument();
    } finally {
      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      anchorClickSpy.mockRestore();
    }
  });

  it('preserves done state when re-importing a reviewed JSON file', async () => {
    renderTab({ standalone: true });

    const reviewedJson = buildWorkbenchReviewedJson(
      SAMPLE_WORKBENCH_REPORT,
      hydrateWorkbenchItems(SAMPLE_WORKBENCH_REPORT.items).map((item, idx) =>
        idx === 0
          ? {
              ...item,
              decision: 'done',
              approved: false,
              exportedAt: '2026-12-19T12:00:00.000Z',
              exportedBatchLabel: 'خروجی ۱',
            }
          : item
      ),
      DEFAULT_SQL_RULES
    );

    const parsed = JSON.parse(reviewedJson);
    expect(parsed.done_count).toBe(1);

    const input = screen.getByLabelText('انتخاب فایل JSON گزارش سال چاپ اول');
    fireEvent.change(input, {
      target: {
        files: [{ name: 'reviewed.json', text: async () => reviewedJson }],
      },
    });

    expect(await screen.findByRole('heading', { name: 'دست من' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'دست من' }).closest('article')!;
    expect(card).toHaveAttribute('data-decision', 'done');
    expect(within(card).getByText('خروجی ۱')).toBeInTheDocument();
    expect(screen.getByText(/۶ مورد وارد SQL می‌شود/)).toBeInTheDocument();
  });

  it('renders pending items alongside accepted and rejected columns in split view', () => {
    renderWithSample();

    fireEvent.click(screen.getByRole('button', { name: /دو ستون پذیرفتنی \/ نپذیرفتنی/ }));
    const pendingSection = screen.getByLabelText('بخش نیازمند تصمیم');
    expect(pendingSection).toBeInTheDocument();
    expect(within(pendingSection).getByRole('heading', { name: 'ادیپ شهریار' })).toBeInTheDocument();
    expect(screen.getByLabelText('ستون پذیرفتنی‌ها')).toBeInTheDocument();
    expect(screen.getByLabelText('ستون نپذیرفتنی‌ها')).toBeInTheDocument();

    const card = screen.getByRole('heading', { name: 'دست من' }).closest('article')!;
    fireEvent.click(within(card).getByRole('button', { name: 'رد شدن' }));
    expect(screen.getByRole('status')).toHaveTextContent('به ستون جدید منتقل شد');
  });

  it('disables SQL export actions when 0 updates match and supports clearing empty search filters', () => {
    renderWithSample();

    fireEvent.click(screen.getByRole('button', { name: 'رد فیلترشده‌ها' }));
    expect(screen.getByRole('button', { name: 'کپی SQL' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'دانلود فایل SQL نهایی' })).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText(/جست‌وجو در عنوان/), {
      target: { value: 'عبارت-ناموجود-تستی' },
    });
    expect(screen.getByText(/رکوردی در این فهرست با فیلترهای فعلی یافت نشد/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'پاک کردن فیلترها' }));
    expect(screen.getByRole('heading', { name: 'دست من' })).toBeInTheDocument();
  });

  it('supports reviewing in smaller 10/20-item batches with jump-to-batch and batch-scoped reject', async () => {
    renderTab({ standalone: true });

    const syntheticItems = Array.from({ length: 25 }, (_, i) => ({
      edition_id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      title_fa: `نمایشنامه آزمایشی ${i + 1}`,
      status: 'fill_missing',
      approved: true,
      proposed_year_solar: 1390,
      current_year_solar: null,
      confidence: 'title_author_publisher',
      sources: [],
      errors: [],
    }));
    const file = {
      name: 'batch-test.json',
      text: async () => JSON.stringify({ items: syntheticItems }),
    };

    const fileInput = screen.getByLabelText('انتخاب فایل JSON گزارش سال چاپ اول');
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByRole('heading', { name: 'نمایشنامه آزمایشی 1' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'نمایشنامه آزمایشی 21' })).not.toBeInTheDocument();

    const sizeGroup = screen.getByRole('group', { name: 'انتخاب اندازهٔ دسته برای بازبینی' });
    fireEvent.click(within(sizeGroup).getByRole('button', { name: '۱۰' }));
    expect(screen.getByRole('heading', { name: 'نمایشنامه آزمایشی 10' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'نمایشنامه آزمایشی 11' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'رد این دسته (۱۰)' }));
    expect(screen.getByText(/۱۵ مورد وارد SQL می‌شود/)).toBeInTheDocument();

    const jumpInput = screen.getByLabelText('شمارهٔ دسته در ناوبری دسته‌های بالایی');
    fireEvent.change(jumpInput, { target: { value: '۳' } });
    fireEvent.blur(jumpInput);
    expect(screen.getByRole('heading', { name: 'نمایشنامه آزمایشی 21' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'نمایشنامه آزمایشی 1' })).not.toBeInTheDocument();

    const topNav = screen.getByRole('navigation', { name: 'ناوبری دسته‌های بالایی' });
    fireEvent.click(within(topNav).getByRole('button', { name: 'قبلی' }));
    expect(screen.getByRole('heading', { name: 'نمایشنامه آزمایشی 11' })).toBeInTheDocument();
  });
});

describe('firstPrintWorkbenchData regression helpers', () => {
  it('normalizes Persian digits in ISBN validation', () => {
    expect(isUnusualIsbn('۹۷۸-۹۶۴-۷۱۰۹-۶۷-۳')).toBe(false);
    expect(isUnusualIsbn('۹۸۷-۹۶۴-۷۱۰۹-۶۷-۳')).toBe(true);
    expect(isUnusualIsbn('978-600-5193-01-05')).toBe(true);
  });

  it('enforces includeLaterOrManual on manual fills, two-way maxYearJump, and done exclusion', () => {
    const [manualFill] = hydrateWorkbenchItems([
      {
        edition_id: '11111111-1111-4111-8111-111111111111',
        title_fa: 'تست دستی',
        status: 'fill_missing',
        approved: true,
        proposed_year_solar: 1390,
        current_year_solar: null,
        confidence: 'manual',
      },
    ]);
    expect(
      evaluateSqlEligibility(manualFill, { ...DEFAULT_SQL_RULES, includeLaterOrManual: false }).included
    ).toBe(false);

    const [laterJump] = hydrateWorkbenchItems([
      {
        edition_id: '22222222-2222-4222-8222-222222222222',
        title_fa: 'تست پرش دیرتر',
        status: 'needs_review',
        approved: true,
        proposed_year_solar: 1405,
        current_year_solar: 1370,
        confidence: 'title_author_publisher',
      },
    ]);
    laterJump.decision = 'accepted';
    expect(
      evaluateSqlEligibility(laterJump, { ...DEFAULT_SQL_RULES, maxYearJump: 20 }).included
    ).toBe(false);

    const [doneItem] = hydrateWorkbenchItems([
      {
        edition_id: '33333333-3333-4333-8333-333333333333',
        title_fa: 'تست انجام‌شده',
        status: 'fill_missing',
        approved: true,
        proposed_year_solar: 1390,
        current_year_solar: null,
        decision: 'done',
        exportedAt: '2026-12-19T10:00:00.000Z',
        exportedBatchLabel: 'خروجی ۱',
      },
    ]);
    expect(doneItem.decision).toBe('done');
    expect(evaluateSqlEligibility(doneItem, DEFAULT_SQL_RULES).included).toBe(false);
  });

  it('detects shared book year conflicts, tracks exportedEditionIds, and recalculates exported JSON summary', () => {
    const sharedBookId = '33333333-3333-4333-8333-333333333333';
    const items = hydrateWorkbenchItems([
      {
        edition_id: '44444444-4444-4444-8444-444444444444',
        book_id: sharedBookId,
        title_fa: 'نمایشنامه اول',
        status: 'fill_missing',
        approved: true,
        proposed_year_solar: 1395,
        current_year_solar: null,
        confidence: 'title_author_publisher',
      },
      {
        edition_id: '55555555-5555-4555-8555-555555555555',
        book_id: sharedBookId,
        title_fa: 'نمایشنامه دوم',
        status: 'fill_missing',
        approved: true,
        proposed_year_solar: 1398,
        current_year_solar: null,
        confidence: 'title_author_publisher',
      },
    ]);

    const result = buildWorkbenchSql(items, DEFAULT_SQL_RULES);
    expect(result.editionsUpdated).toBe(2);
    expect(result.booksUpdated).toBe(1);
    expect(result.bookConflicts).toHaveLength(1);
    expect(result.exportedEditionIds).toEqual([
      '44444444-4444-4444-8444-444444444444',
      '55555555-5555-4555-8555-555555555555',
    ]);
    expect(result.sql).toContain('WARNING: Book conflict');

    const snippet = getSqlPreviewSnippet(result.sql, 2);
    expect(snippet).toContain('BEGIN;');
    expect(snippet).toContain('UPDATE public.farsi_editions');
    expect(snippet).toContain('COMMIT;');

    const exported = JSON.parse(
      buildWorkbenchReviewedJson(
        SAMPLE_WORKBENCH_REPORT,
        hydrateWorkbenchItems(SAMPLE_WORKBENCH_REPORT.items),
        DEFAULT_SQL_RULES
      )
    );
    expect(exported.pending_count).toBe(1);
    expect(exported.done_count).toBe(0);
    expect(exported.processed_count).toBe(10);
    expect(exported.summary.fill_missing).toBe(2);
  });
});
