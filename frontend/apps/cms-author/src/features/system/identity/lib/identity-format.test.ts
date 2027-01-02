import { describe, expect, it } from 'vitest';

import { parseRoleMappingText, roleMappingToText } from './identity-format';

describe('parseRoleMappingText', () => {
  it('그룹=역할 줄을 매핑으로 바꾼다', () => {
    expect(parseRoleMappingText('cms-editors=EDITOR\ncms-admins=SUPER_ADMIN')).toEqual({
      mapping: { 'cms-editors': 'EDITOR', 'cms-admins': 'SUPER_ADMIN' },
      error: null,
    });
  });

  it('빈 줄과 공백을 무시한다', () => {
    expect(parseRoleMappingText('\n  cms-viewers = VIEWER \n')).toEqual({
      mapping: { 'cms-viewers': 'VIEWER' },
      error: null,
    });
  });

  it('형식이 틀리면 오류를 돌려준다', () => {
    expect(parseRoleMappingText('cms-editors').error).toContain('형식');
    expect(parseRoleMappingText('cms-editors=OWNER').error).toContain('역할');
  });

  it('roleMappingToText는 정렬된 줄로 되돌린다', () => {
    expect(roleMappingToText({ b: 'VIEWER', a: 'EDITOR' })).toBe('a=EDITOR\nb=VIEWER');
  });
});
