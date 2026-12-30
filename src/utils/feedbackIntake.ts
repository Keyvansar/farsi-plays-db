import type { AppSupabaseClient } from '../lib/supabase';

export type SiteFeedbackCategory = 'feature_request' | 'bug_report' | 'general_idea';

export type SiteFeedbackStatus = 'new' | 'reviewing' | 'planned' | 'done' | 'declined';

export const FEEDBACK_TITLE_MIN = 4;
export const FEEDBACK_TITLE_MAX = 120;
export const FEEDBACK_DESC_MIN = 10;
export const FEEDBACK_DESC_MAX = 2000;
export const FEEDBACK_CONTACT_MAX = 160;
export const FEEDBACK_REPLY_MAX = 1000;
export const FEEDBACK_NOTES_MAX = 1000;

export const FEEDBACK_CATEGORY_LABELS_FA: Record<SiteFeedbackCategory, string> = {
  feature_request: 'پیشنهاد قابلیت جدید',
  bug_report: 'گزارش خطا و مشکل',
  general_idea: 'ایده و نظر عمومی',
};

export const FEEDBACK_CATEGORY_SHORT_LABELS_FA: Record<SiteFeedbackCategory, string> = {
  feature_request: 'پیشنهاد قابلیت',
  bug_report: 'گزارش خطا',
  general_idea: 'ایدهٔ عمومی',
};

export const FEEDBACK_STATUS_LABELS_FA: Record<SiteFeedbackStatus, string> = {
  new: 'جدید',
  reviewing: 'در حال بررسی',
  planned: 'برنامه‌ریزی‌شده',
  done: 'انجام‌شده',
  declined: 'ردشده',
};

export const FEEDBACK_STATUS_TEXT_CLASSES: Record<SiteFeedbackStatus, string> = {
  new: 'text-accent font-semibold',
  reviewing: 'text-warning font-semibold',
  planned: 'text-accent font-semibold',
  done: 'text-success font-semibold',
  declined: 'text-ink-muted font-medium',
};

const SAFE_PAGE_PATH_RE = /^\/(?:[^/][a-zA-Z0-9/_?&=%+.-]*)?$/;

export function sanitizeFeedbackPagePath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300 || !SAFE_PAGE_PATH_RE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export interface SubmitSiteFeedbackInput {
  category: SiteFeedbackCategory;
  title: string;
  description: string;
  pagePath?: string | null;
  guestContact?: string | null;
  honeypot?: string;
  userId?: string | null;
}

interface InvokeErrorLike {
  message?: string;
  context?: {
    json?: () => Promise<unknown>;
    clone?: () => { json?: () => Promise<unknown> };
  };
}

async function extractGuestEdgeError(error: unknown, data: unknown): Promise<string> {
  if (
    data &&
    typeof data === 'object' &&
    'error' in data &&
    typeof (data as { error?: unknown }).error === 'string'
  ) {
    const msg = (data as { error: string }).error.trim();
    if (msg) return msg;
  }

  if (error && typeof error === 'object') {
    const errObj = error as InvokeErrorLike;
    try {
      const ctx = errObj.context;
      const readable = ctx?.clone ? ctx.clone() : ctx;
      if (readable && typeof readable.json === 'function') {
        const parsed = await readable.json();
        if (
          parsed &&
          typeof parsed === 'object' &&
          'error' in parsed &&
          typeof (parsed as { error?: unknown }).error === 'string'
        ) {
          const msg = (parsed as { error: string }).error.trim();
          if (msg) return msg;
        }
      }
    } catch {
      // Ignore body parse errors and fall back to error.message
    }

    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      return errObj.message.trim();
    }
  }

  return 'ثبت بازخورد انجام نشد. لطفاً لحظاتی دیگر دوباره تلاش کنید.';
}

/**
 * Submits a feature request, bug report, or general idea.
 * - Authenticated members call `submit_site_feedback` RPC (per-user DB rate limit + suspension check).
 * - Anonymous guests route through `submit-guest-intake` Edge Function (`action_type: 'site_feedback'`)
 *   for salted per-IP rate limiting, honeypot filtering, and guest kill-switch enforcement.
 */
export async function submitSiteFeedback(
  client: AppSupabaseClient,
  input: SubmitSiteFeedbackInput,
): Promise<{ ok: true; id?: string }> {
  const title = input.title.trim();
  const description = input.description.trim();
  const pagePath = sanitizeFeedbackPagePath(input.pagePath);
  const userId = typeof input.userId === 'string' && input.userId.trim() ? input.userId.trim() : null;

  if (title.length < FEEDBACK_TITLE_MIN || title.length > FEEDBACK_TITLE_MAX) {
    throw new Error('عنوان باید بین ۴ تا ۱۲۰ نویسه باشد.');
  }
  if (description.length < FEEDBACK_DESC_MIN || description.length > FEEDBACK_DESC_MAX) {
    throw new Error('توضیحات باید بین ۱۰ تا ۲۰۰۰ نویسه باشد.');
  }

  if (userId) {
    const { data, error } = await client.rpc('submit_site_feedback', {
      p_category: input.category,
      p_title: title,
      p_description: description,
      p_page_path: pagePath,
    });
    if (error) {
      throw new Error(error.message || 'خطا در ثبت بازخورد.');
    }
    const result = (data || {}) as { success?: boolean; id?: string; error?: string };
    if (result.success === false) {
      throw new Error(result.error || 'خطا در ثبت بازخورد.');
    }
    return { ok: true, id: result.id };
  }

  const guestContact = input.guestContact?.trim() || null;
  if (guestContact && guestContact.length > FEEDBACK_CONTACT_MAX) {
    throw new Error('نشانی تماس نباید بیش از ۱۶۰ نویسه باشد.');
  }

  const { data, error } = await client.functions.invoke('submit-guest-intake', {
    body: {
      action_type: 'site_feedback',
      payload: {
        category: input.category,
        title,
        description,
        page_path: pagePath,
        guest_contact: guestContact,
        website: input.honeypot ?? '',
      },
    },
  });

  if (error || (data && typeof data === 'object' && (data as { ok?: unknown }).ok === false)) {
    const message = await extractGuestEdgeError(error, data);
    throw new Error(message);
  }

  return { ok: true };
}
