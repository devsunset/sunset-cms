import { describe, expect, it } from 'vitest';

import {
  buildContentJsonLd,
  parseFaqItems,
  parseHowToSteps,
  selectSchemaType,
  validateStoredStructuredData,
} from './json-ld-builder';

const BASE = {
  title: '주택담보대출 가이드',
  url: 'https://example.com/contents/loan-guide',
};

describe('selectSchemaType', () => {
  it('geo.schemaType 명시가 콘텐츠 타입보다 우선한다', () => {
    expect(selectSchemaType('news', { schemaType: 'HowTo' })).toBe('HowTo');
  });

  it('콘텐츠 타입을 스키마 타입으로 매핑한다', () => {
    expect(selectSchemaType('news', undefined)).toBe('NewsArticle');
    expect(selectSchemaType('press-release', undefined)).toBe('NewsArticle');
    expect(selectSchemaType('pressRelease', undefined)).toBe('NewsArticle');
    expect(selectSchemaType('faq', undefined)).toBe('FAQPage');
    expect(selectSchemaType('how-to', undefined)).toBe('HowTo');
    expect(selectSchemaType(undefined, undefined)).toBe('Article');
    expect(selectSchemaType('unknown-type', { schemaType: 'Nope' })).toBe(
      'Article',
    );
  });
});

describe('parseFaqItems / parseHowToSteps', () => {
  it('질문·답변이 모두 있는 FAQ만 남긴다', () => {
    expect(
      parseFaqItems([
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: '' },
        { question: '', answer: 'A3' },
        'junk',
      ]),
    ).toEqual([{ question: 'Q1', answer: 'A1' }]);
    expect(parseFaqItems(undefined)).toEqual([]);
  });

  it('문자열·객체 단계와 중첩 구조를 읽는다', () => {
    expect(
      parseHowToSteps({
        howToSteps: ['첫 단계', { name: '둘째', text: '본문' }, { text: '' }],
      }),
    ).toEqual([{ text: '첫 단계' }, { name: '둘째', text: '본문' }]);
    expect(
      parseHowToSteps({ howTo: { steps: [{ description: '설명 단계' }] } }),
    ).toEqual([{ text: '설명 단계' }]);
    expect(parseHowToSteps(undefined)).toEqual([]);
  });
});

describe('buildContentJsonLd', () => {
  it('기본은 Article이며 권장 필드 누락을 경고한다', () => {
    const result = buildContentJsonLd({ ...BASE });
    expect(result.schemaType).toBe('Article');
    expect(result.scripts).toHaveLength(1);
    expect(result.scripts[0].json['@type']).toBe('Article');
    expect(result.scripts[0].json.headline).toBe(BASE.title);
    expect(result.warnings.map((w) => w.code)).toContain('DESCRIPTION_MISSING');
    expect(result.warnings.map((w) => w.code)).toContain('IMAGE_MISSING');
  });

  it('제목이 없으면 아무 노드도 만들지 않는다', () => {
    const result = buildContentJsonLd({ title: '  ', url: BASE.url });
    expect(result.scripts).toEqual([]);
    expect(result.schemaType).toBeNull();
  });

  it('뉴스 콘텐츠는 NewsArticle과 발행일 경고를 낸다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      contentType: 'news',
      description: '설명',
      image: 'https://example.com/a.jpg',
    });
    expect(result.schemaType).toBe('NewsArticle');
    expect(result.warnings.map((w) => w.code)).toContain(
      'DATE_PUBLISHED_MISSING',
    );

    const withDate = buildContentJsonLd({
      ...BASE,
      contentType: 'news',
      description: '설명',
      image: 'https://example.com/a.jpg',
      datePublished: '2026-12-27T00:00:00Z',
      authorName: '홍길동',
    });
    expect(withDate.warnings).toEqual([]);
    expect(withDate.scripts[0].json.author).toEqual({
      '@type': 'Person',
      name: '홍길동',
    });
  });

  it('FAQ 타입은 FAQPage를 주 노드로 만든다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      contentType: 'faq',
      geo: { faqSchema: [{ question: 'Q', answer: 'A' }] },
    });
    expect(result.schemaType).toBe('FAQPage');
    expect(result.scripts).toHaveLength(1);
    expect(result.scripts[0].json['@type']).toBe('FAQPage');
  });

  it('FAQ 항목이 없으면 Article로 폴백한다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      contentType: 'faq',
      geo: { faqSchema: [] },
    });
    expect(result.schemaType).toBe('Article');
    expect(result.warnings.map((w) => w.code)).toContain('FAQ_ITEMS_MISSING');
  });

  it('Article에 유효한 FAQ가 있으면 보조 FAQPage를 붙인다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      geo: {
        faqSchema: [
          { question: 'Q', answer: 'A' },
          { question: 'Q2', answer: '' },
        ],
      },
    });
    expect(result.scripts.map((s) => s.json['@type'])).toEqual([
      'Article',
      'FAQPage',
    ]);
  });

  it('HowTo는 단계가 있을 때만 만들고 없으면 Article로 폴백한다', () => {
    const ok = buildContentJsonLd({
      ...BASE,
      contentType: 'howto',
      geo: {
        howToSteps: [
          { name: '준비', text: '서류를 준비합니다.' },
          '신청합니다.',
        ],
      },
    });
    expect(ok.schemaType).toBe('HowTo');
    const steps = ok.scripts[0].json.step as Record<string, unknown>[];
    expect(steps).toHaveLength(2);
    expect(steps[0].position).toBe(1);

    const fallback = buildContentJsonLd({
      ...BASE,
      contentType: 'howto',
      geo: {},
    });
    expect(fallback.schemaType).toBe('Article');
    expect(fallback.warnings.map((w) => w.code)).toContain(
      'HOWTO_STEPS_MISSING',
    );
  });

  it('유효한 저장 structuredData가 생성 노드보다 우선한다', () => {
    const stored = {
      '@context': 'https://schema.org',
      '@type': 'FinancialProduct',
      name: '대출',
    };
    const result = buildContentJsonLd({ ...BASE, structuredData: stored });
    expect(result.schemaType).toBe('Stored');
    expect(result.scripts).toHaveLength(1);
    expect(result.scripts[0].json).toEqual(stored);
  });

  it('빈 @graph 껍데기는 저장본으로 취급하지 않는다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      structuredData: { '@context': 'https://schema.org', '@graph': [] },
    });
    expect(result.schemaType).toBe('Article');
  });

  it('유효하지 않은 저장본은 경고와 함께 생성 노드로 대체한다', () => {
    const result = buildContentJsonLd({
      ...BASE,
      structuredData: {
        '@context': 'https://schema.org',
        '@graph': [{ name: '타입 없음' }],
      },
    });
    expect(result.schemaType).toBe('Article');
    expect(result.warnings.map((w) => w.code)).toContain(
      'STORED_STRUCTURED_DATA_INVALID',
    );
  });
});

describe('validateStoredStructuredData', () => {
  it('렌더 불가한 값은 경고 없이 통과시킨다(생성 경로로 감)', () => {
    expect(validateStoredStructuredData(undefined)).toEqual([]);
    expect(validateStoredStructuredData({})).toEqual([]);
  });

  it('@type 없는 단일 노드를 잡는다', () => {
    const warnings = validateStoredStructuredData({
      '@context': 'https://schema.org',
      '@type': ' ',
    });
    expect(warnings.map((w) => w.code)).toContain('STORED_TYPE_MISSING');
  });
});
