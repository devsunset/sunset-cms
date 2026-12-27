import { describe, expect, it } from 'vitest';

import { contentSchema } from './Content';

describe('contentSchema (콘텐츠 폼 검증)', () => {
  it('제목만 있는 최소 입력은 통과한다', () => {
    expect(contentSchema.safeParse({ title: '주택담보대출 가이드' }).success).toBe(true);
  });

  it('빈 제목은 거부한다', () => {
    const result = contentSchema.safeParse({ title: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('제목을 입력하세요');
    }
  });

  it('200자를 넘는 제목은 거부한다', () => {
    expect(contentSchema.safeParse({ title: '가'.repeat(201) }).success).toBe(false);
    expect(contentSchema.safeParse({ title: '가'.repeat(200) }).success).toBe(true);
  });

  it('소문자·숫자·하이픈 슬러그는 통과하고 그 외는 거부한다', () => {
    expect(contentSchema.safeParse({ title: '제목', slug: 'housing-loan-guide-2' }).success).toBe(true);
    expect(contentSchema.safeParse({ title: '제목', slug: '' }).success).toBe(true);
    expect(contentSchema.safeParse({ title: '제목', slug: 'Housing Guide' }).success).toBe(false);
    expect(contentSchema.safeParse({ title: '제목', slug: '-leading-hyphen' }).success).toBe(false);
    expect(contentSchema.safeParse({ title: '제목', slug: '한글-슬러그' }).success).toBe(false);
  });

  it('canonical URL은 http(s) 형식만 허용한다', () => {
    expect(contentSchema.safeParse({ title: '제목', seoCanonicalUrl: 'https://example.com/guide' }).success).toBe(true);
    expect(contentSchema.safeParse({ title: '제목', seoCanonicalUrl: '' }).success).toBe(true);
    expect(contentSchema.safeParse({ title: '제목', seoCanonicalUrl: 'ftp://example.com' }).success).toBe(false);
    expect(contentSchema.safeParse({ title: '제목', seoCanonicalUrl: 'not a url' }).success).toBe(false);
  });

  it('siteNodeId는 양의 정수만 허용한다', () => {
    expect(contentSchema.safeParse({ title: '제목', siteNodeId: 3 }).success).toBe(true);
    expect(contentSchema.safeParse({ title: '제목', siteNodeId: 0 }).success).toBe(false);
    expect(contentSchema.safeParse({ title: '제목', siteNodeId: 1.5 }).success).toBe(false);
  });

  it('GEO FAQ 항목의 길이 제한을 검사한다', () => {
    expect(
      contentSchema.safeParse({ title: '제목', geoFaqItems: [{ question: '질문', answer: '답변' }] }).success,
    ).toBe(true);
    expect(
      contentSchema.safeParse({ title: '제목', geoFaqItems: [{ question: '가'.repeat(2001) }] }).success,
    ).toBe(false);
  });
});
