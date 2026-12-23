import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';

export type SiteBannerTone = 'info' | 'warning' | 'success';

export interface SiteBannerConfig {
  enabled: boolean;
  tone: SiteBannerTone;
  message: string;
  link_label: string;
  link_url: string;
  expires_at: string | null;
}

export interface PublicAppSettings {
  guestSubmissionsEnabled: boolean;
  contactRelayPaused: boolean;
  siteBanner: SiteBannerConfig;
}

export const DEFAULT_SITE_BANNER: SiteBannerConfig = {
  enabled: false,
  tone: 'info',
  message: '',
  link_label: '',
  link_url: '',
  expires_at: null,
};

export const DEFAULT_PUBLIC_APP_SETTINGS: PublicAppSettings = {
  guestSubmissionsEnabled: true,
  contactRelayPaused: false,
  siteBanner: DEFAULT_SITE_BANNER,
};

export const PUBLIC_APP_SETTINGS_QUERY_KEY = ['public', 'app_settings'] as const;

export function parsePublicAppSettings(raw: unknown): PublicAppSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return DEFAULT_PUBLIC_APP_SETTINGS;
  }
  const obj = raw as Record<string, unknown>;
  const rawBanner =
    obj.site_banner && typeof obj.site_banner === 'object' && !Array.isArray(obj.site_banner)
      ? (obj.site_banner as Record<string, unknown>)
      : {};

  const rawTone = typeof rawBanner.tone === 'string' ? rawBanner.tone : 'info';
  const tone: SiteBannerTone =
    rawTone === 'warning' || rawTone === 'success' ? rawTone : 'info';

  return {
    guestSubmissionsEnabled:
      typeof obj.guest_submissions_enabled === 'boolean' ? obj.guest_submissions_enabled : true,
    contactRelayPaused:
      typeof obj.contact_relay_paused === 'boolean' ? obj.contact_relay_paused : false,
    siteBanner: {
      enabled: rawBanner.enabled === true,
      tone,
      message: typeof rawBanner.message === 'string' ? rawBanner.message.trim() : '',
      link_label: typeof rawBanner.link_label === 'string' ? rawBanner.link_label.trim() : '',
      link_url: typeof rawBanner.link_url === 'string' ? rawBanner.link_url.trim() : '',
      expires_at: typeof rawBanner.expires_at === 'string' && rawBanner.expires_at.trim()
        ? rawBanner.expires_at.trim()
        : null,
    },
  };
}

export function isSiteBannerActive(banner: SiteBannerConfig, nowMs = Date.now()): boolean {
  if (!banner.enabled || !banner.message) return false;
  if (banner.expires_at) {
    const expMs = Date.parse(banner.expires_at);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function usePublicAppSettings() {
  const query = useQuery<PublicAppSettings>({
    queryKey: PUBLIC_APP_SETTINGS_QUERY_KEY,
    queryFn: async () => {
      if (!supabase) return DEFAULT_PUBLIC_APP_SETTINGS;
      try {
        const { data, error } = await supabase.rpc('get_public_app_settings');
        if (error) return DEFAULT_PUBLIC_APP_SETTINGS;
        return parsePublicAppSettings(data);
      } catch {
        return DEFAULT_PUBLIC_APP_SETTINGS;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return {
    settings: query.data ?? DEFAULT_PUBLIC_APP_SETTINGS,
    isLoading: query.isLoading,
  };
}
