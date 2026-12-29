import { buildContentJsonLd } from '../lib/json-ld-builder';
import {
  isRecord,
  readOpenGraphFromSocial,
  readPageBranch,
  readSeoFromPage,
  readSocialFromPage,
  readStructuredDataFromPage,
  safeJsonLdSerialize,
  safeTrimString,
} from '../lib/metadata-safe';
import type { ContentDetail } from '../types/content';

import { withPublicPathSuffix } from '@sunset/cms-pages';

function getSiteBase(): string {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL ?? process.env.PUBLISH_SITE_URL ?? '';
  return base.replace(/\/+$/, '');
}

function readGeoFromPage(
  page: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const geo = page.geo;
  return isRecord(geo) ? geo : undefined;
}

function readMetaFromPage(
  page: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!page) {
    return undefined;
  }
  const meta = page.meta;
  return isRecord(meta) ? meta : undefined;
}

function resolveDescription(
  seo: Record<string, unknown> | undefined,
  geo: Record<string, unknown> | undefined,
): string {
  const fromSeo = safeTrimString(seo?.description);
  if (fromSeo.length > 0) {
    return fromSeo;
  }
  return safeTrimString(geo?.aiSummary);
}

function resolveHeadline(
  seo: Record<string, unknown> | undefined,
  contentTitle: string,
): string {
  const t = safeTrimString(seo?.title);
  return t.length > 0 ? t : contentTitle;
}

/**
 * 콘텐츠 JSON-LD 삽입. 타입 선택·필수 필드 검증은 `buildContentJsonLd`(순수 함수)가 맡고,
 * 여기서는 메타데이터를 읽어 넘긴 뒤 유효한 노드만 렌더한다.
 * 저장 `structuredData`가 유효하면 우선 사용한다(기존 규칙 유지).
 */
export function ContentJsonLd({
  content,
  slug,
  publicPath,
}: {
  readonly content: ContentDetail;
  readonly slug: string;
  /** 생략 시 `/contents/{slug}` */
  readonly publicPath?: string;
}) {
  const base = getSiteBase();
  const pathSeg =
    publicPath != null && publicPath.trim().length > 0
      ? publicPath.trim()
      : `/contents/${encodeURIComponent(slug)}`;
  const normalizedPath = pathSeg.startsWith('/') ? pathSeg : `/${pathSeg}`;
  const pathForUrl = withPublicPathSuffix(normalizedPath);
  const url = base ? `${base}${pathForUrl}` : pathForUrl;

  const page = readPageBranch(content.metadata);
  const seo = readSeoFromPage(page);
  const geo = readGeoFromPage(page);
  const meta = readMetaFromPage(page);
  const structured = readStructuredDataFromPage(page);
  const social = readSocialFromPage(page);
  const og = readOpenGraphFromSocial(social);

  const { scripts } = buildContentJsonLd({
    title: resolveHeadline(seo, content.title),
    url,
    description: resolveDescription(seo, geo),
    image: safeTrimString(og?.['og:image']) || safeTrimString(seo?.ogImage),
    datePublished: safeTrimString(content.publishedAt) || undefined,
    authorName:
      safeTrimString(meta?.author) ||
      safeTrimString(geo?.authorName) ||
      undefined,
    contentType: safeTrimString(meta?.contentType) || undefined,
    geo,
    structuredData: structured,
  });

  if (scripts.length === 0) {
    return null;
  }

  return (
    <>
      {scripts.map((s) => (
        <script
          key={s.key}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdSerialize(s.json) }}
        />
      ))}
    </>
  );
}
