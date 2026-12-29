import type { Metadata } from 'next';

import type { ContentDetail } from '../types/content';
import {
  hasRenderableStructuredData,
  isRecord,
  isStringArray,
  parseAlternateLanguages,
  readI18nFromPage,
  readOpenGraphFromSocial,
  readPageBranch,
  readSeoFromPage,
  readSocialFromPage,
  readStructuredDataFromPage,
  readTwitterFromSocial,
  safeFiniteNumber,
  safeTrimString,
} from './metadata-safe';

import { withPublicPathSuffix } from '@sunset/cms-pages';

function getSiteBase(): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.PUBLISH_SITE_URL ?? '';
  return base.replace(/\/+$/, '');
}

function getMetadataBase(): URL | undefined {
  const b = getSiteBase();
  if (b.length === 0) {
    return undefined;
  }
  try {
    return new URL(`${b}/`);
  } catch {
    return undefined;
  }
}

/** 공개 페이지 경로 정규화 (선행 슬래시 1개) */
function normalizePublicPath(path: string): string {
  const t = path.trim();
  if (t.length === 0) {
    return '/';
  }
  return t.startsWith('/') ? t : `/${t}`;
}

/** Next Metadata `robots`는 index/follow 중심. 확장 지시문은 선두 프리셋으로 매핑 */
function robotsFromSeoString(raw: string): Metadata['robots'] | undefined {
  const s = raw.trim();
  if (s.length === 0) {
    return undefined;
  }
  const lower = s.toLowerCase();
  if (lower.startsWith('index,follow')) {
    return { index: true, follow: true };
  }
  if (lower.startsWith('noindex,nofollow')) {
    return { index: false, follow: false };
  }
  if (lower.startsWith('index,nofollow')) {
    return { index: true, follow: false };
  }
  if (lower.startsWith('noindex,follow')) {
    return { index: false, follow: true };
  }
  return undefined;
}

function mergeKeywordsParts(seo: Record<string, unknown> | undefined): string | undefined {
  if (!seo) {
    return undefined;
  }
  const parts: string[] = [];
  const kw = seo.keywords;
  if (isStringArray(kw)) {
    for (const k of kw) {
      const t = k.trim();
      if (t.length > 0) {
        parts.push(t);
      }
    }
  }
  const focus = safeTrimString(seo.focusKeyword);
  if (focus.length > 0) {
    parts.push(focus);
  }
  const sec = seo.secondaryKeywords;
  if (isStringArray(sec)) {
    for (const k of sec) {
      const t = k.trim();
      if (t.length > 0) {
        parts.push(t);
      }
    }
  }
  if (parts.length === 0) {
    return undefined;
  }
  return [...new Set(parts)].join(', ');
}

function pickOgTitle(ogTitleSocial: string, seoOgTitle: string, title: string): string {
  if (ogTitleSocial.length > 0) {
    return ogTitleSocial;
  }
  if (seoOgTitle.length > 0) {
    return seoOgTitle;
  }
  return title;
}

function pickOgDescription(ogDescSocial: string, seoOgDescription: string, description: string): string {
  if (ogDescSocial.length > 0) {
    return ogDescSocial;
  }
  if (seoOgDescription.length > 0) {
    return seoOgDescription;
  }
  return description;
}

function resolveTwitterCard(raw: string): 'summary' | 'summary_large_image' | 'player' | 'app' {
  if (raw === 'summary' || raw === 'summary_large_image' || raw === 'player' || raw === 'app') {
    return raw;
  }
  return 'summary_large_image';
}

/** Next `openGraph.type` 허용 값 — CMS 임의 문자열은 검증 후 폴백 */
type OpenGraphTypeField =
  | 'article'
  | 'website'
  | 'book'
  | 'profile'
  | 'music.song'
  | 'music.album'
  | 'music.playlist'
  | 'music.radio_station'
  | 'video.movie'
  | 'video.episode'
  | 'video.tv_show'
  | 'video.other';

const VALID_OPEN_GRAPH_TYPES = new Set<string>([
  'article',
  'website',
  'book',
  'profile',
  'music.song',
  'music.album',
  'music.playlist',
  'music.radio_station',
  'video.movie',
  'video.episode',
  'video.tv_show',
  'video.other',
]);

function resolveOgType(ogTypeSocial: string, structured: Record<string, unknown> | undefined): OpenGraphTypeField {
  const trimmed = ogTypeSocial.trim();
  if (trimmed.length > 0 && VALID_OPEN_GRAPH_TYPES.has(trimmed)) {
    return trimmed as OpenGraphTypeField;
  }
  if (hasRenderableStructuredData(structured)) {
    return 'article';
  }
  return 'website';
}

