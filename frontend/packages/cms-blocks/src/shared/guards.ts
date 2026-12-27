/** JSON·알 수 없는 값에서 객체 리터럴만 통과시키는 타입 가드. */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
