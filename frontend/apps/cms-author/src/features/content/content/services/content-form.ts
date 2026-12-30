import {
  buildEmptyPageBranch,
  emptyAnalytics,
  emptyContentAnalysis,
  emptyDiscovery,
  emptyGeoLlm,
  emptyPageMeta,
  emptySocialOpenGraph,
  emptyStructuredDataShell,
  emptyTwitterCard,
  type GeoFaqPair,
} from '@/features/content/content/services/content-metadata-skeleton';
import type { ContentFormValues } from '@/features/content/types/types/content';

import type { AnyContentBlock as ContentBlock } from '@sunset/cms-blocks';

export type GeoFaqItem = GeoFaqPair;

/** 페이지 속성·메타 폼에 해당하는 필드 (제목·slug 제외) */
export type MetadataFormFields = Omit<ContentFormValues, 'title' | 'slug' | 'siteNodeId'>;

export const DEFAULT_PAGE_SEO = {
  title: '',
  description: '',
  keywords: [] as string[],
  ogImage: '',
  ogTitle: '',
  ogDescription: '',
  canonicalUrl: '',
  robots: '',
  focusKeyword: '',
  secondaryKeywords: [] as string[],
} as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((k) => typeof k === 'string');
}

function isNumberArray(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((k) => typeof k === 'number');
}

const EMPTY_FAQ_ROW: GeoFaqItem = { question: '', answer: '' };

