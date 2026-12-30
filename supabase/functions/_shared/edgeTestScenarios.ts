// Runtime-agnostic behavioral test scenarios for Supabase Edge Functions.
// Executed both natively via `deno test` in CI and locally via Vitest.

import {
  createNotifyContactRequestHandler,
  STALE_SENDING_RETRY_MS,
  type ContactRequestRow,
  type NotifyAdminClient,
} from '../notify-contact-request/handler.ts';
import {
  createGetScriptSampleUrlHandler,
  SIGNED_URL_TTL_SECONDS,
  type ScriptSampleAdminClient,
  type ScriptSampleEditionRow,
} from '../get-script-sample-url/handler.ts';
import {
  createAdminUserOpsHandler,
  type AdminUserOpsAdminClient,
} from '../admin-user-ops/handler.ts';
import {
  createSubmitGuestIntakeHandler,
  GUEST_RATE_LIMITS,
  MAX_GUEST_REQUEST_BYTES,
  type GuestIntakeAdminClient,
} from '../submit-guest-intake/handler.ts';
import {
  createUploadScriptSampleHandler,
  MAX_SCRIPT_SAMPLE_BYTES,
  type UploadScriptSampleAdminClient,
} from '../upload-script-sample/handler.ts';
import { MAX_NOTIFY_BODY_BYTES } from '../notify-contact-request/handler.ts';
import { MAX_SCRIPT_SAMPLE_URL_BODY_BYTES } from '../get-script-sample-url/handler.ts';
import { MAX_ADMIN_OPS_BODY_BYTES } from '../admin-user-ops/handler.ts';

export interface EdgeTestCase {
  name: string;
  run: () => Promise<void>;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion failed: ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`,
    );
  }
}

const REQ_ID = '11111111-1111-4111-8111-111111111111';
const EDITION_ID = '22222222-2222-4222-8222-222222222222';
const CALLER_ID = '33333333-3333-4333-8333-333333333333';
const TARGET_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_USER_ID = '55555555-5555-4555-8555-555555555555';
const VALID_SAMPLE_PATH = `${CALLER_ID}/66666666-6666-4666-8666-666666666666.pdf`;

const BASE_ENV: Record<string, string> = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key-value',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-value',
  RESEND_API_KEY: 're_test_key',
  CONTACT_RELAY_FROM_EMAIL: 'noreply@farsiplays.ir',
  APP_PUBLIC_URL: 'https://farsiplays.ir',
};

function makeEnv(overrides: Record<string, string | undefined> = {}) {
  const merged = { ...BASE_ENV, ...overrides };
  return (key: string) => merged[key];
}

function makeContactRow(overrides: Partial<ContactRequestRow> = {}): ContactRequestRow {
  return {
    id: REQ_ID,
    requester_user_id: CALLER_ID,
    target_user_id: TARGET_ID,
    person_name: 'نویسنده نمونه',
    subject_type: 'read_script',
    requester_name: 'پژوهشگر نمونه',
    requester_group: 'گروه تئاتر نمونه',
    requester_contact: '@researcher',
    message: 'سلام، مایل به مطالعهٔ متن نمایشنامه هستم.',
    edition_id: EDITION_ID,
    status: 'pending',
    email_notified_at: null,
    email_notification_status: 'pending',
    email_notification_attempts: 0,
    email_notification_updated_at: null,
    ...overrides,
  };
}

function makeInMemoryNotifyHarness(options?: {
  initialRow?: ContactRequestRow | null;
  throttleResult?: { data: unknown; error: { message?: string } | null };
  callerUserId?: string | null;
  callerSuspended?: boolean;
  suspensionCheckError?: { message?: string } | null;
  relayPaused?: boolean;
  relayPauseError?: { message?: string } | null;
  callerIsAdmin?: boolean;
  adminRoleError?: { message?: string } | null;
  fetchImpl?: typeof fetch;
  now?: () => number;
  envOverrides?: Record<string, string | undefined>;
}) {
  let row: ContactRequestRow | null =
    options && 'initialRow' in options ? (options.initialRow ?? null) : makeContactRow();
  let lastError: string | null = null;
  let providerId: string | null = null;
  const resendCalls: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];

  const adminClient: NotifyAdminClient = {
    async isUserSuspended() {
      return {
        suspended: options?.callerSuspended ?? false,
        error: options?.suspensionCheckError ?? null,
      };
    },
    async isRelayPaused() {
      return {
        paused: options?.relayPaused ?? false,
        error: options?.relayPauseError ?? null,
      };
    },
    async isCallerAdmin() {
      return {
        isAdmin: options?.callerIsAdmin ?? false,
        error: options?.adminRoleError ?? null,
      };
    },
    async getContactRequestById(requestId) {
      if (!row || row.id !== requestId) {
        return { data: null, error: null };
      }
      return { data: { ...row }, error: null };
    },
    async checkThrottle() {
      return options?.throttleResult ?? { data: true, error: null };
    },
    async getOwnedContactRequest(requestId, requesterUserId) {
      if (!row || row.id !== requestId || row.requester_user_id !== requesterUserId) {
        return { data: null, error: null };
      }
      return { data: { ...row }, error: null };
    },
    async getTargetUserEmail() {
      return { email: 'playwright@example.test', error: null };
    },
    async claimNotificationDelivery({
      requestId,
      requesterUserId,
      expectedStatus,
      expectedUpdatedAt,
      nextAttempts,
      claimTimestamp,
    }) {
      if (!row || row.id !== requestId || row.requester_user_id !== requesterUserId) {
        return { claimed: false, error: null };
      }
      if (row.email_notification_status !== expectedStatus) {
        return { claimed: false, error: null };
      }
      if (expectedStatus === 'sending' && expectedUpdatedAt && row.email_notification_updated_at !== expectedUpdatedAt) {
        return { claimed: false, error: null };
      }
      row = {
        ...row,
        email_notification_status: 'sending',
        email_notification_attempts: nextAttempts,
        email_notification_updated_at: claimTimestamp,
      };
      return { claimed: true, error: null };
    },
    async getEditionTitle() {
      return 'مرگ یزدگرد';
    },
    async recordAmbiguousError({ errorMessage, updatedAt }) {
      lastError = errorMessage;
      if (row && row.email_notification_status === 'sending') {
        row = { ...row, email_notification_updated_at: updatedAt };
      }
    },
    async recordProviderFailure({ nextStatus, errorMessage, updatedAt }) {
      lastError = errorMessage;
      if (row && row.email_notification_status === 'sending') {
        row = {
          ...row,
          email_notification_status: nextStatus,
          email_notification_updated_at: updatedAt,
        };
      }
    },
    async markNotificationSent({ sentAt, providerId: pid }) {
      providerId = pid;
      lastError = null;
      if (row) {
        row = {
          ...row,
          email_notified_at: sentAt,
          email_notification_status: 'sent',
          email_notification_updated_at: sentAt,
        };
      }
    },
  };

  const defaultFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawHeaders = (init?.headers ?? {}) as Record<string, string>;
    resendCalls.push({
      url: String(input),
      headers: rawHeaders,
      body: JSON.parse(String(init?.body || '{}')) as Record<string, unknown>,
    });
    return new Response(JSON.stringify({ id: 're_msg_001' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const handler = createNotifyContactRequestHandler({
    getEnv: makeEnv(options?.envOverrides),
    createCallerClient: () => ({
      auth: {
        getUser: async () =>
          options?.callerUserId === null
            ? { data: { user: null }, error: { message: 'invalid token' } }
            : { data: { user: { id: options?.callerUserId ?? CALLER_ID } }, error: null },
      },
    }),
    createAdminClient: () => adminClient,
    fetchImpl: options?.fetchImpl ?? defaultFetch,
    now: options?.now,
    logError: () => {},
  });

  const post = (body: unknown = { request_id: REQ_ID }, authHeader = 'Bearer valid-jwt') =>
    handler(
      new Request('https://example.supabase.co/functions/v1/notify-contact-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(body),
      }),
    );

  return {
    handler,
    post,
    getRow: () => row,
    getLastError: () => lastError,
    getProviderId: () => providerId,
    resendCalls,
  };
}

function makeSignedUrlHarness(options?: {
  edition?: ScriptSampleEditionRow | null;
  publiclyVisible?: boolean;
  visibilityError?: { message: string } | null;
  callerUserId?: string | null;
  callerRole?: string | null;
  signedUrlResult?: { signedUrl: string | null; error: { message?: string } | null };
}) {
  const edition: ScriptSampleEditionRow | null =
    options && 'edition' in options
      ? (options.edition ?? null)
      : {
          id: EDITION_ID,
          script_sample_path: VALID_SAMPLE_PATH,
          submitted_by: CALLER_ID,
        };

  const signCalls: Array<{ path: string; ttl: number }> = [];

  const adminClient: ScriptSampleAdminClient = {
    async getEditionSampleInfo() {
      return { data: edition, error: null };
    },
    async isEditionPubliclyVisible() {
      return {
        data: options?.publiclyVisible ?? false,
        error: options?.visibilityError ?? null,
      };
    },
    async getUserRole() {
      return { role: options?.callerRole ?? null, error: null };
    },
    async createSignedSampleUrl(samplePath, ttlSeconds) {
      signCalls.push({ path: samplePath, ttl: ttlSeconds });
      return (
        options?.signedUrlResult ?? {
          signedUrl: `https://example.supabase.co/storage/v1/object/sign/script-samples/${samplePath}?token=abc`,
          error: null,
        }
      );
    },
  };

  const handler = createGetScriptSampleUrlHandler({
    getEnv: makeEnv(),
    createAdminClient: () => adminClient,
    createCallerClient: () => ({
      auth: {
        getUser: async () => ({
          data: { user: options?.callerUserId ? { id: options.callerUserId } : null },
        }),
      },
    }),
    logError: () => {},
  });

  const post = (body: unknown = { edition_id: EDITION_ID }, authHeader?: string) =>
    handler(
      new Request('https://example.supabase.co/functions/v1/get-script-sample-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(body),
      }),
    );

  return { handler, post, signCalls };
}

