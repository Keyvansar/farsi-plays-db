// Pure, runtime-agnostic request handler for submit-guest-intake Edge Function.
// Routes anonymous guest submissions and error reports through a per-IP
// rate-limited server endpoint so a single abusive visitor cannot exhaust a
// shared global bucket for legitimate guests.
// Tested natively under Deno in CI and under Vitest locally.

import {
  defaultGetEnv,
  getCorsHeaders,
  jsonResponse,
  readJsonObjectWithLimit,
  UUID_RE,
  type EnvGetter,
} from '../_shared/http.ts';

export const ALLOWED_GUEST_ACTION_TYPES = [
  'new_submission',
  'edit_suggestion',
  'delete_suggestion',
  'flag',
  'site_feedback',
] as const;

export type GuestActionType = (typeof ALLOWED_GUEST_ACTION_TYPES)[number];

export const ALLOWED_FEEDBACK_CATEGORIES = [
  'feature_request',
  'bug_report',
  'general_idea',
] as const;

export type SiteFeedbackCategory = (typeof ALLOWED_FEEDBACK_CATEGORIES)[number];

export const MAX_GUEST_PAYLOAD_BYTES = 32_768;
export const MAX_GUEST_REQUEST_BYTES = 40_960;
export const DUPLICATE_WINDOW_SECONDS = 60;
export const FEEDBACK_DUPLICATE_WINDOW_SECONDS = 120;

const SAFE_PAGE_PATH_RE = /^\/(?:[^/][a-zA-Z0-9/_?&=%+.-]*)?$/;

export const GUEST_RATE_LIMITS = {
  submission: {
    perIp: { maxHits: 25, windowSeconds: 600 },
    unknownIp: { maxHits: 10, windowSeconds: 600 },
    global: { maxHits: 200, windowSeconds: 300 },
  },
  flag: {
    perIp: { maxHits: 10, windowSeconds: 600 },
    unknownIp: { maxHits: 5, windowSeconds: 600 },
    global: { maxHits: 100, windowSeconds: 300 },
  },
  feedback: {
    perIp: { maxHits: 3, windowSeconds: 900 },
    unknownIp: { maxHits: 2, windowSeconds: 900 },
    global: { maxHits: 60, windowSeconds: 300 },
  },
} as const;

export interface GuestFeedbackPayload {
  category: SiteFeedbackCategory;
  title: string;
  description: string;
  pagePath: string | null;
  guestContact: string | null;
}

export interface GuestIntakeAdminClient {
  isGuestSubmissionsEnabled: () => Promise<{
    enabled: boolean;
    error: { message?: string } | null;
  }>;
  checkThrottle: (params: {
    bucketKey: string;
    maxHits: number;
    windowSeconds: number;
  }) => Promise<{ allowed: boolean | null; error: { message?: string } | null }>;
  hasRecentDuplicate: (params: {
    actionType: Exclude<GuestActionType, 'site_feedback'>;
    editionId: string | null;
    fieldName: string | null;
    payload: Record<string, unknown>;
    windowSeconds: number;
  }) => Promise<{ duplicate: boolean; error: { message?: string } | null }>;
  insertGuestSubmission: (params: {
    actionType: Exclude<GuestActionType, 'site_feedback'>;
    editionId: string | null;
    fieldName: string | null;
    payload: Record<string, unknown>;
  }) => Promise<{ error: { message?: string } | null }>;
  hasRecentFeedbackDuplicate?: (params: {
    category: SiteFeedbackCategory;
    title: string;
    description: string;
    windowSeconds: number;
  }) => Promise<{ duplicate: boolean; error: { message?: string } | null }>;
  insertGuestFeedback?: (
    params: GuestFeedbackPayload,
  ) => Promise<{ error: { message?: string } | null }>;
}

export interface SubmitGuestIntakeDeps {
  getEnv?: EnvGetter;
  createAdminClient: (supabaseUrl: string, serviceRoleKey: string) => GuestIntakeAdminClient;
  hashIp?: (ip: string, salt: string) => Promise<string>;
  logError?: (message: string, detail?: unknown) => void;
}

