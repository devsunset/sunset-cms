/**
 * 자산 분류 폼 검증. 길이 제한은 백엔드 DTO
 * (AssetCategoryUpsertRequest: code @Size(max=50), name @Size(max=100),
 * description @Size(max=500))와 동일하게 맞춘다.
 * 정렬순서는 백엔드(Integer)·DB(INT)에 범위 제한이 없어, 화면에서
 * 0~9999 정수만 허용한다(지수 표기·소수·음수·극단값 차단).
 */

export const ASSET_CATEGORY_CODE_MAX_LENGTH = 50;
export const ASSET_CATEGORY_NAME_MAX_LENGTH = 100;
export const ASSET_CATEGORY_DESCRIPTION_MAX_LENGTH = 500;
export const ASSET_CATEGORY_SORT_ORDER_MIN = 0;
export const ASSET_CATEGORY_SORT_ORDER_MAX = 9999;

const CODE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,49}$/;
/** 부호·지수·소수점 없는 십진 정수 표기만 허용한다('1e3', '-1', '1.5' 거부). */
const SORT_ORDER_PATTERN = /^\d+$/;

export type AssetCategoryFormValues = Readonly<{
  code: string;
  name: string;
  description: string;
  sortOrder: string;
}>;

export type AssetCategoryValidatedValues = Readonly<{
  code: string;
  name: string;
  description: string | null;
  sortOrder: number;
}>;

export type AssetCategoryValidationResult =
  | Readonly<{ ok: true; value: AssetCategoryValidatedValues }>
  | Readonly<{ ok: false; message: string }>;

export function validateAssetCategoryForm(
  form: AssetCategoryFormValues,
): AssetCategoryValidationResult {
  const code = form.code.trim().toUpperCase();
  if (!CODE_PATTERN.test(code)) {
    return {
      ok: false,
      message:
        '분류 코드는 영문으로 시작하고 영문/숫자/밑줄만 사용할 수 있습니다.',
    };
  }
  const name = form.name.trim();
  if (name.length === 0) {
    return { ok: false, message: '분류명은 필수입니다.' };
  }
  if (name.length > ASSET_CATEGORY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `분류명은 ${ASSET_CATEGORY_NAME_MAX_LENGTH}자 이하로 입력해 주세요.`,
    };
  }
  const description = form.description.trim();
  if (description.length > ASSET_CATEGORY_DESCRIPTION_MAX_LENGTH) {
    return {
      ok: false,
      message: `설명은 ${ASSET_CATEGORY_DESCRIPTION_MAX_LENGTH}자 이하로 입력해 주세요.`,
    };
  }
  const sortOrderText = form.sortOrder.trim();
  if (sortOrderText.length > 0 && !SORT_ORDER_PATTERN.test(sortOrderText)) {
    return {
      ok: false,
      message: `정렬순서는 ${ASSET_CATEGORY_SORT_ORDER_MIN}~${ASSET_CATEGORY_SORT_ORDER_MAX} 사이의 정수로 입력해 주세요.`,
    };
  }
  const sortOrder = sortOrderText.length === 0 ? 0 : Number(sortOrderText);
  if (
    !Number.isInteger(sortOrder) ||
    sortOrder < ASSET_CATEGORY_SORT_ORDER_MIN ||
    sortOrder > ASSET_CATEGORY_SORT_ORDER_MAX
  ) {
    return {
      ok: false,
      message: `정렬순서는 ${ASSET_CATEGORY_SORT_ORDER_MIN}~${ASSET_CATEGORY_SORT_ORDER_MAX} 사이의 정수로 입력해 주세요.`,
    };
  }
  return {
    ok: true,
    value: {
      code,
      name,
      description: description.length > 0 ? description : null,
      sortOrder,
    },
  };
}