function buildOpenGraphImages(
  ogImage: string,
  ogImageW: number | undefined,
  ogImageH: number | undefined,
): NonNullable<Metadata['openGraph']>['images'] | undefined {
  if (ogImage.length === 0) {
    return undefined;
  }
  const entry: { url: string; width?: number; height?: number } = { url: ogImage };
  if (ogImageW != null) {
    entry.width = ogImageW;
  }
  if (ogImageH != null) {
    entry.height = ogImageH;
  }
  return [entry];
}

function buildAlternatesMetadata(
  canonical: string | undefined,
  languages: Record<string, string> | undefined,
): Metadata['alternates'] | undefined {
  const hasCanonical = canonical != null && canonical.length > 0;
  if (hasCanonical) {
    return languages ? { canonical, languages } : { canonical };
  }
  if (languages) {
    return { languages };
  }
  return undefined;
}

export type BuildContentMetadataOptions = Readonly<{
  /**
   * 실제 공개 URL 경로 (예: `/contents/foo`, `/section/page`).
   * 생략 시 `/contents/{slug}` 사용.
   */
  publicPath?: string;
}>;

type MetadataAssembly = Readonly<{
  metadataBase: URL | undefined;
  title: string;
  description: string;
  keywordsMerged: string | undefined;
  ogTitle: string;
  ogDescription: string;
  ogTypeEffective: OpenGraphTypeField;
  ogUrlEffective: string | undefined;
  ogSiteNameSocial: string;
  ogLocaleSocial: string;
  openGraphImages: NonNullable<Metadata['openGraph']>['images'] | undefined;
  publishedTime: string | undefined;
  twitterCard: 'summary' | 'summary_large_image' | 'player' | 'app';
  twitterTitle: string;
  twitterDescription: string;
  twitterImageEffective: string;
  twitterSite: string;
  twitterCreator: string;
  alternatesField: Metadata['alternates'] | undefined;
  robotsMeta: Metadata['robots'] | undefined;
}>;

function collectMetadataAssembly(
  content: ContentDetail,
  slug: string,
  options: BuildContentMetadataOptions | undefined,
): MetadataAssembly {
  const page = readPageBranch(content.metadata);
  const seo = readSeoFromPage(page);
  const social = readSocialFromPage(page);
  const ogSocial = readOpenGraphFromSocial(social);
  const twitterSocial = readTwitterFromSocial(social);
  const i18n = readI18nFromPage(page);
  const structured = readStructuredDataFromPage(page);

  const seoTitle = safeTrimString(seo?.title);
  const seoOgTitle = safeTrimString(seo?.ogTitle);
  const seoDescription = safeTrimString(seo?.description);
  const seoOgDescription = safeTrimString(seo?.ogDescription);

  const ogTitleSocial = safeTrimString(ogSocial?.['og:title']);
  const ogDescSocial = safeTrimString(ogSocial?.['og:description']);
  const ogImageSocial = safeTrimString(ogSocial?.['og:image']);
  const ogTypeSocial = safeTrimString(ogSocial?.['og:type']);
  const ogUrlSocial = safeTrimString(ogSocial?.['og:url']);
  const ogSiteNameSocial = safeTrimString(ogSocial?.['og:site_name']);
  const ogLocaleSocial = safeTrimString(ogSocial?.['og:locale']);
  const ogImageW = safeFiniteNumber(ogSocial?.['og:image:width']);
  const ogImageH = safeFiniteNumber(ogSocial?.['og:image:height']);

  const ogImage = ogImageSocial.length > 0 ? ogImageSocial : safeTrimString(seo?.ogImage);

  const keywordsMerged = mergeKeywordsParts(seo);

  const canonicalFromSeo = safeTrimString(seo?.canonicalUrl);
  const robotsRaw = safeTrimString(seo?.robots);

  const title = seoTitle.length > 0 ? seoTitle : content.title || '콘텐츠';
  const description = seoDescription.length > 0 ? seoDescription : fallbackDescription(content);

  const ogTitle = pickOgTitle(ogTitleSocial, seoOgTitle, title);
  const ogDescription = pickOgDescription(ogDescSocial, seoOgDescription, description);

  const twitterCardRaw = safeTrimString(twitterSocial?.['twitter:card']);
  const twitterCard = resolveTwitterCard(twitterCardRaw);
  const twitterTitleRaw = safeTrimString(twitterSocial?.['twitter:title']);
  const twitterTitle = twitterTitleRaw.length > 0 ? twitterTitleRaw : ogTitle;
  const twitterDescRaw = safeTrimString(twitterSocial?.['twitter:description']);
  const twitterDescription = twitterDescRaw.length > 0 ? twitterDescRaw : ogDescription;
  const twitterImageRaw = safeTrimString(twitterSocial?.['twitter:image']);
  const twitterImageEffective = twitterImageRaw.length > 0 ? twitterImageRaw : ogImage;
  const twitterSite = safeTrimString(twitterSocial?.['twitter:site']);
  const twitterCreator = safeTrimString(twitterSocial?.['twitter:creator']);

  const base = getSiteBase();
  const pathDefault = `/contents/${encodeURIComponent(slug)}`;
  const publicPath = withPublicPathSuffix(normalizePublicPath(options?.publicPath ?? pathDefault));
  const defaultCanonical = base.length > 0 ? `${base}${publicPath}` : undefined;
  const canonical = canonicalFromSeo.length > 0 ? canonicalFromSeo : defaultCanonical;

  const ogUrlEffectiveRaw = ogUrlSocial.length > 0 ? ogUrlSocial : canonical ?? defaultCanonical;
  const ogTypeEffective = resolveOgType(ogTypeSocial, structured);

  const languages = parseAlternateLanguages(i18n);

  const robotsMeta = robotsFromSeoString(robotsRaw);

  const publishedAt = content.publishedAt;
  const publishedTime =
    typeof publishedAt === 'string' && publishedAt.trim().length > 0 ? publishedAt.trim() : undefined;

  const metadataBase = getMetadataBase();

  const openGraphImages = buildOpenGraphImages(ogImage, ogImageW, ogImageH);

  const alternatesField = buildAlternatesMetadata(canonical, languages);

  return {
    metadataBase,
    title,
    description,
    keywordsMerged,
    ogTitle,
    ogDescription,
    ogTypeEffective,
    ogUrlEffective: ogUrlEffectiveRaw,
    ogSiteNameSocial,
    ogLocaleSocial,
    openGraphImages,
    publishedTime,
    twitterCard,
    twitterTitle,
    twitterDescription,
    twitterImageEffective,
    twitterSite,
    twitterCreator,
    alternatesField,
    robotsMeta,
  };
}

