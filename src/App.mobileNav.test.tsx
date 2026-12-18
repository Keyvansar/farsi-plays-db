import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';

vi.mock('./lib/supabase', () => ({
  supabase: null,
  initializationError: null,
}));

vi.mock('./components/search/SearchView', () => ({
  default: () => <div data-testid="mock-search-view">صفحه جست‌وجو</div>,
}));

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

describe('App mobile navigation drawer', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/works');
  });

  it('toggles data-open, aria-expanded, aria-hidden, and backdrop cleanly on open and close', async () => {
    renderApp();
    await screen.findByTestId('mock-search-view');

    const toggleButton = screen.getByRole('button', { name: 'باز کردن منو' });
    const drawer = document.getElementById('mobile-nav-drawer');
    const backdrop = screen.getByTestId('mobile-nav-backdrop');

    expect(drawer).not.toBeNull();
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(toggleButton).toHaveAttribute('aria-controls', 'mobile-nav-drawer');
    expect(drawer).toHaveAttribute('data-open', 'false');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveAttribute('data-open', 'false');

    // Open mobile navigation drawer
    fireEvent.click(toggleButton);

    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(toggleButton).toHaveAccessibleName('بستن منو');
    expect(drawer).toHaveAttribute('data-open', 'true');
    expect(drawer).toHaveAttribute('aria-hidden', 'false');
    expect(backdrop).toHaveAttribute('data-open', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    // Close by clicking backdrop scrim
    fireEvent.click(backdrop);

    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(drawer).toHaveAttribute('data-open', 'false');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(backdrop).toHaveAttribute('data-open', 'false');
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on Escape and restores focus to the mobile menu button', async () => {
    renderApp();
    await screen.findByTestId('mock-search-view');

    const toggleButton = screen.getByRole('button', { name: 'باز کردن منو' });
    const drawer = document.getElementById('mobile-nav-drawer');

    fireEvent.click(toggleButton);
    expect(drawer).toHaveAttribute('data-open', 'true');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(drawer).toHaveAttribute('data-open', 'false');
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggleButton);
  });

  it('orders Search and Theme toggle before Login/Profile and opens Quick Search modal', async () => {
    renderApp();
    await screen.findByTestId('mock-search-view');

    const searchBtn = screen.getByRole('button', { name: 'جست‌وجوی سریع' });
    const themeBtn = screen.getByRole('button', { name: /تغییر به حالت/ });
    const loginLink = screen.getAllByRole('link', { name: 'ورود / ثبت‌نام' })[0];

    expect(
      Boolean(searchBtn.compareDocumentPosition(themeBtn) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);
    expect(
      Boolean(themeBtn.compareDocumentPosition(loginLink) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true);

    fireEvent.click(searchBtn);
    const quickSearchInput = await screen.findByRole('combobox', {
      name: /جست‌وجوی سریع/,
    });
    expect(quickSearchInput).toBeInTheDocument();
  });

  it('hides the header Quick Search button on the Card Catalog landing page (/)', async () => {
    window.history.replaceState({}, '', '/');
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'بانک اطلاعات نمایشنامه‌های فارسی' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'جست‌وجوی سریع' })).not.toBeInTheDocument();
  });
});