export const NOTIFY_CONTACT_REQUEST_TESTS: EdgeTestCase[] = [
  {
    name: 'fails closed with HTTP 503 and Retry-After when throttle RPC errors or returns non-boolean',
    async run() {
      const errHarness = makeInMemoryNotifyHarness({
        throttleResult: { data: null, error: { message: 'db timeout' } },
      });
      const res1 = await errHarness.post();
      assertEqual(res1.status, 503, 'Throttle RPC error must return 503');
      assertEqual(res1.headers.get('Retry-After'), '60', '503 must include Retry-After: 60');
      assertEqual(errHarness.resendCalls.length, 0, 'Provider must not be called when throttle errors');

      const badTypeHarness = makeInMemoryNotifyHarness({
        throttleResult: { data: 'unexpected', error: null },
      });
      const res2 = await badTypeHarness.post();
      assertEqual(res2.status, 503, 'Non-boolean throttle result must fail closed with 503');
      assertEqual(badTypeHarness.resendCalls.length, 0, 'Provider must not be called on non-boolean throttle');
    },
  },
  {
    name: 'returns HTTP 429 with Retry-After when caller exceeds throttle allowance',
    async run() {
      const harness = makeInMemoryNotifyHarness({
        throttleResult: { data: false, error: null },
      });
      const res = await harness.post();
      assertEqual(res.status, 429, 'Throttled caller must receive 429');
      assertEqual(res.headers.get('Retry-After'), '600', '429 must include Retry-After: 600');
      assertEqual(harness.resendCalls.length, 0, 'Throttled caller must not invoke email provider');
    },
  },
  {
    name: 'rejects unauthenticated callers (401) and foreign contact requests (403)',
    async run() {
      const noAuth = makeInMemoryNotifyHarness();
      const res401 = await noAuth.post({ request_id: REQ_ID }, '');
      assertEqual(res401.status, 401, 'Missing bearer header must return 401');

      const foreign = makeInMemoryNotifyHarness({ callerUserId: OTHER_USER_ID });
      const res403 = await foreign.post();
      assertEqual(res403.status, 403, 'Non-owner caller must receive 403');
      assertEqual(foreign.resendCalls.length, 0, 'Foreign caller must not trigger email');
    },
  },
  {
    name: 'handles simultaneous duplicate requests atomically without sending duplicate emails',
    async run() {
      const harness = makeInMemoryNotifyHarness();
      const [r1, r2] = await Promise.all([harness.post(), harness.post()]);
      const bodies = await Promise.all([r1.json(), r2.json()]);

      assertEqual(harness.resendCalls.length, 1, 'Resend must be called exactly once for concurrent duplicates');
      const notifiedCount = bodies.filter((b) => b.notified === true).length;
      const skippedCount = bodies.filter(
        (b) => b.notified === false && (b.reason === 'already_notified' || b.reason === 'delivery_in_progress'),
      ).length;
      assertEqual(notifiedCount, 1, 'Exactly one concurrent request should report notified: true');
      assertEqual(skippedCount, 1, 'Second concurrent request must be deduplicated');
      assertEqual(harness.getRow()?.email_notification_status, 'sent', 'Row must end in sent state');
      assertEqual(harness.getProviderId(), 're_msg_001', 'Provider message ID must be persisted');
    },
  },
  {
    name: 'preserves sending state on provider timeout and reconciles idempotently after stale threshold',
    async run() {
      let currentTime = Date.parse('2026-12-22T12:00:00.000Z');
      const seenKeys: string[] = [];
      let shouldTimeout = true;

      const harness = makeInMemoryNotifyHarness({
        now: () => currentTime,
        fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
          const headers = (init?.headers ?? {}) as Record<string, string>;
          seenKeys.push(headers['Idempotency-Key']);
          if (shouldTimeout) {
            throw new Error('The operation was aborted due to timeout');
          }
          return new Response(JSON.stringify({ id: 're_msg_reconciled' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }) as typeof fetch,
      });

      // Attempt 1: ambiguous network timeout -> stays 'sending', never resets to 'pending'
      const resTimeout = await harness.post();
      assertEqual(resTimeout.status, 502, 'Ambiguous timeout must return 502');
      const timeoutBody = await resTimeout.json();
      assertEqual(timeoutBody.reason, 'email_delivery_uncertain', 'Reason must be email_delivery_uncertain');
      assertEqual(harness.getRow()?.email_notification_status, 'sending', 'Timeout must keep status=sending');
      assertEqual(harness.getRow()?.email_notification_attempts, 1, 'Attempts must increment to 1');
      assert(Boolean(harness.getLastError()), 'Sanitized timeout error must be recorded');

      // Attempt 2 (30s later, before 2m stale threshold): returns 202 delivery_in_progress
      currentTime += 30_000;
      const resInProgress = await harness.post();
      assertEqual(resInProgress.status, 202, 'Fresh sending state must return 202');
      assertEqual((await resInProgress.json()).reason, 'delivery_in_progress', 'Reason must be delivery_in_progress');
      assertEqual(seenKeys.length, 1, 'Fresh sending state must not call provider again');

      // Attempt 3 (after >= 2m stale threshold): reconciles with exact same Idempotency-Key
      currentTime += STALE_SENDING_RETRY_MS;
      shouldTimeout = false;
      const resReconcile = await harness.post();
      assertEqual(resReconcile.status, 200, 'Stale sending reconciliation should succeed with 200');
      const reconcileBody = await resReconcile.json();
      assertEqual(reconcileBody.notified, true, 'Reconciliation should report notified: true');
      assertEqual(reconcileBody.provider_id, 're_msg_reconciled', 'Provider ID must be returned');
      assertEqual(seenKeys.length, 2, 'Provider should be called twice total');
      assertEqual(seenKeys[0], `contact-request-${REQ_ID}`, 'First call must use deterministic idempotency key');
      assertEqual(seenKeys[1], seenKeys[0], 'Reconciliation retry must reuse exact same idempotency key');
      assertEqual(harness.getRow()?.email_notification_status, 'sent', 'Reconciled row must transition to sent');
    },
  },
  {
    name: 'transitions deterministic 4xx to failed, preserves sending on 5xx, and enforces max attempts',
    async run() {
      let providerStatus = 422;
      const harness = makeInMemoryNotifyHarness({
        fetchImpl: (async () =>
          new Response(JSON.stringify({ message: 'invalid payload' }), { status: providerStatus })) as typeof fetch,
      });

      // Deterministic 422 -> 'failed'
      const r422 = await harness.post();
      assertEqual(r422.status, 502, 'Provider 422 must return 502');
      assertEqual(harness.getRow()?.email_notification_status, 'failed', 'Deterministic 4xx must transition to failed');
      assertEqual(harness.getLastError(), 'resend_http_422', 'Error code must be sanitized');

      // Retry from 'failed' encountering transient 503 -> stays 'sending'
      providerStatus = 503;
      const r503 = await harness.post();
      assertEqual(r503.status, 502, 'Provider 503 must return 502');
      assertEqual(harness.getRow()?.email_notification_status, 'sending', 'Transient 5xx must keep sending');
      assertEqual(harness.getLastError(), 'resend_http_503', 'Transient error must be recorded');

      // Max attempts reached (5) -> 429 max_attempts_exceeded
      const exhausted = makeInMemoryNotifyHarness({
        initialRow: makeContactRow({ email_notification_status: 'failed', email_notification_attempts: 5 }),
      });
      const rMax = await exhausted.post();
      assertEqual(rMax.status, 429, 'Exhausted attempts must return 429');
      assertEqual((await rMax.json()).reason, 'max_attempts_exceeded', 'Reason must be max_attempts_exceeded');
    },
  },
  {
    name: 'returns HTTP 503 relay_paused when contact_relay_paused kill switch is enabled',
    async run() {
      const harness = makeInMemoryNotifyHarness({ relayPaused: true });
      const res = await harness.post();
      assertEqual(res.status, 503, 'Paused contact relay must return 503');
      const body = await res.json();
      assertEqual(body.reason, 'relay_paused', 'Reason must be relay_paused');
      assertEqual(harness.resendCalls.length, 0, 'Paused relay must not call email provider');
    },
  },
  {
    name: 'allows verified admin to retry another user contact request while blocking non-admins',
    async run() {
      const adminRetry = makeInMemoryNotifyHarness({
        callerUserId: OTHER_USER_ID,
        callerIsAdmin: true,
        initialRow: makeContactRow({
          requester_user_id: CALLER_ID,
          email_notification_status: 'failed',
          email_notification_attempts: 1,
        }),
      });
      const resAdmin = await adminRetry.post();
      assertEqual(resAdmin.status, 200, 'Verified admin should be allowed to retry delivery');
      const bodyAdmin = await resAdmin.json();
      assertEqual(bodyAdmin.notified, true, 'Admin retry must deliver notification');
      assertEqual(adminRetry.resendCalls.length, 1, 'Resend should be called once on admin retry');
      assertEqual(adminRetry.getRow()?.email_notification_status, 'sent', 'Row must transition to sent');
    },
  },
  {
    name: 'blocks suspended requesters and suspended admins (403) and fails closed on suspension lookup error (503)',
    async run() {
      const suspendedRequester = makeInMemoryNotifyHarness({
        callerUserId: CALLER_ID,
        callerSuspended: true,
        initialRow: makeContactRow({
          requester_user_id: CALLER_ID,
          email_notification_status: 'pending',
        }),
      });
      const resReq = await suspendedRequester.post();
      assertEqual(resReq.status, 403, 'Suspended requester must be rejected with 403');
      const bodyReq = await resReq.json();
      assertEqual(bodyReq.reason, 'user_suspended', 'Reason must be user_suspended');
      assertEqual(suspendedRequester.resendCalls.length, 0, 'Suspended requester must never trigger email');

      const suspendedAdmin = makeInMemoryNotifyHarness({
        callerUserId: OTHER_USER_ID,
        callerIsAdmin: true,
        callerSuspended: true,
        initialRow: makeContactRow({
          requester_user_id: CALLER_ID,
          email_notification_status: 'failed',
          email_notification_attempts: 1,
        }),
      });
      const resAdmin = await suspendedAdmin.post();
      assertEqual(resAdmin.status, 403, 'Suspended admin attempting retry must be rejected with 403');
      const bodyAdmin = await resAdmin.json();
      assertEqual(bodyAdmin.reason, 'user_suspended', 'Reason must be user_suspended for suspended admin');
      assertEqual(suspendedAdmin.resendCalls.length, 0, 'Suspended admin must never trigger email');

      const suspErrHarness = makeInMemoryNotifyHarness({
        suspensionCheckError: { message: 'rpc timeout' },
      });
      const resErr = await suspErrHarness.post();
      assertEqual(resErr.status, 503, 'Suspension check DB failure must fail closed with 503');
      assertEqual(resErr.headers.get('Retry-After'), '60', '503 must include Retry-After: 60');
      assertEqual(suspErrHarness.resendCalls.length, 0, 'Suspension check error must never trigger email');
    },
  },
  {
    name: 'fails closed with HTTP 503 when contact_relay_paused lookup errors instead of sending email',
    async run() {
      const pauseErrHarness = makeInMemoryNotifyHarness({
        relayPaused: false,
        relayPauseError: { message: 'connection reset' },
      });
      const res = await pauseErrHarness.post();
      assertEqual(res.status, 503, 'Pause setting query failure must fail closed with 503');
      assertEqual(res.headers.get('Retry-After'), '60', '503 must include Retry-After: 60');
      const body = await res.json();
      assertEqual(body.reason, 'relay_status_unavailable', 'Reason must be relay_status_unavailable');
      assertEqual(pauseErrHarness.resendCalls.length, 0, 'Pause lookup error must never trigger email');
    },
  },
];

export const GET_SCRIPT_SAMPLE_URL_TESTS: EdgeTestCase[] = [
  {
    name: 'rejects non-POST methods (405) and invalid edition_id values (400)',
    async run() {
      const harness = makeSignedUrlHarness({ publiclyVisible: true });
      const getRes = await harness.handler(
        new Request('https://example.supabase.co/functions/v1/get-script-sample-url', { method: 'GET' }),
      );
      assertEqual(getRes.status, 405, 'GET must return 405');

      const badIdRes = await harness.post({ edition_id: 'not-a-uuid' });
      assertEqual(badIdRes.status, 400, 'Invalid UUID must return 400');
    },
  },
  {
    name: 'issues 5-minute signed URL for publicly visible edition without requiring authentication',
    async run() {
      const harness = makeSignedUrlHarness({ publiclyVisible: true });
      const res = await harness.post();
      assertEqual(res.status, 200, 'Public edition sample should return 200');
      const body = await res.json();
      assertEqual(body.ok, true, 'Response ok must be true');
      assertEqual(body.expires_in, SIGNED_URL_TTL_SECONDS, 'Signed URL TTL must be 300s');
      assert(typeof body.signed_url === 'string' && body.signed_url.includes(VALID_SAMPLE_PATH), 'Signed URL must reference sample path');
      assertEqual(harness.signCalls.length, 1, 'Storage signer should be called once');
    },
  },
  {
    name: 'blocks anonymous callers, anon-key bearers, and unrelated users on unverified/hidden editions (404)',
    async run() {
      const anonHarness = makeSignedUrlHarness({ publiclyVisible: false });
      const rAnon = await anonHarness.post();
      assertEqual(rAnon.status, 404, 'Anonymous caller on hidden edition must receive 404');

      const rAnonKey = await anonHarness.post({ edition_id: EDITION_ID }, `Bearer ${BASE_ENV.SUPABASE_ANON_KEY}`);
      assertEqual(rAnonKey.status, 404, 'Anon-key bearer on hidden edition must receive 404');

      const unrelatedHarness = makeSignedUrlHarness({
        publiclyVisible: false,
        callerUserId: OTHER_USER_ID,
        callerRole: 'contributor',
      });
      const rUnrelated = await unrelatedHarness.post({ edition_id: EDITION_ID }, 'Bearer user-jwt');
      assertEqual(rUnrelated.status, 404, 'Unrelated contributor on hidden edition must receive 404');
      assertEqual(unrelatedHarness.signCalls.length, 0, 'Unauthorized requests must never sign URLs');
    },
  },
  {
    name: 'allows edition owner, moderator, and admin to fetch signed URLs for unverified/hidden editions',
    async run() {
      const ownerHarness = makeSignedUrlHarness({
        publiclyVisible: false,
        callerUserId: CALLER_ID,
        callerRole: 'contributor',
      });
      const rOwner = await ownerHarness.post({ edition_id: EDITION_ID }, 'Bearer owner-jwt');
      assertEqual(rOwner.status, 200, 'Edition owner must be authorized for their unverified sample');

      const modHarness = makeSignedUrlHarness({
        publiclyVisible: false,
        callerUserId: OTHER_USER_ID,
        callerRole: 'moderator',
      });
      const rMod = await modHarness.post({ edition_id: EDITION_ID }, 'Bearer mod-jwt');
      assertEqual(rMod.status, 200, 'Moderator must be authorized for hidden/unverified sample');

      const adminHarness = makeSignedUrlHarness({
        publiclyVisible: false,
        callerUserId: OTHER_USER_ID,
        callerRole: 'admin',
      });
      const rAdmin = await adminHarness.post({ edition_id: EDITION_ID }, 'Bearer admin-jwt');
      assertEqual(rAdmin.status, 200, 'Admin must be authorized for hidden/unverified sample');
    },
  },
  {
    name: 'rejects malformed/path-traversal storage paths (404) and returns 502 on storage signer failures',
    async run() {
      const traversalHarness = makeSignedUrlHarness({
        publiclyVisible: true,
        edition: {
          id: EDITION_ID,
          script_sample_path: '../other-bucket/secret.pdf',
          submitted_by: CALLER_ID,
        },
      });
      const rTrav = await traversalHarness.post();
      assertEqual(rTrav.status, 404, 'Malformed sample path must be rejected with 404');
      assertEqual(traversalHarness.signCalls.length, 0, 'Malformed path must never reach storage signer');

      const signerErrHarness = makeSignedUrlHarness({
        publiclyVisible: true,
        signedUrlResult: { signedUrl: null, error: { message: 'storage unavailable' } },
      });
      const r502 = await signerErrHarness.post();
      assertEqual(r502.status, 502, 'Storage signing failure must return 502');
    },
  },
];

function makeAdminOpsHarness(options?: {
  callerUserId?: string | null;
  isAdmin?: boolean;
  callerSuspended?: boolean;
  targetIsAdmin?: boolean;
  roleError?: { message: string } | null;
  inviteResult?: { userId: string | null; error: { message?: string } | null };
  assignRoleError?: { message: string } | null;
  signOutError?: { message?: string } | null;
}) {
  const invitedRoles: Array<{ userId: string; role: string; grantedBy: string }> = [];
  const signedOutUsers: Array<{ userId: string; banDuration: string }> = [];
  const auditLogs: Array<{ action: string; targetId: string; reason: string | null; details: Record<string, unknown> }> = [];
  const callerId = options?.callerUserId === undefined ? CALLER_ID : options.callerUserId;

  const adminClient: AdminUserOpsAdminClient = {
    async isCallerAdmin(userId) {
      if (userId === callerId) {
        return {
          isAdmin: options?.isAdmin ?? true,
          error: options?.roleError ?? null,
        };
      }
      return {
        isAdmin: options?.targetIsAdmin ?? false,
        error: options?.roleError ?? null,
      };
    },
    async isUserSuspended(userId) {
      return {
        suspended: userId === callerId ? (options?.callerSuspended ?? false) : false,
        error: null,
      };
    },
    async inviteUserByEmail() {
      return options?.inviteResult ?? { userId: TARGET_ID, error: null };
    },
    async assignInvitedRole(params) {
      invitedRoles.push(params);
      if (options?.assignRoleError) {
        return { error: options.assignRoleError };
      }
      return { error: null };
    },
    async signOutUserGlobally(userId, banDuration) {
      if (options?.signOutError) {
        return { error: options.signOutError };
      }
      signedOutUsers.push({ userId, banDuration });
      return { error: null };
    },
    async writeAuditLog(params) {
      auditLogs.push({
        action: params.action,
        targetId: params.targetId,
        reason: params.reason,
        details: params.details,
      });
    },
  };

  const handler = createAdminUserOpsHandler({
    getEnv: makeEnv(),
    createCallerClient: () => ({
      auth: {
        getUser: async () =>
          options?.callerUserId === null
            ? { data: { user: null }, error: { message: 'invalid token' } }
            : { data: { user: { id: options?.callerUserId ?? CALLER_ID } }, error: null },
      },
    }),
    createAdminClient: () => adminClient,
    logError: () => {},
  });

  const post = (body: unknown, authHeader = 'Bearer valid-admin-jwt') =>
    handler(
      new Request('https://example.supabase.co/functions/v1/admin-user-ops', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(body),
      }),
    );

  return { handler, post, invitedRoles, signedOutUsers, auditLogs };
}

