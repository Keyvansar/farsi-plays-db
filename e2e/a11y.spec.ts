import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_EDITION = {
  work_id: '11111111-1111-4111-8111-111111111111',
  edition_id: '22222222-2222-4222-8222-222222222222',
  title_fa: 'مرگ یزدگرد',
  original_title: 'Death of Yazdgerd',
  title_en: 'Death of Yazdgerd',
  source_language: 'fa',
  playwright_fa: ['بهرام بیضایی'],
  playwright_latin: ['Bahram Beyzaie'],
  translator_fa: [],
  translator_latin: [],
  publisher: 'انتشارات روشنگران',
  publication_status: 'published',
  publication_year_solar: 1398,
  original_year: 1358,
  original_year_calendar: 'solar',
  page_count: 72,
  cast_men: 4,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 6,
  synopsis: 'مجلس شاه‌کشی در آسیابی متروک در حاشیهٔ مرو.',
  is_verified: true,
  is_in_collection: false,
  edition_count: 3,
  tags: ['تراژدی'],
  total_count: 1,
};

const MOCK_ADMIN_USER = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'admin-e2e@example.com',
  email_confirmed_at: '2026-01-01T10:00:00.000Z',
  phone: '',
  confirmed_at: '2026-01-01T10:00:00.000Z',
  last_sign_in_at: '2026-12-26T08:00:00.000Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {
    display_name: 'کاربر آزمایشی مدیر',
    profile_setup_completed: true,
  },
  identities: [],
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-12-26T08:00:00.000Z',
};

function resolveBuiltSupabaseProjectRef(): string | null {
  const candidates: string[] = [];
  if (process.env.VITE_SUPABASE_URL) {
    candidates.push(process.env.VITE_SUPABASE_URL);
  }
  const headersPath = path.resolve(process.cwd(), 'dist', '_headers');
  if (fs.existsSync(headersPath)) {
    const content = fs.readFileSync(headersPath, 'utf8');
    const connectSrcMatch = content.match(/connect-src\s+([^;]+);/i);
    if (connectSrcMatch) {
      const urls = connectSrcMatch[1].match(/https?:\/\/[^\s;]+/gi) ?? [];
      candidates.push(...urls);
    }
  }
  for (const raw of candidates) {
    try {
      const hostname = new URL(raw).hostname;
      if (hostname.endsWith('.supabase.co') || hostname === '127.0.0.1' || hostname === 'localhost') {
        return hostname.split('.')[0] || null;
      }
    } catch {
      // ignore invalid candidates
    }
  }
  for (const raw of candidates) {
    try {
      const hostname = new URL(raw).hostname;
      if (hostname) return hostname.split('.')[0] || null;
    } catch {
      // ignore invalid candidates
    }
  }
  return null;
}

const BUILT_SUPABASE_PROJECT_REF = resolveBuiltSupabaseProjectRef();

function buildSyntheticSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      aud: 'authenticated',
      role: 'authenticated',
      sub: MOCK_ADMIN_USER.id,
      email: MOCK_ADMIN_USER.email,
      exp: expiresAt,
    })
  ).toString('base64url');

  return {
    access_token: `${header}.${payload}.e2e-mock-signature`,
    refresh_token: 'e2e-mock-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: MOCK_ADMIN_USER,
  };
}

async function seedAuthenticatedAdminSession(page: Page, projectRef: string) {
  const session = buildSyntheticSession();
  const storageKey = `sb-${projectRef}-auth-token`;

  await page.addInitScript(
    ({ key, serialized }) => {
      window.localStorage.setItem(key, serialized);
    },
    { key: storageKey, serialized: JSON.stringify(session) }
  );

  await page.route('**/auth/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/v1/user')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_ADMIN_USER),
      });
      return;
    }
    if (url.includes('/auth/v1/token')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(session),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });
}

