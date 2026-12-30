import { describe, expect, it, vi } from 'vitest';
import type { AppSupabaseClient } from '../lib/supabase';
import { sanitizeFeedbackPagePath, submitSiteFeedback } from './feedbackIntake';

describe('sanitizeFeedbackPagePath', () => {
  it('accepts safe relative routes and rejects external URLs or protocol-relative paths', () => {
    expect(sanitizeFeedbackPagePath('/')).toBe('/');
    expect(sanitizeFeedbackPagePath('/works?q=a+b&src=fa')).toBe('/works?q=a+b&src=fa');
    expect(sanitizeFeedbackPagePath('  /play/123  ')).toBe('/play/123');
    expect(sanitizeFeedbackPagePath('//evil.example/phish')).toBeNull();
    expect(sanitizeFeedbackPagePath('https://evil.example/foo')).toBeNull();
    expect(sanitizeFeedbackPagePath('javascript:alert(1)')).toBeNull();
    expect(sanitizeFeedbackPagePath('')).toBeNull();
    expect(sanitizeFeedbackPagePath(null)).toBeNull();
  });
});

describe('submitSiteFeedback', () => {
  it('routes authenticated members through the submit_site_feedback RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { success: true, id: 'fb-1' }, error: null });
    const invoke = vi.fn();
    const client = { rpc, functions: { invoke } } as unknown as AppSupabaseClient;

    const result = await submitSiteFeedback(client, {
      category: 'feature_request',
      title: '  فیلتر مدت‌زمان نمایشنامه  ',
      description: '  اضافه کردن فیلتر بازهٔ زمانی به صفحهٔ جست‌وجو بسیار کاربردی است.  ',
      pagePath: '/works?mono=1',
      userId: 'user-123',
    });

    expect(result).toEqual({ ok: true, id: 'fb-1' });
    expect(rpc).toHaveBeenCalledWith('submit_site_feedback', {
      p_category: 'feature_request',
      p_title: 'فیلتر مدت‌زمان نمایشنامه',
      p_description: 'اضافه کردن فیلتر بازهٔ زمانی به صفحهٔ جست‌وجو بسیار کاربردی است.',
      p_page_path: '/works?mono=1',
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('routes anonymous guests through submit-guest-intake Edge Function with action_type site_feedback', async () => {
    const rpc = vi.fn();
    const invoke = vi.fn().mockResolvedValue({ data: { ok: true }, error: null });
    const client = { rpc, functions: { invoke } } as unknown as AppSupabaseClient;

    const result = await submitSiteFeedback(client, {
      category: 'bug_report',
      title: 'خطای نمایش جدول در موبایل',
      description: 'در عرض ۳۶۰ پیکسل جدول مقایسه از صفحه بیرون می‌زند.',
      pagePath: '/works',
      guestContact: 'guest@example.com',
      honeypot: '',
      userId: null,
    });

    expect(result).toEqual({ ok: true });
    expect(rpc).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('submit-guest-intake', {
      body: {
        action_type: 'site_feedback',
        payload: {
          category: 'bug_report',
          title: 'خطای نمایش جدول در موبایل',
          description: 'در عرض ۳۶۰ پیکسل جدول مقایسه از صفحه بیرون می‌زند.',
          page_path: '/works',
          guest_contact: 'guest@example.com',
          website: '',
        },
      },
    });
  });

  it('throws readable Persian error when guest Edge Function returns rate-limit failure', async () => {
    const invoke = vi.fn().mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: {
          clone: () => ({
            json: async () => ({
              ok: false,
              reason: 'ip_rate_limited',
              error: 'تعداد بازخوردهای ارسالی شما از حد مجاز گذشته است.',
            }),
          }),
        },
      },
    });
    const client = { rpc: vi.fn(), functions: { invoke } } as unknown as AppSupabaseClient;

    await expect(
      submitSiteFeedback(client, {
        category: 'general_idea',
        title: 'ایدهٔ تازه برای صفحهٔ آمار',
        description: 'نمودار نمایشنامه‌های تک‌نفره در طول دهه‌های مختلف خیلی جالب می‌شود.',
        userId: null,
      }),
    ).rejects.toThrow('تعداد بازخوردهای ارسالی شما از حد مجاز گذشته است.');
  });

  it('validates title and description lengths before contacting backend', async () => {
    const rpc = vi.fn();
    const invoke = vi.fn();
    const client = { rpc, functions: { invoke } } as unknown as AppSupabaseClient;

    await expect(
      submitSiteFeedback(client, {
        category: 'feature_request',
        title: 'کوتاه',
        description: 'کم',
        userId: 'user-1',
      }),
    ).rejects.toThrow('توضیحات باید بین ۱۰ تا ۲۰۰۰ نویسه باشد.');
    expect(rpc).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });
});
