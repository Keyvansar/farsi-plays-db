import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GuideView from './GuideView';
import type { GuideCatalogData } from '../../hooks/useGuideCatalogData';
import type { Edition } from '../../types';

const mockUseGuideCatalogData = vi.fn();

vi.mock('../../hooks/useGuideCatalogData', () => ({
  useGuideCatalogData: () => mockUseGuideCatalogData(),
}));

vi.mock('../../hooks/useGuideNarration', () => ({
  useGuideNarration: () => ({
    audioEnabled: false,
    showCaptions: true,
    speed: 1,
    audioStatus: 'idle',
    currentTime: 0,
    duration: 0,
    progressPercent: 0,
    hasStepAudio: false,
    manifestLoaded: true,
    isAudioMaster: false,
    toggleAudio: vi.fn(),
    toggleCaptions: vi.fn(),
    setSpeed: vi.fn(),
    replayCurrentStep: vi.fn(),
  }),
}));

const sampleEdition: Edition = {
  id: 'ed-1',
  work_id: 'w-1',
  title_fa: 'مرگ یزدگرد',
  is_verified: true,
  publication_status: 'published',
  publication_year_solar: 1398,
  publication_year_gregorian: null,
  original_year: 1358,
  publisher: 'انتشارات روشنگران',
  page_count: 72,
  isbn: null,
  synopsis: 'مجلس شاه‌کشی در آسیابی متروک در حاشیهٔ مرو.',
  cast_men: 4,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 6,
  is_in_collection: false,
  collection_title: null,
  translator_fa: [],
  flag_count: 0,
  work_edition_count: 3,
  works: {
    id: 'w-1',
    original_title: 'Death of Yazdgerd',
    title_en: 'Death of Yazdgerd',
    playwright_fa: ['بهرام بیضایی'],
    source_language: 'fa',
    alternative_titles: [],
  },
  edition_tags: [{ taxonomy_id: 't-1', taxonomy: { id: 't-1', label_fa: 'تراژدی' } }],
};

const sampleCatalogData: GuideCatalogData = {
  searchPool: [sampleEdition],
  sampleQueries: ['بهرام بیضایی'],
  featuredWork: {
    edition: sampleEdition,
    editions: [
      {
        id: 'ed-1',
        work_id: 'w-1',
        title_fa: 'مرگ یزدگرد',
        translator_fa: [],
        publisher: 'انتشارات روشنگران',
        publication_year_solar: 1398,
        publication_year_gregorian: null,
        publication_status: 'published',
        is_verified: true,
        page_count: 72,
        page_range: null,
        is_in_collection: false,
        collection_title: null,
        isbn: null,
        cast_men: 4,
        cast_women: 2,
        cast_nonspecific: 0,
        cast_total: 6,
        duration_minutes: null,
        cast_age_groups: [],
        synopsis: null,
      },
    ],
  },
  featuredAnthology: null,
  featuredCreator: null,
  exploreCollections: [],
  stats: null,
  libraryPlay: sampleEdition,
  lendingPlay: sampleEdition,
  phase1Play: sampleEdition,
  phase2Play: sampleEdition,
  phase2IsStagedUnpublished: false,
  phase3Play: null,
};

function setReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function renderGuide(initialEntry = '/guide') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/guide" element={<GuideView />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('GuideView', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    setReducedMotion(false);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    mockUseGuideCatalogData.mockReturnValue({
      data: sampleCatalogData,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('loads the requested chapter from ?chapter=library URL parameter', () => {
    renderGuide('/guide?chapter=library');

    const libraryTab = screen.getByRole('tab', { name: /کتابخانه و امانت/ });
    expect(libraryTab).toHaveAttribute('aria-selected', 'true');
    expect(libraryTab).toHaveAttribute('tabindex', '0');

    const searchTab = screen.getByRole('tab', { name: /جست‌وجو و فیلترها/ });
    expect(searchTab).toHaveAttribute('aria-selected', 'false');
    expect(searchTab).toHaveAttribute('tabindex', '-1');

    expect(screen.getByText(/فصل ۰۴ از ۰۵/)).toBeInTheDocument();
  });

  it('supports RTL roving-focus WAI-ARIA keyboard navigation in the chapter tablist', () => {
    renderGuide('/guide');

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    tabs[0].focus();

    // In RTL, ArrowLeft advances to the next chapter tab and moves focus
    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('tabindex', '0');
    expect(tabs[0]).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(tabs[1]);

    // End jumps to last chapter; Home jumps back to first
    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[4]).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(tabs[4]);

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(tabs[0]);
  });

  it('restricts global step shortcuts so ArrowLeft on interactive buttons does not hijack navigation', () => {
    renderGuide('/guide');

    expect(screen.getByText(/گام ۱ از ۱۵/)).toBeInTheDocument();

    // Pressing ArrowLeft while focused on an ordinary button must NOT advance the global step
    const nextButton = screen.getByRole('button', { name: /گام بعدی/ });
    nextButton.focus();
    fireEvent.keyDown(nextButton, { key: 'ArrowLeft' });
    expect(screen.getByText(/گام ۱ از ۱۵/)).toBeInTheDocument();

    // Pressing ArrowLeft on non-interactive document body advances the step
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.getByText(/گام ۲ از ۱۵/)).toBeInTheDocument();
  });

  it('respects prefers-reduced-motion by starting paused and disabling auto-play toggle', () => {
    setReducedMotion(true);
    renderGuide('/guide');

    const playToggle = screen.getByRole('button', { name: /پخش خودکار/ });
    expect(playToggle).toBeDisabled();
  });

  it('renders live-data error fallback and invokes refetch when retry button is clicked', () => {
    const refetch = vi.fn();
    mockUseGuideCatalogData.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    });

    renderGuide('/guide');

    expect(screen.getByText('امکان دریافت اطلاعات زنده از کاتالوگ وجود نداشت.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'تلاش دوباره' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('writes the real shareable search filter URL to clipboard in SearchGuideStage step 3', async () => {
    renderGuide('/guide');

    // Step 1 -> Step 2 -> Step 3 (Export & shareable URL)
    const nextButton = screen.getByRole('button', { name: /گام بعدی/ });
    fireEvent.click(nextButton);
    fireEvent.click(nextButton);

    const copyBtn = screen.getByRole('button', { name: /کپی پیوند/ });
    fireEvent.click(copyBtn);

    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    expect(writeTextMock.mock.calls[0][0]).toContain('/works?cmax=5&grouped=1');
    expect(await screen.findByText('پیوند کپی شد')).toBeInTheDocument();
  });
});
