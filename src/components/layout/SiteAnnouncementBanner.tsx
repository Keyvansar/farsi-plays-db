import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  isSiteBannerActive,
  usePublicAppSettings,
  type SiteBannerConfig,
  type SiteBannerTone,
} from '../../hooks/usePublicAppSettings';
import { sanitizeUrl } from '../../utils/textUtils';

const DISMISS_STORAGE_PREFIX = 'farsi-plays-dismissed-banner:';

function getBannerFingerprint(banner: SiteBannerConfig): string {
  return `${banner.tone}|${banner.message}|${banner.link_url}|${banner.expires_at || ''}`;
}

function getSafeBannerLink(rawUrl: string): { kind: 'internal' | 'external'; href: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed === '/' || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return { kind: 'internal', href: trimmed };
  }
  const safeExternal = sanitizeUrl(trimmed);
  if (safeExternal && safeExternal !== 'about:blank') {
    return { kind: 'external', href: safeExternal };
  }
  return null;
}

const TONE_STYLES: Record<
  SiteBannerTone,
  { container: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }> }
> = {
  info: {
    container: 'bg-accent-soft/85 border-accent/35 text-ink',
    icon: Info,
  },
  warning: {
    container: 'bg-warning-soft/85 border-warning/40 text-ink',
    icon: AlertTriangle,
  },
  success: {
    container: 'bg-success-soft/85 border-success/40 text-ink',
    icon: CheckCircle2,
  },
};

export function SiteBannerStrip({
  banner,
  dismissible = true,
  onDismiss,
}: {
  banner: SiteBannerConfig;
  dismissible?: boolean;
  onDismiss?: () => void;
}) {
  const toneStyle = TONE_STYLES[banner.tone] || TONE_STYLES.info;
  const Icon = toneStyle.icon;
  const safeLink = useMemo(() => getSafeBannerLink(banner.link_url), [banner.link_url]);

  return (
    <aside
      aria-label="اعلان سراسری"
      dir="rtl"
      className={`border-b ${toneStyle.container}`}
    >
      <div
        role="status"
        aria-live="polite"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-start sm:items-center justify-between gap-3 text-xs sm:text-sm"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Icon className="w-4 h-4 shrink-0 mt-1 text-accent" strokeWidth={1.8} aria-hidden="true" />
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <p className="font-medium leading-6 break-words">{banner.message}</p>
            {safeLink && (
              safeLink.kind === 'internal' ? (
                <Link
                  to={safeLink.href}
                  className="font-semibold text-accent underline underline-offset-4 hover:opacity-85 whitespace-nowrap shrink-0"
                >
                  {banner.link_label || 'اطلاعات بیشتر'}
                </Link>
              ) : (
                <a
                  href={safeLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-accent underline underline-offset-4 hover:opacity-85 whitespace-nowrap shrink-0"
                >
                  {banner.link_label || 'اطلاعات بیشتر'}
                </a>
              )
            )}
          </div>
        </div>

        {dismissible && onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="بستن اعلان سراسری"
            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  );
}

export default function SiteAnnouncementBanner() {
  const { settings } = usePublicAppSettings();
  const banner = settings.siteBanner;
  const fingerprint = getBannerFingerprint(banner);

  const [dismissedKey, setDismissedKey] = useState<string>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.sessionStorage.getItem(DISMISS_STORAGE_PREFIX) || ''
        : '';
    } catch {
      return '';
    }
  });

  if (!isSiteBannerActive(banner) || dismissedKey === fingerprint) {
    return null;
  }

  const handleDismiss = () => {
    setDismissedKey(fingerprint);
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_PREFIX, fingerprint);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  return <SiteBannerStrip banner={banner} dismissible onDismiss={handleDismiss} />;
}
