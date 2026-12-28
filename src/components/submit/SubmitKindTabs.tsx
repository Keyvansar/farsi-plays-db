import React, { useRef } from 'react';
import { BookOpen, Library, ScrollText, Theater } from 'lucide-react';
import { mirrorHorizontalInRTL } from '../../utils/bilingual';

export type SubmitKind = 'single' | 'collection' | 'staged' | 'unproduced';

const SUBMIT_KIND_TABS: Array<{
  key: SubmitKind;
  label: string;
  icon: typeof BookOpen;
}> = [
  { key: 'single', label: 'تک‌نمایشنامه', icon: BookOpen },
  { key: 'collection', label: 'کتاب مجموعه', icon: Library },
  { key: 'staged', label: 'اجراشدهٔ چاپ‌نشده', icon: Theater },
  { key: 'unproduced', label: 'اجرانشده (ویترین)', icon: ScrollText },
];

export interface SubmitKindTabsProps {
  value: SubmitKind;
  onChange: (next: SubmitKind) => void;
}

export default function SubmitKindTabs({ value, onChange }: SubmitKindTabsProps) {
  const tabRefs = useRef<Record<SubmitKind, HTMLButtonElement | null>>({
    single: null,
    collection: null,
    staged: null,
    unproduced: null,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const kinds = SUBMIT_KIND_TABS.map((t) => t.key);
    const idx = kinds.indexOf(value);
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    let nextKind: SubmitKind | null = null;
    if (action === 'next') {
      nextKind = kinds[(idx + 1) % kinds.length];
    } else if (action === 'prev') {
      nextKind = kinds[(idx - 1 + kinds.length) % kinds.length];
    } else if (e.key === 'Home') {
      nextKind = kinds[0];
    } else if (e.key === 'End') {
      nextKind = kinds[kinds.length - 1];
    }
    if (!nextKind) return;
    e.preventDefault();
    onChange(nextKind);
    tabRefs.current[nextKind]?.focus();
  };

  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 p-1 bg-subtle dark:bg-canvas/75 rounded-xl border border-border mb-6"
      role="tablist"
      aria-label="نوع ثبت اثر"
    >
      {SUBMIT_KIND_TABS.map((tab) => {
        const Icon = tab.icon;
        const selected = value === tab.key;
        return (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[tab.key] = el;
            }}
            id={`submit-tab-${tab.key}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`submit-panel-${tab.key}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.key)}
            onKeyDown={handleKeyDown}
            className={`min-h-[44px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer text-center leading-snug ${
              selected
                ? 'bg-surface dark:bg-elevated text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