export const ADMIN_USER_OPS_TESTS: EdgeTestCase[] = [
  {
    name: 'rejects missing/invalid JWT (401) and non-admin callers (403)',
    async run() {
      const noAuth = makeAdminOpsHarness();
      const r401 = await noAuth.post({ action: 'revoke_sessions', target_user_id: TARGET_ID }, '');
      assertEqual(r401.status, 401, 'Missing bearer token must return 401');

      const badJwt = makeAdminOpsHarness({ callerUserId: null });
      const rBadJwt = await badJwt.post({ action: 'revoke_sessions', target_user_id: TARGET_ID });
      assertEqual(rBadJwt.status, 401, 'Invalid JWT must return 401');

      const nonAdmin = makeAdminOpsHarness({ isAdmin: false });
      const r403 = await nonAdmin.post({ action: 'invite_moderator', email: 'mod@example.test', role: 'moderator' });
      assertEqual(r403.status, 403, 'Non-admin caller must return 403');
      assertEqual(nonAdmin.invitedRoles.length, 0, 'Non-admin must never invite users');

      const suspendedAdmin = makeAdminOpsHarness({ isAdmin: true, callerSuspended: true });
      const rSusp = await suspendedAdmin.post({ action: 'invite_moderator', email: 'mod@example.test', role: 'moderator' });
      assertEqual(rSusp.status, 403, 'Suspended admin caller must be rejected with 403');
      assertEqual(suspendedAdmin.invitedRoles.length, 0, 'Suspended admin must never invite users');
    },
  },
  {
    name: 'validates invite email and forbids direct admin invites (400)',
    async run() {
      const harness = makeAdminOpsHarness();
      const rBadEmail = await harness.post({ action: 'invite_moderator', email: 'not-an-email', role: 'moderator' });
      assertEqual(rBadEmail.status, 400, 'Malformed email must return 400');

      const rAdminRole = await harness.post({ action: 'invite_moderator', email: 'boss@example.test', role: 'admin' });
      assertEqual(rAdminRole.status, 400, 'Inviting admin role directly must be rejected with 400');
      assertEqual(harness.invitedRoles.length, 0, 'Rejected invite must not assign roles');
    },
  },
  {
    name: 'invites moderator by email, assigns role, records audit log, and maps duplicates to 409',
    async run() {
      const okHarness = makeAdminOpsHarness();
      const res = await okHarness.post({
        action: 'invite_moderator',
        email: 'NewMod@Example.Test',
        display_name: 'ناظر جدید',
        role: 'moderator',
        reason: 'توسعهٔ تیم بررسی',
      });
      assertEqual(res.status, 200, 'Valid moderator invite must return 200');
      const body = await res.json();
      assertEqual(body.ok, true, 'Invite response ok must be true');
      assertEqual(body.role_assigned, true, 'Invite response must confirm role_assigned: true');
      assertEqual(body.email, 'newmod@example.test', 'Email must be normalized to lowercase');
      assertEqual(body.role, 'moderator', 'Assigned role must be returned');
      assertEqual(okHarness.invitedRoles.length, 1, 'Invited user role must be explicitly assigned');
      assertEqual(okHarness.auditLogs.length, 1, 'Invite must write an audit log entry');
      assertEqual(okHarness.auditLogs[0].action, 'moderator_invited', 'Audit action must be moderator_invited');
      assertEqual(okHarness.auditLogs[0].details.role_assigned, true, 'Audit log must record role_assigned: true');

      const dupHarness = makeAdminOpsHarness({
        inviteResult: { userId: null, error: { message: 'User has already been registered' } },
      });
      const rDup = await dupHarness.post({
        action: 'invite_moderator',
        email: 'existing@example.test',
        role: 'moderator',
      });
      assertEqual(rDup.status, 409, 'Already-registered email must return 409');
    },
  },
  {
    name: 'returns HTTP 502 with ok:false and role_assigned:false when role assignment fails after invite',
    async run() {
      const failRoleHarness = makeAdminOpsHarness({
        assignRoleError: { message: 'user_roles upsert failed' },
      });
      const res = await failRoleHarness.post({
        action: 'invite_moderator',
        email: 'PartialMod@Example.Test',
        role: 'moderator',
      });
      assertEqual(res.status, 502, 'Role assignment failure after invite must return 502, not 200');
      const body = await res.json();
      assertEqual(body.ok, false, 'Role assignment failure must return ok: false');
      assertEqual(body.role_assigned, false, 'Response must explicitly flag role_assigned: false');
      assertEqual(body.user_id, TARGET_ID, 'Response should include created user_id for manual follow-up');
      assert(typeof body.error === 'string' && body.error.length > 0, 'Response must include a clear error message');
      assertEqual(failRoleHarness.auditLogs.length, 1, 'Partial invite failure must still write an audit log entry');
      assertEqual(failRoleHarness.auditLogs[0].details.role_assigned, false, 'Audit log must record role_assigned: false');
    },
  },
  {
    name: 'blocks self-session revocation (400) and globally revokes target user sessions (200)',
    async run() {
      const harness = makeAdminOpsHarness({ callerUserId: CALLER_ID });
      const rSelf = await harness.post({ action: 'revoke_sessions', target_user_id: CALLER_ID });
      assertEqual(rSelf.status, 400, 'Self-revocation must return 400');
      assertEqual(harness.signedOutUsers.length, 0, 'Self-revocation must not call signOut');

      const rBadId = await harness.post({ action: 'revoke_sessions', target_user_id: 'invalid-uuid' });
      assertEqual(rBadId.status, 400, 'Invalid target UUID must return 400');

      const rBadDuration = await harness.post({
        action: 'revoke_sessions',
        target_user_id: TARGET_ID,
        ban_duration: 'forever;DROP',
      });
      assertEqual(rBadDuration.status, 400, 'Invalid ban_duration must return 400');

      const rOk = await harness.post({
        action: 'revoke_sessions',
        target_user_id: TARGET_ID,
        ban_duration: '168h',
        reason: 'تعلیق موقت به دلیل نقض قوانین',
      });
      assertEqual(rOk.status, 200, 'Valid target revocation must return 200');
      assertEqual(harness.signedOutUsers.length, 1, 'Target user must be banned/signed out');
      assertEqual(harness.signedOutUsers[0].userId, TARGET_ID, 'Signed out user ID must match target');
      assertEqual(harness.signedOutUsers[0].banDuration, '168h', 'Ban duration must match requested window');
      assertEqual(harness.auditLogs.length, 1, 'Successful session revocation must write an audit log entry');
      assertEqual(harness.auditLogs[0].action, 'sessions_revoked', 'Audit action must be sessions_revoked');
      assertEqual(harness.auditLogs[0].targetId, TARGET_ID, 'Audit targetId must match revoked user');
      assertEqual(harness.auditLogs[0].reason, 'تعلیق موقت به دلیل نقض قوانین', 'Audit reason must be recorded');
      assertEqual(harness.auditLogs[0].details.ban_duration, '168h', 'Audit details must record ban_duration');

      const rUnban = await harness.post({
        action: 'revoke_sessions',
        target_user_id: TARGET_ID,
        ban_duration: 'none',
      });
      assertEqual(rUnban.status, 200, 'Unbanning with ban_duration=none must return 200');
      assertEqual(harness.signedOutUsers[1].banDuration, 'none', 'Unban must pass none to Auth Admin API');
      assertEqual(harness.auditLogs.length, 2, 'Unbanning must also write a sessions_revoked audit entry');
      assertEqual(harness.auditLogs[1].details.ban_duration, 'none', 'Audit details must record ban_duration=none');

      const otherAdminHarness = makeAdminOpsHarness({ callerUserId: CALLER_ID, targetIsAdmin: true });
      const rOtherAdmin = await otherAdminHarness.post({
        action: 'revoke_sessions',
        target_user_id: TARGET_ID,
      });
      assertEqual(rOtherAdmin.status, 400, 'Banning another admin must return 400');
      assertEqual(otherAdminHarness.signedOutUsers.length, 0, 'Other admin must never be banned directly');
      assertEqual(otherAdminHarness.auditLogs.length, 0, 'Blocked revocation must not write an audit entry');
    },
  },
];

