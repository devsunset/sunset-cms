import { describe, expect, it } from 'vitest';

import {
  articleStatusLabel,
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
    expect(dropDuplicateTitleBlock(blocks, '설치 안내').map((b) => b.id)).toEqual(['2']);
    expect(dropDuplicateTitleBlock(blocks, '다른 제목')).toHaveLength(2);
  });
});
