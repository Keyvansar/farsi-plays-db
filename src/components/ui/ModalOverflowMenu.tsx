import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';

export interface ModalOverflowMenuItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  to?: string;
  tone?: 'default' | 'warning' | 'danger';
  dividerBefore?: boolean;
}

interface ModalOverflowMenuProps {
  items: ModalOverflowMenuItem[];
  label?: string;
  className?: string;
  placement?: 'top' | 'bottom';
}

export default function ModalOverflowMenu({
  items,
  label = 'گزینه‌های بیشتر',
  className = 'sm:hidden',
  placement = 'top',
}: ModalOverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.preventDefault();
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  if (items.length === 0) return null;

  const toneClass = (tone: ModalOverflowMenuItem['tone']) => {
    if (tone === 'danger') return 'text-danger hover:bg-danger-soft';
    if (tone === 'warning') return 'text-warning hover:bg-warning-soft';
    return 'text-ink hover:bg-subtle';
  };

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`w-11 h-11 inline-flex items-center justify-center rounded-xl border transition-colors duration-150 cursor-pointer ${
          open
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-border-strong bg-surface text-ink-muted hover:text-ink hover:bg-subtle'
        }`}
      >
        <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className={`absolute end-0 w-56 rounded-xl border border-border bg-overlay shadow-[var(--shadow-overlay)] py-1.5 z-30 ${
            placement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'
          }`}
        >
          {items.map((item) => {
            const itemClasses = `w-full min-h-[44px] px-3.5 py-2 flex items-center gap-2.5 text-start text-sm font-medium transition-colors duration-150 cursor-pointer ${toneClass(item.tone)}`;

            return (
              <React.Fragment key={item.key}>
                {item.dividerBefore && <div className="my-1 border-t border-border" role="separator" />}
                {item.to ? (
                  <Link
                    to={item.to}
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className={itemClasses}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className={itemClasses}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
