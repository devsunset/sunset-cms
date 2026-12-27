/** `datetime-local` 값(또는 파싱 가능한 문자열)을 API용 ISO-8601(UTC)로 변환. 빈 값이면 빈 문자열. */
export function toIsoQueryParam(value: string): string {
  const t = value.trim();
  if (t.length === 0) {
    return '';
  }
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return d.toISOString();
}
