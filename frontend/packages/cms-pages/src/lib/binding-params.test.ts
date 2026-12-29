import { describe, expect, it } from 'vitest';

import { parseBindingParams, safeBindingHref } from './binding-params';

describe('parseBindingParams', () => {
  it('평면 키와 hero 하위 객체를 함께 읽고 평면 키가 우선한다', () => {
    const parsed = parseBindingParams({
      title: '섹션 제목',
      hero: { title: '히어로 제목', description: '설명', ctaLabel: '시작' },
      listStyle: 'board',
      pageSize: 10,
    });
    expect(parsed.title).toBe('섹션 제목');
    expect(parsed.description).toBe('설명');
    expect(parsed.ctaLabel).toBe('시작');
    expect(parsed.listStyle).toBe('board');
    expect(parsed.pageSize).toBe(10);
  });

  it('잘못된 타입·범위 밖 값은 기본값으로 떨어진다', () => {
    const parsed = parseBindingParams({
      title: 123,
      listStyle: 'masonry',
      pageSize: 500,
      features: [
        { title: '' },
        'x',
        { title: '기능', href: 'javascript:alert(1)' },
      ],
      stats: [
        { value: '10', label: '' },
        { value: '5종', label: '템플릿' },
      ],
      quickLinks: [{ label: '외부', href: '//evil.example' }],
    });
    expect(parsed.title).toBe('');
    expect(parsed.listStyle).toBeNull();
    expect(parsed.pageSize).toBeNull();
    expect(parsed.features).toEqual([
      { title: '기능', description: '', href: undefined, label: undefined },
    ]);
    expect(parsed.stats).toEqual([{ value: '5종', label: '템플릿' }]);
    expect(parsed.quickLinks).toEqual([]);
    expect(parsed.showSearch).toBe(true);
  });

  it('null·undefined는 빈 설정이다', () => {
    expect(parseBindingParams(null).sections).toBeNull();
    expect(parseBindingParams(undefined).features).toEqual([]);
  });
});

describe('safeBindingHref', () => {
  it('내부 경로와 http(s)만 허용한다', () => {
    expect(safeBindingHref('/menu1')).toBe('/menu1');
    expect(safeBindingHref('https://example.com')).toBe('https://example.com');
    expect(safeBindingHref('//evil.example')).toBe('');
    expect(safeBindingHref('javascript:alert(1)')).toBe('');
  });
});
