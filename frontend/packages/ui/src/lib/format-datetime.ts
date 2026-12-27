function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * 로컬 타임존 기준 `YYYY-MM-DD HH:mm:ss` 문자열.
 */
export function formatDateTimeParts(
  year: number,
  monthIndex0: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

export type FormatDateTimeDisplayOptions = Readonly<{
  /** null·undefined·공백일 때 (기본 '—') */
  empty?: string;
  /** 파싱 실패 시: 기본과 동일('—') 또는 원문 */
  invalid?: 'dash' | 'raw';
}>;

/**
 * 화면 표시용 날짜·시간: `YYYY-MM-DD HH:mm:ss` (24시간, 로컬).
 */
export function formatDateTimeDisplay(
  input: string | number | Date | null | undefined,
  options?: FormatDateTimeDisplayOptions,
): string {
  const empty = options?.empty ?? '—';
  const invalid = options?.invalid ?? 'dash';
  if (input == null) {
    return empty;
  }
  if (typeof input === 'string' && input.trim() === '') {
    return empty;
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    if (invalid === 'raw' && typeof input === 'string') {
      return input;
    }
    return empty;
  }
  return formatDateTimeParts(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    d.getHours(),
    d.getMinutes(),
    d.getSeconds(),
  );
}
