import { useEffect, useRef } from 'react';
import type { UseFormReset, UseFormWatch } from 'react-hook-form';
import { toast } from 'sonner';
import type { EditionFormData } from '../schemas/editionSchema';

const DRAFT_KEY = 'submission_draft';

function stripContributorPii(
  draft: Partial<EditionFormData>
): Omit<Partial<EditionFormData>, 'submitter_name' | 'submitter_email'> {
  const { submitter_name: _name, submitter_email: _email, ...safeDraft } = draft;
  return safeDraft;
}

function safeReadDraft(): string | null {
  try {
    return localStorage.getItem(DRAFT_KEY);
  } catch {
    return null;
  }
}

function safeWriteDraft(value: Partial<EditionFormData>): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(stripContributorPii(value)));
  } catch {
    // Ignore storage quota or private-browsing security errors
  }
}

function safeRemoveDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

/**
 * Custom hook for managing form draft persistence via localStorage.
 * Handles: load on mount, debounced save (stripping contributor PII), clear with race-condition protection.
 */
export function useSubmitDraft(
  watch: UseFormWatch<EditionFormData>,
  reset: UseFormReset<EditionFormData>,
  emptyFormValues: EditionFormData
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

    const draft = safeReadDraft();
    if (draft) {
      try {
        const parsed = JSON.parse(draft) as Partial<EditionFormData>;
        reset({ ...emptyFormValues, ...stripContributorPii(parsed) });
        toast.info('پیش‌نویس قبلی بازیابی شد.');
      } catch {
        safeRemoveDraft();
      }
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
          safeWriteDraft(value as Partial<EditionFormData>);
        }
      }, 800);
    });
    return () => {
      subscription.unsubscribe();
      if (draftTimer.current) clearTimeout(draftTimer.current);
      if (clearTimer.current) clearTimeout(clearTimer.current);
    };
  }, [watch]);

  // ===== CLEAR DRAFT =====
  const clearDraft = () => {
    isClearing.current = true;
    skipDraftSave.current = true;

    if (draftTimer.current) {
      clearTimeout(draftTimer.current);
      draftTimer.current = null;
    }

    reset(emptyFormValues);
    safeRemoveDraft();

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
    safeRemoveDraft();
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
