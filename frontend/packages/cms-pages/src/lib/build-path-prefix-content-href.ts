import { withPublicPathSuffix } from './public-path-suffix';

/**
 * path-prefix 모듈 목록(예: /menu1)에서 하위 콘텐츠로 이동할 href.
 * `cms_content.slug`는 마지막 세그먼트만 저장하므로 `/contents/{slug}`가 아니라 `{modulePath}/{slug}` 이다.
 * `NEXT_PUBLIC_PATH_SUFFIX`가 있으면(예: `.html`) 붙입니다.
 */
export function buildPathPrefixContentHref(modulePath: string, slug: string | null | undefined): string {
  const raw = modulePath.trim();
  let base = '';
  if (raw !== '' && raw !== '/') {
    const trimmed = raw.replace(/\/$/, '');
    base = raw.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  const seg = slug?.trim();
  if (seg == null || seg.length === 0) {
    const href = base.length > 0 ? base : '/';
    return withPublicPathSuffix(href);
  }
  return withPublicPathSuffix(`${base}/${encodeURIComponent(seg)}`);
}
