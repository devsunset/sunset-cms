import { z } from 'zod';

export interface ContentResponse {
  id: number;
  title: string;
  slug: string | null;
  metadata: Record<string, unknown> | null;
  status: string;
  serviceStatus?: string | null;
  workflowStatus?: string | null;
  authorId: number;
  siteNodeId?: number | null;
  siteNodePath?: string | null;
  /** 사이트 노드 표시명 전체 경로(예: MENU1 > TEST). 목록 그리드 표시용 */
  siteNodeNamePath?: string | null;
  serviceStatusActorUsername?: string | null;
  workflowStatusActorUsername?: string | null;
  /** 작성 시 선택한 콘텐츠 유형 ID */
  contentTypeId?: number | null;
  version?: number | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentCreateRequest {
  title: string;
  slug?: string | null;
  metadata?: Record<string, unknown> | null;
  siteNodeId?: number | null;
  contentTypeId?: number | null;
}

export interface ContentUpdateRequest {
  title?: string | null;
  slug?: string | null;
  metadata?: Record<string, unknown> | null;
  siteNodeId?: number | null;
  /** 활성 리비전·마스터의 콘텐츠 유형 동기화(미전송 시 서버가 기존값 유지) */
  contentTypeId?: number | null;
  status?: string | null;
}

/* eslint-disable security/detect-unsafe-regex -- 고정 앵커·길이 제한된 슬러그 패턴 */
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export const contentSchema = z.object({
  title: z.string().min(1, '제목을 입력하세요').max(200, '제목은 200자 이내'),
  slug: z
    .string()
    .max(1024, '슬러그는 1024자 이내')
    .optional()
    .refine((s) => {
      if (s === undefined || s === '' || s.trim() === '') {
        return true;
      }
      return slugRegex.test(s.trim());
    }, 'URL 슬러그: 소문자·숫자·하이픈만 (예: product-guide)'),
  siteNodeId: z.number().int().positive().optional(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  seoTitle: z.string().max(500).optional(),
  seoDescription: z.string().max(2000).optional(),
  seoKeywords: z.string().max(2000).optional(),
  seoOgImage: z.string().max(2000).optional(),
  /** 비우면 검색/메타 제목과 동일하게 처리 */
  seoOgTitle: z.string().max(500).optional(),
  seoOgDescription: z.string().max(2000).optional(),
  seoCanonicalUrl: z
    .string()
    .max(2000)
    .optional()
    .refine(
      (s) => s == null || s.trim() === '' || isValidHttpUrl(s.trim()),
      'Canonical URL은 http(s) 형식이어야 합니다.',
    ),
  /** 드롭다운 프리셋 외 Google 확장 지시문(`max-image-preview` 등) 저장 가능 */
  seoRobots: z.string().max(500).optional(),
  geoAiSummary: z.string().max(5000).optional(),
  geoFaqItems: z
    .array(
      z.object({
        question: z.string().max(2000).optional(),
        answer: z.string().max(10000).optional(),
      }),
    )
    .optional(),
  /** 작성자 프로필 표시 이름 — meta.author·geo.authorName·source.name에 함께 저장 */
  pageAuthorName: z.string().max(200).optional(),
  /** metadata.page.meta */
  pageMetaSlug: z.string().max(1024).optional(),
  pageMetaLanguage: z.string().max(32).optional(),
  pageMetaRegion: z.string().max(32).optional(),
  pageMetaContentType: z.string().max(64).optional(),
  pageMetaCategory: z.string().max(200).optional(),
  pageMetaTags: z.string().max(4000).optional(),
  pageMetaStatus: z.string().max(32).optional(),
  pageMetaReadingTime: z.string().max(16).optional(),
  pageMetaWordCount: z.string().max(16).optional(),
  seoFocusKeyword: z.string().max(500).optional(),
  seoSecondaryKeywords: z.string().max(4000).optional(),
  socialOgTitle: z.string().max(500).optional(),
  socialOgDescription: z.string().max(2000).optional(),
  socialOgType: z.string().max(64).optional(),
  socialOgUrl: z
    .string()
    .max(2000)
    .optional()
    .refine((s) => s == null || s.trim() === '' || isValidHttpUrl(s.trim()), 'OG URL은 http(s) 형식이어야 합니다.'),
  socialOgImage: z.string().max(2000).optional(),
  socialOgImageWidth: z.string().max(16).optional(),
  socialOgImageHeight: z.string().max(16).optional(),
  socialOgSiteName: z.string().max(200).optional(),
  socialOgLocale: z.string().max(32).optional(),
  twitterCard: z.string().max(64).optional(),
  twitterTitle: z.string().max(500).optional(),
  twitterDescription: z.string().max(2000).optional(),
  twitterImage: z.string().max(2000).optional(),
  twitterSite: z.string().max(200).optional(),
  twitterCreator: z.string().max(200).optional(),
  i18nAlternateItems: z
    .array(
      z.object({
        hreflang: z.string().max(32).optional(),
        href: z
          .string()
          .max(2000)
          .optional()
          .refine((s) => s == null || s.trim() === '' || isValidHttpUrl(s.trim()), 'href는 http(s) 형식이어야 합니다.'),
      }),
    )
    .optional(),
  geoLlmKeyPointsText: z.string().max(10000).optional(),
  geoLlmTopics: z.string().max(4000).optional(),
  geoLlmEntities: z.string().max(4000).optional(),
  geoSearchIntent: z.string().max(64).optional(),
  geoAudience: z.string().max(200).optional(),
  geoExpertiseLevel: z.string().max(64).optional(),
  geoContentFreshness: z.string().max(64).optional(),
  discoverySeriesId: z.string().max(200).optional(),
  discoveryRelatedSlugs: z.string().max(2000).optional(),
  discoveryRecommendedSlugs: z.string().max(2000).optional(),
  discoveryPrevSlug: z.string().max(1024).optional(),
  discoveryNextSlug: z.string().max(1024).optional(),
});

export type ContentFormValues = z.infer<typeof contentSchema>;