const IPV4_RE = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6_RE = /^[0-9a-f:]{2,45}$/i;

/**
 * Expands a valid IPv6 literal into its canonical `/64` network prefix
 * (`hhhh:hhhh:hhhh:hhhh::/64`) so rotating host/interface IDs within a single
 * residential or mobile `/64` allocation cannot bypass per-IP rate limits.
 */
export function normalizeIpv6ToPrefix64(rawIpv6: string): string | null {
  const addr = rawIpv6.trim().toLowerCase();
  if (!addr || !addr.includes(':') || !IPV6_RE.test(addr)) return null;

  const doubleColonParts = addr.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseGroups = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(':');
    const out: number[] = [];
    for (const tok of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
      out.push(parseInt(tok, 16));
    }
    return out;
  };

  let hextets: number[];
  if (doubleColonParts.length === 2) {
    const left = parseGroups(doubleColonParts[0]);
    const right = parseGroups(doubleColonParts[1]);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    hextets = [...left, ...new Array<number>(missing).fill(0), ...right];
  } else {
    const groups = parseGroups(addr);
    if (!groups || groups.length !== 8) return null;
    hextets = groups;
  }

  return `${hextets
    .slice(0, 4)
    .map((n) => n.toString(16).padStart(4, '0'))
    .join(':')}::/64`;
}

function normalizeIpCandidate(raw: string): string | null {
  let candidate = raw.trim();
  if (!candidate) return null;

  // Strip surrounding brackets on IPv6 literals like "[2001:db8::1]:443"
  if (candidate.startsWith('[')) {
    const endBracket = candidate.indexOf(']');
    if (endBracket > 1) {
      candidate = candidate.slice(1, endBracket);
    }
  } else if (candidate.includes('.') && candidate.includes(':')) {
    // Strip IPv4:port or unwrap IPv6-mapped IPv4 (::ffff:1.2.3.4)
    if (candidate.toLowerCase().startsWith('::ffff:')) {
      candidate = candidate.slice(7);
    } else {
      const lastColon = candidate.lastIndexOf(':');
      candidate = candidate.slice(0, lastColon);
    }
  }

  // Strip optional IPv6 zone identifier (%eth0)
  const zoneIdx = candidate.indexOf('%');
  if (zoneIdx > 0) {
    candidate = candidate.slice(0, zoneIdx);
  }

  candidate = candidate.trim().toLowerCase();
  if (IPV4_RE.test(candidate)) return candidate;
  if (candidate.includes(':')) {
    return normalizeIpv6ToPrefix64(candidate);
  }
  return null;
}

export interface GuestIntakeConnInfo {
  remoteAddr?: { hostname?: string } | null;
}

/**
 * Extracts the best trusted client IP address for per-IP rate limiting.
 * Trust order:
 *   1. `cf-connecting-ip` (overwritten by Cloudflare / Supabase Edge gateway)
 *   2. `x-real-ip` (set by the edge reverse proxy)
 *   3. `remoteAddr` (direct connection peer hostname from Deno.serve)
 *
 * Intentionally ignores `x-forwarded-for`, which clients can freely spoof
 * unless stripped/overwritten by every upstream hop.
 */
export function extractClientIp(req: Request, remoteAddr?: string | null): string | null {
  const directHeaders = ['cf-connecting-ip', 'x-real-ip'];
  for (const name of directHeaders) {
    const val = req.headers.get(name);
    if (val) {
      const normalized = normalizeIpCandidate(val);
      if (normalized) return normalized;
    }
  }

  if (remoteAddr) {
    const normalized = normalizeIpCandidate(remoteAddr);
    if (normalized) return normalized;
  }

  return null;
}

