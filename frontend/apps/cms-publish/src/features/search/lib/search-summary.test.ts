import { describe, expect, it } from 'vitest';

import { searchSummary } from './search-summary';

describe('searchSummary', () => {
  it('contentText 본문을 요약으로 쓴다', () => {
    expect(
      searchSummary({ body: '{"page":{}}', contentText: '본문 요약입니다.' }),
    ).toBe('본문 요약입니다.');
  });

  it('레거시 JSON body에서는 블록 본문만 뽑는다', () => {
    const body = JSON.stringify({
      page: { geo: { llm: { aiTopics: ['메뉴 가이드'] } } },
      blocks: [
        {
          id: 'b1',
          type: 'RICH_TEXT',
          data: { html: '<p>운영 원칙 본문</p>' },
        },
      ],
    });
    const summary = searchSummary({ body });
    expect(summary).toBe('운영 원칙 본문');
    expect(summary).not.toContain('aiTopics');
  });

  it('평문 body는 그대로 쓴다', () => {
    expect(searchSummary({ body: '평문 본문' })).toBe('평문 본문');
  });
});
