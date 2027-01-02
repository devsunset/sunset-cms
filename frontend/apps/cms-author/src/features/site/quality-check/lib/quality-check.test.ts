import { describe, expect, it } from 'vitest';

import type { QualityCheckIssue } from '@/features/site/quality-check/types';

import {
  blockTypeLabel,
  filterIssues,
  groupIssuesByContent,
  ruleLabel,
} from './quality-check';

function issue(partial: Partial<QualityCheckIssue>): QualityCheckIssue {
  return {
    id: 1,
    contentId: 1,
    contentTitle: '안내',
    publicPath: '/menu3/guide',
    editPath: '/admin/content/contents/studio/1',
    blockId: 'b1',
    blockType: 'RICH_TEXT',
    ruleCode: 'LINK_BROKEN_INTERNAL',
    severity: 'ERROR',
    target: '/gone',
    detail: '연결되는 공개 페이지가 없습니다.',
    guidance: '주소를 바꾸세요.',
    httpStatus: null,
    ...partial,
  };
}

describe('groupIssuesByContent', () => {
  it('콘텐츠별로 묶고 오류 많은 콘텐츠를 먼저 둔다', () => {
    const groups = groupIssuesByContent([
      issue({ id: 1, contentId: 1, contentTitle: '가' }),
      issue({ id: 2, contentId: 2, contentTitle: '나', severity: 'WARNING' }),
      issue({ id: 3, contentId: 2, contentTitle: '나' }),
      issue({ id: 4, contentId: 2, contentTitle: '나' }),
    ]);
    expect(groups.map((group) => group.contentId)).toEqual([2, 1]);
    expect(groups[0].errorCount).toBe(2);
    expect(groups[0].warningCount).toBe(1);
  });

  it('빈 목록은 빈 그룹이다', () => {
    expect(groupIssuesByContent([])).toEqual([]);
  });
});

describe('filterIssues', () => {
  const issues = [
    issue({ id: 1 }),
    issue({
      id: 2,
      severity: 'WARNING',
      contentTitle: '요금',
      target: 'https://example.com',
    }),
  ];

  it('심각도로 거른다', () => {
    expect(filterIssues(issues, 'WARNING', '').map((i) => i.id)).toEqual([2]);
    expect(filterIssues(issues, 'ALL', '')).toHaveLength(2);
  });

  it('제목·대상 검색어로 거른다', () => {
    expect(filterIssues(issues, 'ALL', '요금').map((i) => i.id)).toEqual([2]);
    expect(filterIssues(issues, 'ALL', '/gone').map((i) => i.id)).toEqual([1]);
    expect(filterIssues(issues, 'ALL', '없는말')).toEqual([]);
  });
});

describe('labels', () => {
  it('블록·규칙 이름을 한국어로 보여준다', () => {
    expect(blockTypeLabel('IMAGE')).toBe('이미지');
    expect(blockTypeLabel(null)).toBe('콘텐츠 전체');
    expect(blockTypeLabel('UNKNOWN_BLOCK')).toBe('UNKNOWN_BLOCK');
    expect(ruleLabel('A11Y_IMAGE_ALT_MISSING')).toBe('대체 텍스트 없음');
    expect(ruleLabel('SOME_RULE')).toBe('SOME_RULE');
  });
});
