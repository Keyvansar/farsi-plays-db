// Pure, runtime-agnostic request handler for notify-contact-request Edge Function.
// Tested natively under Deno in CI and under Vitest locally.

import { defaultGetEnv, getCorsHeaders, jsonResponse, UUID_RE, type EnvGetter } from '../_shared/http.ts';

export const SUBJECT_LABELS: Record<string, string> = {
  read_script: 'درخواست مطالعهٔ متن نمایشنامه',
  stage_rights: 'درخواست مجوز اجرا / هماهنگی حقوق اثر',
  contact_info: 'درخواست راه ارتباطی',
  collaboration: 'پیشنهاد همکاری تئاتری',
  borrow_copy: 'درخواست امانت نسخهٔ چاپی',
};

export const MAX_RECONCILE_ATTEMPTS = 5;
export const STALE_SENDING_RETRY_MS = 2 * 60 * 1000;

export interface ContactRequestRow {
  id: string;
  requester_user_id: string;
  target_user_id: string;
  person_name: string | null;
  subject_type: string;
  requester_name: string | null;
  requester_group: string | null;
  requester_contact: string | null;
  message: string | null;
  edition_id: string | null;
  status: string;
  email_notified_at: string | null;
  email_notification_status: 'pending' | 'sending' | 'sent' | 'failed';
  email_notification_attempts: number | null;
  email_notification_updated_at: string | null;
}

export interface NotifyCallerClient {
  auth: {
    getUser: () => Promise<{ data: { user: { id: string } | null }; error: { message?: string } | null }>;
  };
}

export interface NotifyAdminClient {
  checkThrottle: (params: {
    callerId: string;
    maxHits: number;
    windowSeconds: number;
  }) => Promise<{ data: unknown; error: { message?: string } | null }>;
  getOwnedContactRequest: (
    requestId: string,
    requesterUserId: string,
  ) => Promise<{ data: ContactRequestRow | null; error: { message?: string } | null }>;
  getTargetUserEmail: (
    targetUserId: string,
  ) => Promise<{ email: string; error: { message?: string } | null }>;
  claimNotificationDelivery: (params: {
    requestId: string;
    requesterUserId: string;
    expectedStatus: ContactRequestRow['email_notification_status'];
    expectedUpdatedAt: string | null;
    nextAttempts: number;
    claimTimestamp: string;
  }) => Promise<{ claimed: boolean; error: { message?: string } | null }>;
  getEditionTitle: (editionId: string) => Promise<string>;
  recordAmbiguousError: (params: {
    requestId: string;
    errorMessage: string;
    updatedAt: string;
  }) => Promise<void>;
  recordProviderFailure: (params: {
    requestId: string;
    nextStatus: 'sending' | 'failed';
    errorMessage: string;
    updatedAt: string;
  }) => Promise<void>;
  markNotificationSent: (params: {
    requestId: string;
    sentAt: string;
    providerId: string | null;
  }) => Promise<void>;
  isUserSuspended?: (
    userId: string,
  ) => Promise<{ suspended: boolean; error: { message?: string } | null }>;
  isRelayPaused?: () => Promise<{ paused: boolean; error: { message?: string } | null }>;
  isCallerAdmin?: (
    userId: string,
  ) => Promise<{ isAdmin: boolean; error: { message?: string } | null }>;
  getContactRequestById?: (
    requestId: string,
  ) => Promise<{ data: ContactRequestRow | null; error: { message?: string } | null }>;
}

