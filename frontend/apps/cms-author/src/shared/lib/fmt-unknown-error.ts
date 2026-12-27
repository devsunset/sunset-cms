/** Sonar S6551: plain object 등에 `String(x)` 사용 시 [object Object] 방지 */
export function fmtUnknownError(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (typeof err === 'string') {
    return err;
  }
  if (typeof err === 'number' || typeof err === 'boolean' || typeof err === 'bigint') {
    return String(err);
  }
  try {
    return JSON.stringify(err);
  } catch {
    return '알 수 없는 오류';
  }
}
