import { beforeEach, describe, expect, it, vi } from 'vitest';

import { emptyChart } from '@/features/home/dashboard/lib/chart-spec';

import { ChartPane } from './ChartPane';

import { render, screen } from '@testing-library/react';

type CapturedConfig = {
  type: string;
  data: {
    labels: string[];
    datasets: { label?: string; data: number[]; backgroundColor?: unknown }[];
  };
  options: {
    plugins: {
      legend?: {
        labels?: {
          generateLabels?: (chart: {
            getDataVisibility: (index: number) => boolean;
          }) => { text: string }[];
        };
      };
      tooltip?: {
        callbacks?: {
          label?: (item: unknown) => string;
        };
      };
    };
  };
};

const captured = vi.hoisted(() => [] as { config: unknown }[]);

vi.mock('chart.js', () => {
  class MockChart {
    static register = vi.fn();
    destroy = vi.fn();
    constructor(_canvas: unknown, config: unknown) {
      captured.push({ config });
    }
  }
  class Stub {}
  return {
    Chart: MockChart,
    ArcElement: Stub,
    BarController: Stub,
    BarElement: Stub,
    CategoryScale: Stub,
    DoughnutController: Stub,
    Filler: Stub,
    Legend: Stub,
    LinearScale: Stub,
    LineController: Stub,
    LineElement: Stub,
    PointElement: Stub,
    Tooltip: Stub,
  };
});

function lastConfig(): CapturedConfig {
  return captured.at(-1)?.config as CapturedConfig;
}

describe('ChartPane', () => {
  beforeEach(() => {
    captured.length = 0;
  });

  it('막대 스펙을 Chart.js 설정으로 변환하고 툴팁에 단위를 붙인다', () => {
    render(
      <ChartPane
        spec={{
          kind: 'bar',
          labels: ['미발행', '발행'],
          valueSuffix: '건',
          showValues: true,
          series: [{ values: [3, 12], pointColors: ['#18181B', '#D97706'] }],
        }}
      />,
    );
    const config = lastConfig();
    expect(config.type).toBe('bar');
    expect(config.data.labels).toEqual(['미발행', '발행']);
    expect(config.data.datasets[0]?.data).toEqual([3, 12]);
    const label = config.options.plugins.tooltip?.callbacks?.label;
    expect(label?.({ parsed: { x: 12, y: 12 }, dataset: { label: '' } })).toBe(
      ' 12건',
    );
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', '막대 차트');
  });

  it('카테고리 막대는 항목마다 구분되는 색을 쓴다', () => {
    render(
      <ChartPane
        spec={{
          kind: 'bar',
          horizontal: true,
          labels: ['가이드', '일반 페이지', 'FAQ', '기본 글'],
          valueSuffix: '건',
          showValues: true,
          series: [{ values: [5, 5, 3, 2], colorByCategory: true }],
        }}
      />,
    );
    const colors = lastConfig().data.datasets[0]?.backgroundColor;
    expect(Array.isArray(colors)).toBe(true);
    expect(new Set(colors as string[]).size).toBe(4);
    expect(colors).not.toContain('#18181B');
  });

  it('도넛 범례에 값과 단위를 함께 표시한다', () => {
    render(
      <ChartPane
        spec={{
          kind: 'donut',
          legend: 'right',
          legendValues: true,
          valueSuffix: '명',
          slices: [
            { name: '관리자', value: 2 },
            { name: '편집자', value: 5 },
          ],
        }}
      />,
    );
    const config = lastConfig();
    expect(config.type).toBe('doughnut');
    const generateLabels =
      config.options.plugins.legend?.labels?.generateLabels;
    const items = generateLabels?.({ getDataVisibility: () => true }) ?? [];
    expect(items.map((item) => item.text)).toEqual([
      '관리자  2명',
      '편집자  5명',
    ]);
  });

  it('빈 스펙은 캔버스 대신 안내 문구를 표시한다', () => {
    render(<ChartPane spec={emptyChart('조회 데이터가 없습니다.')} />);
    expect(screen.getByText('조회 데이터가 없습니다.')).toBeTruthy();
    expect(captured).toHaveLength(0);
  });

  it('합계 0인 도넛은 데이터 없음 안내를 표시한다', () => {
    render(
      <ChartPane
        spec={{ kind: 'donut', slices: [{ name: '없음', value: 0 }] }}
      />,
    );
    expect(screen.getByText('데이터가 없습니다.')).toBeTruthy();
    expect(captured).toHaveLength(0);
  });
});
