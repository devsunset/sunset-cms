/**
 * 공개 사이트 URL 접미사 (예: `.html`).
 * - 미설정: 기본 `.html`
 * - `NEXT_PUBLIC_PATH_SUFFIX=` (빈 값): 확장자 없음(명시 비활성화)
 * - 그 외: trim 한 문자열 그대로
 */
export function getPublicPathSuffix(): string {
  if (typeof process === 'undefined' || process.env == null) {
    return '.html';
  }
  const raw = process.env.NEXT_PUBLIC_PATH_SUFFIX;
  if (raw === '') {
    return '';
  }
  const trimmed = (raw ?? '').trim();
  if (trimmed.length > 0) {
    return trimmed;
  }
  return '.html';
}

/**
 * 절대·상대 경로에 접미사를 붙입니다. 루트 `/`는 그대로 둡니다.
 * 이미 접미사로 끝나면 중복하지 않습니다.
 */
export function withPublicPathSuffix(pathname: string): string {
  const suffix = getPublicPathSuffix();
  if (suffix === '') {
    return pathname;
  }
  if (pathname === '' || pathname === '/') {
    return '/';
  }
  if (pathname.endsWith(suffix)) {
    return pathname;
  }
  return `${pathname}${suffix}`;
}
