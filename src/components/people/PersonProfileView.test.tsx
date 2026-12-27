import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PersonProfileView from './PersonProfileView';

const mockRpc = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: vi.fn(),
  },
}));

const MOCK_WRITTEN_EDITION = {
  edition_id: 'ed-written-1',
  work_id: 'w-written-1',
  title_fa: 'افسانهٔ ببر',
  publisher: 'نشر چشمه',
  publication_status: 'published',
  publication_year_solar: 1396,
  publication_year_gregorian: 2017,
  original_year: 1395,
  original_year_calendar: 'solar',
  page_count: 84,
  isbn: null,
  synopsis: null,
  cast_men: 2,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 4,
  is_in_collection: false,
  collection_title: null,
  translator_fa: [],
  translator_latin: [],
  is_verified: true,
  flag_count: 0,
  work_playwright_fa: ['کیوان سررشته'],
  work_playwright_latin: ['Keyvan Sarreshteh'],
  work_original_title: null,
  work_source_language: 'fa',
  edition_tags: [],
  external_references: [],
  total_count: 1,
};

const MOCK_TRANSLATED_EDITION = {
  edition_id: 'ed-translated-1',
  work_id: 'w-translated-1',
  title_fa: 'خانهٔ عروسک (ترجمه)',
  publisher: 'نشر نیلا',
  publication_status: 'published',
  publication_year_solar: 1399,
  publication_year_gregorian: 2020,
  original_year: 1879,
  original_year_calendar: 'gregorian',
  page_count: 120,
  isbn: null,
  synopsis: null,
  cast_men: 3,
  cast_women: 3,
  cast_nonspecific: 0,
  cast_total: 6,
  is_in_collection: false,
  collection_title: null,
  translator_fa: ['کیوان سررشته'],
  translator_latin: ['Keyvan Sarreshteh'],
  is_verified: true,
  flag_count: 0,
  work_playwright_fa: ['هنریک ایبسن'],
  work_playwright_latin: ['Henrik Ibsen'],
  work_original_title: 'Et dukkehjem',
  work_source_language: 'no',
  edition_tags: [],
  external_references: [],
  total_count: 1,
};

const MOCK_UNIFIED_PROFILE = {
  success: true,
  person_name: 'کیوان سررشته',
  person_name_norm: 'کیوان سررشته',
  roles: ['playwright', 'translator', 'director'],
  counts: {
    playwright_works: 1,
    playwright_editions: 1,
    translator_works: 1,
    translator_editions: 1,
    director_productions: 1,
  },
  latin_names: ['Keyvan Sarreshteh'],
  bio_profile: {
    id: 'bio-1',
    person_name: 'کیوان سررشته',
    person_name_norm: 'کیوان سررشته',
    role: 'unified',
    bio: 'نمایشنامه‌نویس، مترجم و کارگردان تئاتر.',
    birth_year: '۱۳۶۲',
    death_year: null,
    nationality: 'ایران',
    latin_name: 'Keyvan Sarreshteh',
    wikipedia_url: null,
    website_url: null,
  },
  directed_productions: [
    {
      id: 'prod-1',
      edition_id: 'ed-staged-1',
      work_id: 'w-staged-1',
      title_fa: 'چشم‌های بسته از خواب',
      original_title: null,
      playwright_fa: ['کیوان سررشته'],
      translator_fa: [],
      publication_status: 'staged_unpublished',
      director_fa: ['کیوان سررشته'],
      cast_fa: ['بازیگر نمونه'],
      crew: [],
      venue: 'تالار مولوی',
      city: 'تهران',
      year_solar: 1401,
      year_gregorian: 2022,
      theater_group: 'گروه تئاتر نمونه',
      festival: 'جشنواره تئاتر فجر',
      source_url: null,
      notes: null,
      is_premiere: true,
      is_verified: true,
    },
  ],
  contact_status: {
    is_claimed: true,
    accepts_contact: true,
    contact_guidance: 'لطفاً زمان پیشنهادی اجرا را ذکر کنید.',
    is_self: false,
    claimed_role: 'playwright',
  },
};

function setupMockRpc() {
  mockRpc.mockImplementation((fnName: string, params?: Record<string, unknown>) => {
    if (fnName === 'get_person_unified_profile') {
      return Promise.resolve({ data: MOCK_UNIFIED_PROFILE, error: null });
    }
    if (fnName === 'search_editions_json' || fnName === 'search_editions') {
      const filters =
        fnName === 'search_editions_json'
          ? (params?.p_filters as Record<string, unknown> | undefined)
          : params;
      const playwrights = Array.isArray(filters?.playwrights) ? filters.playwrights : [];
      const translators = Array.isArray(filters?.translators) ? filters.translators : [];
      if (playwrights.length > 0) {
        return Promise.resolve({ data: [MOCK_WRITTEN_EDITION], error: null });
      }
      if (translators.length > 0) {
        return Promise.resolve({ data: [MOCK_TRANSLATED_EDITION], error: null });
      }
      return Promise.resolve({ data: [], error: null });
    }
    return Promise.resolve({ data: null, error: null });
  });
}

