import { buildPathPrefixContentHref } from './build-path-prefix-content-href';
import { withPublicPathSuffix } from './public-path-suffix';

/** 목록 카드·홈 최신 등 발행 콘텐츠 링크 한 곳에서 생성 */
export function buildPublishedContentListHref(
  item: Readonly<{
    id: number;
    slug?: string | null;
    siteNodePath?: string | null;
  }>,
): string {
  const slug = item.slug?.trim();
  if (slug == null || slug.length === 0) {
    return withPublicPathSuffix('/contents');
  }
  const prefix = item.siteNodePath?.trim() ?? '';
  if (prefix.length > 0) {
    return buildPathPrefixContentHref(prefix, slug);
  }
  return withPublicPathSuffix(`/contents/${encodeURIComponent(slug)}`);
}
