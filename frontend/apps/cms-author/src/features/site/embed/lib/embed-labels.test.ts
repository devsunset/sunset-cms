import { describe, expect, it } from 'vitest';

import { parseDomainInput } from './embed-labels';

describe('parseDomainInput', () => {
  it('줄바꿈과 쉼표 구분 도메인을 배열로 바꾼다', () => {
    expect(parseDomainInput('www.partner.co.kr\n*.partner.co.kr, news.co.kr')).toEqual([
      'www.partner.co.kr',
      '*.partner.co.kr',
      'news.co.kr',
    ]);
  });

  it('빈 입력은 빈 배열이다', () => {
    expect(parseDomainInput('  \n ')).toEqual([]);
  });
});