function makeGuestIntakeHarness(options?: {
  guestEnabled?: boolean;
  settingError?: { message?: string } | null;
  throttleError?: { message?: string } | null;
  duplicateError?: { message?: string } | null;
  insertError?: { message?: string } | null;
  envOverrides?: Record<string, string | undefined>;
}) {
  const buckets = new Map<string, number>();
  const checkedBucketKeys: string[] = [];
  const insertedRows: Array<{
    actionType: string;
    editionId: string | null;
    fieldName: string | null;
    payload: Record<string, unknown>;
  }> = [];

  const insertedFeedback: Array<{
    category: string;
    title: string;
    description: string;
    pagePath: string | null;
    guestContact: string | null;
  }> = [];

  const adminClient: GuestIntakeAdminClient = {
    async isGuestSubmissionsEnabled() {
      return {
        enabled: options?.guestEnabled ?? true,
        error: options?.settingError ?? null,
      };
    },
    async checkThrottle({ bucketKey, maxHits }) {
      checkedBucketKeys.push(bucketKey);
      if (options?.throttleError) {
        return { allowed: null, error: options.throttleError };
      }
      const next = (buckets.get(bucketKey) ?? 0) + 1;
      buckets.set(bucketKey, next);
      return { allowed: next <= maxHits, error: null };
    },
    async hasRecentDuplicate({ actionType, editionId, fieldName, payload }) {
      if (options?.duplicateError) {
        return { duplicate: false, error: options.duplicateError };
      }
      const serialized = JSON.stringify(payload);
      const duplicate = insertedRows.some(
        (r) =>
          r.actionType === actionType &&
          r.editionId === editionId &&
          r.fieldName === fieldName &&
          JSON.stringify(r.payload) === serialized,
      );
      return { duplicate, error: null };
    },
    async insertGuestSubmission(row) {
      if (options?.insertError) {
        return { error: options.insertError };
      }
      insertedRows.push(row);
      return { error: null };
    },
    async hasRecentFeedbackDuplicate({ category, title, description }) {
      if (options?.duplicateError) {
        return { duplicate: false, error: options.duplicateError };
      }
      const normTitle = title.trim().toLowerCase();
      const normDesc = description.trim().toLowerCase();
      const duplicate = insertedFeedback.some(
        (r) =>
          r.category === category &&
          r.title.trim().toLowerCase() === normTitle &&
          r.description.trim().toLowerCase() === normDesc,
      );
      return { duplicate, error: null };
    },
    async insertGuestFeedback(row) {
      if (options?.insertError) {
        return { error: options.insertError };
      }
      insertedFeedback.push(row);
      return { error: null };
    },
  };

  const errorLogs: string[] = [];

  const handler = createSubmitGuestIntakeHandler({
    getEnv: makeEnv({
      GUEST_RATE_LIMIT_SALT: 'test-salt-value',
      ...options?.envOverrides,
    }),
    createAdminClient: () => adminClient,
    logError: (msg) => {
      errorLogs.push(msg);
    },
  });

  const post = (
    body: unknown,
    headers: Record<string, string> = {},
    remoteAddr?: string,
  ) =>
    handler(
      new Request('https://example.supabase.co/functions/v1/submit-guest-intake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(body),
      }),
      remoteAddr ? { remoteAddr: { hostname: remoteAddr } } : undefined,
    );

  return { handler, post, insertedRows, insertedFeedback, checkedBucketKeys, buckets, errorLogs };
}

