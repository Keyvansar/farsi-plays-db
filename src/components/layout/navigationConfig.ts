import type React from 'react';
import type { LucideIcon } from 'lucide-react';
import { BookOpen, Building2, Users } from 'lucide-react';
import CuratedListsIcon from '../ui/CuratedListsIcon';

export interface PrimaryNavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  isActive: (pathname: string) => boolean;
}

export const PRIMARY_NAV_ITEMS: PrimaryNavItem[] = [
  {
    to: '/works',
    label: 'آثار',
    mobileLabel: 'آثار و نمایشنامه‌ها',
    icon: BookOpen,
    isActive: (pathname) =>
      pathname === '/works' ||
      pathname.startsWith('/play/') ||
      pathname.startsWith('/book/'),
  },
  {
    to: '/people',
    label: 'پدیدآورندگان',
    mobileLabel: 'پدیدآورندگان و هنرمندان',
    icon: Users,
    isActive: (pathname) =>
      pathname.startsWith('/people') ||
      pathname.startsWith('/person/') ||
      pathname.startsWith('/playwright/') ||
      pathname.startsWith('/translator/') ||
      pathname.startsWith('/director/'),
  },
  {
    to: '/publishers',
    label: 'ناشران',
    icon: Building2,
    isActive: (pathname) => pathname.startsWith('/publishers'),
  },
  {
    to: '/lists',
    label: 'فهرست‌ها',
    mobileLabel: 'فهرست‌های موضوعی',
    icon: CuratedListsIcon,
    isActive: (pathname) => pathname.startsWith('/lists'),
  },
];

export const navLinkClass = (active: boolean) =>
  `inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink-muted hover:text-ink hover:bg-subtle'
  }`;

export const mobileDrawerLinkClass = (active: boolean) =>
  `inline-flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 w-full active:scale-[0.99] transition-colors ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink hover:bg-subtle'
  }`;
