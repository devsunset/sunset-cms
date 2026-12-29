/**
 * 콘텐츠 `metadata` JSON — `blocks` 제외 상위 구조의 기본 뼈대.
 * 입력이 없어도 저장 시 동일 키가 유지되도록 한다.
 */

export type GeoFaqPair = Readonly<{ question: string; answer: string }>;

export type PageMetaSkeleton = Readonly<{
  author: string;
  authorId: number | null;
  authorProfile: Readonly<Record<string, unknown>> | null;
  layout: string;
  slug: string;
  language: string;
  region: string;
  contentType: string;
  category: string;
  tags: readonly string[];
  status: string;
  readingTimeMinutes: number;
  wordCount: number;
}>;

export type PageSeoExtendedSkeleton = Readonly<{
  title: string;
  description: string;
  keywords: readonly string[];
  robots: string;
  canonicalUrl: string;
  focusKeyword: string;
  secondaryKeywords: readonly string[];
  /** Open Graph 확장 메타 (og*) */
  ogImage: string;
  ogTitle: string;
  ogDescription: string;
}>;

export function emptyPageMeta(): PageMetaSkeleton {
  return {
    author: '',
    authorId: null,
    authorProfile: null,
    layout: '',
    slug: '',
    language: 'ko-KR',
    region: 'KR',
    contentType: '',
    category: '',
    tags: [],
    status: '',
    readingTimeMinutes: 0,
    wordCount: 0,
  };
}

export function emptySocialOpenGraph(): Record<string, string | number> {
  return {
    'og:title': '',
    'og:description': '',
    'og:type': '',
    'og:url': '',
    'og:image': '',
    'og:image:width': 0,
    'og:image:height': 0,
    'og:site_name': '',
    'og:locale': 'ko_KR',
  };
}

export function emptyTwitterCard(): Record<string, string> {
  return {
    'twitter:card': '',
    'twitter:title': '',
    'twitter:description': '',
    'twitter:image': '',
    'twitter:site': '',
    'twitter:creator': '',
  };
}

export function emptyGeoLlm(): Record<string, unknown> {
  return {
    aiKeyPoints: [] as string[],
    aiTopics: [] as string[],
    aiEntities: [] as string[],
    searchIntent: '',
    audience: '',
    expertiseLevel: '',
    contentFreshness: '',
  };
}

export function emptyStructuredDataShell(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [] as unknown[],
  };
}

export function emptyContentAnalysis(): Record<string, unknown> {
  return {
    mainTopic: '',
    subTopics: [] as string[],
    semanticKeywords: [] as string[],
    difficultyLevel: '',
    sentiment: '',
    contentScore: 0,
  };
}

export function emptyAnalytics(): Record<string, unknown> {
  return {
    source: '',
    period: '',
    searchClicks: 0,
    searchImpressions: 0,
    averagePosition: null as number | null,
    ctr: null as number | null,
  };
}

export function emptyDiscovery(): Record<string, unknown> {
  return {
    seriesId: '',
    relatedSlugs: [] as string[],
    recommendedSlugs: [] as string[],
    navigation: {
      prevSlug: '',
      nextSlug: '',
    },
  };
}

/** `page` 객체( blocks 제외 ) 전체 기본 뼈대 — 값은 비어 있거나 0/null */
export function buildEmptyPageBranch(
  faqSchema: readonly GeoFaqPair[],
): Record<string, unknown> {
  const emptyMeta = emptyPageMeta();
  const seoBase = {
    title: '',
    description: '',
    keywords: [] as string[],
    robots: '',
    canonicalUrl: '',
    focusKeyword: '',
    secondaryKeywords: [] as string[],
    ogImage: '',
    ogTitle: '',
    ogDescription: '',
  };

  /** 키 순서는 Author「페이지 속성」아코디언(페이지 메타 → SEO → SNS → GEO → 다국어 → 탐색)과 동일 */
  return {
    meta: { ...emptyMeta, tags: [...emptyMeta.tags] },
    seo: seoBase,
    social: {
      openGraph: { ...emptySocialOpenGraph() },
      twitter: { ...emptyTwitterCard() },
    },
    geo: {
      authorName: '',
      aiSummary: '',
      faqSchema: [...faqSchema],
      llm: { ...emptyGeoLlm(), aiKeyPoints: [], aiTopics: [], aiEntities: [] },
    },
    source: { name: '', url: '' },
    i18n: {
      alternate: [] as { hreflang: string; href: string }[],
    },
    discovery: emptyDiscovery(),
    structuredData: emptyStructuredDataShell(),
  };
}
