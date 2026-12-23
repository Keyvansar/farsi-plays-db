import React from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { PRIMARY_NAV_ITEMS, navLinkClass } from './navigationConfig';

export interface DesktopNavigationProps {
  pathname: string;
  isHomePage: boolean;
}

export default function DesktopNavigation({ pathname, isHomePage }: DesktopNavigationProps) {
  const submitActive = pathname === '/submit';

  return (
    <nav aria-label="ناوبری اصلی" className="hidden lg:flex items-center gap-0.5">
      {PRIMARY_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.isActive(pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={
              isHomePage
                ? 'inline-flex items-center min-h-[38px] px-2 xl:px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 text-ink-muted hover:text-ink transition-colors duration-150'
                : navLinkClass(active)
            }
          >
            {!isHomePage && (
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </Link>
        );
      })}

      <span
        className={`h-4 w-px mx-1 xl:mx-1.5 shrink-0 ${
          isHomePage ? 'bg-border/70' : 'bg-border'
        }`}
        aria-hidden="true"
      />
      <Link
        to="/submit"
        aria-current={submitActive ? 'page' : undefined}
        className={`inline-flex items-center gap-1.5 min-h-[38px] px-2 xl:px-2.5 py-1.5 rounded-lg text-sm whitespace-nowrap shrink-0 transition-colors duration-150 border border-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          submitActive
            ? 'bg-accent-soft text-accent font-semibold'
            : isHomePage
              ? 'font-medium bg-transparent text-ink-muted hover:text-ink'
              : 'font-medium bg-transparent text-ink-muted hover:text-ink hover:bg-subtle'
        }`}
      >
        {!isHomePage && (
          <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>ثبت اثر</span>
      </Link>
    </nav>
  );
}
