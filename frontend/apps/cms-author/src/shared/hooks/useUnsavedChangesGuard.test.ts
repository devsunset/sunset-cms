import { describe, expect, it } from 'vitest';

import { isFormDirty } from './useUnsavedChangesGuard';

describe('isFormDirty', () => {
  it('기준값이 없으면(로딩 중) 변경 없음으로 본다', () => {
    expect(isFormDirty({ name: 'a' }, null)).toBe(false);
    expect(isFormDirty({ name: 'a' }, undefined)).toBe(false);
  });

  it('같은 값이면 변경 없음, 다르면 변경 있음', () => {
    const baseline = { name: '홍길동', groupIds: [1, 2] };
    expect(isFormDirty({ name: '홍길동', groupIds: [1, 2] }, baseline)).toBe(
      false,
    );
    expect(isFormDirty({ name: '김철수', groupIds: [1, 2] }, baseline)).toBe(
      true,
    );
    expect(isFormDirty({ name: '홍길동', groupIds: [1] }, baseline)).toBe(true);
  });
});
