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

/** 설정된 접미사(NEXT_PUBLIC_PATH_SUFFIX)를 경로 끝에서 제거한다. 메뉴 활성 판정용. */
export function stripPublicPathSuffix(pathname: string): string {
  const suffix = getPublicPathSuffix();
  if (suffix && pathname.endsWith(suffix)) {
    return pathname.slice(0, -suffix.length) || '/';
  }
  return pathname;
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
  // 쿼리·해시는 접미사 뒤에 남아야 한다 (`/search?q=x` → `/search.html?q=x`).
  const tailIndex = pathname.search(/[?#]/);
  const pathPart = tailIndex >= 0 ? pathname.slice(0, tailIndex) : pathname;
  const tail = tailIndex >= 0 ? pathname.slice(tailIndex) : '';
  // 끝 슬래시는 접미사 앞에 두면 `/menu1/.html`이 되므로 제거한다.
  const normalized = pathPart.length > 1 ? pathPart.replace(/\/+$/, '') : pathPart;
  if (normalized === '' || normalized === '/') {
    return `/${tail}`;
  }
  if (normalized.endsWith(suffix)) {
    return `${normalized}${tail}`;
  }
  return `${normalized}${suffix}${tail}`;
}
