import { describe, expect, it } from 'vitest';

import type { Branding } from './branding';
import {
  featureEnabled,
  mergeBranding,
  type PublicSiteConfig,
} from './site-config';

const envBranding: Branding = {
  name: 'ENV SITE',
  logoUrl: 'https://example.com/logo.png',
  faviconUrl: '/icon.svg',
  primaryColor: null,
};

function config(overrides?: Partial<PublicSiteConfig>): PublicSiteConfig {
  return {
    branding: {
      siteName: null,
      primaryColor: null,
      hasLogo: false,
      hasFavicon: false,
      version: 0,
    },
    features: {},
    consent: {
      bannerEnabled: true,
      policyPublished: true,
      policyVersion: 1,
      bannerMessage: '안내',
    },
    ...overrides,
  };
}

describe('featureEnabled', () => {
  it('defaults to enabled without config or row', () => {
    expect(featureEnabled(null, 'SEARCH')).toBe(true);
    expect(featureEnabled(config(), 'SEARCH')).toBe(true);
  });

  it('respects explicit off', () => {
    expect(
      featureEnabled(config({ features: { SEARCH: false } }), 'SEARCH'),
    ).toBe(false);
  });
});

describe('mergeBranding', () => {
  it('keeps env branding when admin saved nothing', () => {
    expect(mergeBranding(envBranding, config())).toEqual(envBranding);
    expect(mergeBranding(envBranding, null)).toEqual(envBranding);
  });

  it('admin values win over env', () => {
    const merged = mergeBranding(
      envBranding,
      config({
        branding: {
          siteName: '우리 사이트',
          primaryColor: '#123ABC',
          hasLogo: true,
          hasFavicon: true,
          version: 42,
        },
      }),
    );
    expect(merged.name).toBe('우리 사이트');
    expect(merged.logoUrl).toBe('/api/site/branding/logo?v=42');
    expect(merged.faviconUrl).toBe('/api/site/branding/favicon?v=42');
    expect(merged.primaryColor).toBe('#123ABC');
  });
});