function parsePositiveInt(s: string | undefined, fallback: number): number {
  if (s == null || s.trim() === '') {
    return fallback;
  }
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function splitLines(raw: string | undefined): string[] {
  if (raw == null || raw.trim() === '') {
    return [];
  }
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function splitComma(raw: string | undefined): string[] {
  if (raw == null || raw.trim() === '') {
    return [];
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeSeoRecord(raw: unknown): {
  title: string;
  description: string;
  keywords: string[];
  robots: string;
  canonicalUrl: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  ogImage: string;
  ogTitle: string;
  ogDescription: string;
} {
  const r = raw != null && isRecord(raw) ? raw : {};
  const kw = r.keywords;
  const sk = r.secondaryKeywords;
  return {
    title: typeof r.title === 'string' ? r.title : '',
    description: typeof r.description === 'string' ? r.description : '',
    keywords: isStringArray(kw) ? [...kw] : [],
    robots: typeof r.robots === 'string' ? r.robots : '',
    canonicalUrl: typeof r.canonicalUrl === 'string' ? r.canonicalUrl : '',
    focusKeyword: typeof r.focusKeyword === 'string' ? r.focusKeyword : '',
    secondaryKeywords: isStringArray(sk) ? [...sk] : [],
    ogImage: typeof r.ogImage === 'string' ? r.ogImage : '',
    ogTitle: typeof r.ogTitle === 'string' ? r.ogTitle : '',
    ogDescription: typeof r.ogDescription === 'string' ? r.ogDescription : '',
  };
}

function coerceNonNegativeInt(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
    return Math.floor(v);
  }
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number.parseInt(v, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  }
  return fallback;
}

function normalizeMetaRecord(raw: unknown): Record<string, unknown> {
  const m = raw != null && isRecord(raw) ? raw : {};
  const tags = m.tags;
  return {
    author: typeof m.author === 'string' ? m.author : '',
    authorId: coerceNonNegativeInt(m.authorId, 0),
    authorProfile: isRecord(m.authorProfile) ? m.authorProfile : null,
    layout: typeof m.layout === 'string' ? m.layout : '',
    slug: typeof m.slug === 'string' ? m.slug : '',
    language: typeof m.language === 'string' ? m.language : '',
    region: typeof m.region === 'string' ? m.region : '',
    contentType: typeof m.contentType === 'string' ? m.contentType : '',
    category: typeof m.category === 'string' ? m.category : '',
    tags: isStringArray(tags) ? [...tags] : [],
    status: typeof m.status === 'string' ? m.status : '',
    readingTimeMinutes: coerceNonNegativeInt(m.readingTimeMinutes, 0),
    wordCount: coerceNonNegativeInt(m.wordCount, 0),
  };
}

/** 폼/표시용 — 객체는 `[object Object]`로 만들지 않고 빈 문자열 */
function strFromUnknown(v: unknown): string {
  if (typeof v === 'string') {
    return v;
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    return String(v);
  }
  if (typeof v === 'boolean') {
    return String(v);
  }
  if (typeof v === 'bigint') {
    return String(v);
  }
  return '';
}

function unknownToFormString(v: unknown): string {
  return strFromUnknown(v);
}

function joinSlugs(slugs: readonly string[]): string {
  return slugs.length > 0 ? slugs.join(', ') : '';
}

function ogImageDimensionFromRaw(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    return parsePositiveInt(raw, 0);
  }
  return 0;
}

function normalizeOpenGraphRecord(raw: unknown): Record<string, string | number> {
  const o = raw != null && isRecord(raw) ? raw : {};
  const w = ogImageDimensionFromRaw(o['og:image:width']);
  const h = ogImageDimensionFromRaw(o['og:image:height']);
  return {
    'og:title': strFromUnknown(o['og:title']),
    'og:description': strFromUnknown(o['og:description']),
    'og:type': strFromUnknown(o['og:type']),
    'og:url': strFromUnknown(o['og:url']),
    'og:image': strFromUnknown(o['og:image']),
    'og:image:width': w,
    'og:image:height': h,
    'og:site_name': strFromUnknown(o['og:site_name']),
    'og:locale': strFromUnknown(o['og:locale']),
  };
}

function normalizeTwitterRecord(raw: unknown): Record<string, string> {
  const t = raw != null && isRecord(raw) ? raw : {};
  return {
    'twitter:card': strFromUnknown(t['twitter:card']),
    'twitter:title': strFromUnknown(t['twitter:title']),
    'twitter:description': strFromUnknown(t['twitter:description']),
    'twitter:image': strFromUnknown(t['twitter:image']),
    'twitter:site': strFromUnknown(t['twitter:site']),
    'twitter:creator': strFromUnknown(t['twitter:creator']),
  };
}

function normalizeI18nRecord(raw: unknown): { alternate: { hreflang: string; href: string }[] } {
  const root = raw != null && isRecord(raw) ? raw : {};
  const alt = root.alternate;
  if (!Array.isArray(alt)) {
    return { alternate: [{ hreflang: 'ko', href: '' }] };
  }
  const rows = alt
    .map((x) => {
      if (x == null || typeof x !== 'object') {
        return { hreflang: '', href: '' };
      }
      const o = x as Record<string, unknown>;
      return {
        hreflang: typeof o.hreflang === 'string' ? o.hreflang : '',
        href: typeof o.href === 'string' ? o.href : '',
      };
    })
    .filter((r) => r.hreflang.length > 0 || r.href.length > 0);
  return { alternate: rows.length > 0 ? rows : [{ hreflang: 'ko', href: '' }] };
}

function normalizeGeoLlmRecord(raw: unknown): Record<string, unknown> {
  const g = raw != null && isRecord(raw) ? raw : {};
  const kp = g.aiKeyPoints;
  const topics = g.aiTopics;
  const ent = g.aiEntities;
  return {
    ...emptyGeoLlm(),
    aiKeyPoints: isStringArray(kp) ? [...kp] : [],
    aiTopics: isStringArray(topics) ? [...topics] : [],
    aiEntities: isStringArray(ent) ? [...ent] : [],
    searchIntent: typeof g.searchIntent === 'string' ? g.searchIntent : '',
    audience: typeof g.audience === 'string' ? g.audience : '',
    expertiseLevel: typeof g.expertiseLevel === 'string' ? g.expertiseLevel : '',
    contentFreshness: typeof g.contentFreshness === 'string' ? g.contentFreshness : '',
  };
}

function seriesIdFromUnknown(seriesRaw: unknown): string {
  if (typeof seriesRaw === 'string') {
    return seriesRaw;
  }
  if (typeof seriesRaw === 'number' && Number.isFinite(seriesRaw)) {
    return String(seriesRaw);
  }
  return '';
}

function normalizeDiscoveryRecord(raw: unknown): Record<string, unknown> {
  const d = raw != null && isRecord(raw) ? raw : {};
  const relSlugsRaw = d.relatedSlugs;
  const recSlugsRaw = d.recommendedSlugs;
  const relLegacy = d.relatedContentIds;
  const recLegacy = d.recommendedContentIds;
  const nav = d.navigation != null && isRecord(d.navigation) ? d.navigation : {};
  const seriesId = seriesIdFromUnknown(d.seriesId);

  let relatedSlugs: string[] = [];
  if (isStringArray(relSlugsRaw)) {
    relatedSlugs = relSlugsRaw.map((s) => s.trim()).filter(Boolean);
  } else if (isNumberArray(relLegacy)) {
    relatedSlugs = relLegacy.map(String);
  }

  let recommendedSlugs: string[] = [];
  if (isStringArray(recSlugsRaw)) {
    recommendedSlugs = recSlugsRaw.map((s) => s.trim()).filter(Boolean);
  } else if (isNumberArray(recLegacy)) {
    recommendedSlugs = recLegacy.map(String);
  }

  return {
    seriesId,
    relatedSlugs,
    recommendedSlugs,
    navigation: {
      prevSlug: typeof nav.prevSlug === 'string' ? nav.prevSlug : '',
      nextSlug: typeof nav.nextSlug === 'string' ? nav.nextSlug : '',
    },
  };
}

function normalizeGeoRecord(
  raw: unknown,
): { authorName: string; aiSummary: string; faqSchema: GeoFaqItem[]; llm: Record<string, unknown> } {
  const g = raw != null && isRecord(raw) ? raw : {};
  const faqRaw = g.faqSchema;
  let faqSchema: GeoFaqItem[] = [];
  if (Array.isArray(faqRaw)) {
    faqSchema = faqRaw
      .map((x) => {
        if (x == null || typeof x !== 'object' || !('question' in x) || !('answer' in x)) {
          return { question: '', answer: '' };
        }
        const q = typeof (x as { question: unknown }).question === 'string' ? (x as { question: string }).question : '';
        const a = typeof (x as { answer: unknown }).answer === 'string' ? (x as { answer: string }).answer : '';
        return { question: q, answer: a };
      })
      .filter((item) => item.question.length > 0 || item.answer.length > 0);
  }
  return {
    authorName: typeof g.authorName === 'string' ? g.authorName : '',
    aiSummary: typeof g.aiSummary === 'string' ? g.aiSummary : '',
    faqSchema,
    llm: normalizeGeoLlmRecord(g.llm),
  };
}

function faqSchemaToItems(raw: unknown): GeoFaqItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ ...EMPTY_FAQ_ROW }];
  }
  const out: GeoFaqItem[] = [];
  for (const x of raw) {
    if (x != null && typeof x === 'object' && 'question' in x && 'answer' in x) {
      const q = typeof (x as { question: unknown }).question === 'string' ? (x as { question: string }).question : '';
      const a = typeof (x as { answer: unknown }).answer === 'string' ? (x as { answer: string }).answer : '';
      if (q.trim().length > 0 || a.trim().length > 0) {
        out.push({ question: q, answer: a });
      }
    }
  }
  return out.length > 0 ? out : [{ ...EMPTY_FAQ_ROW }];
}

