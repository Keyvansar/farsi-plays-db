import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { Control, UseFormSetValue } from 'react-hook-form';
import type { EditionFormData } from '../schemas/editionSchema';
import { useCastTotal } from './useCastTotal';

vi.mock('react-hook-form', async () => {
  const actual = await vi.importActual<typeof import('react-hook-form')>('react-hook-form');
  return {
    ...actual,
    useWatch: vi.fn(),
  };
});

import { useWatch } from 'react-hook-form';

const mockUseWatch = vi.mocked(useWatch);

function stubWatch(resolver: (name?: string) => unknown) {
  mockUseWatch.mockImplementation(
    ((opts?: { name?: string }) => resolver(opts?.name)) as unknown as typeof useWatch
  );
}

describe('useCastTotal', () => {
  let mockSetValue: ReturnType<typeof vi.fn>;
  const fakeControl = {} as unknown as Control<EditionFormData>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSetValue = vi.fn();

    stubWatch((name) => {
      if (name === 'cast_unknown') return false;
      if (name === 'cast_men') return '2';
      if (name === 'cast_women') return '3';
      if (name === 'cast_nonspecific') return '1';
      return '';
    });
  });

  it('calculates and sets total correctly when cast_unknown is false', () => {
    renderHook(() =>
      useCastTotal(fakeControl, mockSetValue as unknown as UseFormSetValue<EditionFormData>)
    );
    expect(mockSetValue).toHaveBeenCalledWith('cast_total', '6', { shouldDirty: false });
  });

  it('does not calculate total if cast_unknown is true', () => {
    stubWatch((name) => {
      if (name === 'cast_unknown') return true;
      if (name === 'cast_men') return '2';
      if (name === 'cast_women') return '3';
      if (name === 'cast_nonspecific') return '1';
      return '';
    });

    renderHook(() =>
      useCastTotal(fakeControl, mockSetValue as unknown as UseFormSetValue<EditionFormData>)
    );
    expect(mockSetValue).not.toHaveBeenCalled();
  });

  it('handles empty or non-numeric inputs gracefully', () => {
    stubWatch((name) => {
      if (name === 'cast_unknown') return false;
      if (name === 'cast_men') return '';
      if (name === 'cast_women') return 'abc';
      if (name === 'cast_nonspecific') return '4';
      return '';
    });

    renderHook(() =>
      useCastTotal(fakeControl, mockSetValue as unknown as UseFormSetValue<EditionFormData>)
    );
    expect(mockSetValue).toHaveBeenCalledWith('cast_total', '4', { shouldDirty: false });
  });

  it('sets empty string if total is 0', () => {
    stubWatch((name) => {
      if (name === 'cast_unknown') return false;
      if (name === 'cast_men') return '0';
      if (name === 'cast_women') return '';
      if (name === 'cast_nonspecific') return '';
      return '';
    });

    renderHook(() =>
      useCastTotal(fakeControl, mockSetValue as unknown as UseFormSetValue<EditionFormData>)
    );
    expect(mockSetValue).toHaveBeenCalledWith('cast_total', '', { shouldDirty: false });
  });

  it('preserves existing cast_total when all breakdown fields are empty', () => {
    stubWatch((name) => {
      if (name === 'cast_unknown') return false;
      if (name === 'cast_men') return '';
      if (name === 'cast_women') return '';
      if (name === 'cast_nonspecific') return '';
      return '';
    });

    renderHook(() =>
      useCastTotal(fakeControl, mockSetValue as unknown as UseFormSetValue<EditionFormData>)
    );
    expect(mockSetValue).not.toHaveBeenCalled();
  });
});
