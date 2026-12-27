'use client';

import { useEffect, useRef } from 'react';
import type { ECharts, EChartsOption } from 'echarts';
import * as echarts from 'echarts';

import { DASHBOARD_CHART_ANIMATION } from '@/features/dashboard/lib/echarts-animation';

type EchartsPaneProps = Readonly<{
  option: EChartsOption;
  className?: string;
  /** px height of chart area */
  heightPx?: number;
}>;

/**
 * ECharts 인스턴스: 마운트 시 init, 옵션 변경 시 setOption, 언마운트 dispose.
 * 카드 리사이즈에 맞춰 ResizeObserver로 resize 호출.
 */
export function EchartsPane(props: EchartsPaneProps) {
  const { option, className, heightPx = 280 } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (el == null) {
      return;
    }
    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (chart == null) {
      return;
    }
    chart.setOption(
      {
        ...DASHBOARD_CHART_ANIMATION,
        ...option,
      },
      { notMerge: true, lazyUpdate: true },
    );
  }, [option]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: '100%', height: heightPx }}
    />
  );
}
