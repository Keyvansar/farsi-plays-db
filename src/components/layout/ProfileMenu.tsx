import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ClipboardCheck,
  Library,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  getMenuItems,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
} from '../../utils/menuKeyboard';

export interface ProfileMenuProps {
  pathname: string;
  currentTabParam?: string | null;
  isHomePage: boolean;
  accountLabel: string;
  canModerate: boolean;
  isAdmin: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggle: () => void;
  onSignOut: () => Promise<void>;
}

export default function ProfileMenu({
  pathname,
  currentTabParam = null,
  isHomePage,
  accountLabel,
  canModerate,
  isAdmin,
  open,
  onOpen,
  onClose,
  onToggle,
  onSignOut,
}: ProfileMenuProps) {
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const profileMenuPanelRef = useRef<HTMLElement | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const pendingProfileFocusRef = useRef<'first' | 'last' | null>(null);

  const isActive = (path: string) => pathname === path;
  const isNotificationsTabActive = isActive('/account') && currentTabParam === 'notifications';
  const isAccountMainActive = isActive('/account') && currentTabParam !== 'notifications';

  useEffect(() => {
    if (!open) {
      pendingProfileFocusRef.current = null;
      return;
    }

    if (pendingProfileFocusRef.current) {
      const targetPos = pendingProfileFocusRef.current;
      pendingProfileFocusRef.current = null;
      const items = getMenuItems(profileMenuPanelRef.current);
      if (items.length > 0) {
        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  return (
    <div
      ref={profileMenuRef}
      className="relative hidden sm:block"
      onBlur={(event) => {
        if (open && shouldCloseOnContainerBlur(profileMenuRef.current, event.relatedTarget)) {
          onClose();
        }
      }}
    >
      <button
        ref={profileButtonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="profile-dropdown-menu"
        aria-label="منوی حساب کاربری"
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const targetPos = event.key === 'ArrowUp' ? 'last' : 'first';
            if (!open) {
              pendingProfileFocusRef.current = targetPos;
              onOpen();
            } else {
              const items = getMenuItems(profileMenuPanelRef.current);
              if (items.length > 0) {
                (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
              }
            }
          }
        }}
        className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
          open || isActive('/account') || isActive('/moderate') || isActive('/admin')
            ? 'bg-accent-soft border-accent/35 text-accent font-semibold'
            : isHomePage
              ? 'border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
              : 'bg-surface border-border text-ink hover:border-border-strong'
        }`}
      >
        <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="max-w-[110px] truncate" title={accountLabel}>
          <bdi>{accountLabel}</bdi>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- disclosure nav delegates ArrowUp/ArrowDown focus between child links */}
      <nav
        ref={profileMenuPanelRef}
        id="profile-dropdown-menu"
        aria-label="منوی پروفایل"
        data-open={open ? 'true' : 'false'}
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(event) => handleMenuPanelKeyDown(event, profileMenuPanelRef.current)}
        onMouseDown={(event) => {
          if (!(event.target instanceof HTMLElement) || !event.target.closest('a, button')) {
            event.preventDefault();
          }
        }}
        className="dropdown-menu-panel absolute end-0 mt-1.5 w-52 rounded-xl border border-border bg-elevated shadow-lg py-1.5 z-50"
      >
        <Link
          to="/library"
          onClick={onClose}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
            isActive('/library')
              ? 'bg-accent-soft text-accent font-semibold'
              : 'text-ink hover:bg-subtle'
          }`}
        >
          <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>کتابخانهٔ من</span>
        </Link>

        <Link
          to="/account?tab=notifications"
          onClick={onClose}
          aria-current={isNotificationsTabActive ? 'page' : undefined}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
            isNotificationsTabActive
              ? 'bg-accent-soft text-accent font-semibold'
              : 'text-ink hover:bg-subtle'
          }`}
        >
          <Bell className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>اعلان‌ها</span>
        </Link>

        <Link
          to="/account"
          onClick={onClose}
          aria-current={isAccountMainActive ? 'page' : undefined}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
            isAccountMainActive
              ? 'bg-accent-soft text-accent font-semibold'
              : 'text-ink hover:bg-subtle'
          }`}
        >
          <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>حساب کاربری</span>
        </Link>

        {(canModerate || isAdmin) && (
          <>
            <div className="my-1 border-t border-border" aria-hidden="true" />
            <p className="px-3.5 pt-1 pb-0.5 text-xs font-semibold text-ink-muted">
              {isAdmin ? 'مدیریت و نظارت' : 'نظارت'}
            </p>

            {canModerate && (
              <Link
                to="/moderate"
                onClick={onClose}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive('/moderate')
                    ? 'bg-success-soft text-success font-semibold'
                    : 'text-success hover:bg-success-soft/70'
                }`}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>کارتابل بررسی</span>
              </Link>
            )}

            {isAdmin && (
              <Link
                to="/admin"
                onClick={onClose}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive('/admin')
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-accent hover:bg-accent-soft/70'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>مدیریت سیستم</span>
              </Link>
            )}
          </>
        )}

        <div className="my-1 border-t border-border" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            onClose();
            void onSignOut();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer text-start"
        >
          <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
          <span>خروج</span>
        </button>
      </nav>
    </div>
  );
}