export const SUBMIT_GUEST_INTAKE_TESTS: EdgeTestCase[] = [
  {
    name: 'isolates per-IP rate limits so an abusive IP cannot block legitimate visitors from other IPs',
    async run() {
      const harness = makeGuestIntakeHarness();
      const limit = GUEST_RATE_LIMITS.submission.perIp.maxHits;

      for (let i = 0; i < limit; i += 1) {
        const res = await harness.post(
          {
            action_type: 'new_submission',
            payload: { title_fa: `اثر تستی ${i + 1}`, seq: i + 1 },
          },
          { 'cf-connecting-ip': '203.0.113.10' },
        );
        assertEqual(res.status, 200, `Submission #${i + 1} from IP A should succeed`);
      }

      // Next request from the same abusive IP MUST be blocked (429)
      const blocked = await harness.post(
        {
          action_type: 'new_submission',
          payload: { title_fa: 'اثر اضافه از IP مسدود', seq: limit + 1 },
        },
        { 'cf-connecting-ip': '203.0.113.10' },
      );
      assertEqual(blocked.status, 429, 'Abusive IP exceeding per-IP submission limit must receive 429');
      assertEqual(
        blocked.headers.get('Retry-After'),
        String(GUEST_RATE_LIMITS.submission.perIp.windowSeconds),
        '429 must include Retry-After matching per-IP window',
      );
      const blockedBody = await blocked.json();
      assertEqual(blockedBody.reason, 'ip_rate_limited', 'Reason must indicate per-IP rate limit');

      // Legitimate visitor from a different IP MUST still succeed!
      const otherIpRes = await harness.post(
        {
          action_type: 'new_submission',
          payload: { title_fa: 'اثر کاربر عادی از IP دیگر', seq: 1 },
        },
        { 'cf-connecting-ip': '198.51.100.42' },
      );
      assertEqual(otherIpRes.status, 200, 'Legitimate visitor from IP B must NOT be blocked by IP A');
      assertEqual(harness.insertedRows.length, limit + 1, 'Legitimate visitor submission must be inserted');

      // Verify raw IP addresses are NEVER stored in throttle bucket keys
      const ipKeys = harness.checkedBucketKeys.filter((k) => k.startsWith('guest_ip:'));
      assert(ipKeys.length > 0, 'Per-IP throttle keys must be checked');
      for (const key of ipKeys) {
        assert(!key.includes('203.0.113.10') && !key.includes('198.51.100.42'), 'Bucket keys must never contain raw IPs');
        assert(/^guest_ip:submission:[0-9a-f]{64}$/.test(key), `Expected hashed IP bucket key, got ${key}`);
      }
    },
  },
  {
    name: 'enforces separate per-IP buckets for flags vs submissions and normalizes IPv6-mapped trusted headers',
    async run() {
      const harness = makeGuestIntakeHarness();
      const flagLimit = GUEST_RATE_LIMITS.flag.perIp.maxHits;

      for (let i = 0; i < flagLimit; i += 1) {
        const res = await harness.post(
          {
            action_type: 'flag',
            edition_id: EDITION_ID,
            field_name: 'flag',
            payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: `گزارش ${i + 1}` },
          },
          // Alternate raw IPv4 and IPv6-mapped IPv4 across trusted headers to ensure they map to the same bucket
          i % 2 === 0
            ? { 'cf-connecting-ip': '203.0.113.77' }
            : { 'x-real-ip': '::ffff:203.0.113.77' },
        );
        assertEqual(res.status, 200, `Flag #${i + 1} should succeed`);
      }

      const blockedFlag = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: 'گزارش اضافی' },
        },
        { 'x-real-ip': '203.0.113.77' },
      );
      assertEqual(blockedFlag.status, 429, 'Same IP exceeding flag limit must receive 429');

      // Different IP can still flag
      const otherFlag = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'spam', description: 'گزارش از کاربر دیگر' },
        },
        { 'cf-connecting-ip': '198.51.100.99' },
      );
      assertEqual(otherFlag.status, 200, 'Different IP must still be allowed to submit flags');
    },
  },
  {
    name: 'ignores spoofed x-forwarded-for headers so attackers cannot bypass per-IP rate limits',
    async run() {
      // Case A: Attacker rotates x-forwarded-for while cf-connecting-ip stays fixed
      const harnessWithTrusted = makeGuestIntakeHarness();
      const flagLimit = GUEST_RATE_LIMITS.flag.perIp.maxHits;

      for (let i = 0; i < flagLimit; i += 1) {
        const res = await harnessWithTrusted.post(
          {
            action_type: 'flag',
            edition_id: EDITION_ID,
            field_name: 'flag',
            payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: `حمله ${i + 1}` },
          },
          {
            'cf-connecting-ip': '203.0.113.88',
            'x-forwarded-for': `198.51.100.${i + 1}, 10.0.0.1`,
          },
        );
        assertEqual(res.status, 200, `Request #${i + 1} within trusted-IP limit should pass`);
      }

      const spoofBlocked = await harnessWithTrusted.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: 'تلاش دور زدن محدودیت' },
        },
        {
          'cf-connecting-ip': '203.0.113.88',
          'x-forwarded-for': '192.0.2.250',
        },
      );
      assertEqual(spoofBlocked.status, 429, 'Rotating x-forwarded-for must NOT bypass per-IP limit when cf-connecting-ip is fixed');

      // Case B: Attacker sends ONLY spoofed x-forwarded-for with no trusted proxy header or remoteAddr
      const harnessOnlyXff = makeGuestIntakeHarness();
      const unknownLimit = GUEST_RATE_LIMITS.submission.unknownIp.maxHits;

      for (let i = 0; i < unknownLimit; i += 1) {
        const res = await harnessOnlyXff.post(
          {
            action_type: 'new_submission',
            payload: { title_fa: `ارسال جعلی ${i + 1}`, seq: i + 1 },
          },
          { 'x-forwarded-for': `192.0.2.${i + 1}` },
        );
        assertEqual(res.status, 200, `Unknown-IP submission #${i + 1} within tighter cap should succeed`);
      }

      const xffOnlyBlocked = await harnessOnlyXff.post(
        {
          action_type: 'new_submission',
          payload: { title_fa: 'ارسال جعلی اضافه', seq: unknownLimit + 1 },
        },
        { 'x-forwarded-for': '192.0.2.254' },
      );
      assertEqual(xffOnlyBlocked.status, 429, 'Untrusted x-forwarded-for alone must fall into stricter unknown-IP bucket and be blocked');
      const unknownKeys = harnessOnlyXff.checkedBucketKeys.filter((k) => k.startsWith('guest_ip:'));
      assert(
        unknownKeys.every((k) => k === 'guest_ip:submission:unknown'),
        'Untrusted x-forwarded-for must never create distinct per-IP buckets',
      );
    },
  },
  {
    name: 'falls back to connection remoteAddr when proxy headers are absent and caps undetectable IPs tightly',
    async run() {
      const harness = makeGuestIntakeHarness();
      const flagLimit = GUEST_RATE_LIMITS.flag.perIp.maxHits;

      // Client A identified only by remoteAddr (alternating raw IPv4 and IPv6-mapped IPv4)
      for (let i = 0; i < flagLimit; i += 1) {
        const res = await harness.post(
          {
            action_type: 'flag',
            edition_id: EDITION_ID,
            field_name: 'flag',
            payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: `مستقیم ${i + 1}` },
          },
          {},
          i % 2 === 0 ? '198.51.100.15' : '::ffff:198.51.100.15',
        );
        assertEqual(res.status, 200, `remoteAddr flag #${i + 1} should succeed`);
      }

      const blockedRemoteA = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: 'مستقیم اضافی' },
        },
        {},
        '198.51.100.15',
      );
      assertEqual(blockedRemoteA.status, 429, 'remoteAddr client exceeding per-IP cap must receive 429');

      // Different remoteAddr client B is isolated and still succeeds
      const allowedRemoteB = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: 'کاربر مستقیم دوم' },
        },
        {},
        '198.51.100.16',
      );
      assertEqual(allowedRemoteB.status, 200, 'Different remoteAddr client must remain isolated from client A');

      // Completely undetectable IP (no trusted headers, no remoteAddr) uses tighter unknownIp cap (5 flags)
      const unknownHarness = makeGuestIntakeHarness();
      const unknownFlagLimit = GUEST_RATE_LIMITS.flag.unknownIp.maxHits;
      for (let i = 0; i < unknownFlagLimit; i += 1) {
        const res = await unknownHarness.post(
          {
            action_type: 'flag',
            edition_id: EDITION_ID,
            field_name: 'flag',
            payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: `ناشناس ${i + 1}` },
          },
          {},
        );
        assertEqual(res.status, 200, `Unknown-IP flag #${i + 1} should succeed`);
      }

      const blockedUnknown = await unknownHarness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          field_name: 'flag',
          payload: { title_fa: 'اثر', flag_type: 'wrong_info', description: 'ناشناس اضافه' },
        },
        {},
      );
      assertEqual(blockedUnknown.status, 429, 'Undetectable IP exceeding unknownIp flag cap must receive 429');
      const body = await blockedUnknown.json();
      assertEqual(body.reason, 'ip_rate_limited', 'Unknown-IP throttle must return ip_rate_limited');
      assert(
        unknownHarness.checkedBucketKeys.includes('guest_ip:flag:unknown'),
        'Undetectable IP must be routed to guest_ip:flag:unknown bucket',
      );
    },
  },
  {
    name: 'enforces guest_submissions_enabled kill switch (403) and fails closed (503) on DB errors',
    async run() {
      const disabled = makeGuestIntakeHarness({ guestEnabled: false });
      const rDisabled = await disabled.post(
        { action_type: 'new_submission', payload: { title_fa: 'تست توقف' } },
        { 'cf-connecting-ip': '203.0.113.5' },
      );
      assertEqual(rDisabled.status, 403, 'Disabled guest submissions must return 403');
      const disabledBody = await rDisabled.json();
      assertEqual(disabledBody.reason, 'guest_submissions_disabled', 'Reason must report guest_submissions_disabled');
      assertEqual(disabled.insertedRows.length, 0, 'Disabled kill switch must not insert');

      const settingErr = makeGuestIntakeHarness({ settingError: { message: 'db timeout' } });
      const rSettingErr = await settingErr.post(
        { action_type: 'new_submission', payload: { title_fa: 'تست خطای تنظیمات' } },
        { 'cf-connecting-ip': '203.0.113.5' },
      );
      assertEqual(rSettingErr.status, 503, 'Setting lookup error must fail closed with 503');
      assertEqual(rSettingErr.headers.get('Retry-After'), '60', '503 must include Retry-After: 60');

      const throttleErr = makeGuestIntakeHarness({ throttleError: { message: 'rpc down' } });
      const rThrottleErr = await throttleErr.post(
        { action_type: 'new_submission', payload: { title_fa: 'تست خطای لیمیت' } },
        { 'cf-connecting-ip': '203.0.113.5' },
      );
      assertEqual(rThrottleErr.status, 503, 'Throttle RPC error must fail closed with 503');
      assertEqual(throttleErr.insertedRows.length, 0, 'Throttle error must never insert');
    },
  },
  {
    name: 'validates action_type, edition_id, 32 KB payload cap (413), and blocks 60s duplicates (409)',
    async run() {
      const harness = makeGuestIntakeHarness();

      const rBadAction = await harness.post(
        { action_type: 'direct_edit', payload: { title_fa: 'نامعتبر' } },
        { 'cf-connecting-ip': '203.0.113.8' },
      );
      assertEqual(rBadAction.status, 400, 'Disallowed action_type must return 400');

      const rBadUuid = await harness.post(
        { action_type: 'edit_suggestion', edition_id: 'not-a-uuid', payload: { new_value: 'x' } },
        { 'cf-connecting-ip': '203.0.113.8' },
      );
      assertEqual(rBadUuid.status, 400, 'Invalid edition_id UUID must return 400');

      const rHuge = await harness.post(
        { action_type: 'new_submission', payload: { title_fa: 'بزرگ', blob: 'x'.repeat(70_000) } },
        { 'cf-connecting-ip': '203.0.113.8' },
      );
      assertEqual(rHuge.status, 413, 'Payload exceeding 32 KB must return 413');

      const dupPayload = {
        action_type: 'edit_suggestion',
        edition_id: EDITION_ID,
        field_name: 'publisher',
        payload: { title_fa: 'مرگ یزدگرد', new_value: 'نشر روشنگران' },
      };
      const rFirst = await harness.post(dupPayload, { 'cf-connecting-ip': '203.0.113.8' });
      assertEqual(rFirst.status, 200, 'First valid edit suggestion should succeed');

      const rSecond = await harness.post(dupPayload, { 'cf-connecting-ip': '203.0.113.8' });
      assertEqual(rSecond.status, 409, 'Identical submission within 60s must be rejected with 409');
      assertEqual(harness.insertedRows.length, 1, 'Duplicate submission must not be inserted twice');
    },
  },
  {
    name: 'warns once when GUEST_RATE_LIMIT_SALT is unset and falls back to SUPABASE_SERVICE_ROLE_KEY',
    async run() {
      const harness = makeGuestIntakeHarness({
        envOverrides: { GUEST_RATE_LIMIT_SALT: '' },
      });

      const r1 = await harness.post(
        { action_type: 'new_submission', payload: { title_fa: 'اثر اول' } },
        { 'cf-connecting-ip': '203.0.113.21' },
      );
      assertEqual(r1.status, 200, 'Fallback salt must still allow valid guest submission');

      const r2 = await harness.post(
        { action_type: 'new_submission', payload: { title_fa: 'اثر دوم' } },
        { 'cf-connecting-ip': '203.0.113.22' },
      );
      assertEqual(r2.status, 200, 'Second submission with fallback salt must also succeed');

      const saltWarnings = harness.errorLogs.filter((entry) =>
        entry.includes('guest_rate_limit_salt_fallback'),
      );
      assertEqual(saltWarnings.length, 1, 'Missing GUEST_RATE_LIMIT_SALT must emit exactly one structured warning');
    },
  },
  {
    name: 'rejects oversized request bodies BEFORE JSON parsing (both declared Content-Length and chunked streams)',
    async run() {
      const harness = makeGuestIntakeHarness();
      // 1. Declared Content-Length exceeding MAX_GUEST_REQUEST_BYTES -> 413 immediately
      const headerTooLargeReq = new Request('https://example.supabase.co/functions/v1/submit-guest-intake', {
        method: 'POST',
        headers: {
          Origin: 'https://farsiplays.ir',
          'Content-Type': 'application/json',
          'Content-Length': String(MAX_GUEST_REQUEST_BYTES + 1024),
        },
        body: '{}',
      });
      const rHeader = await harness.handler(headerTooLargeReq);
      assertEqual(rHeader.status, 413, 'Oversized declared Content-Length must return 413');
      assertEqual(harness.insertedRows.length, 0, 'Oversized request must not reach DB');

      // 2. Chunked stream exceeding MAX_GUEST_REQUEST_BYTES (not even valid JSON) -> 413 before JSON.parse
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const chunk = new Uint8Array(16_384).fill(0x61); // 'a'
          controller.enqueue(chunk);
          controller.enqueue(chunk);
          controller.enqueue(chunk); // 48 KB > 40 KB
          controller.close();
        },
      });
      const streamedReq = new Request('https://example.supabase.co/functions/v1/submit-guest-intake', {
        method: 'POST',
        headers: {
          Origin: 'https://farsiplays.ir',
          'Content-Type': 'application/json',
        },
        body: stream,
        duplex: 'half',
      } as RequestInit);
      const rStream = await harness.handler(streamedReq);
      assertEqual(rStream.status, 413, 'Oversized streamed body must return 413 prior to JSON parsing');
    },
  },
  {
    name: 'enforces streaming body-size limits on admin-user-ops, get-script-sample-url, and notify-contact-request',
    async run() {
      const notifyHarness = makeInMemoryNotifyHarness();
      const bigNotifyBody = JSON.stringify({ request_id: REQ_ID, pad: 'x'.repeat(MAX_NOTIFY_BODY_BYTES + 256) });
      const rNotify = await notifyHarness.handler(
        new Request('https://example.supabase.co/functions/v1/notify-contact-request', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/json',
          },
          body: bigNotifyBody,
        }),
      );
      assertEqual(rNotify.status, 413, 'notify-contact-request must reject oversized JSON body with 413');

      const sampleHarness = makeSignedUrlHarness({ publiclyVisible: true });
      const bigSampleBody = JSON.stringify({
        edition_id: EDITION_ID,
        pad: 'x'.repeat(MAX_SCRIPT_SAMPLE_URL_BODY_BYTES + 256),
      });
      const rSample = await sampleHarness.handler(
        new Request('https://example.supabase.co/functions/v1/get-script-sample-url', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            'Content-Type': 'application/json',
          },
          body: bigSampleBody,
        }),
      );
      assertEqual(rSample.status, 413, 'get-script-sample-url must reject oversized JSON body with 413');

      const adminHarness = makeAdminOpsHarness({});
      const bigAdminBody = JSON.stringify({
        action: 'revoke_sessions',
        target_user_id: TARGET_ID,
        pad: 'x'.repeat(MAX_ADMIN_OPS_BODY_BYTES + 256),
      });
      const rAdmin = await adminHarness.handler(
        new Request('https://example.supabase.co/functions/v1/admin-user-ops', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/json',
          },
          body: bigAdminBody,
        }),
      );
      assertEqual(rAdmin.status, 413, 'admin-user-ops must reject oversized JSON body with 413');
    },
  },
  {
    name: 'groups IPv6 client addresses by canonical /64 prefix so interface-ID rotation shares one rate-limit bucket',
    async run() {
      const harness = makeGuestIntakeHarness();
      // Exhaust per-IP flag limit (10) using rotating IPv6 interface IDs in the same /64 subnet
      for (let i = 0; i < 10; i += 1) {
        const res = await harness.post(
          {
            action_type: 'flag',
            edition_id: EDITION_ID,
            payload: { flag_type: 'other', description: `ipv6-same-subnet-${i}` },
          },
          { 'cf-connecting-ip': `2001:db8:abcd:0012::${(i + 1).toString(16)}` },
        );
        assertEqual(res.status, 200, `Flag ${i + 1} within /64 quota should succeed`);
      }

      // 11th request from a brand-new host ID in the SAME /64 subnet must be throttled (429)
      const sameSubnetBlocked = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          payload: { flag_type: 'other', description: 'ipv6-same-subnet-11' },
        },
        { 'cf-connecting-ip': '2001:0db8:abcd:12:cafe:babe:1234:5678' },
      );
      assertEqual(
        sameSubnetBlocked.status,
        429,
        'Different host IDs in the same IPv6 /64 subnet must share one rate-limit bucket',
      );

      // A visitor in a different /64 subnet must still succeed
      const otherSubnetAllowed = await harness.post(
        {
          action_type: 'flag',
          edition_id: EDITION_ID,
          payload: { flag_type: 'other', description: 'ipv6-other-subnet' },
        },
        { 'cf-connecting-ip': '2001:db8:abcd:0013::1' },
      );
      assertEqual(
        otherSubnetAllowed.status,
        200,
        'A distinct IPv6 /64 subnet must have an isolated rate-limit bucket',
      );
    },
  },
  {
    name: 'handles site_feedback with validation, honeypot suppression, per-IP rate limiting, and duplicate detection',
    async run() {
      const harness = makeGuestIntakeHarness();

      // 1. Invalid category or short title -> 400
      const invalidCat = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'invalid_cat',
            title: 'عنوان تستی معتبر',
            description: 'توضیحات کامل و معتبر برای آزمایش سیستم بازخورد',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(invalidCat.status, 400, 'Invalid feedback category must be rejected with 400');

      const shortTitle = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'feature_request',
            title: 'کم',
            description: 'توضیحات کامل و معتبر برای آزمایش سیستم بازخورد',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(shortTitle.status, 400, 'Too-short feedback title must be rejected with 400');

      // 2. Honeypot tripped -> 200 silently without inserting or burning throttle
      const honeypotRes = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'feature_request',
            title: 'پیشنهاد اسپم',
            description: 'متن خودکار تولیدشده توسط ربات برای تست تله',
            website: 'https://spam.example.com',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(honeypotRes.status, 200, 'Honeypot-tripped feedback returns 200 silently');
      assertEqual(harness.insertedFeedback.length, 0, 'Honeypot-tripped feedback must never persist');

      // 3. Valid feedback persists and strips unsafe external/protocol-relative page_path
      const valid1 = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'feature_request',
            title: 'افزودن فیلتر مدت‌زمان',
            description: 'امکان فیلتر نمایشنامه‌ها بر اساس مدت‌زمان اجرای صحنه‌ای بسیار مفید است.',
            page_path: '//evil.example/phish',
            guest_contact: 'reader@example.com',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(valid1.status, 200, 'Valid guest feedback must succeed');
      assertEqual(harness.insertedFeedback.length, 1, 'Feedback row should be inserted');
      assertEqual(harness.insertedFeedback[0].pagePath, null, 'Protocol-relative page_path must be stripped');
      assertEqual(harness.insertedFeedback[0].guestContact, 'reader@example.com', 'Optional guest contact should be saved');

      // 4. Duplicate feedback -> 409
      const dup = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'feature_request',
            title: 'افزودن فیلتر مدت‌زمان',
            description: 'امکان فیلتر نمایشنامه‌ها بر اساس مدت‌زمان اجرای صحنه‌ای بسیار مفید است.',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(dup.status, 409, 'Identical guest feedback within window must be rejected with 409');

      // 5. Exhaust per-IP feedback limit (maxHits = 3; valid1 + dup already consumed 2 hits)
      const valid2 = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'bug_report',
            title: 'گزارش خطای جست‌وجو',
            description: 'هنگام فیلتر هم‌زمان ناشر و سال انتشار نتایج خالی برمی‌گردد.',
            page_path: '/works?q=a+b',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(valid2.status, 200, 'Third hit within feedback IP window should succeed');
      assertEqual(harness.insertedFeedback[1].pagePath, '/works?q=a+b', 'Valid relative page_path with + must be preserved');

      const rateLimited = await harness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'general_idea',
            title: 'ایدهٔ چهارم از همان آی‌پی',
            description: 'این درخواست باید به دلیل عبور از سقف مجاز مسدود شود.',
          },
        },
        { 'cf-connecting-ip': '203.0.113.50' },
      );
      assertEqual(rateLimited.status, 429, 'Fourth feedback from same IP must return 429');

      // 6. Respect guest_submissions_enabled kill switch
      const disabledHarness = makeGuestIntakeHarness({ guestEnabled: false });
      const disabledRes = await disabledHarness.post(
        {
          action_type: 'site_feedback',
          payload: {
            category: 'general_idea',
            title: 'پیشنهاد هنگام غیرفعال بودن مهمان',
            description: 'وقتی ثبت مهمان غیرفعال است نباید این پیام ثبت شود.',
          },
        },
        { 'cf-connecting-ip': '198.51.100.20' },
      );
      assertEqual(disabledRes.status, 403, 'Disabled guest_submissions_enabled must reject guest feedback with 403');
    },
  },
];

