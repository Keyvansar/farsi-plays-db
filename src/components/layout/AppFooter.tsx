import React, { Suspense, lazy, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Compass, Info, MessageSquarePlus, Share2 } from 'lucide-react';

const InviteModal = lazy(() => import('../ui/InviteModal'));

export interface AppFooterProps {
  onOpenFeedback?: () => void;
}

export default function AppFooter({ onOpenFeedback }: AppFooterProps) {
  const { pathname } = useLocation();
  const [inviteOpen, setInviteOpen] = useState(false);

  // HomePage renders its own quiet metadata footer containing these links.
  if (pathname === '/') return null;

  const isGuide = pathname === '/guide';
  const isStats = pathname === '/stats';
  const isAbout = pathname === '/about';

  return (
    <footer className="mt-auto border-t border-border/80 bg-elevated/50 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="text-ink-muted whitespace-nowrap">
          بانک اطلاعات نمایشنامه‌های فارسی
        </span>
        <nav
          aria-label="پیوندهای فوتر"
          className="flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-4 gap-y-1"
        >
          <Link
            to="/guide"
            aria-current={isGuide ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1.5 px-2 rounded-lg whitespace-nowrap transition-colors ${
              isGuide ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>راهنمای استفاده</span>
          </Link>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1.5 px-2 rounded-lg whitespace-nowrap hover:text-accent transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>دعوت دوستان</span>
          </button>
          {onOpenFeedback && (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1.5 px-2 rounded-lg whitespace-nowrap hover:text-accent transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>پیشنهاد و بازخورد</span>
            </button>
          )}
          <Link
            to="/stats"
            aria-current={isStats ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1.5 px-2 rounded-lg whitespace-nowrap transition-colors ${
              isStats ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>آمار و گاه‌شمار</span>
          </Link>
          <Link
            to="/about"
            aria-current={isAbout ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1.5 px-2 rounded-lg whitespace-nowrap transition-colors ${
              isAbout ? 'text-accent font-semibold' : 'hover:text-accent'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>دربارهٔ پایگاه</span>
          </Link>
        </nav>
      </div>

      {inviteOpen && (
        <Suspense fallback={null}>
          <InviteModal
            defaultTarget={isGuide ? 'guide' : 'home'}
            onClose={() => setInviteOpen(false)}
          />
        </Suspense>
      )}
    </footer>
  );
}
