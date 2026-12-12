import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { UseFormReset, UseFormWatch } from 'react-hook-form';
import type { EditionFormData } from '../schemas/editionSchema';
import { useSubmitDraft } from './useSubmitDraft';

vi.mock('sonner', () => ({
  toast: {
    info: vi.fn(),
  },
}));

const EMPTY_VALUES = {
  title_fa: '',
  playwright_fa: '',
  submitter_name: '',
  submitter_email: '',
} as EditionFormData;

describe('useSubmitDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it('strips submitter_name and submitter_email when saving and restoring drafts', () => {
    let watchCallback: ((value: Partial<EditionFormData>, info: { name?: string }) => void) | null = null;
    const watch = vi.fn((cb) => {
      watchCallback = cb;
      return { unsubscribe: vi.fn() };
    }) as unknown as UseFormWatch<EditionFormData>;
    const reset = vi.fn() as unknown as UseFormReset<EditionFormData>;

    localStorage.setItem(
      'submission_draft',
      JSON.stringify({
        title_fa: 'مرگ یزدگرد',
        submitter_name: 'کاربر مهمان',
        submitter_email: 'guest@example.com',
      })
    );

    renderHook(() => useSubmitDraft(watch, reset, EMPTY_VALUES));

    expect(reset).toHaveBeenCalledWith({
      ...EMPTY_VALUES,
      title_fa: 'مرگ یزدگرد',
    });

    act(() => {
      watchCallback?.(
        {
          title_fa: 'سگ‌کشی',
          submitter_name: 'نام محرمانه',
          submitter_email: 'secret@example.com',
        },
        { name: 'title_fa' }
      );
      vi.advanceTimersByTime(900);
    });

    const saved = JSON.parse(localStorage.getItem('submission_draft') || '{}');
    expect(saved.title_fa).toBe('سگ‌کشی');
    expect(saved.submitter_name).toBeUndefined();
    expect(saved.submitter_email).toBeUndefined();
  });

  it('survives localStorage exceptions without throwing', () => {
    let watchCallback: ((value: Partial<EditionFormData>, info: { name?: string }) => void) | null = null;
    const watch = vi.fn((cb) => {
      watchCallback = cb;
      return { unsubscribe: vi.fn() };
    }) as unknown as UseFormWatch<EditionFormData>;
    const reset = vi.fn() as unknown as UseFormReset<EditionFormData>;

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const { result } = renderHook(() => useSubmitDraft(watch, reset, EMPTY_VALUES));

    expect(() => {
      act(() => {
        watchCallback?.({ title_fa: 'آرش' }, { name: 'title_fa' });
        vi.advanceTimersByTime(900);
        result.current.clearDraft();
        result.current.deleteDraft();
      });
    }).not.toThrow();
  });
});
