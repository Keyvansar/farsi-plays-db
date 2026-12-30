import React from 'react';
import { Link } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Info,
  Library,
  LogIn,
  LogOut,
  MessageSquarePlus,
  PlusCircle,
  ShieldCheck,
  Theater,
  User,
} from 'lucide-react';
import { PRIMARY_NAV_ITEMS, mobileDrawerLinkClass } from './navigationConfig';

export interface MobileNavigationDrawerProps {
  drawerRef: React.RefObject<HTMLDivElement | null>;
  open: boolean;
  pathname: string;
  currentViewParam: string | null;
  currentTabParam?: string | null;
  user: SupabaseUser | null;
  canModerate: boolean;
  isAdmin: boolean;
  accountLabel: string;
  onClose: () => void;
  onOpenFeedback?: () => void;
  onSignOut: () => Promise<void>;
}

export default function MobileNavigationDrawer({
  drawerRef,
  open,
  pathname,
  currentViewParam,
  currentTabParam = null,
  user,
  canModerate,
  isAdmin,
  accountLabel,
  onClose,
  onOpenFeedback,
  onSignOut,
}: MobileNavigationDrawerProps) {
  const isActive = (path: string) => pathname === path;
  const submitActive = isActive('/submit');
  const isNotificationsTabActive = isActive('/account') && currentTabParam === 'notifications';
  const isAccountMainActive = isActive('/account') && currentTabParam !== 'notifications';

  return (
    <div
      ref={drawerRef}
      id="mobile-nav-drawer"
      data-open={open ? 'true' : 'false'}
      aria-hidden={!open}
      inert={!open}
      className="lg:hidden mobile-nav-drawer"
    >
      <div className="mobile-nav-drawer-sheet bg-elevated border-b border-border shadow-lg">
        <nav
          aria-label="منوی موبایل"
          className="px-4 py-3.5 space-y-4 max-h-[calc(100dvh-60px)] overflow-y-auto overscroll-contain"
        >
          {/* Explore group */}
          <div className="space-y-1">
            <p className="px-2.5 text-xs font-bold text-ink-muted">کاوش</p>

            <Link
              to="/works"
              onClick={onClose}
              aria-current={
                (pathname === '/works' && !currentViewParam) ||
                pathname.startsWith('/play/') ||
                pathname.startsWith('/book/')
                  ? 'page'
                  : undefined
              }
              className={`${mobileDrawerLinkClass(
                (pathname === '/works' && !currentViewParam) ||
                  pathname.startsWith('/play/') ||
                  pathname.startsWith('/book/'),
              )} mobile-drawer-item`}
            >
              <BookOpen className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>آثار و نمایشنامه‌ها</span>
            </Link>

            <Link
              to="/works?view=books"
              onClick={onClose}
              className={`flex items-center gap-2.5 min-h-[40px] ps-7 pe-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors mobile-drawer-item ${
                pathname === '/works' && currentViewParam === 'books'
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <BookMarked className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>کتاب‌ها و مجموعه‌ها</span>
            </Link>

            <Link
              to="/works?view=productions"
              onClick={onClose}
              className={`flex items-center gap-2.5 min-h-[40px] ps-7 pe-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors mobile-drawer-item ${
                pathname === '/works' && currentViewParam === 'productions'
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <Theater className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>اجراهای صحنه‌ای</span>
            </Link>

            {PRIMARY_NAV_ITEMS.filter((item) => item.to !== '/works').map((item) => {
              const Icon = item.icon;
              const active = item.isActive(pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  aria-current={active ? 'page' : undefined}
                  className={`${mobileDrawerLinkClass(active)} mobile-drawer-item`}
                >
                  <Icon className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.mobileLabel ?? item.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Personal group */}
          {user && (
            <div className="space-y-1 pt-2.5 border-t border-border">
              <p className="px-2.5 text-xs font-bold text-ink-muted">شخصی</p>
              <Link
                to="/library"
                onClick={onClose}
                aria-current={isActive('/library') ? 'page' : undefined}
                className={`${mobileDrawerLinkClass(isActive('/library'))} mobile-drawer-item`}
              >
                <Library className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>کتابخانهٔ من</span>
              </Link>

              <Link
                to="/account?tab=notifications"
                onClick={onClose}
                aria-current={isNotificationsTabActive ? 'page' : undefined}
                className={`${mobileDrawerLinkClass(isNotificationsTabActive)} mobile-drawer-item`}
              >
                <Bell className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>اعلان‌ها</span>
              </Link>

              <Link
                to="/account"
                onClick={onClose}
                aria-current={isAccountMainActive ? 'page' : undefined}
                className={`${mobileDrawerLinkClass(isAccountMainActive)} mobile-drawer-item`}
              >
                <User className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate" title={accountLabel}><bdi>{accountLabel}</bdi></span>
              </Link>
            </div>
          )}

          {/* Moderation & Admin group */}
          {user && (canModerate || isAdmin) && (
            <div className="space-y-1 pt-2.5 border-t border-border">
              <p className="px-2.5 text-xs font-bold text-ink-muted">
                {isAdmin ? 'مدیریت و نظارت' : 'نظارت'}
              </p>
              {canModerate && (
                <Link
                  to="/moderate"
                  onClick={onClose}
                  aria-current={isActive('/moderate') ? 'page' : undefined}
                  className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full active:scale-[0.99] transition-colors mobile-drawer-item ${
                    isActive('/moderate')
                      ? 'bg-success-soft text-success font-semibold'
                      : 'text-success hover:bg-success-soft'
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
                  aria-current={isActive('/admin') ? 'page' : undefined}
                  className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full active:scale-[0.99] transition-colors mobile-drawer-item ${
                    isActive('/admin')
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-accent hover:bg-accent-soft'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>مدیریت سیستم</span>
                </Link>
              )}
            </div>
          )}

          {/* Contribution & Info group */}
          <div className="space-y-1 pt-2.5 border-t border-border">
            <p className="px-2.5 text-xs font-bold text-ink-muted">مشارکت و اطلاعات</p>
            <Link
              to="/submit"
              onClick={onClose}
              aria-current={submitActive ? 'page' : undefined}
              className={`${mobileDrawerLinkClass(submitActive)} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent mobile-drawer-item`}
            >
              <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>ثبت اثر</span>
            </Link>

            <Link
              to="/stats"
              onClick={onClose}
              aria-current={isActive('/stats') ? 'page' : undefined}
              className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full transition-colors mobile-drawer-item ${
                isActive('/stats')
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>آمار کاتالوگ</span>
            </Link>

            {onOpenFeedback && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFeedback();
                }}
                className="flex items-center gap-2.5 min-h-[44px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full text-start text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer mobile-drawer-item"
              >
                <MessageSquarePlus className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>پیشنهاد و بازخورد</span>
              </button>
            )}

            <Link
              to="/about"
              onClick={onClose}
              aria-current={isActive('/about') ? 'page' : undefined}
              className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full transition-colors mobile-drawer-item ${
                isActive('/about')
                  ? 'bg-accent-soft text-accent font-semibold'
                  : 'text-ink-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              <Info className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>دربارهٔ پایگاه</span>
            </Link>
          </div>

          {/* Mobile-only auth footer inside drawer */}
          <div className="pt-2.5 border-t border-border sm:hidden mobile-drawer-item">
            {!user ? (
              <Link
                to="/login"
                onClick={onClose}
                className="flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-lg bg-accent text-accent-fg text-sm font-semibold"
              >
                <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                <span>ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void onSignOut();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-1.5 rounded-lg text-sm font-medium bg-danger-soft text-danger active:scale-95 transition-transform duration-150 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                <span>خروج</span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