async function mockCatalogEndpoints(
  page: Page,
  options: { authenticatedRole?: 'admin' | 'moderator' | 'contributor'; themePreference?: 'light' | 'dark' | 'system' } = {}
) {
  const authRole = options.authenticatedRole;
  const themePreference = options.themePreference ?? 'system';

  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rpc/get_user_role')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(authRole ?? 'guest'),
      });
      return;
    }
    if (url.includes('/rpc/get_public_app_settings')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ guest_submissions_enabled: true }),
      });
      return;
    }
    if (url.includes('/rpc/get_account_overview')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          profile: {
            user_id: MOCK_ADMIN_USER.id,
            display_name: 'کاربر آزمایشی مدیر',
            theater_roles: ['playwright', 'director'],
            city: 'تهران',
            bio: 'پژوهشگر و نمایشنامه‌نویس — متن نمونه برای بررسی خوانایی و شکست خط در نمای حساب کاربری.',
            website_url: 'https://example.com',
            social_url: null,
            theme_preference: themePreference,
            default_view_mode: 'editions',
            default_group_by_work: false,
            default_page_size: 20,
            accept_contact_requests: true,
            contact_guidance: 'برای درخواست خوانش نمایشنامه، نام گروه و شهر اجرا را ذکر کنید.',
            auto_fill_reading_dates: true,
            show_reading_stats_publicly: true,
            updated_at: '2026-12-26T08:00:00.000Z',
          },
          library: {
            total: 2,
            owned: 1,
            want_to_read: 1,
            reading: 0,
            read: 1,
            dropped: 0,
            lists_count: 1,
          },
          saved_searches_count: 1,
          contributions: {
            submissions_total: 4,
            submissions_approved: 3,
            submissions_pending: 1,
            submissions_rejected: 0,
            staged_plays: 1,
            direct_edits: 5,
          },
          claims: [
            {
              id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
              user_id: MOCK_ADMIN_USER.id,
              person_name: 'بهرام بیضایی',
              person_name_norm: 'بهرام بیضایی',
              role: 'playwright',
              verification_note: 'نشانی صفحهٔ رسمی',
              verification_url: 'https://example.com/profile',
              status: 'approved',
              review_notes: null,
              reviewed_at: '2026-12-20T09:00:00.000Z',
              created_at: '2026-12-19T09:00:00.000Z',
            },
          ],
          contacts: {
            pending_incoming: 1,
            outgoing_total: 0,
          },
        }),
      });
      return;
    }
    if (url.includes('/rpc/get_my_contact_requests')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          incoming: [
            {
              id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
              person_name: 'بهرام بیضایی',
              person_role: 'playwright',
              edition_id: MOCK_EDITION.edition_id,
              edition_title: 'مرگ یزدگرد',
              subject_type: 'read_script',
              requester_name: 'سارا احمدی',
              requester_group: 'گروه تئاتر سپید',
              requester_contact: 'sara@example.com',
              message: 'درخواست مطالعهٔ نسخهٔ نمایشی برای تمرین گروه دانشجویی در ترم بهار.',
              status: 'pending',
              response_message: null,
              shared_contact: null,
              created_at: '2026-12-25T10:00:00.000Z',
              responded_at: null,
            },
          ],
          outgoing: [],
        }),
      });
      return;
    }
    if (url.includes('/rpc/get_my_edit_history')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
            edition_id: MOCK_EDITION.edition_id,
            edition_title: 'مرگ یزدگرد',
            field_name: 'synopsis',
            old_value: 'خلاصهٔ قبلی',
            new_value: MOCK_EDITION.synopsis,
            changed_at: '2026-12-24T12:00:00.000Z',
          },
        ]),
      });
      return;
    }
    if (url.includes('/rpc/get_my_contributions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          submissions: [],
          staged_editions: [],
        }),
      });
      return;
    }
    if (url.includes('/rpc/get_my_library')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          lists: [
            {
              id: '33333333-3333-4333-8333-333333333333',
              name: 'نمایشنامه‌های پژوهشی بلند با عنوان فارسی و Latin Stress Fixture 1405',
              description: 'فهرست آزمایشی برای سنجش چیدمان و کنتراست در حالت تاریک و روشن',
              created_at: '2026-12-01T10:00:00.000Z',
              updated_at: '2026-12-20T10:00:00.000Z',
              item_count: 2,
              play_count: 2,
              book_count: 0,
            },
          ],
          tags: [
            {
              id: '44444444-4444-4444-8444-444444444444',
              name: 'پژوهش تاریخی',
              color: 'accent',
              item_count: 1,
              play_count: 1,
              book_count: 0,
            },
          ],
          entries: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              edition_id: MOCK_EDITION.edition_id,
              reading_status: 'read',
              is_owned: true,
              lending_status: 'available',
              lending_terms: 'امانت در محدودهٔ تهران برای پژوهشگران تئاتر',
              borrower_note: null,
              legacy_lending_note: null,
              personal_note: 'نسخهٔ چاپ سوم با حاشیه‌نویسی کامل',
              started_at: '2026-11-01',
              finished_at: '2026-11-05',
              created_at: '2026-11-01T08:00:00.000Z',
              updated_at: '2026-12-20T08:00:00.000Z',
              title_fa: 'مرگ یزدگرد: مجلس شاه‌کشی و پژوهش دوزبانه در ساختار تعزیه (Death of Yazdgerd — Extended Edition)',
              publisher: 'انتشارات روشنگران و مطالعات زنان',
              publication_year_solar: 1398,
              publication_year_gregorian: 2019,
              publication_status: 'published',
              translator_fa: [],
              page_count: 72,
              cast_total: 6,
              duration_minutes: 95,
              playwright_fa: ['بهرام بیضایی'],
              original_title: 'Death of Yazdgerd',
              source_language: 'fa',
              list_ids: ['33333333-3333-4333-8333-333333333333'],
              tag_ids: ['44444444-4444-4444-8444-444444444444'],
            },
            {
              id: '66666666-6666-4666-8666-666666666666',
              edition_id: '77777777-7777-4777-8777-777777777777',
              reading_status: 'want_to_read',
              is_owned: false,
              lending_status: 'private',
              lending_terms: null,
              borrower_note: null,
              legacy_lending_note: null,
              personal_note: null,
              started_at: null,
              finished_at: null,
              created_at: '2026-12-10T08:00:00.000Z',
              updated_at: '2026-12-10T08:00:00.000Z',
              title_fa: 'نمایشنامه بدون اطلاعات تکمیلی',
              publisher: null,
              publication_year_solar: null,
              publication_year_gregorian: null,
              publication_status: 'unproduced',
              translator_fa: null,
              page_count: null,
              cast_total: null,
              duration_minutes: null,
              playwright_fa: null,
              original_title: null,
              source_language: null,
              list_ids: [],
              tag_ids: [],
            },
          ],
          book_entries: [],
          goals: [
            {
              solar_year: 1405,
              target_plays: 12,
              target_pages: 1000,
              updated_at: '2026-12-01T08:00:00.000Z',
            },
          ],
          preferences: {
            auto_fill_reading_dates: true,
            show_reading_stats_publicly: true,
          },
        }),
      });
      return;
    }
    if (url.includes('/rest/v1/pending_submissions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: '88888888-8888-4888-8888-888888888888',
            action_type: 'new_submission',
            edition_id: null,
            field_name: null,
            submitted_by: MOCK_ADMIN_USER.id,
            payload: {
              title_fa: 'نمایشنامه آزمایشی بسیار طولانی با عنوان لاتین The Very Long Bilingual Stage Play Title for Moderation Queue Testing',
              playwright_fa: ['نویسنده آزمایشی'],
              source_language: 'fa',
              publication_status: 'published',
              publisher: null,
              publication_year_solar: 1404,
            },
            status: 'pending',
            submitted_at: '2026-12-25T09:00:00.000Z',
          },
        ]),
      });
      return;
    }
    if (url.includes('/rpc/get_flagged_editions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
      return;
    }
    if (url.includes('/rpc/get_person_claims_for_moderation')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
      return;
    }
    if (url.includes('/rpc/admin_get_data_quality_summary')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          totals: {
            works: 1120,
            editions: 1704,
            books: 980,
            productions: 215,
            users: 48,
            moderators: 4,
            admins: 2,
          },
          queue: {
            pending_submissions: 3,
            oldest_pending_at: '2026-12-20T10:00:00.000Z',
            pending_older_than_7d: 0,
            open_flags: 1,
            auto_hidden_editions: 0,
            pending_claims: 1,
          },
          gaps: {
            editions_missing_pub_year: 14,
            editions_missing_publisher: 9,
            editions_missing_page_count: 112,
            editions_missing_synopsis: 240,
            editions_unverified: 12,
            works_missing_original_title: 34,
            books_missing_isbn: 55,
            books_suspicious_isbn: 2,
            books_missing_publisher: 4,
          },
          duplicates: [
            {
              kind: 'edition_title',
              match_key: 'مرگ یزدگرد',
              label: 'مرگ یزدگرد — Death of Yazdgerd (Duplicate Stress Group)',
              item_count: 2,
              items: [
                {
                  id: MOCK_EDITION.edition_id,
                  title: 'مرگ یزدگرد',
                  subtitle: 'انتشارات روشنگران · ۱۳۹۸',
                  href: `/play/${MOCK_EDITION.edition_id}`,
                },
                {
                  id: '99999999-9999-4999-8999-999999999999',
                  title: 'مرگ یزدگرد (چاپ دوم)',
                  subtitle: 'بدون ناشر',
                  href: '/play/99999999-9999-4999-8999-999999999999',
                },
              ],
            },
          ],
          sample_issues: [
            {
              issue_type: 'missing_pub_year',
              record_id: MOCK_EDITION.edition_id,
              title: 'مرگ یزدگرد',
              detail: 'سال انتشار ثبت نشده است',
              href: `/play/${MOCK_EDITION.edition_id}`,
            },
          ],
        }),
      });
      return;
    }
    if (url.includes('/rpc/admin_list_users')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          total: 1,
          counts: { total: 1, admin: 1, moderator: 0, contributor: 0, suspended: 0 },
          users: [
            {
              user_id: MOCK_ADMIN_USER.id,
              email: MOCK_ADMIN_USER.email,
              display_name: 'کاربر آزمایشی مدیر',
              role: 'admin',
              role_granted_at: '2026-01-01T10:00:00.000Z',
              created_at: '2026-01-01T10:00:00.000Z',
              last_sign_in_at: '2026-12-26T08:00:00.000Z',
              city: 'تهران',
              submissions_total: 4,
              submissions_pending: 1,
              edits_total: 5,
              approved_claims: 1,
              is_suspended: false,
            },
          ],
        }),
      });
      return;
    }
    if (url.includes('/rpc/admin_list_audit_log')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, total: 0, entries: [] }),
      });
      return;
    }
    if (url.includes('/rpc/admin_get_settings')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, settings: [] }),
      });
      return;
    }
    if (url.includes('/rpc/admin_list_operations_health')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          delivery_counts: { pending: 0, sending: 0, failed: 0, sent_24h: 3 },
          failed_notifications: [],
          auto_hidden_editions: [],
          top_flagged_editions: [],
        }),
      });
      return;
    }
    if (url.includes('/rpc/admin_list_site_feedback')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          total: 0,
          counts: { total: 0, new: 0, reviewing: 0, planned: 0, done: 0, declined: 0 },
          items: [],
        }),
      });
      return;
    }
    if (url.includes('/rpc/get_catalog_stats')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totals: {
            editions: 1704,
            works: 1120,
            books: 980,
            playwrights: 410,
            translators: 265,
            publishers: 95,
          },
          by_language: [
            { key: 'fa', label: 'fa', count: 820 },
            { key: 'en', label: 'en', count: 310 },
            { key: 'fr', label: 'fr', count: 240 },
          ],
          by_decade: [
            { label: '1390s', count: 420, min_year: 1390, max_year: 1399 },
            { label: '1380s', count: 310, min_year: 1380, max_year: 1389 },
          ],
          by_written_period: [
            { label: 'معاصر (۱۳۶۰ تا کنون)', count: 520, min_year: 1981, max_year: 2026 },
          ],
          by_written_decade_solar: [
            { label: '1350s', count: 140, min_year: 1350, max_year: 1359 },
          ],
          written_year_summary: {
            works_with_year: 840,
            total_works: 1120,
            earliest_year_greg: -429,
            latest_year_greg: 2025,
          },
          top_publishers: [
            { label: 'انتشارات روشنگران و مطالعات زنان', count: 112 },
            { label: 'نشر بیدگل', count: 84 },
          ],
          top_playwrights: [{ label: 'بهرام بیضایی', count: 18 }],
          top_translators: [{ label: 'علی‌اکبر علیزاد', count: 9 }],
        }),
      });
      return;
    }

    if (url.includes('/rpc/list_people_directory')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            person_name: 'بهرام بیضایی',
            latin_names: ['Bahram Beyzaie'],
            roles: ['playwright', 'director'],
            work_count: 18,
            edition_count: 26,
            production_count: 4,
            total_count: 2,
          },
          {
            person_name: 'علی‌اکبر علیزاد',
            latin_names: ['Aliakbar Alizad'],
            roles: ['translator', 'director'],
            work_count: 9,
            edition_count: 11,
            production_count: 2,
            total_count: 2,
          },
        ]),
      });
      return;
    }

    if (url.includes('/rpc/get_publishers_directory')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            publisher_name: 'انتشارات روشنگران و مطالعات زنان',
            edition_count: 112,
            book_count: 78,
            latest_year: 1403,
            description: 'ناشر تخصصی نمایشنامه و پژوهش‌های تئاتر و ادبیات.',
            city: 'تهران',
            founded_year: '۱۳۶۲',
            website_url: 'https://example.com',
          },
          {
            publisher_name: 'نشر بیدگل',
            edition_count: 84,
            book_count: 61,
            latest_year: 1404,
            description: null,
            city: 'تهران',
            founded_year: null,
            website_url: null,
          },
        ]),
      });
      return;
    }

    if (url.includes('/rpc/search_editions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([MOCK_EDITION]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
}

async function applyTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((mode: 'light' | 'dark') => {
    window.localStorage.setItem('farsi-plays-theme', mode);
    document.documentElement.setAttribute('data-theme', mode);
  }, theme);
}

