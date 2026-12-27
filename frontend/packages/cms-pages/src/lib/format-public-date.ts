/** 공개 화면 날짜: YYYY.MM.DD (초·ISO 원문 노출 금지). 파싱 실패 시 빈 문자열. */
export function formatPublicDate(input: string | null | undefined): string {
  if (!input || input.trim() === '') return '';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
