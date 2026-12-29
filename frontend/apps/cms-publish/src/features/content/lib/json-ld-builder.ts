/**
 * Publish JSON-LD 빌더 (순수 함수).
 *
 * 규칙:
 * - 저장된 `structuredData`가 렌더 가능하고 유효하면 최우선으로 쓴다(기존 규칙 유지).
 * - 아니면 콘텐츠 타입/메타데이터로 Article·NewsArticle·FAQPage·HowTo 중 하나를 고른다.
 * - 필수 필드가 없는 노드는 만들지 않는다(공개 페이지에는 유효한 것만 삽입).
 * - FAQ 항목이 유효하고 주 노드가 FAQPage가 아니면 FAQPage 노드를 추가로 붙인다.
 * - 부족한 권장 필드는 warnings로 돌려준다(공개 페이지에는 노출하지 않음).
 */

import {
  hasRenderableStructuredData,
  isRecord,
  safeTrimString,
} from './metadata-safe';

export type JsonLdSchemaType = 'Article' | 'NewsArticle' | 'FAQPage' | 'HowTo';

export type JsonLdWarning = Readonly<{ code: string; message: string }>;

export type JsonLdScript = Readonly<{
  key: string;
  json: Record<string, unknown>;
}>;

export type JsonLdBuildResult = Readonly<{
  scripts: readonly JsonLdScript[];
  warnings: readonly JsonLdWarning[];
  /** 주 노드의 스키마 타입. 만들 수 없으면 null. */
  schemaType: JsonLdSchemaType | 'Stored' | null;
}>;

export type JsonLdBuildInput = Readonly<{
  title: string;
  url: string;
  description?: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  /** metadata.page.meta.contentType 등 콘텐츠 타입 문자열 */
  contentType?: string;
  /** metadata.page.geo (schemaType, faqSchema, howToSteps 등) */
  geo?: Record<string, unknown>;
  /** metadata.page.structuredData */
  structuredData?: Record<string, unknown>;
  /** 본문 소제목. geo.howToSteps가 없을 때 HowTo 단계 폴백(관리자 미리보기와 동일). */
  headings?: readonly string[];
  publisherName?: string;
  keywords?: readonly string[];
  inLanguage?: string;
  articleSection?: string;
}>;

const SCHEMA_TYPES: readonly JsonLdSchemaType[] = [
  'Article',
  'NewsArticle',
  'FAQPage',
  'HowTo',
];

const CONTENT_TYPE_MAP: Readonly<Record<string, JsonLdSchemaType>> = {
  article: 'Article',
  guide: 'HowTo',
  insight: 'Article',
  news: 'NewsArticle',
  newsarticle: 'NewsArticle',
  press: 'NewsArticle',
  pressrelease: 'NewsArticle',
  notice: 'NewsArticle',
  faq: 'FAQPage',
  qna: 'FAQPage',
  howto: 'HowTo',
  'how-to': 'HowTo',
  tutorial: 'HowTo',
};

function normalizeKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

/** 명시 스키마 타입(geo.schemaType) → 콘텐츠 타입 → Article 순으로 고른다. */
export function selectSchemaType(
  contentType: string | undefined,
  geo: Record<string, unknown> | undefined,
): JsonLdSchemaType {
  const explicit = safeTrimString(geo?.schemaType);
  const explicitMatch = SCHEMA_TYPES.find(
    (t) => t.toLowerCase() === explicit.toLowerCase(),
  );
  if (explicitMatch) {
    return explicitMatch;
  }
  if (contentType) {
    const mapped = CONTENT_TYPE_MAP[normalizeKey(contentType)];
    if (mapped) {
      return mapped;
    }
  }
  return 'Article';
}

export type FaqItem = Readonly<{ question: string; answer: string }>;

/** 질문·답변이 모두 있는 FAQ 항목만 남긴다. */
export function parseFaqItems(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: FaqItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const question = safeTrimString(item.question);
    const answer = safeTrimString(item.answer);
    if (question.length > 0 && answer.length > 0) {
      out.push({ question, answer });
    }
  }
  return out;
}

export type HowToStep = Readonly<{ name?: string; text: string }>;