function makeUploadSampleHarness(options?: {
  callerUserId?: string | null;
  emailConfirmed?: boolean;
  callerRole?: string;
  suspended?: boolean;
  uploadError?: { message?: string } | null;
}) {
  const uploaded: Array<{ path: string; bytes: Uint8Array }> = [];
  const adminClient: UploadScriptSampleAdminClient = {
    async isUserSuspended() {
      return { suspended: options?.suspended ?? false, error: null };
    },
    async getUserRole() {
      return { role: options?.callerRole ?? 'contributor', error: null };
    },
    async uploadPdf(objectPath, bytes) {
      if (options?.uploadError) {
        return { error: options.uploadError };
      }
      uploaded.push({ path: objectPath, bytes });
      return { error: null };
    },
  };

  const handler = createUploadScriptSampleHandler({
    getEnv: makeEnv(),
    createCallerClient: () => ({
      auth: {
        async getUser() {
          if (options && 'callerUserId' in options && options.callerUserId === null) {
            return { data: { user: null }, error: { message: 'Invalid JWT' } };
          }
          const confirmed = options?.emailConfirmed ?? true;
          return {
            data: {
              user: {
                id: options?.callerUserId ?? CALLER_ID,
                email_confirmed_at: confirmed ? '2026-01-01T00:00:00Z' : null,
              },
            },
            error: null,
          };
        },
      },
    }),
    createAdminClient: () => adminClient,
    generateUuid: () => '77777777-7777-4777-8777-777777777777',
    logError: () => {},
  });

  return { handler, uploaded };
}

