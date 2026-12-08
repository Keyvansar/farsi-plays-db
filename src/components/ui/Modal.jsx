import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  onClose,
  title,
  subtitle = '',
  children,
  maxWidth = 'max-w-3xl',
  headerActions = null,
  hideClose = false,
}) {
  const dialogRef = useRef(null);
  const previouslyFocused = useRef(null);
  const onCloseRef = useRef(onClose);
  const hideCloseRef = useRef(hideClose);
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
    hideCloseRef.current = hideClose;
  }, [onClose, hideClose]);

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

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !hideCloseRef.current) {
        e.preventDefault();
        onCloseRef.current?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (dialog && typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      }
      previouslyFocused.current?.focus?.();
    };
  }, []);

  const handleBackdropClick = (e) => {
    if (!hideClose && e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        if (!hideClose) onClose();
      }}
      onClick={handleBackdropClick}
      className={`app-dialog rounded-2xl ${maxWidth} w-[calc(100vw-2rem)] overflow-hidden`}
    >
      <div className="max-h-[90dvh] overflow-y-auto bg-overlay text-ink">
        {/* Sticky Header */}
        <div className="sticky top-0 bg-overlay border-b border-border px-6 py-4 flex justify-between items-start gap-3 z-10">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-ink line-clamp-2">
              <bdi>{title}</bdi>
            </h2>
            {subtitle && (
              <p className="text-sm text-ink-muted mt-0.5 line-clamp-2" dir="auto">
                <bdi>{subtitle}</bdi>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            {!hideClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-subtle text-ink-muted hover:text-ink transition-colors duration-150 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        {children}
      </div>
    </dialog>
  );
}