function assemblyToMetadata(a: MetadataAssembly): Metadata {
  const result: Metadata = {
    metadataBase: a.metadataBase ?? undefined,
    title: a.title,
    keywords: a.keywordsMerged ?? undefined,
    openGraph: {
      title: a.ogTitle,
      description: a.ogDescription,
      type: a.ogTypeEffective,
      ...(a.ogUrlEffective ? { url: a.ogUrlEffective } : {}),
      ...(a.ogSiteNameSocial.length > 0 ? { siteName: a.ogSiteNameSocial } : {}),
      ...(a.ogLocaleSocial.length > 0 ? { locale: a.ogLocaleSocial } : {}),
      ...(a.openGraphImages ? { images: a.openGraphImages } : {}),
      ...(a.publishedTime ? { publishedTime: a.publishedTime } : {}),
    },
    twitter: {
      card: a.twitterCard,
      title: a.twitterTitle,
      description: a.twitterDescription,
      ...(a.twitterImageEffective.length > 0 ? { images: [a.twitterImageEffective] } : {}),
      ...(a.twitterSite.length > 0 ? { site: a.twitterSite } : {}),
      ...(a.twitterCreator.length > 0 ? { creator: a.twitterCreator } : {}),
    },
  };

  if (a.description.length > 0) {
    result.description = a.description;
  }
  if (a.alternatesField) {
    result.alternates = a.alternatesField;
  }
  if (a.robotsMeta) {
    result.robots = a.robotsMeta;
  }

  return result;
}

/** `generateMetadata` — API 콘텐츠 + `metadata.page` 방어적 매핑 */
export function buildContentMetadata(
  content: ContentDetail,
  slug: string,
  options?: BuildContentMetadataOptions,
): Metadata {
  return assemblyToMetadata(collectMetadataAssembly(content, slug, options));
}

function fallbackDescription(content: ContentDetail): string {
  const page = readPageBranch(content.metadata);
  const geo = page && isRecord(page.geo) ? page.geo : undefined;
  const ai = geo && typeof geo.aiSummary === 'string' ? geo.aiSummary.trim() : '';
  if (ai.length > 0) {
    return ai.slice(0, 160);
  }
  const t = content.title?.trim() ?? '';
  if (t.length > 0) {
    return t.slice(0, 160);
  }
  return '';
}
