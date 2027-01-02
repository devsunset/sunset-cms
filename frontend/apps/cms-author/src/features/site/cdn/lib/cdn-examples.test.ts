import { describe, expect, it } from 'vitest';

import { CDN_PROVIDER_GUIDES, cdnEventLabel, guideForProvider } from './cdn-examples';

describe('cdn-examples', () => {
  it('주요 CDN 가이드를 모두 제공한다', () => {
    expect(CDN_PROVIDER_GUIDES.map((guide) => guide.provider)).toEqual([
      'GENERIC',
      'CLOUDFLARE',
      'CLOUDFRONT',
      'FASTLY',
      'AKAMAI',
    ]);
    expect(guideForProvider('GENERIC').receiverExample).toContain('X-Sunset-Cdn-Signature');
    for (const guide of CDN_PROVIDER_GUIDES) {
      expect(guide.receiverExample.length).toBeGreaterThan(50);
      expect(guide.steps.length).toBeGreaterThan(2);
    }
  });

  it('알 수 없는 provider는 범용 가이드로 대체한다', () => {
    expect(guideForProvider('UNKNOWN' as never).provider).toBe('GENERIC');
    expect(guideForProvider('FASTLY').provider).toBe('FASTLY');
  });

  it('이벤트 라벨을 한국어로 바꾼다', () => {
    expect(cdnEventLabel('CONTENT_PUBLISHED')).toBe('발행');
    expect(cdnEventLabel('SOMETHING')).toBe('SOMETHING');
  });
});
