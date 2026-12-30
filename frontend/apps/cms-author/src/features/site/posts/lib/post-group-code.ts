/** 게시물 그룹 코드: DB·API와 동일하게 영문 대문자(A–Z)만 허용. */
const POST_GROUP_CODE_PATTERN = /^[A-Z]+$/;

export function sanitizePostGroupCodeInput(raw: string): string {
  return raw.toUpperCase().replaceAll(/[^A-Z]/g, '');
}

export function isValidPostGroupCode(code: string): boolean {
  const trimmed = code.trim();
  return trimmed.length > 0 && POST_GROUP_CODE_PATTERN.test(trimmed);
}