export interface NotifyContactRequestDeps {
  getEnv?: EnvGetter;
  createCallerClient: (supabaseUrl: string, supabaseAnonKey: string, authHeader: string) => NotifyCallerClient;
  createAdminClient: (supabaseUrl: string, serviceRoleKey: string) => NotifyAdminClient;
  fetchImpl?: typeof fetch;
  now?: () => number;
  logError?: (message: string, detail?: unknown) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeEmailHeader(raw: string): string {
  return raw.replace(/\0/g, ' ').replace(/[\r\n]+/g, ' ').trim();
}

function truncateError(raw: string, maxLen = 240): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

export function createNotifyContactRequestHandler(deps: NotifyContactRequestDeps) {
  const getEnv = deps.getEnv ?? defaultGetEnv;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? (() => Date.now());
  const logError = deps.logError ?? ((msg, detail) => {
    if (detail !== undefined) {
      console.error(msg, detail);
    } else {
      console.error(msg);
    }
  });

  return async (req: Request): Promise<Response> => {
    const corsHeaders = getCorsHeaders(req, getEnv);

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
    }

    const supabaseUrl = getEnv('SUPABASE_URL') || '';
    const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY') || '';
    const authHeader = req.headers.get('Authorization') || '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ ok: false, error: 'Server environment misconfigured' }, 500, corsHeaders);
    }

    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ ok: false, error: 'Missing authorization token' }, 401, corsHeaders);
    }

    // Verify caller JWT strictly via Supabase Auth
    const callerClient = deps.createCallerClient(supabaseUrl, supabaseAnonKey, authHeader);
    const {
      data: { user: caller },
      error: authError,
    } = await callerClient.auth.getUser();

    if (authError || !caller) {
      return jsonResponse({ ok: false, error: 'Invalid or expired session' }, 401, corsHeaders);
    }

    let requestId = '';
    try {
      const body = (await req.json()) as { request_id?: unknown };
      if (typeof body?.request_id === 'string') {
        requestId = body.request_id.trim();
      }
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
    }

    if (!UUID_RE.test(requestId)) {
      return jsonResponse({ ok: false, error: 'Invalid request_id' }, 400, corsHeaders);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);

    // Per-caller distributed rate limit — FAIL CLOSED if throttle evaluation fails
    const { data: throttleAllowed, error: throttleErr } = await adminClient.checkThrottle({
      callerId: caller.id,
      maxHits: 10,
      windowSeconds: 600,
    });

    if (throttleErr || typeof throttleAllowed !== 'boolean') {
      logError(
        JSON.stringify({
          event: 'contact_notify_throttle_unavailable',
          caller_id: caller.id,
          request_id: requestId,
          error: throttleErr?.message || 'unexpected_non_boolean_response',
        }),
      );
      return jsonResponse(
        { ok: false, error: 'Notification service temporarily unavailable. Please try again shortly.' },
        503,
        { ...corsHeaders, 'Retry-After': '60' },
      );
    }

    if (throttleAllowed === false) {
      return jsonResponse(
        { ok: false, error: 'Too many notification attempts. Please try again later.' },
        429,
        { ...corsHeaders, 'Retry-After': '600' },
      );
    }

    // Block suspended callers (both ordinary requesters and suspended admins) — FAIL CLOSED
    if (adminClient.isUserSuspended) {
      const { suspended, error: suspErr } = await adminClient.isUserSuspended(caller.id);
      if (suspErr || typeof suspended !== 'boolean') {
        logError(
          JSON.stringify({
            event: 'contact_notify_suspension_check_unavailable',
            caller_id: caller.id,
            request_id: requestId,
            error: suspErr?.message || 'unexpected_non_boolean_response',
          }),
        );
        return jsonResponse(
          { ok: false, error: 'Notification service temporarily unavailable. Please try again shortly.' },
          503,
          { ...corsHeaders, 'Retry-After': '60' },
        );
      }
      if (suspended) {
        return jsonResponse(
          {
            ok: false,
            notified: false,
            reason: 'user_suspended',
            error: 'حساب کاربری شما موقتاً معلق شده است.',
          },
          403,
          corsHeaders,
        );
      }
    }

    // Respect admin contact-relay pause kill switch — FAIL CLOSED on lookup error
    if (adminClient.isRelayPaused) {
      const { paused, error: pauseErr } = await adminClient.isRelayPaused();
      if (pauseErr || typeof paused !== 'boolean') {
        logError(
          JSON.stringify({
            event: 'contact_notify_pause_check_unavailable',
            caller_id: caller.id,
            request_id: requestId,
            error: pauseErr?.message || 'unexpected_non_boolean_response',
          }),
        );
        return jsonResponse(
          {
            ok: false,
            notified: false,
            reason: 'relay_status_unavailable',
            error: 'بررسی وضعیت سرویس ارتباط امن موقتاً با خطا مواجه شد. لطفاً لحظاتی دیگر تلاش کنید.',
          },
          503,
          { ...corsHeaders, 'Retry-After': '60' },
        );
      }
      if (paused) {
        return jsonResponse(
          {
            ok: false,
            notified: false,
            reason: 'relay_paused',
            error: 'ارسال ایمیل‌های ارتباط امن موقتاً توسط مدیر سامانه متوقف شده است.',
          },
          503,
          { ...corsHeaders, 'Retry-After': '300' },
        );
      }
    }

    // Load contact request row scoped to caller ownership in a single query;
    // verified admins may also retry delivery for any existing request.
    let { data: contactReq, error: reqError } = await adminClient.getOwnedContactRequest(
      requestId,
      caller.id,
    );

    if ((!contactReq || reqError) && adminClient.isCallerAdmin && adminClient.getContactRequestById) {
      const { isAdmin: callerIsAdmin, error: adminRoleErr } = await adminClient.isCallerAdmin(caller.id);
      if (adminRoleErr) {
        logError('Failed verifying admin role in notify-contact-request:', adminRoleErr.message);
        return jsonResponse(
          { ok: false, error: 'Authorization check failed' },
          503,
          { ...corsHeaders, 'Retry-After': '60' },
        );
      }
      if (callerIsAdmin) {
        const adminLookup = await adminClient.getContactRequestById(requestId);
        contactReq = adminLookup.data;
        reqError = adminLookup.error;
      }
    }

    if (reqError || !contactReq) {
      return jsonResponse({ ok: false, error: 'Forbidden' }, 403, corsHeaders);
    }

    // Fast-path idempotency check before external lookups
    if (
      contactReq.email_notification_status === 'sent' ||
      (contactReq.email_notified_at && contactReq.email_notification_status !== 'sending')
    ) {
      return jsonResponse({ ok: true, notified: false, reason: 'already_notified' }, 200, corsHeaders);
    }

    const attempts = Number(contactReq.email_notification_attempts || 0);
    if (attempts >= MAX_RECONCILE_ATTEMPTS) {
      return jsonResponse({ ok: false, notified: false, reason: 'max_attempts_exceeded' }, 429, corsHeaders);
    }

    // Allow safe idempotent retry/reconciliation of stale 'sending' records using the exact same
    // Resend Idempotency-Key so ambiguous network timeouts never double-send.
    const isStaleSending =
      contactReq.email_notification_status === 'sending' &&
      Boolean(contactReq.email_notification_updated_at) &&
      now() - new Date(contactReq.email_notification_updated_at as string).getTime() >= STALE_SENDING_RETRY_MS;

    if (contactReq.email_notification_status === 'sending' && !isStaleSending) {
      return jsonResponse({ ok: true, notified: false, reason: 'delivery_in_progress' }, 202, corsHeaders);
    }

    const resendApiKey = (getEnv('RESEND_API_KEY') || '').trim();
    const fromEmail = (getEnv('CONTACT_RELAY_FROM_EMAIL') || '').trim();
    const appPublicUrl = (getEnv('APP_PUBLIC_URL') || '').trim().replace(/\/+$/, '');

    if (!resendApiKey || !fromEmail) {
      return jsonResponse(
        { ok: true, notified: false, reason: 'email_provider_not_configured' },
        200,
        corsHeaders,
      );
    }

    // Resolve target user email strictly server-side
    const { email: recipientEmail, error: targetErr } = await adminClient.getTargetUserEmail(
      contactReq.target_user_id,
    );

    if (targetErr || !recipientEmail) {
      return jsonResponse({ ok: true, notified: false, reason: 'recipient_unavailable' }, 200, corsHeaders);
    }

    // Atomically transition pending/failed (or stale sending) -> sending
    const claimTimestamp = new Date(now()).toISOString();
    const nextAttempts = attempts + 1;

    const { claimed, error: claimErr } = await adminClient.claimNotificationDelivery({
      requestId,
      requesterUserId: contactReq.requester_user_id,
      expectedStatus: contactReq.email_notification_status,
      expectedUpdatedAt:
        contactReq.email_notification_status === 'sending'
          ? contactReq.email_notification_updated_at
          : null,
      nextAttempts,
      claimTimestamp,
    });

    if (claimErr) {
      logError('Failed to claim notification lock:', claimErr.message);
      return jsonResponse({ ok: false, notified: false, reason: 'claim_failed' }, 500, corsHeaders);
    }

    if (!claimed) {
      return jsonResponse({ ok: true, notified: false, reason: 'already_notified' }, 200, corsHeaders);
    }

    const editionTitle = contactReq.edition_id
      ? await adminClient.getEditionTitle(contactReq.edition_id)
      : '';

    const subjectLabel = SUBJECT_LABELS[contactReq.subject_type] || 'درخواست تماس جدید';
    const emailSubject = sanitizeEmailHeader(
      editionTitle
        ? `${subjectLabel} — «${editionTitle}»`
        : `${subjectLabel} در بانک اطلاعات نمایشنامه‌های فارسی`,
    );

    const fallbackRecipientName =
      contactReq.subject_type === 'borrow_copy' ? 'کاربر' : 'نمایشنامه‌نویس';
    const safePersonName = escapeHtml(String(contactReq.person_name || fallbackRecipientName));
    const safeRequesterName = escapeHtml(String(contactReq.requester_name || 'کاربر'));
    const safeRequesterGroup = contactReq.requester_group
      ? escapeHtml(String(contactReq.requester_group))
      : '';
    const safeRequesterContact = contactReq.requester_contact
      ? escapeHtml(String(contactReq.requester_contact))
      : '';
    const safeEditionTitle = editionTitle ? escapeHtml(editionTitle) : '';
    const safeMessage = escapeHtml(String(contactReq.message || '')).replace(/\n/g, '<br />');
    const dashboardUrl = appPublicUrl ? `${appPublicUrl}/account` : '';

    const html = `<!doctype html>
<html lang="fa" dir="rtl">
<body style="font-family: Tahoma, Arial, sans-serif; background:#f8f9fa; color:#102226; padding:24px; direction:rtl; text-align:right;">
  <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #d9e2e5; border-radius:12px; padding:24px;">
    <h1 style="font-size:18px; margin:0 0 12px; color:#0f4c5c;">${escapeHtml(subjectLabel)}</h1>
    <p style="font-size:14px; line-height:1.8; margin:0 0 16px;">
      سلام ${safePersonName} عزیز،<br />
      یک درخواست جدید از طریق سامانهٔ تماس امن بانک اطلاعات نمایشنامه‌های فارسی برای شما ثبت شده است. نشانی ایمیل شما نزد سامانه محفوظ است و در اختیار ارسال‌کننده قرار نگرفته است.
    </p>
    <div style="background:#f3f6f7; border:1px solid #d9e2e5; border-radius:8px; padding:14px; font-size:13px; line-height:1.9; margin-bottom:16px;">
      <div><strong>فرستنده:</strong> ${safeRequesterName}${safeRequesterGroup ? ` (${safeRequesterGroup})` : ''}</div>
      ${safeEditionTitle ? `<div><strong>نمایشنامهٔ مرتبط:</strong> «${safeEditionTitle}»</div>` : ''}
      ${safeRequesterContact ? `<div><strong>راه ارتباطی پیشنهادی فرستنده:</strong> <span dir="ltr">${safeRequesterContact}</span></div>` : ''}
      <div style="margin-top:10px; padding-top:10px; border-top:1px solid #d9e2e5;">
        <strong>متن پیام:</strong><br />
        ${safeMessage}
      </div>
    </div>
    ${
      dashboardUrl
        ? `<p style="margin:0 0 12px;">
            <a href="${escapeHtml(dashboardUrl)}" style="display:inline-block; background:#0f4c5c; color:#ffffff; text-decoration:none; padding:10px 18px; border-radius:8px; font-size:13px; font-weight:bold;">
              مشاهده و پاسخ در حساب کاربری
            </a>
          </p>`
        : ''
    }
    <p style="font-size:12px; color:#52656b; margin:16px 0 0; line-height:1.7;">
      برای حفظ حریم خصوصی، پاسخ خود را از بخش «درخواست‌های تماس و امانت» در حساب کاربری ثبت کنید تا فقط اطلاعاتی که مایلید با فرستنده به اشتراک گذاشته شود.
    </p>
  </div>
</body>
</html>`;

    const text = [
      subjectLabel,
      '',
      `فرستنده: ${contactReq.requester_name}${contactReq.requester_group ? ` (${contactReq.requester_group})` : ''}`,
      editionTitle ? `نمایشنامه: ${editionTitle}` : '',
      contactReq.requester_contact ? `راه ارتباطی فرستنده: ${contactReq.requester_contact}` : '',
      '',
      'پیام:',
      String(contactReq.message || ''),
      '',
      dashboardUrl ? `پاسخ در حساب کاربری: ${dashboardUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    // Deterministic provider idempotency key ensures that retries after ambiguous
    // network timeouts return the original delivery without sending a duplicate email.
    const idempotencyKey = `contact-request-${requestId}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    let resendResp: Response;
    try {
      resendResp = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipientEmail],
          subject: emailSubject,
          html,
          text,
        }),
        signal: controller.signal,
      });
    } catch (err) {
      // Ambiguous failure: Resend may have accepted the email before the response dropped.
      // Keep status = 'sending' (never reset to 'pending') so reconciliation retries reuse
      // the exact same Idempotency-Key safely.
      const errMsg = truncateError(err instanceof Error ? err.message : 'network_timeout');
      logError(
        JSON.stringify({
          event: 'contact_notify_ambiguous_timeout',
          request_id: requestId,
          attempts: nextAttempts,
          error: errMsg,
        }),
      );
      await adminClient.recordAmbiguousError({
        requestId,
        errorMessage: errMsg,
        updatedAt: new Date(now()).toISOString(),
      });
      return jsonResponse({ ok: false, notified: false, reason: 'email_delivery_uncertain' }, 502, corsHeaders);
    } finally {
      clearTimeout(timeoutId);
    }

    if (!resendResp.ok) {
      const isDeterministicClientFailure =
        resendResp.status >= 400 && resendResp.status < 500 && resendResp.status !== 429;
      const nextStatus: 'sending' | 'failed' = isDeterministicClientFailure ? 'failed' : 'sending';
      const errMsg = `resend_http_${resendResp.status}`;
      logError(
        JSON.stringify({
          event: 'contact_notify_provider_error',
          request_id: requestId,
          status: resendResp.status,
          next_state: nextStatus,
          attempts: nextAttempts,
        }),
      );
      await adminClient.recordProviderFailure({
        requestId,
        nextStatus,
        errorMessage: errMsg,
        updatedAt: new Date(now()).toISOString(),
      });
      return jsonResponse({ ok: false, notified: false, reason: 'email_delivery_failed' }, 502, corsHeaders);
    }

    let providerId: string | null = null;
    try {
      const payload = (await resendResp.json()) as { id?: unknown };
      if (typeof payload?.id === 'string' && payload.id.trim()) {
        providerId = payload.id.trim();
      }
    } catch {
      providerId = null;
    }

    const sentAt = new Date(now()).toISOString();
    await adminClient.markNotificationSent({
      requestId,
      sentAt,
      providerId,
    });

    return jsonResponse({ ok: true, notified: true, provider_id: providerId }, 200, corsHeaders);
  };
}
