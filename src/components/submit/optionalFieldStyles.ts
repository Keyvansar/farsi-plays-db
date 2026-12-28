import type { FieldErrors } from 'react-hook-form';

export const inputBase =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';
export const unlockedClass = 'bg-surface dark:bg-canvas/65 text-ink';
export const lockedClass = 'bg-subtle dark:bg-canvas/40 text-ink-muted cursor-not-allowed';

export const fieldClass = (locked: boolean, extra = '') =>
  `${inputBase} ${locked ? lockedClass : unlockedClass} ${extra}`.trim();

export function getFieldErrorMessage(errors: FieldErrors, field: string): string | undefined {
  const err = errors[field];
  return typeof err?.message === 'string' ? err.message : undefined;
}
