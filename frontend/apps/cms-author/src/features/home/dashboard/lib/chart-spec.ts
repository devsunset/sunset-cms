/**
 * 관리자 차트 공통 스펙.
 *
 * 화면 코드는 라이브러리 옵션 객체가 아니라 이 스펙만 만든다.
 * 실제 렌더링(Chart.js, MIT)은 `ChartPane`이 맡으므로, 차트 라이브러리를
 * 바꿔도 호출부는 그대로 둔다. 색상은 `chart-palette`의 구분되는
 * 카테고리 팔레트를 기본으로 쓰고, 시리즈별 색이 필요할 때만 명시한다.
 */

export type ChartLegendPosition = 'top' | 'right' | 'bottom' | 'none';

export type CartesianSeries = Readonly<{
  /** 범례·툴팁에 표시할 시리즈 이름. 없으면 범례에서 제외한다. */
  name?: string;
  values: readonly number[];
  /** 시리즈 색. 생략하면 팔레트 순서대로 배정한다. */
  color?: string;
  /** 막대별 색(상태별 막대처럼 항목마다 색이 다를 때). */
  pointColors?: readonly string[];
  /**
   * 카테고리마다 팔레트 색을 번갈아 쓴다(템플릿별·분류별 막대처럼
   * 항목 자체를 구분해야 할 때). 날짜 추이처럼 한 시리즈인 차트에는
   * 쓰지 않는다. `pointColors`가 있으면 그쪽이 우선한다.
   */
  colorByCategory?: boolean;
  /** `colorByCategory`일 때 팔레트 시작 위치(차트마다 첫 색을 바꿀 때). */
  colorOffset?: number;
  /** 선 아래 영역을 옅게 채운다(추이 차트). */
  area?: boolean;
}>;

export type CartesianChartSpec = Readonly<{
  kind: 'bar' | 'line';
  /** 카테고리 라벨(날짜는 YYYY-MM-DD 원본; 축에서는 MM-DD로 줄인다). */
  labels: readonly string[];
  series: readonly CartesianSeries[];
  /** 가로 막대(카테고리가 세로축). */
  horizontal?: boolean;
  stacked?: boolean;
  legend?: ChartLegendPosition;
  /** 값 뒤 단위(예: '건', '명', '뷰'). 툴팁·값 라벨에 붙는다. */
  valueSuffix?: string;
  /** 막대 끝에 값 라벨을 직접 표시한다. */
  showValues?: boolean;
  /** 카테고리 축 라벨 최대 길이(초과 시 말줄임, 툴팁은 원본 유지). */
  categoryLabelMax?: number;
  /**
   * 카테고리 라벨 자동 생략 여부(기본 켬). 가로 막대처럼 높이를 행 수에
   * 맞춰 잡은 차트는 꺼야 모든 행 라벨이 보인다.
   */
  categoryAutoSkip?: boolean;
  maxBarThickness?: number;
}>;

export type DonutSlice = Readonly<{
  name: string;
  value: number;
  color?: string;
}>;

export type DonutChartSpec = Readonly<{
  kind: 'donut';
  slices: readonly DonutSlice[];
  legend?: 'right' | 'bottom' | 'none';
  valueSuffix?: string;
  /** 도넛 가운데 큰 숫자(예: 총합). */
  centerText?: string;
  centerSubText?: string;
  /** 반원 도넛(상단 절반만 표시). */
  half?: boolean;
  /** 범례 라벨 뒤에 값을 함께 표시한다. */
  legendValues?: boolean;
}>;

export type EmptyChartSpec = Readonly<{
  kind: 'empty';
  message: string;
}>;

export type ChartSpec = CartesianChartSpec | DonutChartSpec | EmptyChartSpec;

export function emptyChart(message: string): EmptyChartSpec {
  return { kind: 'empty', message };
}
