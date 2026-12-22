import { describe, expect, it } from 'vitest';
import { extractErrorMessage } from './formErrorUtils';

describe('extractErrorMessage', () => {
  it('localizes raw browser network fetch errors into Persian', () => {
    const expected =
      'اتصال به سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.';

    expect(extractErrorMessage(new TypeError('Failed to fetch'))).toBe(expected);
    expect(extractErrorMessage('TypeError: Failed to fetch')).toBe(expected);
    expect(extractErrorMessage({ message: 'Load failed' })).toBe(expected);
    expect(
      extractErrorMessage({
        message: 'NetworkError when attempting to fetch resource.',
      })
    ).toBe(expected);
  });

  it('localizes timeout and abort errors into Persian', () => {
    const expected = 'پاسخ سرور بیش از حد طول کشید. لطفاً لحظه‌ای دیگر دوباره تلاش کنید.';
    expect(extractErrorMessage(new Error('The operation was aborted'))).toBe(expected);
    expect(extractErrorMessage('Request timed out')).toBe(expected);
  });

  it('preserves meaningful domain Persian error messages and falls back safely', () => {
    expect(extractErrorMessage({ message: 'عنوان نمایشنامه الزامی است.' })).toBe(
      'عنوان نمایشنامه الزامی است.'
    );
    expect(extractErrorMessage(null, 'خطای سفارشی')).toBe('خطای سفارشی');
    expect(extractErrorMessage({}, 'خطای سفارشی')).toBe('خطای سفارشی');
  });
});
