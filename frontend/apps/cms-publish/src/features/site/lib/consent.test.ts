import { describe, expect, it } from 'vitest';

import {
  createVisitorKey,
  isValidVisitorKey,
  parseStoredConsent,
  serializeConsent,
  shouldShowConsentBanner,
} from './consent';

describe('parseStoredConsent', () => {
  it('parses a stored decision', () => {
    const raw = serializeConsent('GRANT', 2, new Date('2027-01-02T00:00:00Z'));
    expect(parseStoredConsent(raw)).toEqual({
      decision: 'GRANT',
      policyVersion: 2,
      decidedAt: '2027-01-02T00:00:00.000Z',
    });
  });

  it('rejects broken or unknown values', () => {
    expect(parseStoredConsent(null)).toBeNull();
    expect(parseStoredConsent('not-json')).toBeNull();
    expect(parseStoredConsent('{"decision":"MAYBE","policyVersion":1}')).toBeNull();
    expect(parseStoredConsent('{"decision":"GRANT","policyVersion":0}')).toBeNull();
  });
});

describe('shouldShowConsentBanner', () => {
  it('shows when no decision or policy version changed', () => {
    expect(shouldShowConsentBanner(null, 1)).toBe(true);
    expect(
      shouldShowConsentBanner(
        { decision: 'GRANT', policyVersion: 1, decidedAt: '' },
        2,
      ),
    ).toBe(true);
  });

  it('hides after a decision on the current version, including withdraw', () => {
    expect(
      shouldShowConsentBanner(
        { decision: 'DENY', policyVersion: 2, decidedAt: '' },
        2,
      ),
    ).toBe(false);
    expect(
      shouldShowConsentBanner(
        { decision: 'WITHDRAW', policyVersion: 2, decidedAt: '' },
        2,
      ),
    ).toBe(false);
    expect(shouldShowConsentBanner(null, 0)).toBe(false);
  });
});

describe('visitor key', () => {
  it('creates a valid random key', () => {
    const key = createVisitorKey(() => 0.5);
    expect(isValidVisitorKey(key)).toBe(true);
    expect(isValidVisitorKey('short')).toBe(false);
    expect(isValidVisitorKey(null)).toBe(false);
  });
});