export async function defaultHashClientIp(ip: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAllowedActionType(value: unknown): value is GuestActionType {
  return (
    typeof value === 'string' &&
    (ALLOWED_GUEST_ACTION_TYPES as readonly string[]).includes(value)
  );
}

function isAllowedFeedbackCategory(value: unknown): value is SiteFeedbackCategory {
  return (
    typeof value === 'string' &&
    (ALLOWED_FEEDBACK_CATEGORIES as readonly string[]).includes(value)
  );
}

function parseGuestFeedbackPayload(
  payload: Record<string, unknown>,
):
  | { ok: true; honeypotTripped: true }
  | { ok: true; honeypotTripped: false; feedback: GuestFeedbackPayload }
  | { ok: false; error: string } {
  const honeypot = typeof payload.website === 'string' ? payload.website.trim() : '';
  if (honeypot.length > 0) {
    return { ok: true, honeypotTripped: true };
  }

  const rawCategory = typeof payload.category === 'string' ? payload.category.trim() : '';
  if (!isAllowedFeedbackCategory(rawCategory)) {
    return { ok: false, error: 'دسته‌بندی بازخورد معتبر نیست.' };
  }

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (title.length < 4 || title.length > 120) {
    return { ok: false, error: 'عنوان باید بین ۴ تا ۱۲۰ نویسه باشد.' };
  }

  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  if (description.length < 10 || description.length > 2000) {
    return { ok: false, error: 'توضیحات باید بین ۱۰ تا ۲۰۰۰ نویسه باشد.' };
  }

  let pagePath: string | null = null;
  if (typeof payload.page_path === 'string') {
    const trimmedPath = payload.page_path.trim();
    if (trimmedPath && trimmedPath.length <= 300 && SAFE_PAGE_PATH_RE.test(trimmedPath)) {
      pagePath = trimmedPath;
    }
  }

  let guestContact: string | null = null;
  if (typeof payload.guest_contact === 'string') {
    const trimmedContact = payload.guest_contact.trim();
    if (trimmedContact.length > 160) {
      return { ok: false, error: 'نشانی تماس نباید بیش از ۱۶۰ نویسه باشد.' };
    }
    guestContact = trimmedContact || null;
  }

  return {
    ok: true,
    honeypotTripped: false,
    feedback: {
      category: rawCategory,
      title,
      description,
      pagePath,
      guestContact,
    },
  };
}

export function createSubmitGuestIntakeHandler(deps: SubmitGuestIntakeDeps) {
  const getEnv = deps.getEnv ?? defaultGetEnv;
  const hashIp = deps.hashIp ?? defaultHashClientIp;
  const logError = deps.logError ?? ((msg, detail) => {
    if (detail !== undefined) {
      console.error(msg, detail);
    } else {
      console.error(msg);
    }
  });
  let warnedSaltFallback = false;

  return async (req: Request, connInfo?: GuestIntakeConnInfo): Promise<Response> => {
    const corsHeaders = getCorsHeaders(req, getEnv);

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
    }

    const supabaseUrl = getEnv('SUPABASE_URL') || '';
    const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { ok: false, error: 'Server environment misconfigured' },
        500,
        corsHeaders,
      );
    }

    const bodyRes = await readJsonObjectWithLimit(req, MAX_GUEST_REQUEST_BYTES, corsHeaders, {
      tooLargeError: 'حجم اطلاعات ارسالی بیش از حد مجاز (۳۲ کیلوبایت) است.',
      invalidJsonError: 'بدنهٔ درخواست نامعتبر است.',
    });
    if (!bodyRes.ok) {
      return bodyRes.response;
    }
    const rawBody = bodyRes.data;

    const actionType = rawBody.action_type;
    if (!isAllowedActionType(actionType)) {
      return jsonResponse(
        { ok: false, error: 'نوع درخواست مهمان معتبر نیست.' },
        400,
        corsHeaders,
      );
    }

    let editionId: string | null = null;
    if (rawBody.edition_id !== undefined && rawBody.edition_id !== null && rawBody.edition_id !== '') {
      if (typeof rawBody.edition_id !== 'string' || !UUID_RE.test(rawBody.edition_id.trim())) {
        return jsonResponse(
          { ok: false, error: 'شناسهٔ اثر نامعتبر است.' },
          400,
          corsHeaders,
        );
      }
      editionId = rawBody.edition_id.trim();
    }

    let fieldName: string | null = null;
    if (rawBody.field_name !== undefined && rawBody.field_name !== null && rawBody.field_name !== '') {
      if (typeof rawBody.field_name !== 'string') {
        return jsonResponse(
          { ok: false, error: 'نام فیلد نامعتبر است.' },
          400,
          corsHeaders,
        );
      }
      const trimmedField = rawBody.field_name.trim();
      if (trimmedField.length > 120) {
        return jsonResponse(
          { ok: false, error: 'نام فیلد بیش از حد مجاز طولانی است.' },
          400,
          corsHeaders,
        );
      }
      fieldName = trimmedField || null;
    }

    if (!isPlainObject(rawBody.payload)) {
      return jsonResponse(
        { ok: false, error: 'اطلاعات ارسالی نامعتبر است.' },
        400,
        corsHeaders,
      );
    }
    const payload = rawBody.payload;

    const payloadBytes = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
    if (payloadBytes > MAX_GUEST_PAYLOAD_BYTES) {
      return jsonResponse(
        { ok: false, error: 'حجم اطلاعات ارسالی بیش از حد مجاز (۳۲ کیلوبایت) است.' },
        413,
        corsHeaders,
      );
    }

    let parsedFeedback: GuestFeedbackPayload | null = null;
    if (actionType === 'site_feedback') {
      const parsed = parseGuestFeedbackPayload(payload);
      if (!parsed.ok) {
        return jsonResponse({ ok: false, error: parsed.error }, 400, corsHeaders);
      }
      if (parsed.honeypotTripped) {
        // Silently accept honeypot-tripped automated submissions without persisting.
        return jsonResponse({ ok: true }, 200, corsHeaders);
      }
      parsedFeedback = parsed.feedback;
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);

    // 1. Respect admin kill switch for guest submissions — FAIL CLOSED on read error
    const { enabled, error: settingErr } = await adminClient.isGuestSubmissionsEnabled();
    if (settingErr || typeof enabled !== 'boolean') {
      logError(
        JSON.stringify({
          event: 'guest_intake_setting_unavailable',
          action_type: actionType,
          error: settingErr?.message || 'unexpected_non_boolean_response',
        }),
      );
      return jsonResponse(
        {
          ok: false,
          reason: 'service_unavailable',
          error: 'سرویس ثبت درخواست مهمان موقتاً در دسترس نیست. لطفاً لحظاتی دیگر تلاش کنید.',
        },
        503,
        { ...corsHeaders, 'Retry-After': '60' },
      );
    }

    if (!enabled) {
      return jsonResponse(
        {
          ok: false,
          reason: 'guest_submissions_disabled',
          error:
            actionType === 'site_feedback'
              ? 'ثبت بازخورد توسط مهمان موقتاً غیرفعال است. لطفاً وارد حساب کاربری خود شوید.'
              : 'ثبت اثر توسط مهمان موقتاً غیرفعال است. لطفاً وارد حساب کاربری خود شوید.',
        },
        403,
        corsHeaders,
      );
    }

    // 2. Per-IP hashed rate limit (isolates each visitor IP so one abuser cannot
    //    exhaust the quota for other guests) — FAIL CLOSED on DB error
    const scope =
      actionType === 'flag'
        ? 'flag'
        : actionType === 'site_feedback'
          ? 'feedback'
          : 'submission';
    const limits = GUEST_RATE_LIMITS[scope];
    const clientIp = extractClientIp(req, connInfo?.remoteAddr?.hostname ?? null);
    const configuredSalt = (getEnv('GUEST_RATE_LIMIT_SALT') || '').trim();
    if (!configuredSalt && !warnedSaltFallback) {
      warnedSaltFallback = true;
      logError(
        JSON.stringify({
          event: 'guest_rate_limit_salt_fallback',
          severity: 'warning',
          message:
            'GUEST_RATE_LIMIT_SALT is unset; falling back to SUPABASE_SERVICE_ROLE_KEY for IP hashing. Set a dedicated secret via supabase secrets set GUEST_RATE_LIMIT_SALT=...',
        }),
      );
    }
    const salt = configuredSalt || serviceRoleKey;

    let perIpBucketKey: string;
    let perIpRule: { maxHits: number; windowSeconds: number };
    if (clientIp) {
      const ipDigest = await hashIp(clientIp, salt);
      perIpBucketKey = `guest_ip:${scope}:${ipDigest}`;
      perIpRule = limits.perIp;
    } else {
      perIpBucketKey = `guest_ip:${scope}:unknown`;
      perIpRule = limits.unknownIp;
    }

    const { allowed: ipAllowed, error: ipThrottleErr } = await adminClient.checkThrottle({
      bucketKey: perIpBucketKey,
      maxHits: perIpRule.maxHits,
      windowSeconds: perIpRule.windowSeconds,
    });

    if (ipThrottleErr || typeof ipAllowed !== 'boolean') {
      logError(
        JSON.stringify({
          event: 'guest_intake_ip_throttle_unavailable',
          scope,
          error: ipThrottleErr?.message || 'unexpected_non_boolean_response',
        }),
      );
      return jsonResponse(
        {
          ok: false,
          reason: 'throttle_unavailable',
          error: 'سرویس ثبت درخواست مهمان موقتاً در دسترس نیست. لطفاً لحظاتی دیگر تلاش کنید.',
        },
        503,
        { ...corsHeaders, 'Retry-After': '60' },
      );
    }

    if (!ipAllowed) {
      return jsonResponse(
        {
          ok: false,
          reason: 'ip_rate_limited',
          error:
            scope === 'flag'
              ? 'تعداد گزارش‌های شما از حد مجاز گذشته است. لطفاً چند دقیقه صبر کنید یا وارد حساب کاربری خود شوید.'
              : scope === 'feedback'
                ? 'تعداد بازخوردهای ارسالی شما از حد مجاز گذشته است. لطفاً دقایقی دیگر تلاش کنید یا وارد حساب کاربری خود شوید.'
                : 'تعداد درخواست‌های شما از حد مجاز گذشته است. لطفاً چند دقیقه صبر کنید یا وارد حساب کاربری خود شوید.',
        },
        429,
        { ...corsHeaders, 'Retry-After': String(perIpRule.windowSeconds) },
      );
    }

    // 3. Emergency high global ceiling against distributed botnets — FAIL CLOSED
    const { allowed: globalAllowed, error: globalThrottleErr } = await adminClient.checkThrottle({
      bucketKey: `guest_global:${scope}`,
      maxHits: limits.global.maxHits,
      windowSeconds: limits.global.windowSeconds,
    });

    if (globalThrottleErr || typeof globalAllowed !== 'boolean') {
      logError(
        JSON.stringify({
          event: 'guest_intake_global_throttle_unavailable',
          scope,
          error: globalThrottleErr?.message || 'unexpected_non_boolean_response',
        }),
      );
      return jsonResponse(
        {
          ok: false,
          reason: 'throttle_unavailable',
          error: 'سرویس ثبت درخواست مهمان موقتاً در دسترس نیست. لطفاً لحظاتی دیگر تلاش کنید.',
        },
        503,
        { ...corsHeaders, 'Retry-After': '60' },
      );
    }

    if (!globalAllowed) {
      return jsonResponse(
        {
          ok: false,
          reason: 'global_rate_limited',
          error:
            scope === 'flag'
              ? 'تعداد گزارش‌های مهمان در حال حاضر بسیار زیاد است. لطفاً لحظاتی دیگر تلاش کنید یا وارد حساب کاربری خود شوید.'
              : scope === 'feedback'
                ? 'تعداد بازخوردهای مهمان در حال حاضر بسیار زیاد است. لطفاً لحظاتی دیگر تلاش کنید یا وارد حساب کاربری خود شوید.'
                : 'تعداد درخواست‌های مهمان در حال حاضر بسیار زیاد است. لطفاً لحظاتی دیگر تلاش کنید یا وارد حساب کاربری خود شوید.',
        },
        429,
        { ...corsHeaders, 'Retry-After': String(limits.global.windowSeconds) },
      );
    }

    // 4 & 5. Feedback intake branch
    if (actionType === 'site_feedback' && parsedFeedback) {
      if (!adminClient.hasRecentFeedbackDuplicate || !adminClient.insertGuestFeedback) {
        return jsonResponse(
          {
            ok: false,
            reason: 'service_unavailable',
            error: 'سرویس ثبت بازخورد مهمان موقتاً در دسترس نیست.',
          },
          503,
          { ...corsHeaders, 'Retry-After': '60' },
        );
      }

      const { duplicate: fbDuplicate, error: fbDupErr } =
        await adminClient.hasRecentFeedbackDuplicate({
          category: parsedFeedback.category,
          title: parsedFeedback.title,
          description: parsedFeedback.description,
          windowSeconds: FEEDBACK_DUPLICATE_WINDOW_SECONDS,
        });

      if (fbDupErr) {
        logError(
          JSON.stringify({
            event: 'guest_feedback_duplicate_check_failed',
            error: fbDupErr.message || 'duplicate_check_error',
          }),
        );
        return jsonResponse(
          {
            ok: false,
            reason: 'service_unavailable',
            error: 'سرویس ثبت بازخورد مهمان موقتاً در دسترس نیست. لطفاً لحظاتی دیگر تلاش کنید.',
          },
          503,
          { ...corsHeaders, 'Retry-After': '60' },
        );
      }

      if (fbDuplicate) {
        return jsonResponse(
          {
            ok: false,
            reason: 'duplicate_submission',
            error: 'این بازخورد لحظاتی پیش ثبت شده است.',
          },
          409,
          corsHeaders,
        );
      }

      const { error: fbInsertErr } = await adminClient.insertGuestFeedback(parsedFeedback);
      if (fbInsertErr) {
        logError(
          JSON.stringify({
            event: 'guest_feedback_insert_failed',
            error: fbInsertErr.message || 'insert_failed',
          }),
        );
        return jsonResponse(
          {
            ok: false,
            reason: 'insert_failed',
            error: 'خطا در ثبت بازخورد. لطفاً لحظاتی دیگر دوباره تلاش کنید.',
          },
          500,
          corsHeaders,
        );
      }

      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    // 4. Duplicate suppression within 60 seconds (catalog submissions & flags)
    const { duplicate, error: dupErr } = await adminClient.hasRecentDuplicate({
      actionType: actionType as Exclude<GuestActionType, 'site_feedback'>,
      editionId,
      fieldName,
      payload,
      windowSeconds: DUPLICATE_WINDOW_SECONDS,
    });

    if (dupErr) {
      logError(
        JSON.stringify({
          event: 'guest_intake_duplicate_check_failed',
          action_type: actionType,
          error: dupErr.message || 'duplicate_check_error',
        }),
      );
      return jsonResponse(
        {
          ok: false,
          reason: 'service_unavailable',
          error: 'سرویس ثبت درخواست مهمان موقتاً در دسترس نیست. لطفاً لحظاتی دیگر تلاش کنید.',
        },
        503,
        { ...corsHeaders, 'Retry-After': '60' },
      );
    }

    if (duplicate) {
      return jsonResponse(
        {
          ok: false,
          reason: 'duplicate_submission',
          error: 'درخواست تکراری شناسایی شد. لطفاً پیش از ارسال مجدد کمی صبر کنید.',
        },
        409,
        corsHeaders,
      );
    }

    // 5. Persist pending submission as anonymous guest (`submitted_by: null`, `status: 'pending'`)
    const { error: insertErr } = await adminClient.insertGuestSubmission({
      actionType: actionType as Exclude<GuestActionType, 'site_feedback'>,
      editionId,
      fieldName,
      payload,
    });

    if (insertErr) {
      logError(
        JSON.stringify({
          event: 'guest_intake_insert_failed',
          action_type: actionType,
          error: insertErr.message || 'insert_failed',
        }),
      );
      return jsonResponse(
        {
          ok: false,
          reason: 'insert_failed',
          error: 'خطا در ثبت درخواست. لطفاً لحظاتی دیگر دوباره تلاش کنید.',
        },
        500,
        corsHeaders,
      );
    }

    return jsonResponse({ ok: true }, 200, corsHeaders);
  };
}
