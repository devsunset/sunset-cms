/**
 * 로그인 후 이동 경로(callbackUrl) 정규화.
 *
 * 내부 경로만 허용한다. `//evil.com`뿐 아니라 `/\evil.com`도 브라우저
 * URL 해석에서는 외부 호스트로 취급되므로, 문자열 접두사 검사가 아니라
 * URL 파싱 후 origin이 내부 기준과 같은지 확인한다(탭/개행 삽입 우회 포함).
 */
const INTERNAL_ORIGIN = 'http://internal.invalid';

export function normalizeCallbackUrl(raw: string | string[] | null | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || value.length === 0) {
    return '/admin';
  }
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/admin';
  }
  try {
    const url = new URL(value, INTERNAL_ORIGIN);
    if (url.origin !== INTERNAL_ORIGIN) {
      return '/admin';
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/admin';
  }
}
