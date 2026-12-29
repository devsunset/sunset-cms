/** SUNSET "Dusk Ledger" 차트 시리즈 색: 앰버·코랄·잉크·플럼·뮤트 틸 순환 */
const CHART_COLORS = [
  '#D95F1E',
  '#2E3A5C',
  '#E8A33D',
  '#6650A3',
  '#2F7E79',
  '#8A9A3B',
  '#C2432B',
  '#5D7FA3',
  '#A663A1',
  '#7E6F58',
] as const;

export function chartColorAt(i: number): string {
  return CHART_COLORS[i % CHART_COLORS.length];
}