async function waitForPageSettledAndAssertAxe(page: Page, routePath: string, theme: 'light' | 'dark') {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

  // Wait for any finite entrance animations to settle so contrast is measured at final opacity
  await page.evaluate(async () => {
    const finiteAnims = document
      .getAnimations()
      .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(finiteAnims.map((anim) => anim.finished.catch(() => {})));
  });

  // Confirm requested theme is actually active before scanning contrast
  const activeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  expect(activeTheme).toBe(theme);

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.slice(0, 3).map((n) => ({
      html: n.html.slice(0, 140),
      failureSummary: n.failureSummary,
    })),
  }));

  expect(summary, `WCAG AA violations on ${routePath} (${theme}): ${JSON.stringify(summary, null, 2)}`).toEqual([]);
}

const ROUTES: Array<{ path: string; name: string; readySelector: string }> = [
  { path: '/', name: 'Homepage', readySelector: 'main' },
  { path: '/works', name: 'Catalog Workspace', readySelector: 'main' },
  { path: '/lists', name: 'Curated Lists', readySelector: 'main' },
  { path: '/guide', name: 'Interactive Guide', readySelector: 'h1' },
  { path: '/stats', name: 'Catalog Stats', readySelector: 'h1' },
  { path: '/submit', name: 'Submit Play Form', readySelector: 'h1' },
  { path: '/about', name: 'About Page', readySelector: 'h1' },
  { path: '/people', name: 'People Directory', readySelector: 'h1' },
  { path: '/publishers', name: 'Publishers Directory', readySelector: 'h1' },
  { path: '/login', name: 'Login', readySelector: 'form' },
];

