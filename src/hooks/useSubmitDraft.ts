import { useEffect, useRef, type MutableRefObject } from 'react';
import type { FieldValues, UseFormReset, UseFormWatch } from 'react-hook-form';
import { toast } from 'sonner';

const DEFAULT_DRAFT_KEY = 'submission_draft';

function stripContributorPii<T extends Record<string, unknown>>(
  draft: Partial<T>
): Partial<T> {
  const { submitter_name: _name, submitter_email: _email, ...safeDraft } = draft;
  return safeDraft as Partial<T>;
}

/**
 * Safely read and parse a JSON form draft from localStorage, automatically
 * stripping guest PII fields (`submitter_name`, `submitter_email`).
 */
export function readStoredDraft<T extends Record<string, unknown>>(
  storageKey: string
): Partial<T> | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return stripContributorPii(parsed as Partial<T>);
  } catch {
    return null;
  }
}

/**
 * Safely persist a JSON form draft to localStorage while stripping guest PII.
 */
export function writeStoredDraft<T extends Record<string, unknown>>(
  storageKey: string,
  value: Partial<T>
): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(stripContributorPii(value)));
  } catch {
    // Ignore storage quota or private-browsing security errors
  }
}

/**
 * Safely remove a form draft from localStorage.
 */
export function removeStoredDraft(storageKey: string): void {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export interface UseAutoSaveDraftOptions<T extends Record<string, unknown>> {
  storageKey: string;
  value: Partial<T>;
  hasContent: boolean;
  delayMs?: number;
  skipNextSaveRef?: MutableRefObject<boolean>;
}

/**
 * Shared debounced localStorage auto-save hook for stateful and react-hook-form
 * submission forms. Automatically strips `submitter_name` and `submitter_email`.
 */
export function useAutoSaveDraft<T extends Record<string, unknown>>({
  storageKey,
  value,
  hasContent,
  delayMs = 500,
  skipNextSaveRef,
}: UseAutoSaveDraftOptions<T>): void {
  const serialized = hasContent ? JSON.stringify(stripContributorPii(value)) : '';

  useEffect(() => {
    if (skipNextSaveRef?.current) {
      skipNextSaveRef.current = false;
      return;
    }
    if (!serialized) return;

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, serialized);
      } catch {
        // Ignore storage quota errors
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [delayMs, serialized, skipNextSaveRef, storageKey]);
}

/**
 * Custom hook for managing react-hook-form draft persistence via localStorage.
 * Handles: load on mount, debounced save (stripping contributor PII), clear with race-condition protection.
 */
export function useSubmitDraft<T extends FieldValues>(
  watch: UseFormWatch<T>,
  reset: UseFormReset<T>,
  emptyFormValues: T,
  storageKey = DEFAULT_DRAFT_KEY
) {
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipDraftSave = useRef<boolean>(false);
  const isClearing = useRef<boolean>(false);
  const draftRestored = useRef<boolean>(false);

  // ===== LOAD DRAFT ON MOUNT (Strict Mode safe) =====
  useEffect(() => {
    if (draftRestored.current) return;
    draftRestored.current = true;

    const parsed = readStoredDraft<T>(storageKey);
    if (parsed) {
      reset({ ...emptyFormValues, ...parsed });
      toast.info('پیش‌نویس قبلی بازیابی شد.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== DEBOUNCED SAVE =====
  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (!name) return;
      if (isClearing.current) return;

      if (draftTimer.current) clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        if (!skipDraftSave.current && !isClearing.current) {
          writeStoredDraft(storageKey, value as Partial<T>);
        }
      }, 800);
    });
    return () => {
      subscription.unsubscribe();
      if (draftTimer.current) clearTimeout(draftTimer.current);
      if (clearTimer.current) clearTimeout(clearTimer.current);
    };
  }, [storageKey, watch]);

  // ===== CLEAR DRAFT =====
  const clearDraft = () => {
    isClearing.current = true;
    skipDraftSave.current = true;

    if (draftTimer.current) {
      clearTimeout(draftTimer.current);
      draftTimer.current = null;
    }

    reset(emptyFormValues);
    removeStoredDraft(storageKey);

    if (clearTimer.current) clearTimeout(clearTimer.current);
    clearTimer.current = setTimeout(() => {
      isClearing.current = false;
      skipDraftSave.current = false;
      clearTimer.current = null;
    }, 1200);
  };

  // ===== DELETE DRAFT (after successful submission) =====
  const deleteDraft = () => {
    if (draftTimer.current) clearTimeout(draftTimer.current);
    skipDraftSave.current = true;
    removeStoredDraft(storageKey);
  };

  // ===== RE-ENABLE SAVE (called after reset in submission) =====
  const reEnableSave = () => {
    isClearing.current = false;
    skipDraftSave.current = false;
  };

  // ===== BLOCK SAVE TEMPORARILY (used during programmatic reset) =====
  const blockSave = () => {
    skipDraftSave.current = true;
  };

  // ===== UNBLOCK SAVE =====
  const unblockSave = () => {
    skipDraftSave.current = false;
  };

  return {
    clearDraft,
    deleteDraft,
    reEnableSave,
    blockSave,
    unblockSave,
    isClearing,
  };
}
