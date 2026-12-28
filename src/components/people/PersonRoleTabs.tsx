import React, { useMemo, useRef } from 'react';
import { Feather, Languages, Layers } from 'lucide-react';
import DirectorDeskIcon from '../ui/DirectorDeskIcon';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import type { PersonRole } from '../../types';
import type { ProfileRoleTab } from './usePersonProfileData';

export interface PersonRoleTabsProps {
  activeRoles: PersonRole[];
  effectiveRoleTab: ProfileRoleTab;
  counts: {
    all: number;
    playwright: number;
    translator: number;
    director: number;
  };
  onSelectTab: (tab: ProfileRoleTab) => void;
}

export default function PersonRoleTabs({
  activeRoles,
  effectiveRoleTab,
  counts,
  onSelectTab,
}: PersonRoleTabsProps) {
  const roleTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Dynamic role tabs (shown whenever the person has 2+ roles)
  const roleTabs = useMemo(() => {
    if (activeRoles.length <= 1) return [];
    const tabs: Array<{
      id: ProfileRoleTab;
      label: string;
      count: number;
      Icon: React.ComponentType<{
        className?: string;
        strokeWidth?: number | string;
        'aria-hidden'?: boolean | 'true' | 'false';
      }>;
    }> = [
      {
        id: 'all',
        label: 'همهٔ نقش‌ها',
        count: counts.all,
        Icon: Layers,
      },
    ];
    if (activeRoles.includes('playwright')) {
      tabs.push({
        id: 'playwright',
        label: 'نمایشنامه‌نویس',
        count: counts.playwright,
        Icon: Feather,
      });
    }
    if (activeRoles.includes('translator')) {
      tabs.push({
        id: 'translator',
        label: 'مترجم',
        count: counts.translator,
        Icon: Languages,
      });
    }
    if (activeRoles.includes('director')) {
      tabs.push({
        id: 'director',
        label: 'کارگردان',
        count: counts.director,
        Icon: DirectorDeskIcon,
      });
    }
    return tabs;
  }, [activeRoles, counts]);

  if (roleTabs.length <= 1) return null;

  const handleRoleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % roleTabs.length
        : (idx - 1 + roleTabs.length) % roleTabs.length;
    onSelectTab(roleTabs[nextIdx].id);
    roleTabRefs.current[nextIdx]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="نقش‌های این هنرمند"
      className="inline-flex flex-wrap max-w-full bg-subtle dark:bg-canvas/75 border border-border p-1 rounded-xl gap-1"
    >
      {roleTabs.map(({ id, label, count, Icon }, idx) => {
        const active = effectiveRoleTab === id;
        return (
          <button
            key={id}
            ref={(el) => {
              roleTabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelectTab(id)}
            onKeyDown={(e) => handleRoleTabKeyDown(e, idx)}
            className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              active
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink hover:bg-surface/70 dark:hover:bg-elevated'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{label}</span>
            <span className={`text-xs tabular-nums ${active ? 'opacity-90' : 'text-ink-muted'}`}>
              ({formatPersianNumber(count)})
            </span>
          </button>
        );
      })}
    </div>
  );
}
