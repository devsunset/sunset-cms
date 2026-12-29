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

function readDocumentSkin(): 'light' | 'dark' | 'sunset' {
  if (document.documentElement.classList.contains('dark')) {
    return 'dark';
  }
  return document.documentElement.dataset.skin === 'sunset' ? 'sunset' : 'light';
}
const asRec = (v: unknown): Rec => (v != null && typeof v === 'object' ? (v as Rec) : {});

/** 날짜 라벨은 MM-DD로 줄여 마지막 라벨이 잘리지 않게 한다. */
function shortDateLabel(value: unknown): string {
  const s = String(value ?? '');
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[2]}-${m[3]}` : s;
}

/**
 * SUNSET 테마·라벨 안전장치 중앙 적용:
 * - 다크/라이트 라벨 색상, 범례 색상
 * - grid containLabel로 축 라벨 잘림 방지, hideOverlap으로 겹침 방지
 * - 파이 라벨 겹침 회피
 */
/** 다크 스킨에서는 잉크 계열을 밝은 뉴트럴로 뒤집어 선·막대가 배경에 묻히지 않게 한다. */
const DARK_SERIES_MAP: Record<string, string> = {
  '#18181B': '#E6EDF3',
  '#27272A': '#C9D1D9',
  '#3F3F46': '#9EA7B3',
  '#52525B': '#7D8590',
  '#6E6E76': '#6E7681',
  '#8E8E96': '#8B949E',
  '#A1A1AA': '#B1BAC4',
  '#D97706': '#DB8A1E',
};

const CHART_FONT =
  "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

function applySunsetChartTheme(
  option: EChartsOption,
  skin: 'light' | 'dark' | 'sunset',
): EChartsOption {
  const dark = skin === 'dark';
  let skinColors = { label: '#71717A', title: '#18181B', axis: '#E4E4E7', split: '#F0F0F1' };
  if (skin === 'dark') {
    skinColors = { label: '#7D8590', title: '#E6EDF3', axis: '#30363D', split: '#21262D' };
  } else if (skin === 'sunset') {
    skinColors = { label: '#7A6A55', title: '#2A2018', axis: '#DDD0B8', split: '#EFE6D2' };
  }
  const labelColor = skinColors.label;
  const titleColor = skinColors.title;
  const axisLine = skinColors.axis;
  const splitLine = skinColors.split;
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
        fontFamily: CHART_FONT,
        fontSize: 11,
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
  const remapColor = (value: unknown): unknown =>
    dark && typeof value === 'string'
      ? (DARK_SERIES_MAP[value.toUpperCase()] ?? value)
      : value;
  const remapStyle = (style: unknown): Rec => {
    const rec = { ...asRec(style) };
    if (rec.color != null) {
      rec.color = remapColor(rec.color);
    }
    return rec;
  };
  const remapData = (data: unknown): unknown =>
    Array.isArray(data)
      ? data.map((item) =>
          item != null && typeof item === 'object'
            ? { ...asRec(item), itemStyle: remapStyle(asRec(item).itemStyle) }
            : item,
        )
      : data;
  const fixSeries = (series: unknown): unknown => {
    if (!Array.isArray(series)) return series;
    return series.map((s) => {
      const r: Rec = {
        ...asRec(s),
        itemStyle: remapStyle(asRec(s).itemStyle),
        lineStyle: remapStyle(asRec(s).lineStyle),
        data: remapData(asRec(s).data),
      };
      if (r.type === 'pie') {
        const prevLabel = asRec(r.label);
        return {
          ...r,
          avoidLabelOverlap: true,
          // 도넛 라벨이 캔버스 가장자리에서 잘리지 않게 폭 제한+줄바꿈, 연결선 짧게
          label: {
            ...prevLabel,
            color: labelColor,
            fontFamily: CHART_FONT,
            fontSize: 11,
            overflow: 'break',
            width: 72,
            lineHeight: 14,
          },
          labelLine: {
            ...asRec(r.labelLine),
            length: 8,
            length2: 6,
            lineStyle: { color: axisLine },
          },
        };
      }
      if (r.type === 'bar') {
        const prevItem = asRec(r.itemStyle);
        return {
          ...r,
          barMaxWidth: 28,
          itemStyle: { ...prevItem, borderRadius: [3, 3, 0, 0] },
          label:
            r.label != null && typeof r.label === 'object'
              ? { ...asRec(r.label), color: labelColor, fontFamily: CHART_FONT, fontSize: 11 }
              : r.label,
        };
      }
      if (r.type === 'line') {
        return {
          ...r,
          symbolSize: 6,
          lineStyle: { ...asRec(r.lineStyle), width: 2 },
        };
      }
      // 막대/선 라벨의 하드코딩 색이 다크 모드에서 묻히지 않게 통일
      if (r.label != null && typeof r.label === 'object') {
        return { ...r, label: { ...asRec(r.label), color: labelColor, fontFamily: CHART_FONT, fontSize: 11 } };
      }
      return r;
    });
  };
  const grid = asRec(option.grid);
  const legend = asRec(option.legend);
  // 상단 범례가 y축 최상단 숫자와 겹치지 않게 그리드 상단 여백 확보
  const legendAtTop =
    option.legend != null &&
    legend.bottom == null &&
    legend.orient !== 'vertical' &&
    (typeof legend.top !== 'number' || legend.top <= 8);
  const legendMinTop = legendAtTop ? 40 : 0;
  const gridTop =
    typeof grid.top === 'number' ? Math.max(grid.top, legendMinTop) : grid.top;
  const title = asRec(option.title);
  return {
    ...option,
    textStyle: { color: labelColor, fontFamily: CHART_FONT, fontSize: 12, ...asRec(option.textStyle) },
    // 차트 제목·소제목 하드코딩 색이 다크 모드에서 안 보이는 문제 방지
    title: option.title
      ? {
          ...title,
          textStyle: { ...asRec(title.textStyle), color: titleColor, fontFamily: CHART_FONT, fontSize: 13, fontWeight: 600 },
          subtextStyle: { ...asRec(title.subtextStyle), color: labelColor, fontFamily: CHART_FONT },
        }
      : option.title,
    legend: option.legend
      ? {
          ...legend,
          type: legend.type ?? (legendAtTop ? 'scroll' : undefined),
          textStyle: { color: labelColor, fontFamily: CHART_FONT, fontSize: 11 },
          icon: 'roundRect',
          itemWidth: 14,
          itemHeight: 3,
        }
      : option.legend,
    tooltip: option.tooltip
      ? {
          ...asRec(option.tooltip),
          backgroundColor: dark ? '#161B22' : '#FFFFFF',
          borderColor: axisLine,
          borderWidth: 1,
          padding: [8, 10],
          textStyle: {
            color: titleColor,
            fontFamily: CHART_FONT,
            fontSize: 12,
          },
          extraCssText:
            'border-radius:8px;box-shadow:0 8px 24px -8px rgba(0,0,0,0.18);',
          axisPointer: {
            ...asRec(asRec(option.tooltip).axisPointer),
            lineStyle: { color: axisLine },
            crossStyle: { color: axisLine },
          },
        }
      : option.tooltip,
    grid: option.grid ? { ...grid, top: gridTop, containLabel: true } : option.grid,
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
  const [skin, setSkin] = useState<'light' | 'dark' | 'sunset'>('light');

  useEffect(() => {
    const el = hostRef.current;
    if (el == null) {
      return;
    }
    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;
    setSkin(readDocumentSkin());
    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);
    const mo = new MutationObserver(() => {
      setSkin(readDocumentSkin());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-skin'] });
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
        ...applySunsetChartTheme(option, skin),
      },
      { notMerge: true, lazyUpdate: true },
    );
  }, [option, skin]);

  return (
    <div
      ref={hostRef}
      className={className}
      style={{ width: '100%', height: heightPx }}
    />
  );
}
