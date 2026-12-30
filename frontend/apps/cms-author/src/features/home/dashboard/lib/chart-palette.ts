/**
 * 관리자 차트 시리즈 색.
 *
 * 항목을 색으로 구분해야 하는 차트이므로 잉크·그레이 단계만 쓰지 않는다.
 * 파스텔이나 형광색은 피하고, 라이트·다크 스킨 모두에서 서로 구분되는
 * 중간 명도의 색상(hue) 차이를 쓴다. 인접 항목끼리 색상이 겹치지 않게
 * 파랑·앰버·틸·로즈·바이올렛 순으로 번갈아 배치했다.
 * 앰버는 SUNSET 브랜드 색으로 두 번째 자리에 유지한다.
 */
const CHART_COLORS = [
  '#2563EB', // 파랑
  '#D97706', // 앰버(브랜드)
  '#0F766E', // 틸
  '#E11D48', // 로즈
  '#7C3AED', // 바이올렛
  '#65A30D', // 라임
  '#0891B2', // 사이언
  '#DB2777', // 핑크
  '#4F46E5', // 인디고
  '#64748B', // 슬레이트(중립 항목용)
] as const;

export function chartColorAt(i: number): string {
  const index =
    ((i % CHART_COLORS.length) + CHART_COLORS.length) % CHART_COLORS.length;
  return CHART_COLORS.at(index) ?? CHART_COLORS[0];
}