function faqItemsToSchema(items: readonly { question?: string; answer?: string }[] | undefined): GeoFaqItem[] {
  if (items == null || items.length === 0) {
    return [];
  }
  return items
    .map((item) => ({
      question: (item.question ?? '').trim(),
      answer: (item.answer ?? '').trim(),
    }))
    .filter((item) => item.question.length > 0 || item.answer.length > 0);
}

function emptyMetadataFormBase(): MetadataFormFields {
  return {
    seoTitle: '',
    seoDescription: '',
    seoKeywords: '',
    seoOgImage: '',
    seoOgTitle: '',
    seoOgDescription: '',
    seoCanonicalUrl: '',
    seoRobots: '',
    geoAiSummary: '',
    geoFaqItems: [{ ...EMPTY_FAQ_ROW }],
    pageAuthorName: '',
    pageAuthorId: '',
    pageAuthorOrganization: '',
    pageAuthorPositionName: '',
    pageAuthorBio: '',
    pageAuthorImageUrl: '',
    pageMetaSlug: '',
    pageMetaLanguage: 'ko-KR',
    pageMetaRegion: 'KR',
    pageMetaContentType: '',
    pageMetaCategory: '',
    pageMetaTags: '',
    pageMetaStatus: '',
    pageMetaReadingTime: '',
    pageMetaWordCount: '',
    pageMetaLayout: '',
    seoFocusKeyword: '',
    seoSecondaryKeywords: '',
    socialOgTitle: '',
    socialOgDescription: '',
    socialOgType: '',
    socialOgUrl: '',
    socialOgImage: '',
    socialOgImageWidth: '',
    socialOgImageHeight: '',
    socialOgSiteName: '',
    socialOgLocale: 'ko_KR',
    twitterCard: '',
    twitterTitle: '',
    twitterDescription: '',
    twitterImage: '',
    twitterSite: '',
    twitterCreator: '',
    i18nAlternateItems: [{ hreflang: 'ko', href: '' }],
    geoLlmKeyPointsText: '',
    geoLlmTopics: '',
    geoLlmEntities: '',
    geoSearchIntent: '',
    geoAudience: '',
    geoExpertiseLevel: '',
    geoContentFreshness: '',
    discoverySeriesId: '',
    discoveryRelatedSlugs: '',
    discoveryRecommendedSlugs: '',
    discoveryPrevSlug: '',
    discoveryNextSlug: '',
  };
}

