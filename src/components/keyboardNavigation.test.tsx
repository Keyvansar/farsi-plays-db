import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import AppHeader from './layout/AppHeader';
import HomePage from './home/HomePage';
import ExportMenu from './search/ExportMenu';
import Modal from './ui/Modal';
import ModalOverflowMenu from './ui/ModalOverflowMenu';
import QuickSearchModal from './search/QuickSearchModal';
import type { SearchFilters } from '../types';

const EMPTY_FILTERS: SearchFilters = {
  playwrights: [],
  translators: [],
  publishers: [],
  sourceType: 'all',
  sourceLanguage: '',
  yearMin: '',
  yearMax: '',
  writtenYearMin: '',
  writtenYearMax: '',
  writtenYearCalendar: 'solar',
  pageCountMin: '',
  pageCountMax: '',
  status: '',
  tags: [],
  castMin: '',
  castMax: '',
  castWomenMin: '',
  castWomenMax: '',
  castMenMin: '',
  castMenMax: '',
  castNonspecificMin: '',
  castNonspecificMax: '',
  monologueOnly: false,
  durationMin: '',
  durationMax: '',
  ageGroups: [],
  verifiedOnly: false,
  hasSynopsis: false,
  inCollection: false,
  hasLinks: false,
  multipleEditionsOnly: false,
  hasProductions: false,
  director: '',
  city: '',
  festival: '',
};

vi.mock('../lib/supabase', () => ({
  supabase: null,
  initializationError: null,
}));

function renderWithProviders(ui: React.ReactElement, initialRoute = '/works') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const mockUser = {
  id: 'user-1',
  email: 'reader@example.com',
} as User;

