import { describe, expect, it } from 'vitest';

import {
  bindingFormSections,
  bindingTemplateKind,
  normalizeBindingParams,
  parseBindingParamsJson,
  patchBindingString,
  readBindingString,
  readHomeSections,
  validateBindingParams,
} from './binding-params-form';

import { parseBindingParams } from '@sunset/cms-pages';

describe('bindingTemplateKind', () => {
  it('템플릿 키를 폼 종류로 분류한다', () => {
    expect(bindingTemplateKind('HOME_MAIN')).toBe('home');
    expect(bindingTemplateKind('LANDING')).toBe('landing');
    expect(bindingTemplateKind('SECTION_HUB')).toBe('sectionHub');
    expect(bindingTemplateKind('BOARD')).toBe('list');
    expect(bindingTemplateKind('MENU2')).toBe('list');
    expect(bindingTemplateKind('DEFAULT')).toBe('list');
    expect(bindingTemplateKind('UNKNOWN_KEY')).toBe('unknown');
    expect(bindingTemplateKind(null)).toBe('unknown');
  });

  it('홈은 히어로 문구 폼과 섹션·기능·지표를 보여 준다', () => {
    const sections = bindingFormSections('home');
    expect(sections.hero).toBe(true);
    expect(sections.homeSections).toBe(true);
    expect(sections.features).toBe(true);
    expect(sections.stats).toBe(true);
    expect(sections.quickLinks).toBe(false);
  });
});

describe('validateBindingParams (HOME_MAIN)', () => {
  it('홈 히어로 CTA 짝이 맞지 않으면 막는다', () => {
    expect(
      validateBindingParams({ ctaLabel: '시작하기' }, 'HOME_MAIN').length,
    ).toBeGreaterThan(0);
    expect(
      validateBindingParams(
        { title: '홈 제목', ctaLabel: '시작하기', ctaHref: '/menu3' },
        'HOME_MAIN',
      ),
    ).toEqual([]);
  });
});

describe('readBindingString / patchBindingString', () => {
  it('평면 키 우선, hero 하위 객체 폴백으로 읽는다', () => {
    expect(readBindingString({ hero: { title: '중첩' } }, 'title')).toBe(
      '중첩',
    );
    expect(
      readBindingString({ title: '평면', hero: { title: '중첩' } }, 'title'),
    ).toBe('평면');
    expect(readBindingString({ imageUrl: '/a.jpg' }, 'heroImageUrl')).toBe(
      '/a.jpg',
    );
  });

  it('지우면 hero 폴백까지 제거해 publish에 다시 나타나지 않는다', () => {
    const next = patchBindingString(
      { title: '평면', hero: { title: '중첩', eyebrow: 'E' }, keep: 1 },
      'title',
      '',
    );
    expect(next).toEqual({ hero: { eyebrow: 'E' }, keep: 1 });
    expect(parseBindingParams(next).title).toBe('');
  });

  it('미지 키를 보존한다', () => {
    const next = patchBindingString({ custom: { a: 1 } }, 'title', '제목');
    expect(next).toEqual({ custom: { a: 1 }, title: '제목' });
  });
});

describe('validateBindingParams', () => {
  it('위험 링크와 짝 없는 CTA를 막는다', () => {
    const errors = validateBindingParams(
      { ctaLabel: '시작', ctaHref: 'javascript:alert(1)' },
      'LANDING',
    );
    expect(errors.length).toBeGreaterThan(0);
    expect(
      validateBindingParams({ ctaLabel: '시작' }, 'LANDING').length,
    ).toBeGreaterThan(0);
    expect(
      validateBindingParams({ ctaLabel: '시작', ctaHref: '/menu3' }, 'LANDING'),
    ).toEqual([]);
  });

  it('pageSize 범위를 검증한다', () => {
    expect(validateBindingParams({ pageSize: 3 }, 'BOARD').length).toBe(1);
    expect(validateBindingParams({ pageSize: 51 }, 'BOARD').length).toBe(1);
    expect(validateBindingParams({ pageSize: 10 }, 'BOARD')).toEqual([]);
    expect(validateBindingParams({}, 'BOARD')).toEqual([]);
  });

  it('현재 템플릿이 쓰지 않는 키는 검증하지 않는다', () => {
    expect(
      validateBindingParams({ pageSize: 999 }, 'HOME_MAIN'),
    ).toEqual([]);
    expect(validateBindingParams({ pageSize: 999 }, 'UNKNOWN')).toEqual([]);
  });

  it('미완성 항목을 알린다', () => {
    expect(
      validateBindingParams({ stats: [{ value: '5종' }] }, 'LANDING').length,
    ).toBe(1);
    expect(
      validateBindingParams({ quickLinks: [{ label: '예금' }] }, 'SECTION_HUB')
        .length,
    ).toBe(1);
    expect(
      validateBindingParams(
        { features: [{ description: '설명만' }] },
        'LANDING',
      ).length,
    ).toBe(1);
  });
});

describe('normalizeBindingParams', () => {
  it('빈 값·미완성 항목을 정리하고 publish 해석과 일치한다', () => {
    const normalized = normalizeBindingParams({
      title: '  서비스  ',
      description: '   ',
      listStyle: 'board',
      pageSize: 10,
      showSearch: false,
      features: [
        { title: '기능', description: '설명', href: '/menu3', extra: '보존' },
        { description: '제목 없음' },
        {},
      ],
      stats: [{ value: '5종', label: '템플릿' }, { value: 'x' }],
      quickLinks: [{ label: '예금', href: '/deposit' }, { label: '링크 없음' }],
      sections: ['hero', 'hero', 'unknown', 'cta'],
      custom: true,
    });
    expect(normalized).toEqual({
      title: '서비스',
      listStyle: 'board',
      pageSize: 10,
      showSearch: false,
      features: [
        { title: '기능', description: '설명', href: '/menu3', extra: '보존' },
      ],
      stats: [{ value: '5종', label: '템플릿' }],
      quickLinks: [{ label: '예금', href: '/deposit' }],
      sections: ['hero', 'cta'],
      custom: true,
    });
    const parsed = parseBindingParams(normalized);
    expect(parsed.title).toBe('서비스');
    expect(parsed.listStyle).toBe('board');
    expect(parsed.pageSize).toBe(10);
    expect(parsed.showSearch).toBe(false);
    expect(parsed.features).toHaveLength(1);
    expect(parsed.sections).toEqual(['hero', 'cta']);
  });

  it('전부 비면 null이다', () => {
    expect(normalizeBindingParams({ title: ' ', features: [] })).toBeNull();
    expect(normalizeBindingParams(null)).toBeNull();
    expect(normalizeBindingParams({})).toBeNull();
  });
});

describe('readHomeSections', () => {
  it('미설정이면 기본 전체 순서다', () => {
    expect(readHomeSections(null)).toEqual([
      'hero',
      'quickMenu',
      'stats',
      'latest',
      'features',
      'cta',
    ]);
  });

  it('미지 키와 중복을 제거한다', () => {
    expect(
      readHomeSections({ sections: ['cta', 'hero', 'cta', 'nope'] }),
    ).toEqual(['cta', 'hero']);
  });
});

describe('parseBindingParamsJson', () => {
  it('객체만 허용한다', () => {
    expect(parseBindingParamsJson('')).toEqual({ ok: true, params: null });
    expect(parseBindingParamsJson('{"title":"a"}')).toEqual({
      ok: true,
      params: { title: 'a' },
    });
    expect(parseBindingParamsJson('[1]').ok).toBe(false);
    expect(parseBindingParamsJson('{').ok).toBe(false);
  });
});