/** 폼 `defaultValues` 병합용 — 신규 필드 기본값 */
export function getDefaultMetadataFormValues(): MetadataFormFields {
  return emptyMetadataFormBase();
}

function readSocialBranch(page: Record<string, unknown> | null): {
  openGraph: unknown;
  twitter: unknown;
} {
  if (page == null) {
    return { openGraph: undefined, twitter: undefined };
  }
  const social = page.social;
  if (!isRecord(social)) {
    return { openGraph: undefined, twitter: undefined };
  }
  return { openGraph: social.openGraph, twitter: social.twitter };
}

function applySeoFallbacksToOg(
  og: Record<string, string | number>,
  seo: ReturnType<typeof normalizeSeoRecord>,
): Record<string, string | number> {
  let next = og;
  if (strFromUnknown(next['og:title']).trim().length === 0 && seo.ogTitle.length > 0) {
    next = { ...next, 'og:title': seo.ogTitle };
  }
  if (strFromUnknown(next['og:description']).trim().length === 0 && seo.ogDescription.length > 0) {
    next = { ...next, 'og:description': seo.ogDescription };
  }
  if (strFromUnknown(next['og:image']).trim().length === 0 && seo.ogImage.length > 0) {
    next = { ...next, 'og:image': seo.ogImage };
  }
  return next;
}