/** geo.howToSteps / geo.howTo.steps / geo.steps 형태를 모두 읽는다. 본문 있는 단계만 남긴다. */
export function parseHowToSteps(
  geo: Record<string, unknown> | undefined,
): HowToStep[] {
  if (!geo) {
    return [];
  }
  const howTo = isRecord(geo.howTo) ? geo.howTo : undefined;
  const raw = geo.howToSteps ?? howTo?.steps ?? geo.steps;
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: HowToStep[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const text = item.trim();
      if (text.length > 0) out.push({ text });
      continue;
    }
    if (!isRecord(item)) continue;
    const text = safeTrimString(item.text) || safeTrimString(item.description);
    if (text.length === 0) continue;
    const name = safeTrimString(item.name) || safeTrimString(item.title);
    out.push(name.length > 0 ? { name, text } : { text });
  }
  return out;
}

/**
 * 저장 structuredData 유효성: @graph가 있으면 각 노드에 @type이 있어야 하고,
 * 단일 노드면 @context·@type이 비어 있지 않은 문자열이어야 한다.
 */
export function validateStoredStructuredData(
  structuredData: Record<string, unknown> | undefined,
): JsonLdWarning[] {
  if (!structuredData || !hasRenderableStructuredData(structuredData)) {
    return [];
  }
  const warnings: JsonLdWarning[] = [];
  const graph = structuredData['@graph'];
  if (Array.isArray(graph) && graph.length > 0) {
    const invalid = graph.some(
      (node) => !isRecord(node) || safeTrimString(node['@type']).length === 0,
    );
    if (invalid) {
      warnings.push({
        code: 'STORED_GRAPH_NODE_INVALID',
        message: '@graph 노드 중 @type이 없는 항목이 있습니다.',
      });
    }
    return warnings;
  }
  if (safeTrimString(structuredData['@context']).length === 0) {
    warnings.push({
      code: 'STORED_CONTEXT_MISSING',
      message: '저장 structuredData에 @context가 없습니다.',
    });
  }
  if (safeTrimString(structuredData['@type']).length === 0) {
    warnings.push({
      code: 'STORED_TYPE_MISSING',
      message: '저장 structuredData에 @type이 없습니다.',
    });
  }
  return warnings;
}

function buildArticleNode(
  input: JsonLdBuildInput,
  type: 'Article' | 'NewsArticle',
  warnings: JsonLdWarning[],
): Record<string, unknown> | null {
  const headline = input.title.trim();
  if (headline.length === 0) {
    warnings.push({
      code: 'HEADLINE_MISSING',
      message: '제목이 없어 Article JSON-LD를 만들 수 없습니다.',
    });
    return null;
  }
  const description = (input.description ?? '').trim();
  const image = (input.image ?? '').trim();
  const datePublished = (input.datePublished ?? '').trim();
  const dateModified = (input.dateModified ?? '').trim();
  const authorName = (input.authorName ?? '').trim();
  if (description.length === 0) {
    warnings.push({
      code: 'DESCRIPTION_MISSING',
      message: '설명(description)이 없습니다.',
    });
  }
  if (type === 'NewsArticle' && datePublished.length === 0) {
    warnings.push({
      code: 'DATE_PUBLISHED_MISSING',
      message: 'NewsArticle에는 발행일(datePublished)이 필요합니다.',
    });
  }
  if (image.length === 0) {
    warnings.push({
      code: 'IMAGE_MISSING',
      message: '대표 이미지(image)가 없습니다.',
    });
  }
  return {
    '@context': 'https://schema.org',
    '@type': type,
    headline,
    ...(description.length > 0 ? { description } : {}),
    ...(image.length > 0 ? { image } : {}),
    ...(datePublished.length > 0 ? { datePublished } : {}),
    ...(dateModified.length > 0 ? { dateModified } : {}),
    ...(authorName.length > 0
      ? { author: { '@type': 'Person', name: authorName } }
      : {}),
    ...(input.publisherName?.trim()
      ? {
          publisher: {
            '@type': 'Organization',
            name: input.publisherName.trim(),
          },
        }
      : {}),
    ...(input.keywords && input.keywords.length > 0
      ? { keywords: input.keywords.join(', ') }
      : {}),
    ...(input.inLanguage?.trim()
      ? { inLanguage: input.inLanguage.trim() }
      : {}),
    ...(input.articleSection?.trim()
      ? { articleSection: input.articleSection.trim() }
      : {}),
    mainEntityOfPage: { '@type': 'WebPage', '@id': input.url },
    url: input.url,
  };
}

