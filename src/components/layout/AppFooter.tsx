import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Compass, Info } from 'lucide-react';

export default function AppFooter() {
  const { pathname } = useLocation();

  // HomePage renders its own quiet metadata footer containing these links.
  if (pathname === '/') return null;

  const isGuide = pathname === '/guide';
  const isStats = pathname === '/stats';
  const isAbout = pathname === '/about';

  return (
    <footer className="mt-auto border-t border-border/80 bg-elevated/50 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-ink-muted">
        <span className="text-ink-muted whitespace-nowrap">
          بانک اطلاعات نمایشنامه‌های فارسی
        </span>
        <nav
          aria-label="پیوندهای فوتر"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5"
        >
          <Link
            to="/guide"
            aria-current={isGuide ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isGuide ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>راهنمای استفاده</span>
          </Link>
          <Link
            to="/stats"
            aria-current={isStats ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isStats ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>آمار کاتالوگ</span>
          </Link>
          <Link
            to="/about"
            aria-current={isAbout ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isAbout ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>دربارهٔ پایگاه</span>
          </Link>
        </nav>
      </div>
    </footer>
  );
}