function metadataFormSeoMetaOgTwitterPart(
  seoNorm: ReturnType<typeof normalizeSeoRecord>,
  metaNorm: ReturnType<typeof normalizeMetaRecord>,
  ogNorm: Record<string, string | number>,
  twNorm: Record<string, string>,
  i18nNorm: ReturnType<typeof normalizeI18nRecord>,
): Partial<MetadataFormFields> {
  const keywordsStr = seoNorm.keywords.join(', ');
  const secondaryStr = seoNorm.secondaryKeywords.join(', ');
  return {
    seoTitle: seoNorm.title,
    seoDescription: seoNorm.description,
    seoKeywords: keywordsStr,
    seoOgImage: seoNorm.ogImage,
    seoOgTitle: seoNorm.ogTitle,
    seoOgDescription: seoNorm.ogDescription,
    seoCanonicalUrl: seoNorm.canonicalUrl,
    seoRobots: seoNorm.robots,
    seoFocusKeyword: seoNorm.focusKeyword,
    seoSecondaryKeywords: secondaryStr,
    pageMetaSlug: typeof metaNorm.slug === 'string' ? metaNorm.slug : '',
    pageMetaLanguage: typeof metaNorm.language === 'string' ? metaNorm.language : '',
    pageMetaRegion: typeof metaNorm.region === 'string' ? metaNorm.region : '',
    pageMetaContentType: typeof metaNorm.contentType === 'string' ? metaNorm.contentType : '',
    pageMetaCategory: typeof metaNorm.category === 'string' ? metaNorm.category : '',
    pageMetaTags: isStringArray(metaNorm.tags) ? metaNorm.tags.join(', ') : '',
    pageMetaStatus: typeof metaNorm.status === 'string' ? metaNorm.status : '',
    pageMetaReadingTime: unknownToFormString(metaNorm.readingTimeMinutes),
    pageMetaWordCount: unknownToFormString(metaNorm.wordCount),
    pageMetaLayout: typeof metaNorm.layout === 'string' ? metaNorm.layout : '',
    socialOgTitle: unknownToFormString(ogNorm['og:title']),
    socialOgDescription: unknownToFormString(ogNorm['og:description']),
    socialOgType: unknownToFormString(ogNorm['og:type']),
    socialOgUrl: unknownToFormString(ogNorm['og:url']),
    socialOgImage: unknownToFormString(ogNorm['og:image']),
    socialOgImageWidth: unknownToFormString(ogNorm['og:image:width']),
    socialOgImageHeight: unknownToFormString(ogNorm['og:image:height']),
    socialOgSiteName: unknownToFormString(ogNorm['og:site_name']),
    socialOgLocale: unknownToFormString(ogNorm['og:locale']),
    twitterCard: twNorm['twitter:card'] ?? '',
    twitterTitle: twNorm['twitter:title'] ?? '',
    twitterDescription: twNorm['twitter:description'] ?? '',
    twitterImage: twNorm['twitter:image'] ?? '',
    twitterSite: twNorm['twitter:site'] ?? '',
    twitterCreator: twNorm['twitter:creator'] ?? '',
    i18nAlternateItems: i18nNorm.alternate,
  };
}

function metadataFormGeoDiscoveryPart(
  geoNorm: ReturnType<typeof normalizeGeoRecord>,
  discNorm: ReturnType<typeof normalizeDiscoveryRecord>,
): Partial<MetadataFormFields> {
  const discNav = isRecord(discNorm.navigation) ? discNorm.navigation : {};
  const faqForForm = faqSchemaToItems(geoNorm.faqSchema);
  const llm = geoNorm.llm;
  const kp = llm.aiKeyPoints;
  const tp = llm.aiTopics;
  const ent = llm.aiEntities;
  const aiKeyPoints = isStringArray(kp) ? kp.join('\n') : '';
  const topics = isStringArray(tp) ? tp.join(', ') : '';
  const entities = isStringArray(ent) ? ent.join(', ') : '';

  return {
    geoAiSummary: geoNorm.aiSummary,
    geoFaqItems: faqForForm,
    geoLlmKeyPointsText: aiKeyPoints,
    geoLlmTopics: topics,
    geoLlmEntities: entities,
    geoSearchIntent: unknownToFormString(llm.searchIntent),
    geoAudience: unknownToFormString(llm.audience),
    geoExpertiseLevel: unknownToFormString(llm.expertiseLevel),
    geoContentFreshness: unknownToFormString(llm.contentFreshness),
    discoverySeriesId: unknownToFormString(discNorm.seriesId),
    discoveryRelatedSlugs: joinSlugs(
      isStringArray(discNorm.relatedSlugs) ? discNorm.relatedSlugs : [],
    ),
    discoveryRecommendedSlugs: joinSlugs(
      isStringArray(discNorm.recommendedSlugs) ? discNorm.recommendedSlugs : [],
    ),
    discoveryPrevSlug: typeof discNav.prevSlug === 'string' ? discNav.prevSlug : '',
    discoveryNextSlug: typeof discNav.nextSlug === 'string' ? discNav.nextSlug : '',
  };
}

