import { describe, expect, it } from 'vitest';

import { validateAssetCategoryForm } from './asset-category-validation';

const base = {
  code: 'PRODUCT_IMAGE',
  name: '제품 이미지',
  description: '분류 용도 설명',
  sortOrder: '10',
};

describe('validateAssetCategoryForm', () => {
  it('정상 입력을 정규화해 통과시킨다', () => {
    expect(
      validateAssetCategoryForm({ ...base, code: ' product_image ' }),
    ).toEqual({
      ok: true,
      value: {
        code: 'PRODUCT_IMAGE',
        name: '제품 이미지',
        description: '분류 용도 설명',
        sortOrder: 10,
      },
    });
  });

  it('분류명 100자는 허용하고 101자는 거부한다', () => {
    expect(
      validateAssetCategoryForm({ ...base, name: '가'.repeat(100) }).ok,
    ).toBe(true);
    const result = validateAssetCategoryForm({
      ...base,
      name: '가'.repeat(101),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('100자');
  });

  it('설명 500자는 허용하고 501자는 거부한다', () => {
    expect(
      validateAssetCategoryForm({ ...base, description: '가'.repeat(500) }).ok,
    ).toBe(true);
    const result = validateAssetCategoryForm({
      ...base,
      description: '가'.repeat(501),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('500자');
  });

  it("정렬순서 '1e3' 같은 지수 표기를 거부한다", () => {
    expect(validateAssetCategoryForm({ ...base, sortOrder: '1e3' }).ok).toBe(
      false,
    );
  });

  it('정렬순서 소수·음수·극단값을 거부하고 0과 9999는 허용한다', () => {
    for (const sortOrder of [
      '1.5',
      '-1',
      '10000',
      '99999999999999999999',
      '+1',
    ]) {
      expect(validateAssetCategoryForm({ ...base, sortOrder }).ok).toBe(false);
    }
    expect(validateAssetCategoryForm({ ...base, sortOrder: '0' }).ok).toBe(
      true,
    );
    expect(validateAssetCategoryForm({ ...base, sortOrder: '9999' }).ok).toBe(
      true,
    );
    expect(validateAssetCategoryForm({ ...base, sortOrder: '' })).toEqual({
      ok: true,
      value: expect.objectContaining({ sortOrder: 0 }),
    });
  });
});
