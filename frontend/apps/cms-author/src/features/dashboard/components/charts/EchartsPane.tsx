'use client';

import { useEffect, useRef, useState } from 'react';
import type { ECharts, EChartsOption } from 'echarts';
import * as echarts from 'echarts';

import { DASHBOARD_CHART_ANIMATION } from '@/features/dashboard/lib/echarts-animation';

type EchartsPaneProps = Readonly<{
  option: EChartsOption;
  className?: string;
  /** px height of chart area */
  heightPx?: number;
}>;

type Rec = Record<string, unknown>;
const asRec = (v: unknown): Rec => (v != null && typeof v === 'object' ? (v as Rec) : {});

/** 날짜 라벨은 MM-DD로 줄여 마지막 라벨이 잘리지 않게 한다. */
function shortDateLabel(value: unknown): string {
  const s = String(value ?? '');
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[2]}-${m[3]}` : s;
}

/**
 * Sunset 테마·라벨 안전장치 중앙 적용:
 * - 다크/라이트 라벨 색상, 범례 색상
 * - grid containLabel로 축 라벨 잘림 방지, hideOverlap으로 겹침 방지
 * - 파이 라벨 겹침 회피
 */
function applySunsetChartTheme(option: EChartsOption, dark: boolean): EChartsOption {
  const labelColor = dark ? '#E8DFCE' : '#5D5142';
  const axisLine = dark ? '#3A4560' : '#D8C9AC';
  const splitLine = dark ? '#27314A' : '#EFE7D8';
  const fixAxis = (axis: unknown): unknown => {
    if (Array.isArray(axis)) return axis.map(fixAxis);
    if (axis == null || typeof axis !== 'object') return axis;
    const a = asRec(axis);
    const prevLabel = asRec(a.axisLabel);
    return {
      ...a,
      axisLabel: {
        ...prevLabel,
        color: labelColor,
        hideOverlap: true,
        formatter:
          typeof prevLabel.formatter === 'function'
            ? prevLabel.formatter
            : (v: unknown) => shortDateLabel(v),
      },
      axisLine: { ...asRec(a.axisLine), lineStyle: { color: axisLine } },
      splitLine: { ...asRec(a.splitLine), lineStyle: { type: 'dashed', color: splitLine } },
    };
  };
  const fixSeries = (series: unknown): unknown => {
    if (!Array.isArray(series)) return series;
    return series.map((s) => {
      const r = asRec(s);
      if (r.type === 'pie') {
        return {
          ...r,
          avoidLabelOverlap: true,
          label: { ...asRec(r.label), color: labelColor, fontSize: 11 },
          labelLine: { ...asRec(r.labelLine), lineStyle: { color: axisLine } },
        };
      }
      return r;
    });
  };
  const grid = asRec(option.grid);
  return {
    ...option,
    textStyle: { color: labelColor, ...asRec(option.textStyle) },
    legend: option.legend
      ? { ...asRec(option.legend), textStyle: { color: labelColor, fontSize: 11 } }
      : option.legend,
    grid: option.grid ? { ...grid, containLabel: true } : option.grid,
    xAxis: fixAxis(option.xAxis) as EChartsOption['xAxis'],
    yAxis: fixAxis(option.yAxis) as EChartsOption['yAxis'],
    series: fixSeries(option.series) as EChartsOption['series'],
  } as EChartsOption;
}

/**
 * ECharts 인스턴스: 마운트 시 init, 옵션 변경 시 setOption, 언마운트 dispose.
 * 카드 리사이즈에 맞춰 ResizeObserver로 resize 호출. 다크 토글 시 라벨 색 재적용.
 */
export function EchartsPane(props: EchartsPaneProps) {
  const { option, className, heightPx = 280 } = props;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (el == null) {
      return;
    }
    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    setDark(document.documentElement.classList.contains('dark'));
    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);
    const mo = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains('dark'));
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      ro.disconnect();
      mo.disconnect();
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
        ...applySunsetChartTheme(option, dark),
      },
      { notMerge: true, lazyUpdate: true },
    );
  }, [option, dark]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: '100%', height: heightPx }}
    />
  );
}
