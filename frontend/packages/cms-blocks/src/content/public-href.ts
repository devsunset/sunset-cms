/**
 * 본문(블록·리치텍스트)에 저장된 내부 링크를 공개 URL 규칙에 맞춘다.
 * 공개 주소는 기본 `.html` 접미사를 쓰므로(`NEXT_PUBLIC_PATH_SUFFIX`,
 * cms-pages의 withPublicPathSuffix와 동일 규칙), 접미사 없이 저장된
 * 내부 페이지 링크에도 렌더링 시점에 접미사를 붙인다.
 * 자산·API·파일(확장자 있는 경로) 링크는 그대로 둔다.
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
  return trimmed.length > 0 ? trimmed : '.html';
}

const NON_PAGE_PREFIXES = ['/assets/', '/asset/', '/api/', '/seed/'];

export function withPublicHrefSuffix(href: string): string {
  const suffix = getPublicPathSuffix();
  if (suffix === '' || !href.startsWith('/') || href.startsWith('//')) {
    return href;
  }
  const tailIndex = href.search(/[?#]/);
  const pathPart = tailIndex >= 0 ? href.slice(0, tailIndex) : href;
  const tail = tailIndex >= 0 ? href.slice(tailIndex) : '';
  const normalized = pathPart.length > 1 ? pathPart.replace(/\/+$/, '') : pathPart;
  if (normalized === '' || normalized === '/' || normalized.endsWith(suffix)) {
    return href;
  }
  if (NON_PAGE_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return href;
  }
  const lastSegment = normalized.slice(normalized.lastIndexOf('/') + 1);
  if (lastSegment.includes('.')) {
    return href;
  }
  return `${normalized}${suffix}${tail}`;
}
