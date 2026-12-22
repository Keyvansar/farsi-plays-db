import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import {
  getMenuItems,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
} from '../../utils/menuKeyboard';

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
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<'first' | 'last' | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) {
      pendingFocusRef.current = null;
      return;
    }

    if (pendingFocusRef.current) {
      const targetPos = pendingFocusRef.current;
      pendingFocusRef.current = null;
      const items = getMenuItems(menuRef.current);
      if (items.length > 0) {
        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.stopImmediatePropagation();
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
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
    <div
      ref={containerRef}
      className={`relative shrink-0 ${className}`}
      onBlur={(event) => {
        if (open && shouldCloseOnContainerBlur(containerRef.current, event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const targetPos = event.key === 'ArrowUp' ? 'last' : 'first';
            if (!open) {
              pendingFocusRef.current = targetPos;
              setOpen(true);
            } else {
              const items = getMenuItems(menuRef.current);
              if (items.length > 0) {
                (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
              }
            }
          }
        }}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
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
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          onKeyDown={(event) => handleMenuPanelKeyDown(event, menuRef.current)}
          onMouseDown={(event) => {
            if (!(event.target instanceof HTMLElement) || !event.target.closest('a, button')) {
              event.preventDefault();
            }
          }}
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
