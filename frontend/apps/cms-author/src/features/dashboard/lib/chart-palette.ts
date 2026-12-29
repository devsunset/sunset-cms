/**
 * 관리자 차트 시리즈 색: 잉크 + 앰버 1곳 + 짙은 그레이 단계.
 * 파스텔(연한 틴트) 시리즈는 쓰지 않고 명도 차이로 구분한다.
 */
const CHART_COLORS = [
  '#18181B',
  '#D97706',
  '#52525B',
  '#8E8E96',
  '#27272A',
  '#6E6E76',
  '#3F3F46',
  '#A1A1AA',
] as const;

export function chartColorAt(i: number): string {
  return CHART_COLORS[i % CHART_COLORS.length];
}
