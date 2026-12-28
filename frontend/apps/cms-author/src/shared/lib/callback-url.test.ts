import { describe, expect, it } from 'vitest';

import { normalizeCallbackUrl } from './callback-url';

describe('normalizeCallbackUrl', () => {
  it('내부 경로는 그대로 허용한다', () => {
    expect(normalizeCallbackUrl('/admin')).toBe('/admin');
    expect(normalizeCallbackUrl('/admin/system/users?page=1')).toBe('/admin/system/users?page=1');
  });

  it('외부 URL과 프로토콜 상대 URL은 관리자 홈으로 보낸다', () => {
    expect(normalizeCallbackUrl('https://example.com/evil')).toBe('/admin');
    expect(normalizeCallbackUrl('//example.com/evil')).toBe('/admin');
  });

  it('백슬래시 우회(/\\example.com)는 외부 이동으로 취급해 차단한다', () => {
    expect(normalizeCallbackUrl('/\\example.com/evil')).toBe('/admin');
    expect(normalizeCallbackUrl('/\\/example.com')).toBe('/admin');
  });

  it('빈 값과 배열 입력은 안전하게 처리한다', () => {
    expect(normalizeCallbackUrl(null)).toBe('/admin');
    expect(normalizeCallbackUrl(undefined)).toBe('/admin');
    expect(normalizeCallbackUrl(['/admin/content/contents'])).toBe('/admin/content/contents');
  });
});
