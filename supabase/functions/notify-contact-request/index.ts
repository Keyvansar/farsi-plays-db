// Supabase Edge Function: notify-contact-request
// Sends a privacy-preserving RTL Persian email notification to the target
// playwright/translator/director/holder when a new contact/borrow request is submitted.
// The recipient's email address is looked up strictly server-side and is NEVER
// exposed to the requester or returned in the HTTP response.

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import { getCorsHeaders, jsonResponse, UUID_RE } from '../_shared/http.ts';

const SUBJECT_LABELS: Record<string, string> = {
  read_script: 'درخواست مطالعهٔ متن نمایشنامه',
  stage_rights: 'درخواست مجوز اجرا / هماهنگی حقوق اثر',
  contact_info: 'درخواست راه ارتباطی',
  collaboration: 'پیشنهاد همکاری تئاتری',
  borrow_copy: 'درخواست امانت نسخهٔ چاپی',
};

const MAX_RECONCILE_ATTEMPTS = 5;
const STALE_SENDING_RETRY_MS = 2 * 60 * 1000;

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeEmailHeader(raw: string): string {
  return raw.replaceAll('\0', ' ').replace(/[\r\n]+/g, ' ').trim();
}

function truncateError(raw: string, maxLen = 240): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const authHeader = req.headers.get('Authorization') || '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ ok: false, error: 'Server environment misconfigured' }, 500, corsHeaders);
  }

  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ ok: false, error: 'Missing authorization token' }, 401, corsHeaders);
  }

  // Verify caller JWT strictly via Supabase Auth
  const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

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

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Per-caller distributed rate limit — FAIL CLOSED if throttle evaluation fails
  const { data: throttleAllowed, error: throttleErr } = await adminClient.rpc(
    'check_contact_notify_throttle',
    {
      p_caller_id: caller.id,
      p_max_hits: 10,
      p_window_seconds: 600,
    }
  );

  if (throttleErr || typeof throttleAllowed !== 'boolean') {
    console.error(
      JSON.stringify({
        event: 'contact_notify_throttle_unavailable',
        caller_id: caller.id,
        request_id: requestId,
        error: throttleErr?.message || 'unexpected_non_boolean_response',
      })
    );
    return jsonResponse(
      { ok: false, error: 'Notification service temporarily unavailable. Please try again shortly.' },
      503,
      { ...corsHeaders, 'Retry-After': '60' }
    );
  }

  if (throttleAllowed === false) {
    return jsonResponse(
      { ok: false, error: 'Too many notification attempts. Please try again later.' },
      429,
      { ...corsHeaders, 'Retry-After': '600' }
    );
  }

  // Load contact request row scoped to caller ownership in a single query
  // (avoids distinguishing 404 vs 403 for foreign/non-existent UUIDs)
  const { data: contactReq, error: reqError } = await adminClient
    .from('person_contact_requests')
    .select(
      'id, requester_user_id, target_user_id, person_name, subject_type, requester_name, requester_group, requester_contact, message, edition_id, status, email_notified_at, email_notification_status, email_notification_attempts, email_notification_updated_at'
    )
    .eq('id', requestId)
    .eq('requester_user_id', caller.id)
    .maybeSingle();

  if (reqError || !contactReq) {
    return jsonResponse({ ok: false, error: 'Forbidden' }, 403, corsHeaders);
  }

  // Fast-path idempotency check before external lookups
  if (contactReq.email_notification_status === 'sent' || (contactReq.email_notified_at && contactReq.email_notification_status !== 'sending')) {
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
    contactReq.email_notification_updated_at &&
    Date.now() - new Date(contactReq.email_notification_updated_at).getTime() >= STALE_SENDING_RETRY_MS;

  if (contactReq.email_notification_status === 'sending' && !isStaleSending) {
    return jsonResponse({ ok: true, notified: false, reason: 'delivery_in_progress' }, 202, corsHeaders);
  }

  const resendApiKey = (Deno.env.get('RESEND_API_KEY') || '').trim();
  const fromEmail = (Deno.env.get('CONTACT_RELAY_FROM_EMAIL') || '').trim();
  const appPublicUrl = (Deno.env.get('APP_PUBLIC_URL') || '').trim().replace(/\/+$/, '');

  if (!resendApiKey || !fromEmail) {
    return jsonResponse(
      { ok: true, notified: false, reason: 'email_provider_not_configured' },
      200,
      corsHeaders
    );
  }

  // Resolve target user email strictly server-side
  const { data: targetUserData, error: targetErr } = await adminClient.auth.admin.getUserById(
    contactReq.target_user_id
  );
  const recipientEmail = targetUserData?.user?.email?.trim() || '';

  if (targetErr || !recipientEmail) {
    return jsonResponse({ ok: true, notified: false, reason: 'recipient_unavailable' }, 200, corsHeaders);
  }

  // Atomically transition pending/failed (or stale sending) -> sending
  const claimTimestamp = new Date().toISOString();
  const nextAttempts = attempts + 1;

  let claimQuery = adminClient
    .from('person_contact_requests')
    .update({
      email_notification_status: 'sending',
      email_notification_attempts: nextAttempts,
      email_notification_updated_at: claimTimestamp,
    })
    .eq('id', requestId)
    .eq('requester_user_id', caller.id)
    .eq('email_notification_status', contactReq.email_notification_status);

  if (contactReq.email_notification_status === 'sending' && contactReq.email_notification_updated_at) {
    claimQuery = claimQuery.eq('email_notification_updated_at', contactReq.email_notification_updated_at);
  }

  const { data: claimedRow, error: claimErr } = await claimQuery.select('id').maybeSingle();

  if (claimErr) {
    console.error('Failed to claim notification lock:', claimErr.message);
    return jsonResponse({ ok: false, notified: false, reason: 'claim_failed' }, 500, corsHeaders);
  }

  if (!claimedRow) {
    return jsonResponse({ ok: true, notified: false, reason: 'already_notified' }, 200, corsHeaders);
  }

  let editionTitle = '';
  if (contactReq.edition_id) {
    const { data: ed } = await adminClient
      .from('farsi_editions')
      .select('title_fa')
      .eq('id', contactReq.edition_id)
      .maybeSingle();
    editionTitle = typeof ed?.title_fa === 'string' ? ed.title_fa : '';
  }

  const subjectLabel = SUBJECT_LABELS[contactReq.subject_type] || 'درخواست تماس جدید';
  const emailSubject = sanitizeEmailHeader(
    editionTitle
      ? `${subjectLabel} — «${editionTitle}»`
      : `${subjectLabel} در بانک اطلاعات نمایشنامه‌های فارسی`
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
  const safeMessage = escapeHtml(String(contactReq.message || '')).replaceAll('\n', '<br />');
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

  let resendResp: Response;
  try {
    resendResp = await fetch('https://api.resend.com/emails', {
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
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    // Ambiguous failure: Resend may have accepted the email before the response dropped.
    // Keep status = 'sending' (never reset to 'pending') so reconciliation retries reuse
    // the exact same Idempotency-Key safely.
    const errMsg = truncateError(err instanceof Error ? err.message : 'network_timeout');
    console.error(
      JSON.stringify({
        event: 'contact_notify_ambiguous_timeout',
        request_id: requestId,
        attempts: nextAttempts,
        error: errMsg,
      })
    );
    await adminClient
      .from('person_contact_requests')
      .update({
        email_notification_last_error: errMsg,
        email_notification_updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .eq('email_notification_status', 'sending');
    return jsonResponse({ ok: false, notified: false, reason: 'email_delivery_uncertain' }, 502, corsHeaders);
  }

  if (!resendResp.ok) {
    const isDeterministicClientFailure = resendResp.status >= 400 && resendResp.status < 500 && resendResp.status !== 429;
    const nextStatus = isDeterministicClientFailure ? 'failed' : 'sending';
    const errMsg = `resend_http_${resendResp.status}`;
    console.error(
      JSON.stringify({
        event: 'contact_notify_provider_error',
        request_id: requestId,
        status: resendResp.status,
        next_state: nextStatus,
        attempts: nextAttempts,
      })
    );
    await adminClient
      .from('person_contact_requests')
      .update({
        email_notification_status: nextStatus,
        email_notification_last_error: errMsg,
        email_notification_updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .eq('email_notification_status', 'sending');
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

  const sentAt = new Date().toISOString();
  await adminClient
    .from('person_contact_requests')
    .update({
      email_notified_at: sentAt,
      email_notification_status: 'sent',
      email_notification_provider_id: providerId,
      email_notification_last_error: null,
      email_notification_updated_at: sentAt,
    })
    .eq('id', requestId);

  return jsonResponse({ ok: true, notified: true, provider_id: providerId }, 200, corsHeaders);
});
