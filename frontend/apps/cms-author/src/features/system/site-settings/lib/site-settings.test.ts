import { describe, expect, it } from 'vitest';

import {
  disableConfirmMessage,
  featureStateLabel,
  type SiteFeatureSetting,
  sortFeatureSettings,
} from './site-settings';

function row(featureCode: string, enabled = true): SiteFeatureSetting {
  return {
    featureCode,
    label: featureCode,
    description: '설명',
    effect: '끄면 막힙니다.',
    enabled,
    updatedBy: null,
    updatedAt: null,
  };
}

describe('sortFeatureSettings', () => {
  it('orders known features and puts unknown last', () => {
    const sorted = sortFeatureSettings([
      row('CONSENT_BANNER'),
      row('SEARCH'),
      row('UNKNOWN'),
      row('BANNER'),
    ]);
    expect(sorted.map((r) => r.featureCode)).toEqual([
      'SEARCH',
      'BANNER',
      'CONSENT_BANNER',
      'UNKNOWN',
    ]);
  });
});

describe('featureStateLabel / disableConfirmMessage', () => {
  it('labels state in Korean', () => {
    expect(featureStateLabel(true)).toBe('켜짐');
    expect(featureStateLabel(false)).toBe('꺼짐');
  });

  it('includes the real effect in the confirm message', () => {
    expect(disableConfirmMessage(row('SEARCH'))).toContain('끄면 막힙니다.');
  });
});