const AUTH_ROUTES: Array<{ path: string; name: string; readySelector: string }> = [
  { path: '/account', name: 'Account Hub', readySelector: 'h1' },
  { path: '/library', name: 'Personal Library', readySelector: 'h1' },
  { path: '/moderate', name: 'Moderation Queue', readySelector: 'h1' },
  { path: '/admin', name: 'Admin Workspace', readySelector: 'h1' },
];

test.describe('Automated WCAG 2.2 AA Accessibility Audits (axe-core)', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const route of ROUTES) {
      test(`${route.name} (${route.path}) passes WCAG AA in ${theme} theme`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await applyTheme(page, theme);
        await mockCatalogEndpoints(page);
        await page.goto(route.path);
        await page.locator(route.readySelector).first().waitFor({ state: 'visible' });
        await waitForPageSettledAndAssertAxe(page, route.path, theme);
      });
    }
  }
});

test.describe('Authenticated WCAG 2.2 AA Accessibility Audits (axe-core)', () => {
  test.skip(
    !BUILT_SUPABASE_PROJECT_REF,
    'Skipping authenticated a11y audits because dist/ was built without VITE_SUPABASE_URL'
  );

  for (const theme of ['light', 'dark'] as const) {
    for (const route of AUTH_ROUTES) {
      test(`Authenticated ${route.name} (${route.path}) passes WCAG AA in ${theme} theme`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await applyTheme(page, theme);
        await seedAuthenticatedAdminSession(page, BUILT_SUPABASE_PROJECT_REF!);
        await mockCatalogEndpoints(page, { authenticatedRole: 'admin', themePreference: theme });
        await page.goto(route.path);
        await page.locator(route.readySelector).first().waitFor({ state: 'visible' });
        await expect(page).toHaveURL(new RegExp(`${route.path.replace('/', '\\/')}$`));
        await waitForPageSettledAndAssertAxe(page, route.path, theme);
      });
    }
  }
});

