/**
 * 관리자 차트 시리즈 색.
 *
 * 항목을 색으로 구분해야 하는 차트이므로 잉크·그레이 단계만 쓰지 않는다.
 * 파스텔이나 형광색은 피하고, 라이트·다크 스킨 모두에서 서로 구분되는
 * 중간 명도의 색상(hue) 차이를 쓴다. 인접 항목끼리 색상이 겹치지 않게
 * GitHub 팔레트(파랑·초록·골드·빨강·보라·주황)를 쓴다. 파스텔 금지.
 */
const CHART_COLORS = [
  '#0969DA', // 파랑 (GitHub 링크)
  '#1F883D', // 초록 (GitHub 주요 버튼)
  '#BF8700', // 앰버/골드
  '#CF222E', // 빨강
  '#8250DF', // 보라
  '#BC4C00', // 주황
  '#0550AE', // 짙은 파랑
  '#116329', // 짙은 초록
  '#9E6A03', // 짙은 골드
  '#57606A', // 슬레이트(중립 항목용)
] as const;

export function chartColorAt(i: number): string {
  const index =
    ((i % CHART_COLORS.length) + CHART_COLORS.length) % CHART_COLORS.length;
  return CHART_COLORS.at(index) ?? CHART_COLORS[0];
}
