import { describe, expect, it } from 'vitest';

import {
  articleCategoryLabel,
  articleContentType,
  articleLeadText,
  articleReadingTime,
  articleSourceName,
  articleStatusLabel,
  articleTags,
  dropDuplicateTitleBlock,
  formatArticleDate,
} from './ContentArticleView';

describe('ContentArticleView 표시 규칙', () => {
  it('ISO 날짜를 YYYY.MM.DD로 바꾼다', () => {
    expect(formatArticleDate('2026-12-20T09:30:00')).toBe('2026.12.20');
    expect(formatArticleDate('')).toBe('');
  });

  it('상태 코드는 한국어 라벨로 바꾸고 모르는 코드는 숨긴다', () => {
    expect(articleStatusLabel('PUBLISHED')).toBe('게시됨');
    expect(articleStatusLabel('SOMETHING')).toBe('');
    expect(articleStatusLabel(null)).toBe('');
  });

  it('본문 첫 제목 블록이 페이지 제목과 같으면 제외한다', () => {
    const blocks = [
      { id: '1', type: 'HEADING', data: { text: '설치 안내', level: 2 } },
      { id: '2', type: 'RICH_TEXT', data: { html: '<p>본문</p>' } },
    ];
    expect(
      dropDuplicateTitleBlock(blocks, '설치 안내').map((b) => b.id),
    ).toEqual(['2']);
    expect(dropDuplicateTitleBlock(blocks, '다른 제목')).toHaveLength(2);
  });

  it('카테고리와 리드 문단은 metadata에서만 가져오고 URL은 쓰지 않는다', () => {
    const metadata = {
      page: {
        meta: { category: '공지사항' },
        seo: { description: '운영 기준을 안내합니다.' },
      },
    };
    expect(articleCategoryLabel(metadata)).toBe('공지사항');
    expect(articleLeadText(metadata)).toBe('운영 기준을 안내합니다.');
    expect(articleCategoryLabel(null)).toBe('');
    expect(
      articleLeadText({ page: { seo: { description: '/menu2/notice' } } }),
    ).toBe('');
  });

  it('템플릿 구분·읽는 시간·태그·출처를 metadata에서 읽는다', () => {
    const metadata = {
      page: {
        meta: {
          contentType: 'GUIDE',
          readingTimeMinutes: 3,
          tags: ['가이드', ' 시작하기 ', 42, ''],
        },
        source: { name: 'SUNSET CMS 운영 가이드' },
      },
    };
    expect(articleContentType(metadata)).toBe('GUIDE');
    expect(
      articleContentType({ page: { meta: { contentType: 'UNKNOWN' } } }),
    ).toBe('');
    expect(articleReadingTime(metadata)).toBe(3);
    expect(
      articleReadingTime({ page: { meta: { readingTimeMinutes: 0 } } }),
    ).toBe(0);
    expect(articleTags(metadata)).toEqual(['가이드', '시작하기']);
    expect(articleSourceName(metadata)).toBe('SUNSET CMS 운영 가이드');
    expect(articleSourceName(null)).toBe('');
  });

  it('중복 태그는 한 번만 표시한다', () => {
    const metadata = { page: { meta: { tags: ['CMS', 'cms', 'SEO', 'SEO'] } } };
    expect(articleTags(metadata)).toEqual(['CMS', 'SEO']);
  });
});
