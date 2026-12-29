import { describe, expect, it } from 'vitest';

import {
  contentAlternates,
  contentLanguage,
  contentSummary,
  formatPublicDate,
} from './content-summary';

describe('contentSummary', () => {
  it('SEO 설명을 우선한다', () => {
    const metadata = {
      page: { seo: { description: 'SEO 요약' }, geo: { aiSummary: 'AI 요약' } },
      blocks: [{ type: 'RICH_TEXT', data: { html: '<p>본문</p>' } }],
    };
    expect(contentSummary(metadata)).toBe('SEO 요약');
  });

  it('설명 없으면 본문 첫 블록 텍스트에서 태그를 제거한다', () => {
    const metadata = {
      blocks: [
        { type: 'HEADING', data: { text: '' } },
        { type: 'RICH_TEXT', data: { html: '<p>설치 <strong>안내</strong>입니다</p>' } },
      ],
    };
    expect(contentSummary(metadata)).toBe('설치 안내 입니다');
  });

  it('메타데이터가 없으면 빈 문자열', () => {
    expect(contentSummary(null)).toBe('');
    expect(contentSummary(undefined)).toBe('');
    expect(contentSummary({})).toBe('');
  });
});

describe('formatPublicDate', () => {
  it('ISO 날짜를 YYYY.MM.DD로 바꾼다(초 노출 없음)', () => {
    expect(formatPublicDate('2026-12-20T09:30:00')).toBe('2026.12.20');
  });

  it('빈 값·잘못된 값은 빈 문자열', () => {
    expect(formatPublicDate(null)).toBe('');
    expect(formatPublicDate('')).toBe('');
    expect(formatPublicDate('not-a-date')).toBe('');
  });
});

describe('contentLanguage / contentAlternates', () => {
  it('콘텐츠 언어와 언어본 연결을 읽는다', () => {
    const metadata = {
      page: {
        meta: { language: 'ko-KR' },
        i18n: {
          alternate: [
            { hreflang: 'en', href: '/menu1/about-en' },
            { hreflang: 'ja', href: 'javascript:alert(1)' },
            { hreflang: '', href: '/x' },
          ],
        },
      },
    };
    expect(contentLanguage(metadata)).toBe('ko');
    expect(contentAlternates(metadata)).toEqual([
      { hreflang: 'en', href: '/menu1/about-en' },
    ]);
    expect(contentLanguage(null)).toBe('');
    expect(contentAlternates({})).toEqual([]);
  });
});
