import { describe, expect, it } from 'vitest';

import type { PublicBanner } from '../types/site';
import {
  deviceFromWidth,
  hashToUnitInterval,
  matchesTargeting,
  pickAbVariant,
  selectBannersForVisitor,
  type VisitorContext,
} from './banner-targeting';
import { resolveSiteLocale } from './locale';

function banner(partial: Partial<PublicBanner>): PublicBanner {
  return {
    id: 1,
    title: '배너',
    placementCode: 'HOME_HERO',
    imageUrl: null,
    bodyText: null,
    linkUrl: null,
    targetWindow: 'SELF',
    sortOrder: 0,
    ...partial,
  };
}

const ctx: VisitorContext = {
  visitorKey: 'visitor-1234',
  isNewVisitor: true,
  device: 'MOBILE',
  hour: 10,
  weekday: 3,
};

describe('banner targeting', () => {
  it('deviceFromWidth 구간', () => {
    expect(deviceFromWidth(390)).toBe('MOBILE');
    expect(deviceFromWidth(768)).toBe('TABLET');
    expect(deviceFromWidth(1440)).toBe('DESKTOP');
  });

  it('조건 없는 배너는 모두에게 노출', () => {
    expect(matchesTargeting(banner({}), ctx)).toBe(true);
    expect(matchesTargeting(banner({ targeting: null }), ctx)).toBe(true);
  });

  it('신규/재방문·기기·시간·요일 조건', () => {
    expect(matchesTargeting(banner({ targeting: { visitor: 'NEW' } }), ctx)).toBe(true);
    expect(matchesTargeting(banner({ targeting: { visitor: 'RETURNING' } }), ctx)).toBe(false);
    expect(matchesTargeting(banner({ targeting: { device: 'DESKTOP' } }), ctx)).toBe(false);
    expect(matchesTargeting(banner({ targeting: { hourFrom: 9, hourTo: 18 } }), ctx)).toBe(true);
    expect(matchesTargeting(banner({ targeting: { hourFrom: 22, hourTo: 2 } }), ctx)).toBe(false);
    expect(
      matchesTargeting(banner({ targeting: { hourFrom: 22, hourTo: 2 } }), { ...ctx, hour: 23 }),
    ).toBe(true);
    expect(matchesTargeting(banner({ targeting: { weekdays: [1, 2] } }), ctx)).toBe(false);
    expect(matchesTargeting(banner({ targeting: { weekdays: [3] } }), ctx)).toBe(true);
  });

  it('A/B 배정은 방문자별로 결정적이고 가중치를 따른다', () => {
    const a = banner({ id: 1, abGroup: 'g', abVariant: 'A', abWeight: 100 });
    const b = banner({ id: 2, abGroup: 'g', abVariant: 'B', abWeight: 0 });
    expect(pickAbVariant([a, b], 'anyone', 'g')?.id).toBe(1);

    const half = [
      banner({ id: 1, abGroup: 'g', abVariant: 'A', abWeight: 50 }),
      banner({ id: 2, abGroup: 'g', abVariant: 'B', abWeight: 50 }),
    ];
    const first = pickAbVariant(half, 'visitor-1234', 'g');
    expect(pickAbVariant(half, 'visitor-1234', 'g')?.id).toBe(first?.id);
    // 여러 방문자에서는 양쪽 변형이 모두 배정된다.
    const assigned = new Set(
      Array.from({ length: 200 }, (_, i) => pickAbVariant(half, `visitor-${i}`, 'g')?.id),
    );
    expect(assigned).toEqual(new Set([1, 2]));
    expect(hashToUnitInterval('x')).toBeGreaterThanOrEqual(0);
    expect(hashToUnitInterval('x')).toBeLessThan(1);
  });

  it('selectBannersForVisitor는 타게팅과 A/B를 함께 적용', () => {
    const banners = [
      banner({ id: 1, sortOrder: 1 }),
      banner({ id: 2, sortOrder: 2, targeting: { visitor: 'RETURNING' } }),
      banner({ id: 3, sortOrder: 3, abGroup: 'g', abVariant: 'A', abWeight: 100 }),
      banner({ id: 4, sortOrder: 4, abGroup: 'g', abVariant: 'B', abWeight: 0 }),
    ];
    expect(selectBannersForVisitor(banners, ctx).map((b) => b.id)).toEqual([1, 3]);
  });
});

describe('resolveSiteLocale', () => {
  it('쿠키가 Accept-Language보다 우선', () => {
    expect(resolveSiteLocale('en', 'ko-KR,ko;q=0.9')).toBe('en');
    expect(resolveSiteLocale(null, 'en-US,en;q=0.9,ko;q=0.8')).toBe('en');
    expect(resolveSiteLocale(null, 'fr-FR,fr;q=0.9')).toBe('ko');
    expect(resolveSiteLocale('xx', null)).toBe('ko');
  });
});