function renderProfile(
  initialPath: string,
  initialRole: 'all' | 'playwright' | 'translator' | 'director',
  options?: { user?: { id: string; email?: string } | null; canModerate?: boolean }
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const testUser = (options?.user ?? null) as never;
  const testCanModerate = options?.canModerate ?? false;
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path="/person/:name"
            element={
              <PersonProfileView
                initialRole={initialRole}
                user={testUser}
                canModerate={testCanModerate}
              />
            }
          />
          <Route
            path="/translator/:name"
            element={
              <PersonProfileView
                initialRole={initialRole}
                user={testUser}
                canModerate={testCanModerate}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PersonProfileView unified multi-role profile', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    setupMockRpc();
  });

  it('unifies playwright, translator, and director roles, bio, and verified badge on /person/:name and switches role tabs cleanly', async () => {
    renderProfile(`/person/${encodeURIComponent('کیوان سررشته')}`, 'all');

    expect(await screen.findByRole('heading', { level: 1, name: 'کیوان سررشته' })).toBeInTheDocument();
    expect(await screen.findByText('نمایشنامه‌نویس · مترجم · کارگردان')).toBeInTheDocument();
    expect(screen.getByText('عضو تأییدشده در سامانه')).toBeInTheDocument();
    expect(screen.getByText('نمایشنامه‌نویس، مترجم و کارگردان تئاتر.')).toBeInTheDocument();

    // Quick submit link includes prefilled person params
    const submitLink = screen.getByRole('link', { name: /ثبت اثر جدید/ });
    expect(submitLink).toHaveAttribute('href', expect.stringContaining('/submit?person='));

    // All three roles' works appear together on the default unified view
    expect(await screen.findByText('افسانهٔ ببر')).toBeInTheDocument();
    expect(screen.getByText('خانهٔ عروسک (ترجمه)')).toBeInTheDocument();
    expect(screen.getByText('چشم‌های بسته از خواب')).toBeInTheDocument();
    expect(screen.getByText(/تالار مولوی، تهران/)).toBeInTheDocument();

    // Switch to translator tab -> shows translated work only
    const translatorTab = screen.getByRole('tab', { name: /مترجم/ });
    fireEvent.click(translatorTab);
    expect(translatorTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('خانهٔ عروسک (ترجمه)')).toBeInTheDocument();
    expect(screen.queryByText('افسانهٔ ببر')).not.toBeInTheDocument();
    expect(screen.queryByText('چشم‌های بسته از خواب')).not.toBeInTheDocument();

    // Switch to director tab -> shows directed production only
    const directorTab = screen.getByRole('tab', { name: /کارگردان/ });
    fireEvent.click(directorTab);
    expect(directorTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('چشم‌های بسته از خواب')).toBeInTheDocument();
    expect(screen.queryByText('خانهٔ عروسک (ترجمه)')).not.toBeInTheDocument();
  });

  it('preserves backward compatibility on /translator/:name while exposing all unified role tabs', async () => {
    renderProfile(`/translator/${encodeURIComponent('کیوان سررشته')}`, 'translator');

    expect(await screen.findByRole('heading', { level: 1, name: 'کیوان سررشته' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /مترجم/ })).toHaveAttribute('aria-selected', 'true');
    });

    // Translated play is focused, while playwright and director tabs are immediately available
    expect(screen.getByText('خانهٔ عروسک (ترجمه)')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /نمایشنامه‌نویس/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /کارگردان/ })).toBeInTheDocument();
  });

  it('shows alias resolution notice, aliases, awards, and verified owner self-edit button', async () => {
    mockRpc.mockImplementation((fnName: string, params?: Record<string, unknown>) => {
      if (fnName === 'get_person_unified_profile') {
        return Promise.resolve({
          data: {
            ...MOCK_UNIFIED_PROFILE,
            canonical_person_name: 'کیوان سررشته',
            resolved_from_alias: 'ک. سررشته',
            can_self_edit: true,
            bio_profile: {
              ...MOCK_UNIFIED_PROFILE.bio_profile,
              aliases: ['ک. سررشته'],
              awards: 'برگزیدهٔ نمایشنامه‌نویسی جشنواره فجر',
              social_links: [{ label: 'ایران‌تئاتر', url: 'https://theater.ir' }],
            },
            contact_status: {
              ...MOCK_UNIFIED_PROFILE.contact_status,
              is_self: true,
            },
          },
          error: null,
        });
      }
      if (fnName === 'search_editions_json' || fnName === 'search_editions') {
        const filters =
          fnName === 'search_editions_json'
            ? (params?.p_filters as Record<string, unknown> | undefined)
            : params;
        const playwrights = Array.isArray(filters?.playwrights) ? filters.playwrights : [];
        if (playwrights.length > 0) return Promise.resolve({ data: [MOCK_WRITTEN_EDITION], error: null });
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderProfile(`/person/${encodeURIComponent('ک. سررشته')}`, 'all', {
      user: { id: 'owner-1', email: 'owner@example.com' },
      canModerate: false,
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'کیوان سررشته' })).toBeInTheDocument();
    expect(screen.getByText(/ارجاع‌شده از نام جایگزین/)).toBeInTheDocument();
    expect(screen.getByText(/نام‌های دیگر:/)).toBeInTheDocument();
    expect(screen.getByText(/برگزیدهٔ نمایشنامه‌نویسی جشنواره فجر/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ویرایش صفحهٔ من/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تغییر نام \/ ادغام/ })).not.toBeInTheDocument();
  });

  it('shows moderator link/merge curation tools for moderators and suggestion CTA for signed-in non-owners', async () => {
    const { unmount } = renderProfile(`/person/${encodeURIComponent('کیوان سررشته')}`, 'all', {
      user: { id: 'mod-1', email: 'mod@example.com' },
      canModerate: true,
    });

    expect(await screen.findByRole('button', { name: /ویرایش مشخصات/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /الحاق اثر موجود/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /تغییر نام \/ ادغام پدیدآورنده/ })).toBeInTheDocument();
    unmount();

    renderProfile(`/person/${encodeURIComponent('کیوان سررشته')}`, 'all', {
      user: { id: 'member-1', email: 'member@example.com' },
      canModerate: false,
    });
    expect(await screen.findByRole('button', { name: /پیشنهاد تکمیل مشخصات/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /الحاق اثر موجود/ })).not.toBeInTheDocument();
  });
});
