import { describe, expect, it } from 'vitest';

import {
  consentActionLabel,
  formatConsentRate,
  validatePrivacyPolicyForm,
} from './consent-format';

describe('consentActionLabel', () => {
  it('maps actions to Korean labels', () => {
    expect(consentActionLabel('GRANT')).toBe('동의');
    expect(consentActionLabel('DENY')).toBe('거부');
    expect(consentActionLabel('WITHDRAW')).toBe('철회');
    expect(consentActionLabel('OTHER')).toBe('OTHER');
  });
});

describe('formatConsentRate', () => {
  it('formats percent and empty state', () => {
    expect(formatConsentRate(0.75)).toBe('75.0%');
    expect(formatConsentRate(null)).toBe('아직 없음');
  });
});

describe('validatePrivacyPolicyForm', () => {
  const valid = {
    title: '개인정보 처리방침',
    body: '본문',
    bannerMessage: '배너 문구',
    effectiveAt: '2027-01-02',
    published: true,
  };

  it('accepts a valid form', () => {
    expect(validatePrivacyPolicyForm(valid)).toBeNull();
  });

  it('rejects blank fields and bad dates', () => {
    expect(validatePrivacyPolicyForm({ ...valid, title: ' ' })).toContain('제목');
    expect(validatePrivacyPolicyForm({ ...valid, body: '' })).toContain('본문');
    expect(validatePrivacyPolicyForm({ ...valid, bannerMessage: '' })).toContain('배너');
    expect(validatePrivacyPolicyForm({ ...valid, effectiveAt: '2027/01/02' })).toContain(
      'YYYY-MM-DD',
    );
  });
});
