/** 공통 ECharts 애니메이션 옵션(대시보드 위젯 공유) */
export const DASHBOARD_CHART_ANIMATION = {
  animation: true,
  animationDuration: 1200,
  animationDurationUpdate: 500,
  animationEasing: 'quarticOut' as const,
  animationEasingUpdate: 'cubicOut' as const,
  animationDelay: (idx: number) => Math.min(idx * 60, 420),
  animationDelayUpdate: (idx: number) => Math.min(idx * 20, 120),
};
