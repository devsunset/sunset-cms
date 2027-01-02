import { describe, expect, it } from 'vitest';

import {
  normalizePrimaryColor,
  validateBrandingFile,
  validateSiteName,
} from './branding-form';

describe('validateBrandingFile', () => {
  it('accepts a small png logo', () => {
    expect(
      validateBrandingFile({ name: 'logo.png', size: 1024, type: 'image/png' }, 'logo'),
    ).toBeNull();
  });

  it('rejects svg even with a png-like name check order', () => {
    expect(
      validateBrandingFile({ name: 'logo.svg', size: 1024, type: 'image/svg+xml' }, 'logo'),
    ).toContain('SVG');
  });

  it('rejects oversized favicon and non-image types', () => {
    expect(
      validateBrandingFile(
        { name: 'favicon.png', size: 300 * 1024, type: 'image/png' },
        'favicon',
      ),
    ).toContain('너무 큽니다');
    expect(
      validateBrandingFile({ name: 'x.pdf', size: 10, type: 'application/pdf' }, 'logo'),
    ).toContain('PNG');
  });

  it('allows ico only for favicon', () => {
    expect(
      validateBrandingFile({ name: 'favicon.ico', size: 100, type: 'image/x-icon' }, 'favicon'),
    ).toBeNull();
    expect(
      validateBrandingFile({ name: 'logo.ico', size: 100, type: 'image/x-icon' }, 'logo'),
    ).not.toBeNull();
  });
});

describe('normalizePrimaryColor', () => {
  it('expands short hex and uppercases', () => {
    expect(normalizePrimaryColor('#b08')).toBe('#BB0088');
    expect(normalizePrimaryColor('#b08d57')).toBe('#B08D57');
  });

  it('treats blank as default and invalid as undefined', () => {
    expect(normalizePrimaryColor('  ')).toBeNull();
    expect(normalizePrimaryColor('red')).toBeUndefined();
    expect(normalizePrimaryColor('#12345')).toBeUndefined();
  });
});

describe('validateSiteName', () => {
  it('limits length to 80', () => {
    expect(validateSiteName('우리 사이트')).toBeNull();
    expect(validateSiteName('가'.repeat(81))).toContain('80자');
  });
});