function buildMetadataFormFieldsFromNormalized(
  seoNorm: ReturnType<typeof normalizeSeoRecord>,
  metaNorm: ReturnType<typeof normalizeMetaRecord>,
  ogNorm: Record<string, string | number>,
  twNorm: Record<string, string>,
  i18nNorm: ReturnType<typeof normalizeI18nRecord>,
  geoNorm: ReturnType<typeof normalizeGeoRecord>,
  discNorm: ReturnType<typeof normalizeDiscoveryRecord>,
): MetadataFormFields {
  return {
    ...emptyMetadataFormBase(),
    ...metadataFormSeoMetaOgTwitterPart(seoNorm, metaNorm, ogNorm, twNorm, i18nNorm),
    ...metadataFormGeoDiscoveryPart(geoNorm, discNorm),
  };
}

function mapRecordToMetadataForm(metadata: Record<string, unknown>): MetadataFormFields {
  const page = isRecord(metadata.page) ? metadata.page : null;

  const seoNorm = normalizeSeoRecord(page?.seo);
  const metaNorm = normalizeMetaRecord(page?.meta);
  const { openGraph: ogRaw, twitter: twRaw } = readSocialBranch(page);
  const ogNormMerged = applySeoFallbacksToOg(normalizeOpenGraphRecord(ogRaw), seoNorm);
  const twNorm = normalizeTwitterRecord(twRaw);
  const i18nNorm = normalizeI18nRecord(page?.i18n);
  const geoNorm = normalizeGeoRecord(page?.geo);
  const discNorm = normalizeDiscoveryRecord(page?.discovery);
  const sourceRaw = page != null && isRecord(page.source) ? page.source : null;
  const sourceName = typeof sourceRaw?.name === 'string' ? sourceRaw.name : '';
  // 공개 바이라인 우선순위(meta.author → geo.authorName → source.name)와 동일하게 읽는다.
  const metaAuthor = typeof metaNorm.author === 'string' ? metaNorm.author : '';
  const pageAuthorName = [metaAuthor, geoNorm.authorName, sourceName]
    .map((v) => v.trim())
    .find((v) => v.length > 0) ?? '';

  const profile = isRecord(metaNorm.authorProfile) ? metaNorm.authorProfile : {};
  const authorIdRaw = coerceNonNegativeInt(metaNorm.authorId ?? profile.id, 0);
  return {
    ...buildMetadataFormFieldsFromNormalized(seoNorm, metaNorm, ogNormMerged, twNorm, i18nNorm, geoNorm, discNorm),
    pageAuthorName,
    pageAuthorId: authorIdRaw > 0 ? String(authorIdRaw) : '',
    pageAuthorOrganization: strFromUnknown(profile.organization),
    pageAuthorPositionName: strFromUnknown(profile.positionName),
    pageAuthorBio: strFromUnknown(profile.bio),
    pageAuthorImageUrl: strFromUnknown(profile.profileImageUrl),
  };
}

/** metadata → 폼 필드 */
export function flattenMetadataForForm(metadata: Record<string, unknown> | null | undefined): MetadataFormFields {
  if (!metadata || !isRecord(metadata)) {
    return emptyMetadataFormBase();
  }
  return mapRecordToMetadataForm(metadata);
}

function mergePageControlled(
  previousMetadata: Record<string, unknown>,
  nextPage: Record<string, unknown>,
): Record<string, unknown> {
  const prevPageRaw = previousMetadata.page;
  if (!isRecord(prevPageRaw)) {
    return nextPage;
  }
  const rest: Record<string, unknown> = { ...prevPageRaw };
  delete rest.meta;
  delete rest.seo;
  delete rest.social;
  delete rest.i18n;
  delete rest.geo;
  delete rest.discovery;
  delete rest.structuredData;
  // source는 작성자 이름만 폼이 관리한다. 기존 url 등 나머지 키는 보존한다.
  const prevSource = isRecord(prevPageRaw.source) ? prevPageRaw.source : {};
  const nextSource = isRecord(nextPage.source) ? nextPage.source : {};
  delete rest.source;
  return {
    ...rest,
    ...nextPage,
    source: { ...prevSource, ...nextSource },
  };
}