function buildFaqNode(
  items: readonly FaqItem[],
): Record<string, unknown> | null {
  if (items.length === 0) {
    return null;
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function buildHowToNode(
  input: JsonLdBuildInput,
  steps: readonly HowToStep[],
  warnings: JsonLdWarning[],
): Record<string, unknown> | null {
  const name = input.title.trim();
  if (name.length === 0) {
    warnings.push({
      code: 'HOWTO_NAME_MISSING',
      message: '제목이 없어 HowTo JSON-LD를 만들 수 없습니다.',
    });
    return null;
  }
  if (steps.length === 0) {
    warnings.push({
      code: 'HOWTO_STEPS_MISSING',
      message: 'HowTo 단계(step)가 없어 JSON-LD를 만들 수 없습니다.',
    });
    return null;
  }
  const description = (input.description ?? '').trim();
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name,
    ...(description.length > 0 ? { description } : {}),
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      ...(step.name ? { name: step.name } : {}),
      text: step.text,
    })),
  };
}

export function buildContentJsonLd(input: JsonLdBuildInput): JsonLdBuildResult {
  const warnings: JsonLdWarning[] = [];
  const scripts: JsonLdScript[] = [];
  const faqItems = parseFaqItems(input.geo?.faqSchema);

  // 1) 저장 structuredData 우선 (기존 규칙). 유효하지 않으면 생성 노드로 대체한다.
  if (hasRenderableStructuredData(input.structuredData)) {
    const storedWarnings = validateStoredStructuredData(input.structuredData);
    if (storedWarnings.length === 0) {
      scripts.push({
        key: 'stored-structured',
        json: input.structuredData as Record<string, unknown>,
      });
      const faqNode = buildFaqNode(faqItems);
      if (faqNode) {
        scripts.push({ key: 'faq', json: faqNode });
      }
      return { scripts, warnings, schemaType: 'Stored' };
    }
    warnings.push(...storedWarnings);
    warnings.push({
      code: 'STORED_STRUCTURED_DATA_INVALID',
      message: '저장 structuredData가 유효하지 않아 생성 JSON-LD로 대체합니다.',
    });
  }

  // 2) 타입 선택 후 주 노드 생성. 필수 필드 부족 시 Article로 폴백을 시도한다.
  const selected = selectSchemaType(input.contentType, input.geo);
  let schemaType: JsonLdSchemaType | null = selected;
  let mainNode: Record<string, unknown> | null = null;

  if (selected === 'FAQPage') {
    mainNode = buildFaqNode(faqItems);
    if (mainNode == null) {
      warnings.push({
        code: 'FAQ_ITEMS_MISSING',
        message: '유효한 FAQ 항목이 없어 Article로 대체합니다.',
      });
    }
  } else if (selected === 'HowTo') {
    const steps = parseHowToSteps(input.geo);
    const effectiveSteps =
      steps.length > 0
        ? steps
        : (input.headings ?? [])
            .map((h) => h.trim())
            .filter((h) => h.length > 0)
            .map((h) => ({ name: h, text: h }));
    mainNode = buildHowToNode(input, effectiveSteps, warnings);
    if (mainNode == null) {
      warnings.push({
        code: 'HOWTO_FALLBACK_ARTICLE',
        message: 'HowTo 필수 필드가 부족해 Article로 대체합니다.',
      });
    }
  } else {
    mainNode = buildArticleNode(input, selected, warnings);
  }

  if (
    mainNode == null &&
    selected !== 'Article' &&
    selected !== 'NewsArticle'
  ) {
    schemaType = 'Article';
    mainNode = buildArticleNode(input, 'Article', warnings);
  }
  if (mainNode == null) {
    schemaType = null;
  } else {
    scripts.push({ key: 'main', json: mainNode });
  }

  // 3) 주 노드가 FAQPage가 아니면 유효한 FAQ를 보조 노드로 붙인다.
  if (schemaType !== 'FAQPage') {
    const faqNode = buildFaqNode(faqItems);
    if (faqNode) {
      scripts.push({ key: 'faq', json: faqNode });
    }
  }

  return { scripts, warnings, schemaType };
}
