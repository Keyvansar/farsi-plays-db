import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  headerActions?: React.ReactNode;
  hideClose?: boolean;
}

export default function Modal({
  onClose,
  title,
  subtitle = '',
  children,
  footer = null,
  maxWidth = 'max-w-3xl',
  headerActions = null,
  hideClose = false,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previouslyFocused = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    previouslyFocused.current = document.activeElement;
    const dialog = dialogRef.current;

    if (dialog) {
      if (typeof dialog.showModal === 'function' && !dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    }

    return () => {
      if (dialog && typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      }
      if (previouslyFocused.current instanceof HTMLElement && previouslyFocused.current.isConnected) {
        previouslyFocused.current.focus();
      }
    };
  }, []);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (!hideClose && e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    /* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- native <dialog> handles Escape and backdrop clicks */
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        if (!hideClose) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented && !hideClose) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      onClick={handleBackdropClick}
      className={`app-dialog rounded-2xl ${maxWidth} w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] overflow-hidden`}
    >
      <div className="flex-1 min-h-0 flex flex-col bg-overlay text-ink overflow-hidden">
        {/* Header */}
        <div className="shrink-0 bg-overlay border-b border-border px-4 py-3.5 sm:px-6 sm:py-4 flex justify-between items-start gap-2.5 sm:gap-3 z-10">
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-base sm:text-lg font-bold leading-snug text-ink break-words [text-wrap:balance]"
            >
              <bdi>{title}</bdi>
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed break-words" dir="auto">
                <bdi>{subtitle}</bdi>
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {headerActions}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 -my-1 -me-1 sm:my-0 sm:me-0 inline-flex items-center justify-center rounded-lg hover:bg-subtle text-ink-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>

        {/* Optional Pinned Footer */}
        {footer && (
          <div className="shrink-0 bg-overlay border-t border-border px-4 py-3 sm:px-6 sm:py-3.5">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