describe('Keyboard navigation across dropdown menus, header items, and modals', () => {
  it('AppHeader profile menu supports Arrow keys, Escape focus restoration, and closes on Tab-out', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <AppHeader
          user={mockUser}
          canModerate={false}
          isAdmin={false}
          displayName="خواننده تست"
          theme="light"
          onToggleTheme={vi.fn()}
          onOpenQuickSearch={vi.fn()}
          onSignOut={vi.fn().mockResolvedValue(undefined)}
        />
        <button type="button">دکمهٔ بعد از هدر</button>
      </>,
      '/works',
    );

    const profileTrigger = screen.getByRole('button', { name: 'منوی حساب کاربری' });
    expect(profileTrigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(profileTrigger).toHaveAttribute('aria-expanded', 'false');

    // ArrowDown opens profile menu and focuses first item
    profileTrigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(profileTrigger).toHaveAttribute('aria-expanded', 'true');
    const menuPanel = document.getElementById('profile-dropdown-menu')!;
    const menuItems = Array.from(menuPanel.querySelectorAll<HTMLElement>('a[href], button'));
    expect(menuItems.length).toBeGreaterThanOrEqual(3);
    expect(document.activeElement).toBe(menuItems[0]);

    // ArrowDown moves to second item, End moves to Sign Out, Home moves back to first
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(menuItems[1]);
    await user.keyboard('{End}');
    expect(document.activeElement).toBe(menuItems[menuItems.length - 1]);
    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(menuItems[0]);

    // Escape closes the profile menu and returns focus to the trigger button
    await user.keyboard('{Escape}');
    expect(profileTrigger).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(profileTrigger);

    // Reopen and Tab past the last menu item -> closes profile menu cleanly
    await user.keyboard('{ArrowDown}');
    expect(profileTrigger).toHaveAttribute('aria-expanded', 'true');
    menuItems[menuItems.length - 1].focus();
    await user.tab();
    expect(profileTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('AppHeader mobile drawer contains Tab cycling and closes cleanly on Escape', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <AppHeader
          user={null}
          canModerate={false}
          isAdmin={false}
          displayName=""
          theme="light"
          onToggleTheme={vi.fn()}
          onOpenQuickSearch={vi.fn()}
          onSignOut={vi.fn().mockResolvedValue(undefined)}
        />
        <button type="button">محتوای زیر پس‌زمینه</button>
      </>,
      '/works',
    );

    const toggleButton = screen.getByRole('button', { name: 'باز کردن منو' });
    const drawer = document.getElementById('mobile-nav-drawer')!;

    await user.click(toggleButton);
    expect(drawer).toHaveAttribute('data-open', 'true');

    const drawerLinks = Array.from(drawer.querySelectorAll<HTMLElement>('a[href], button'));
    expect(drawerLinks.length).toBeGreaterThan(2);

    // Shift+Tab from toggle wraps to the last drawer link instead of escaping behind scrim
    toggleButton.focus();
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(document.activeElement).toBe(drawerLinks[drawerLinks.length - 1]);

    // Tab from the last drawer link wraps back to the toggle button
    await user.keyboard('{Tab}');
    expect(document.activeElement).toBe(toggleButton);

    // Escape closes the drawer and keeps focus on the toggle button
    await user.keyboard('{Escape}');
    expect(drawer).toHaveAttribute('data-open', 'false');
    expect(document.activeElement).toBe(toggleButton);
  });

  it('HomePage search scope dropdown supports Arrow keys, Escape focus return, and Tab-out close', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HomePage />, '/');

    const scopeButton = screen.getByRole('button', { name: /دامنهٔ جست‌وجو/ });
    expect(scopeButton).toHaveAttribute('aria-expanded', 'false');

    scopeButton.focus();
    await user.keyboard('{ArrowDown}');
    expect(scopeButton).toHaveAttribute('aria-expanded', 'true');

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(document.activeElement).toBe(options[0]);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(options[1]);

    // Escape closes scope menu and returns focus to trigger button
    await user.keyboard('{Escape}');
    expect(scopeButton).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(scopeButton);

    // Reopen and Tab past last option -> focus moves into search input and menu closes
    await user.keyboard('{ArrowDown}');
    expect(scopeButton).toHaveAttribute('aria-expanded', 'true');
    const reopenedOptions = screen.getAllByRole('option');
    reopenedOptions[reopenedOptions.length - 1].focus();
    await user.tab();
    expect(scopeButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('ExportMenu supports Arrow navigation, Escape focus return, and closes on Tab-out', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ExportMenu
          viewMode="editions"
          groupByWork={false}
          searchTerm=""
          searchScope="all"
          filters={EMPTY_FILTERS}
          sortBy="newest"
          totalCount={42}
        />
        <button type="button">عنصر بعدی</button>
      </>,
      '/works',
    );

    const exportBtn = screen.getByRole('button', { name: /خروجی/ });
    exportBtn.focus();
    await user.keyboard('{ArrowDown}');
    expect(exportBtn).toHaveAttribute('aria-expanded', 'true');

    const items = screen.getAllByRole('menuitem');
    expect(items).toHaveLength(2);
    expect(document.activeElement).toBe(items[0]);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);

    // Escape closes menu and returns focus to Export trigger
    await user.keyboard('{Escape}');
    expect(exportBtn).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(exportBtn);

    // Reopen and Tab past last item -> menu closes
    await user.keyboard('{ArrowDown}');
    items[1].focus();
    await user.tab();
    expect(exportBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('ModalOverflowMenu inside Modal closes on first Escape without closing the parent Modal', async () => {
    const user = userEvent.setup();
    const onCloseModal = vi.fn();

    renderWithProviders(
      <Modal
        onClose={onCloseModal}
        title="جزئیات نمایشنامه"
        footer={
          <div className="flex items-center gap-2">
            <ModalOverflowMenu
              className=""
              items={[
                { key: 'edit', label: 'ویرایش', icon: <span />, onClick: vi.fn() },
                { key: 'delete', label: 'حذف', icon: <span />, onClick: vi.fn(), tone: 'danger' },
              ]}
            />
            <button type="button">ذخیره</button>
          </div>
        }
      >
        <p>متن نمونه</p>
      </Modal>,
    );

    const overflowBtn = screen.getByRole('button', { name: 'گزینه‌های بیشتر' });
    overflowBtn.focus();

    // Open with ArrowDown
    await user.keyboard('{ArrowDown}');
    expect(overflowBtn).toHaveAttribute('aria-expanded', 'true');
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);

    // First Escape closes ONLY the overflow menu, NOT the outer Modal, and restores focus to trigger
    await user.keyboard('{Escape}');
    expect(overflowBtn).toHaveAttribute('aria-expanded', 'false');
    expect(onCloseModal).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(overflowBtn);

    // Second Escape closes the Modal
    await user.keyboard('{Escape}');
    expect(onCloseModal).toHaveBeenCalledTimes(1);
  });

  it('QuickSearchModal keeps options out of Tab order, updates aria-activedescendant, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderWithProviders(<QuickSearchModal onClose={onClose} />, '/works');

    const input = screen.getByRole('combobox', { name: /جست‌وجوی سریع/ });
    expect(document.activeElement).toBe(input);
    expect(input).toHaveAttribute('aria-activedescendant', 'quick-search-opt-0');

    const options = screen.getAllByRole('option');
    expect(options.length).toBeGreaterThan(1);
    for (const opt of options) {
      expect(opt).toHaveAttribute('tabindex', '-1');
    }

    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', 'quick-search-opt-1');

    await user.keyboard('{End}');
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      `quick-search-opt-${options.length - 1}`,
    );

    await user.keyboard('{Home}');
    expect(input).toHaveAttribute('aria-activedescendant', 'quick-search-opt-0');

    // Tab moves directly to the Esc button (not trapped in listbox options)
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'بستن جست‌وجوی سریع' }));

    // Escape closes QuickSearchModal cleanly
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
