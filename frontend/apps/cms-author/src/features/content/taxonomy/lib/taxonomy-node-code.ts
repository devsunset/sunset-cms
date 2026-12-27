/** 분류 노드 코드: 대문자 영문 + 밑줄 (백엔드 `TAXONOMY_NODE_CODE_PATTERN` 과 동일) */
const TAXONOMY_NODE_CODE_REGEX = /^[A-Z_]{1,64}$/;

export const TAXONOMY_NODE_CODE_INVALID_MSG = '대문자 영문과 밑줄(_)만 사용할 수 있습니다. (1~64자)';
export const TAXONOMY_NODE_CODE_DUP_MSG = '이 그룹에서 이미 사용 중인 코드입니다.';

export function normalizeTaxonomyNodeCodeInput(raw: string): string {
  return raw.replaceAll(/[^A-Za-z_]/g, '').toUpperCase();
}

export function isValidTaxonomyNodeCode(s: string): boolean {
  return TAXONOMY_NODE_CODE_REGEX.test(s);
}