const VALID_TEST_PDF_BYTES = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

export const UPLOAD_SCRIPT_SAMPLE_TESTS: EdgeTestCase[] = [
  {
    name: 'rejects unauthenticated, unconfirmed non-staff, and suspended uploaders (allows unconfirmed moderator)',
    async run() {
      const h1 = makeUploadSampleHarness();
      const rNoAuth = await h1.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: { Origin: 'https://farsiplays.ir', 'Content-Type': 'application/pdf' },
          body: VALID_TEST_PDF_BYTES,
        }),
      );
      assertEqual(rNoAuth.status, 401, 'Missing Authorization header must return 401');

      const hSusp = makeUploadSampleHarness({ suspended: true });
      const rSusp = await hSusp.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
          },
          body: VALID_TEST_PDF_BYTES,
        }),
      );
      assertEqual(rSusp.status, 403, 'Suspended user must be blocked with 403');
      assertEqual(hSusp.uploaded.length, 0, 'Suspended user must never write to storage');

      const hUnconfirmed = makeUploadSampleHarness({ emailConfirmed: false, callerRole: 'contributor' });
      const rUnconfirmed = await hUnconfirmed.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
          },
          body: VALID_TEST_PDF_BYTES,
        }),
      );
      assertEqual(rUnconfirmed.status, 403, 'Unconfirmed contributor must be blocked with 403');
      assertEqual(hUnconfirmed.uploaded.length, 0, 'Unconfirmed contributor must not write to storage');

      const hUnconfirmedMod = makeUploadSampleHarness({ emailConfirmed: false, callerRole: 'moderator' });
      const rUnconfirmedMod = await hUnconfirmedMod.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
          },
          body: VALID_TEST_PDF_BYTES,
        }),
      );
      assertEqual(rUnconfirmedMod.status, 200, 'Moderator should remain permitted matching storage policy');
    },
  },
  {
    name: 'rejects spoofed or truncated non-PDF bytes even when declared as application/pdf with .pdf filename',
    async run() {
      const h = makeUploadSampleHarness();
      const spoofed = new TextEncoder().encode('<html><script>alert(1)</script></html>');
      const rSpoofed = await h.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
            'X-File-Name': 'spoofed.pdf',
          },
          body: spoofed,
        }),
      );
      assertEqual(rSpoofed.status, 415, 'Non-%PDF- bytes must be rejected server-side with 415');
      assertEqual(h.uploaded.length, 0, 'Spoofed file must not be stored');

      const truncated = new TextEncoder().encode('%PDF-1.7\n<html>truncated without eof');
      const rTrunc = await h.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
            'X-File-Name': 'truncated.pdf',
          },
          body: truncated,
        }),
      );
      assertEqual(rTrunc.status, 415, 'Truncated PDF lacking %%EOF must be rejected with 415');
      assertEqual(h.uploaded.length, 0, 'Truncated PDF must not be stored');
    },
  },
  {
    name: 'rejects oversized PDF payloads above 5 MB before storage write',
    async run() {
      const h = makeUploadSampleHarness();
      const rLarge = await h.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': 'application/pdf',
            'Content-Length': String(MAX_SCRIPT_SAMPLE_BYTES + 1),
          },
          body: VALID_TEST_PDF_BYTES,
        }),
      );
      assertEqual(rLarge.status, 413, 'Payload > 5 MB must return 413');
      assertEqual(h.uploaded.length, 0, 'Oversized payload must not be stored');
    },
  },
  {
    name: 'stores verified %PDF- file under canonical caller-scoped path and ignores mid-line boundary sequences in PDF bytes',
    async run() {
      const h = makeUploadSampleHarness();
      const boundary = '----farsiplaysBoundary777';
      const encoder = new TextEncoder();
      const headerPrefix = encoder.encode(
        [
          `--${boundary}`,
          'Content-Disposition: form-data; name="file"; filename="act1.pdf"',
          'Content-Type: application/pdf',
          '',
          '',
        ].join('\r\n'),
      );
      // Include raw binary bytes AND an embedded mid-line `--boundary` sequence inside the PDF payload
      const pdfHead = new Uint8Array([
        0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0xff, 0x00, 0x80,
      ]);
      const pdfMidAndTail = encoder.encode(`data--${boundary}inline\n%%EOF\n`);
      const validPdfBytes = new Uint8Array(pdfHead.byteLength + pdfMidAndTail.byteLength);
      validPdfBytes.set(pdfHead, 0);
      validPdfBytes.set(pdfMidAndTail, pdfHead.byteLength);

      const closingSuffix = encoder.encode(`\r\n--${boundary}--\r\n`);
      const multipartBytes = new Uint8Array(
        headerPrefix.byteLength + validPdfBytes.byteLength + closingSuffix.byteLength,
      );
      multipartBytes.set(headerPrefix, 0);
      multipartBytes.set(validPdfBytes, headerPrefix.byteLength);
      multipartBytes.set(closingSuffix, headerPrefix.byteLength + validPdfBytes.byteLength);

      const res = await h.handler(
        new Request('https://example.supabase.co/functions/v1/upload-script-sample', {
          method: 'POST',
          headers: {
            Origin: 'https://farsiplays.ir',
            Authorization: 'Bearer valid-jwt',
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
          },
          body: multipartBytes,
        }),
      );
      assertEqual(res.status, 200, 'Valid multipart %PDF- upload must succeed');
      const json = (await res.json()) as { ok: boolean; path: string; size: number };
      assertEqual(json.ok, true, 'Response must report ok=true');
      assertEqual(
        json.path,
        `${CALLER_ID}/77777777-7777-4777-8777-777777777777.pdf`,
        'Path must be canonical server-generated {callerId}/{uuid}.pdf',
      );
      assertEqual(json.size, validPdfBytes.byteLength, 'Response must include exact byte size');
      assertEqual(h.uploaded.length, 1, 'Storage upload must be invoked once');
      assertEqual(
        Array.from(h.uploaded[0].bytes).join(','),
        Array.from(validPdfBytes).join(','),
        'Binary PDF bytes and embedded mid-line boundary sequences must be preserved identically',
      );
    },
  },
];