function buildPageFromValues(values: ContentFormValues, faqSchema: GeoFaqItem[]): Record<string, unknown> {
  // 공개 표시는 최대 6개. 중복(대소문자 무시)을 제거해 입력과 표시를 맞춘다.
  const seenTags = new Set<string>();
  const metaTags = splitComma(values.pageMetaTags)
    .filter((t) => {
      const key = t.toLowerCase();
      if (seenTags.has(key)) return false;
      seenTags.add(key);
      return true;
    })
    .slice(0, 6);
  const secondaryKw = splitComma(values.seoSecondaryKeywords);

  const seoPayload: Record<string, unknown> = {
    title: values.seoTitle?.trim() ?? '',
    description: values.seoDescription?.trim() ?? '',
    keywords: (values.seoKeywords ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    robots: values.seoRobots?.trim() ?? '',
    canonicalUrl: values.seoCanonicalUrl?.trim() ?? '',
    focusKeyword: values.seoFocusKeyword?.trim() ?? '',
    secondaryKeywords: secondaryKw,
    ogImage: values.seoOgImage?.trim() ?? '',
    ogTitle: values.seoOgTitle?.trim() ?? '',
    ogDescription: values.seoOgDescription?.trim() ?? '',
  };

  const ogTitleEffective = (values.socialOgTitle ?? '').trim() || (values.seoOgTitle ?? '').trim() || (values.seoTitle ?? '').trim();
  const ogDescEffective =
    (values.socialOgDescription ?? '').trim() || (values.seoOgDescription ?? '').trim() || (values.seoDescription ?? '').trim();
  const ogImageEffective = (values.socialOgImage ?? '').trim() || (values.seoOgImage ?? '').trim();

  const openGraph: Record<string, string | number> = {
    ...emptySocialOpenGraph(),
    'og:title': ogTitleEffective,
    'og:description': ogDescEffective,
    'og:type': (values.socialOgType ?? '').trim(),
    'og:url': (values.socialOgUrl ?? '').trim(),
    'og:image': ogImageEffective,
    'og:image:width': parsePositiveInt(values.socialOgImageWidth, 0),
    'og:image:height': parsePositiveInt(values.socialOgImageHeight, 0),
    'og:site_name': (values.socialOgSiteName ?? '').trim(),
    'og:locale': (values.socialOgLocale ?? '').trim(),
  };

  const twitter: Record<string, string> = {
    ...emptyTwitterCard(),
    'twitter:card': (values.twitterCard ?? '').trim(),
    'twitter:title': (values.twitterTitle ?? '').trim() || ogTitleEffective,
    'twitter:description': (values.twitterDescription ?? '').trim() || ogDescEffective,
    'twitter:image': (values.twitterImage ?? '').trim() || ogImageEffective,
    'twitter:site': (values.twitterSite ?? '').trim(),
    'twitter:creator': (values.twitterCreator ?? '').trim(),
  };

  const alternateRows = (values.i18nAlternateItems ?? [])
    .map((r) => ({
      hreflang: (r.hreflang ?? '').trim(),
      href: (r.href ?? '').trim(),
    }))
    .filter((r) => r.hreflang.length > 0 || r.href.length > 0);

  const authorName = (values.pageAuthorName ?? '').trim();
  const geoPayload: Record<string, unknown> = {
    authorName,
    aiSummary: values.geoAiSummary?.trim() ?? '',
    faqSchema,
    llm: {
      ...emptyGeoLlm(),
      aiKeyPoints: splitLines(values.geoLlmKeyPointsText),
      aiTopics: splitComma(values.geoLlmTopics),
      aiEntities: splitComma(values.geoLlmEntities),
      searchIntent: (values.geoSearchIntent ?? '').trim(),
      audience: (values.geoAudience ?? '').trim(),
      expertiseLevel: (values.geoExpertiseLevel ?? '').trim(),
      contentFreshness: (values.geoContentFreshness ?? '').trim(),
    },
  };

  const authorId = parsePositiveInt(values.pageAuthorId, 0);
  const metaPayload: Record<string, unknown> = {
    ...emptyPageMeta(),
    author: authorName,
    authorId: authorId > 0 ? authorId : null,
    authorProfile:
      authorName.length > 0
        ? {
            id: authorId > 0 ? authorId : null,
            displayName: authorName,
            organization: (values.pageAuthorOrganization ?? '').trim(),
            positionName: (values.pageAuthorPositionName ?? '').trim(),
            bio: (values.pageAuthorBio ?? '').trim(),
            profileImageUrl: (values.pageAuthorImageUrl ?? '').trim(),
          }
        : null,
    layout: ['narrow', 'wide', 'full'].includes((values.pageMetaLayout ?? '').trim())
      ? (values.pageMetaLayout ?? '').trim()
      : '',
    slug: (values.pageMetaSlug ?? '').trim(),
    language: (values.pageMetaLanguage ?? '').trim(),
    region: (values.pageMetaRegion ?? '').trim(),
    contentType: (values.pageMetaContentType ?? '').trim().toUpperCase(),
    category: (values.pageMetaCategory ?? '').trim(),
    tags: metaTags,
    status: (values.pageMetaStatus ?? '').trim(),
    readingTimeMinutes: parsePositiveInt(values.pageMetaReadingTime, 0),
    wordCount: parsePositiveInt(values.pageMetaWordCount, 0),
  };

  const discoveryPayload: Record<string, unknown> = {
    ...emptyDiscovery(),
    seriesId: (values.discoverySeriesId ?? '').trim(),
    relatedSlugs: splitComma(values.discoveryRelatedSlugs),
    recommendedSlugs: splitComma(values.discoveryRecommendedSlugs),
    navigation: {
      prevSlug: (values.discoveryPrevSlug ?? '').trim(),
      nextSlug: (values.discoveryNextSlug ?? '').trim(),
    },
  };

  /** `page` 키 순서는 Author「페이지 속성」아코디언(페이지 메타 → SEO → SNS → GEO → 다국어 → 탐색)과 동일 */
  return {
    meta: metaPayload,
    seo: seoPayload,
    social: {
      openGraph,
      twitter,
    },
    geo: geoPayload,
    i18n: {
      alternate: alternateRows.length > 0 ? alternateRows : [],
    },
    discovery: discoveryPayload,
    structuredData: emptyStructuredDataShell(),
    source: { name: authorName },
  };
}

/**
 * 신규 콘텐츠·트리에서 생성 직후 등, 저장 전에도 `metadata` JSON 뼈대를 동일하게 맞출 때 사용.
 */
export function createDefaultMetadata(blocks: readonly ContentBlock[] = []): Record<string, unknown> {
  const page = buildEmptyPageBranch([]);
  return {
    schemaVersion: 1,
    page,
    entities: [],
    contentAnalysis: emptyContentAnalysis(),
    analytics: emptyAnalytics(),
    blocks: [...blocks],
  };
}

/** 폼 → metadata 객체 — `blocks`는 캔버스 SSOT */
export function buildMetadataFromForm(
  values: ContentFormValues,
  blocks: readonly ContentBlock[],
  previousMetadata: Record<string, unknown> | null | undefined,
): { ok: true; metadata: Record<string, unknown> } | { ok: false; message: string } {
  const prev = previousMetadata && isRecord(previousMetadata) ? previousMetadata : {};
  const schemaVersion = typeof prev.schemaVersion === 'number' ? prev.schemaVersion : 1;

  const faqSchema = faqItemsToSchema(values.geoFaqItems);
  const builtPage = buildPageFromValues(values, faqSchema);

  /** 직렬화 가능한 순수 스냅샷만 보내 API·DB round-trip 후 `metadata.blocks`가 비지 않게 한다 */
  let blocksSnapshot: ContentBlock[];
  try {
    blocksSnapshot = structuredClone(blocks) as ContentBlock[];
  } catch {
    blocksSnapshot = [...blocks];
  }

  const metadata: Record<string, unknown> = {
    schemaVersion,
    page: mergePageControlled(prev, builtPage),
    entities: Array.isArray(prev.entities) ? prev.entities : [],
    contentAnalysis: {
      ...emptyContentAnalysis(),
      ...(isRecord(prev.contentAnalysis) ? prev.contentAnalysis : {}),
    },
    analytics: {
      ...emptyAnalytics(),
      ...(isRecord(prev.analytics) ? prev.analytics : {}),
    },
    blocks: blocksSnapshot,
  };

  return { ok: true, metadata };
}
