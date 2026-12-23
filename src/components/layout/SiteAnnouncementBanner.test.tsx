import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import SiteAnnouncementBanner, { SiteBannerStrip } from './SiteAnnouncementBanner';
import type { PublicAppSettings } from '../../hooks/usePublicAppSettings';

const mockUsePublicAppSettings = vi.fn<() => { settings: PublicAppSettings; isLoading: boolean }>();

vi.mock('../../hooks/usePublicAppSettings', async () => {
  const actual = await vi.importActual<typeof import('../../hooks/usePublicAppSettings')>(
    '../../hooks/usePublicAppSettings'
  );
  return {
    ...actual,
    usePublicAppSettings: () => mockUsePublicAppSettings(),
  };
});

describe('SiteAnnouncementBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('renders active banner with internal link and persists dismissal in sessionStorage', async () => {
    const user = userEvent.setup();
    mockUsePublicAppSettings.mockReturnValue({
      isLoading: false,
      settings: {
        guestSubmissionsEnabled: true,
        contactRelayPaused: false,
        siteBanner: {
          enabled: true,
          tone: 'info',
          message: 'به‌روزرسانی جدید کاتالوگ منتشر شد.',
          link_label: 'مشاهدهٔ راهنما',
          link_url: '/guide',
          expires_at: null,
        },
      },
    });

    render(
      <MemoryRouter>
        <SiteAnnouncementBanner />
      </MemoryRouter>
    );

    expect(screen.getByText('به‌روزرسانی جدید کاتالوگ منتشر شد.')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'مشاهدهٔ راهنما' });
    expect(link).toHaveAttribute('href', '/guide');

    await user.click(screen.getByRole('button', { name: 'بستن اعلان سراسری' }));
    expect(screen.queryByText('به‌روزرسانی جدید کاتالوگ منتشر شد.')).not.toBeInTheDocument();
  });

  it('hides banner when expires_at is in the past', () => {
    mockUsePublicAppSettings.mockReturnValue({
      isLoading: false,
      settings: {
        guestSubmissionsEnabled: true,
        contactRelayPaused: false,
        siteBanner: {
          enabled: true,
          tone: 'warning',
          message: 'اطلاعیهٔ منقضی‌شده',
          link_label: '',
          link_url: '',
          expires_at: '2020-01-01T00:00:00.000Z',
        },
      },
    });

    render(
      <MemoryRouter>
        <SiteAnnouncementBanner />
      </MemoryRouter>
    );

    expect(screen.queryByText('اطلاعیهٔ منقضی‌شده')).not.toBeInTheDocument();
  });

  it('strips unsafe javascript: URLs from SiteBannerStrip', () => {
    render(
      <MemoryRouter>
        <SiteBannerStrip
          banner={{
            enabled: true,
            tone: 'warning',
            message: 'اعلان امن',
            link_label: 'لینک ناامن',
            link_url: 'javascript:alert(1)',
            expires_at: null,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('اعلان امن')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
