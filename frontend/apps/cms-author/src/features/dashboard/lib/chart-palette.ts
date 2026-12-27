/** 대시보드 차트 시리즈 색(라이트 UI 기준) */
const CHART_COLORS = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#0ea5e9',
  '#14b8a6',
  '#22c55e',
  '#eab308',
  '#f97316',
  '#ef4444',
  '#64748b',
] as const;

export function chartColorAt(i: number): string {
  return CHART_COLORS[i % CHART_COLORS.length];
}