test.describe('Real-browser keyboard & focus-trap workflows', () => {
  test('QuickSearchModal traps Tab/Shift+Tab inside dialog and restores focus on Escape', async ({ page }) => {
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const trigger = page.getByRole('button', { name: /جست‌وجوی سریع|جستجوی سریع/i }).first();
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const isFocusInsideDialog = async () =>
      dialog.evaluate((el) => el.contains(document.activeElement));

    expect(await isFocusInsideDialog()).toBe(true);

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDialog(), `Tab step ${i + 1} escaped QuickSearchModal`).toBe(true);
    }

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDialog(), `Shift+Tab step ${i + 1} escaped QuickSearchModal`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('Mobile navigation drawer traps Tab/Shift+Tab and restores focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const menuTrigger = page.getByRole('button', { name: /باز کردن منو|بستن منو/i });
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-nav-drawer');
    await expect(drawer).toBeVisible();

    const isFocusInsideDrawer = async () =>
      page.evaluate(() => {
        const active = document.activeElement;
        const nav = document.getElementById('mobile-nav-drawer');
        const toggleBtn = document.querySelector('button[aria-controls="mobile-nav-drawer"]');
        return Boolean(active && ((nav && nav.contains(active)) || active === toggleBtn));
      });

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDrawer(), `Tab step ${i + 1} escaped mobile drawer`).toBe(true);
    }

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDrawer(), `Shift+Tab step ${i + 1} escaped mobile drawer`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(menuTrigger).toBeFocused();
  });

  test('Mobile navigation drawer traps Tab/Shift+Tab on tablet (768px) with sm:hidden footer excluded', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const menuTrigger = page.getByRole('button', { name: /باز کردن منو|بستن منو/i });
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-nav-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('a[href="/login"]')).toBeHidden();

    const isFocusInsideDrawer = async () =>
      page.evaluate(() => {
        const active = document.activeElement;
        const nav = document.getElementById('mobile-nav-drawer');
        const toggleBtn = document.querySelector('button[aria-controls="mobile-nav-drawer"]');
        return Boolean(active && ((nav && nav.contains(active)) || active === toggleBtn));
      });

    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDrawer(), `Tab step ${i + 1} escaped tablet mobile drawer`).toBe(true);
    }

    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDrawer(), `Shift+Tab step ${i + 1} escaped tablet mobile drawer`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(menuTrigger).toBeFocused();
  });
});
