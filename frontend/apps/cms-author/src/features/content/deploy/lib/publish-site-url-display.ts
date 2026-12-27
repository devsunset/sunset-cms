import { buildPathPrefixContentHref } from '@sunset/cms-pages';

/**
 * 공개(Publish) 프론트 origin — **표시 전용**. Author `.env`의 `NEXT_PUBLIC_PUBLISH_SITE_URL` 우선,
 * 없으면 `NEXT_PUBLIC_SITE_URL` (Publish 앱과 동일 키 사용 시).
 */
function getPublishSiteOriginTrimmed(): string {
  if (typeof process === 'undefined' || process.env == null) {
    return '';
  }
  const raw = process.env.NEXT_PUBLIC_PUBLISH_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? '';
  return raw.replace(/\/$/, '');
}

/**
 * 발행 후 공개 사이트에서 열리는 URL **문자열** (표시만, 링크용 아님).
 * 슬러그만 알 때는 `buildPathPrefixContentHref`와 동일 규칙(사이트 노드 path 없음 → 루트 기준)을 쓴다.
 * origin 미설정 시 **경로만** 반환한다.
 */
export function buildPublishedContentUrlDisplay(
  siteNodePath: string | null | undefined,
  slug: string | null | undefined,
): string {
  const s = (slug ?? '').trim();
  if (s.length === 0) {
    return '';
  }
  const prefix = (siteNodePath ?? '').trim();
  const path = buildPathPrefixContentHref(prefix, s);
  const origin = getPublishSiteOriginTrimmed();
  if (origin.length === 0) {
    return path;
  }
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${p}`;
}
