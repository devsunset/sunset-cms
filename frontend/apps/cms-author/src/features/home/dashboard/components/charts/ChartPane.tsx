'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  type ChartConfiguration,
  type ChartType,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  type Plugin,
  PointElement,
  Tooltip,
  type TooltipItem,
  type TooltipOptions,
} from 'chart.js';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type {
  CartesianChartSpec,
  ChartSpec,
  DonutChartSpec,
} from '@/features/home/dashboard/lib/chart-spec';

/**
 * 관리자 차트 렌더러 — Chart.js(MIT, 전이 @kurkle/color도 MIT) 기반.
 *
 * 디자인 기준(Directus/Linear/GitHub 벤치마크):
 * - 항목 구분이 되는 카테고리 팔레트(chart-palette), 파스텔·단색 검정 금지
 * - 헤어라인 그리드/보더, 그림자 없는 툴팁 카드
 * - 축 라벨 12px, 범례·툴팁 13px, 숫자는 tabular 정렬
 * 스킨(light/dark/sunset)은 CSS 변수 토큰을 읽어 자동 반영한다.
 */

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

declare module 'chart.js' {
  // 원본 인터페이스와 타입 파라미터가 동일해야 해서 TType 이름을 유지한다.
  // eslint-disable-next-line unused-imports/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    sunsetCenterText?: {
      text?: string;
      subText?: string;
      color: string;
      subColor: string;
      /** 반원 도넛은 중심이 아래쪽이라 텍스트를 위로 올린다. */
      half?: boolean;
    };
    sunsetValueLabels?: {
      suffix: string;
      color: string;
      horizontal: boolean;
    };
  }
}

const CHART_FONT =
  "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

/** 다크 스킨에서는 어두운 뉴트럴만 밝게 뒤집는다. 카테고리 색은 양쪽 스킨에서 그대로 쓴다. */
const DARK_SERIES_MAP = new Map<string, string>(
  Object.entries({
    '#18181B': '#E6EDF3',
    '#27272A': '#C9D1D9',
    '#3F3F46': '#9EA7B3',
    '#52525B': '#7D8590',
    '#6E6E76': '#6E7681',
    '#71717A': '#8B949E',
    '#8E8E96': '#8B949E',
    '#A1A1AA': '#B1BAC4',
    '#D4D4D8': '#484F58',
    '#E4E4E7': '#30363D',
    '#D97706': '#DB8A1E',
  }),
);

type SkinTokens = Readonly<{
  dark: boolean;
  card: string;
  foreground: string;
  muted: string;
  border: string;
  split: string;
}>;

function readSkinTokens(): SkinTokens {
  const root = document.documentElement;
  const dark = root.classList.contains('dark');
  const style = getComputedStyle(root);
  const token = (name: string, fallback: string): string => {
    const raw = style.getPropertyValue(name).trim();
    return raw.length > 0 ? `hsl(${raw})` : fallback;
  };
  return {
    dark,
    card: token('--card', dark ? '#16181D' : '#FFFFFF'),
    foreground: token('--foreground', dark ? '#E6EDF3' : '#18181B'),
    muted: token('--muted-foreground', dark ? '#8B949E' : '#71717A'),
    border: token('--border', dark ? '#30363D' : '#E4E4E7'),
    split: dark ? 'rgba(230,237,243,0.08)' : 'rgba(24,24,27,0.07)',
  };
}

function seriesColor(color: string, tokens: SkinTokens): string {
  return tokens.dark
    ? (DARK_SERIES_MAP.get(color.toUpperCase()) ?? color)
    : color;
}

function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (m == null) {
    return hex;
  }
  const n = Number.parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** 날짜 라벨은 MM-DD로 줄여 마지막 라벨이 잘리지 않게 한다. */
function shortDateLabel(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? `${m[2]}-${m[3]}` : value;
}

function ellipsis(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function formatValue(value: number): string {
  return value.toLocaleString('ko-KR');
}

/** 도넛 가운데 총합 텍스트. */
const centerTextPlugin: Plugin<'doughnut'> = {
  id: 'sunsetCenterText',
  afterDatasetsDraw(chart) {
    const opts = chart.config.options?.plugins?.sunsetCenterText;
    const meta = chart.getDatasetMeta(0);
    const arc = meta.data[0] as unknown as
      { x: number; y: number; innerRadius: number } | undefined;
    if (opts?.text == null || arc == null) {
      return;
    }
    const { ctx } = chart;
    const y = opts.half ? arc.y - arc.innerRadius * 0.42 : arc.y;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = opts.color ?? '#18181B';
    ctx.font = `600 17px ${CHART_FONT}`;
    ctx.fillText(opts.text, arc.x, opts.subText ? y - 9 : y);
    if (opts.subText) {
      ctx.fillStyle = opts.subColor ?? '#71717A';
      ctx.font = `500 11px ${CHART_FONT}`;
      ctx.fillText(opts.subText, arc.x, y + 11);
    }
    ctx.restore();
  },
};

/** 막대 끝 값 라벨(축을 읽지 않아도 값을 알 수 있게). */
const valueLabelsPlugin: Plugin<'bar'> = {
  id: 'sunsetValueLabels',
  afterDatasetsDraw(chart) {
    const opts = chart.config.options?.plugins?.sunsetValueLabels;
    if (opts == null) {
      return;
    }
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = opts.color ?? '#71717A';
    ctx.font = `500 12px ${CHART_FONT}`;
    chart.data.datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (meta.hidden) {
        return;
      }
      meta.data.forEach((element, index) => {
        const raw = dataset.data.at(index);
        const value = typeof raw === 'number' ? raw : Number(raw ?? 0);
        const bar = element as unknown as {
          x: number;
          y: number;
          base: number;
        };
        const text = `${formatValue(value)}${opts.suffix}`;
        if (opts.horizontal) {
          ctx.textAlign = value >= 0 ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, bar.x + (value >= 0 ? 6 : -6), bar.y);
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = value >= 0 ? 'bottom' : 'top';
          ctx.fillText(text, bar.x, bar.y + (value >= 0 ? -4 : 4));
        }
      });
    });
    ctx.restore();
  },
};

type LegendPluginOptions<TType extends ChartType> = NonNullable<
  NonNullable<
    NonNullable<ChartConfiguration<TType>['options']>['plugins']
  >['legend']
>;

function legendPluginOptions<TType extends ChartType>(
  position: 'top' | 'right' | 'bottom',
  tokens: SkinTokens,
): LegendPluginOptions<TType> {
  return {
    position,
    align: position === 'top' ? 'end' : 'center',
    labels: {
      color: tokens.muted,
      font: { family: CHART_FONT, size: 11 },
      usePointStyle: true,
      pointStyle: 'circle',
      boxWidth: 8,
      boxHeight: 8,
      padding: position === 'right' ? 10 : 8,
      filter: (item) => (item.text ?? '').length > 0,
      generateLabels: (chart) =>
        chart.data.datasets.flatMap((dataset, datasetIndex) => {
          if (!dataset.label) {
            return [];
          }
          const rawColor =
            (dataset as { borderColor?: unknown }).borderColor ??
            dataset.backgroundColor;
          const color = typeof rawColor === 'string' ? rawColor : tokens.muted;
          return [
            {
              text: dataset.label,
              fillStyle: color,
              strokeStyle: color,
              fontColor: tokens.muted,
              hidden: !chart.isDatasetVisible(datasetIndex),
              index: datasetIndex,
              datasetIndex,
              pointStyle: 'circle' as const,
            },
          ];
        }),
    },
  };
}

function tooltipPluginOptions<TType extends ChartType>(
  tokens: SkinTokens,
): Partial<TooltipOptions<TType>> {
  return {
    backgroundColor: tokens.card,
    titleColor: tokens.foreground,
    bodyColor: tokens.foreground,
    borderColor: tokens.border,
    borderWidth: 1,
    cornerRadius: 6,
    padding: 10,
    caretSize: 0,
    caretPadding: 8,
    displayColors: true,
    usePointStyle: true,
    boxWidth: 8,
    boxHeight: 8,
    titleFont: { family: CHART_FONT, size: 13, weight: 600 },
    bodyFont: { family: CHART_FONT, size: 13 },
    titleMarginBottom: 6,
    bodySpacing: 4,
  };
}

function buildCartesianConfig(
  spec: CartesianChartSpec,
  tokens: SkinTokens,
  animate: boolean,
): ChartConfiguration<'bar' | 'line'> {
  const suffix = spec.valueSuffix ?? '';
  const horizontal = spec.horizontal === true;
  const legend = spec.legend ?? 'none';
  const hasNegative = spec.series.some((s) => s.values.some((v) => v < 0));
  const valueLabelRoom = spec.showValues
    ? Math.max(
        ...spec.series.flatMap((s) =>
          s.values.map((v) => `${formatValue(v)}${suffix}`.length),
        ),
        0,
      ) *
        7 +
      14
    : 0;

  const datasets = spec.series.map((series, i) => {
    const color = seriesColor(series.color ?? chartColorAt(i), tokens);
    if (spec.kind === 'line') {
      return {
        label: series.name ?? '',
        data: [...series.values],
        borderColor: color,
        backgroundColor: series.area ? withAlpha(color, 0.06) : color,
        fill: series.area ? ('origin' as const) : false,
        borderWidth: 2,
        tension: 0.25,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: tokens.card,
        pointHoverBorderColor: color,
        pointHoverBorderWidth: 2,
      };
    }
    const pointColors =
      series.pointColors?.map((c) => seriesColor(c, tokens)) ??
      (series.colorByCategory
        ? series.values.map((_, index) =>
            seriesColor(
              chartColorAt(index + (series.colorOffset ?? 0)),
              tokens,
            ),
          )
        : undefined);
    return {
      label: series.name ?? '',
      data: [...series.values],
      backgroundColor: pointColors ?? color,
      hoverBackgroundColor: pointColors
        ? pointColors.map((c) => withAlpha(c, 0.82))
        : withAlpha(color, 0.82),
      borderRadius: horizontal
        ? { topRight: 3, bottomRight: 3 }
        : { topLeft: 3, topRight: 3 },
      borderSkipped: false as const,
      maxBarThickness: spec.maxBarThickness ?? 28,
      categoryPercentage: 0.62,
      barPercentage: 0.92,
    };
  });

  const categoryScale = {
    stacked: spec.stacked === true,
    grid: { display: false },
    border: { color: tokens.border },
    ticks: {
      color: tokens.muted,
      font: { family: CHART_FONT, size: 11 },
      maxRotation: 0,
      autoSkip: spec.categoryAutoSkip ?? true,
      autoSkipPadding: 14,
      padding: 6,
      callback: (value: string | number) => {
        const label = spec.labels[Number(value)] ?? String(value);
        const shortened = shortDateLabel(label);
        return spec.categoryLabelMax
          ? ellipsis(shortened, spec.categoryLabelMax)
          : shortened;
      },
    },
  };
  const valueScale = {
    stacked: spec.stacked === true,
    beginAtZero: !hasNegative,
    grid: { color: tokens.split },
    border: { display: false },
    ticks: {
      color: tokens.muted,
      font: { family: CHART_FONT, size: 11 },
      maxTicksLimit: 5,
      padding: 8,
      callback: (value: string | number) => formatValue(Number(value)),
    },
  };

  return {
    type: spec.kind,
    data: { labels: [...spec.labels], datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 650, easing: 'easeOutQuart' } : false,
      indexAxis: horizontal ? 'y' : 'x',
      interaction: { mode: 'index', intersect: false },
      layout: {
        padding: {
          top: spec.showValues && !horizontal ? 20 : 4,
          right: spec.showValues && horizontal ? valueLabelRoom : 8,
          left: 0,
          bottom: 0,
        },
      },
      scales: horizontal
        ? { x: valueScale, y: categoryScale }
        : { x: categoryScale, y: valueScale },
      plugins: {
        legend:
          legend === 'none'
            ? { display: false }
            : legendPluginOptions(legend, tokens),
        tooltip: {
          ...tooltipPluginOptions(tokens),
          callbacks: {
            title: (items: TooltipItem<'bar' | 'line'>[]) =>
              items[0]?.label ?? '',
            label: (item: TooltipItem<'bar' | 'line'>) => {
              const value = (horizontal ? item.parsed.x : item.parsed.y) ?? 0;
              const formatted = `${formatValue(value)}${suffix}`;
              return item.dataset.label
                ? ` ${item.dataset.label}: ${formatted}`
                : ` ${formatted}`;
            },
          },
        },
        ...(spec.showValues && spec.kind === 'bar'
          ? {
              sunsetValueLabels: {
                suffix,
                color: tokens.muted,
                horizontal,
              },
            }
          : {}),
      },
    },
    plugins: [valueLabelsPlugin],
  } as ChartConfiguration<'bar' | 'line'>;
}

function buildDonutConfig(
  spec: DonutChartSpec,
  tokens: SkinTokens,
  animate: boolean,
): ChartConfiguration<'doughnut'> {
  const suffix = spec.valueSuffix ?? '';
  const total = spec.slices.reduce((acc, s) => acc + s.value, 0);
  const legend = spec.legend ?? 'none';
  const colors = spec.slices.map((slice, i) =>
    seriesColor(slice.color ?? chartColorAt(i), tokens),
  );

  const legendOpts: LegendPluginOptions<'doughnut'> =
    legend === 'none'
      ? { display: false }
      : legendPluginOptions(legend, tokens);
  if (legend !== 'none') {
    legendOpts.labels = {
      ...legendOpts.labels,
      generateLabels: (chart) =>
        spec.slices.map((slice, i) => ({
          text: spec.legendValues
            ? `${ellipsis(slice.name, 16)}  ${formatValue(slice.value)}${suffix}`
            : ellipsis(slice.name, 16),
          fillStyle: colors.at(i) ?? chartColorAt(i),
          strokeStyle: colors.at(i) ?? chartColorAt(i),
          fontColor: tokens.muted,
          hidden: !chart.getDataVisibility(i),
          index: i,
          pointStyle: 'circle' as const,
        })),
    };
  }

  return {
    type: 'doughnut',
    data: {
      labels: spec.slices.map((s) => s.name),
      datasets: [
        {
          data: spec.slices.map((s) => s.value),
          backgroundColor: colors,
          hoverBackgroundColor: colors.map((c) => withAlpha(c, 0.82)),
          borderColor: tokens.card,
          borderWidth: 1.5,
          borderRadius: 2,
          hoverOffset: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 650, easing: 'easeOutQuart' } : false,
      cutout: '68%',
      circumference: spec.half ? 180 : 360,
      rotation: spec.half ? -90 : 0,
      layout: { padding: 4 },
      plugins: {
        legend: legendOpts,
        tooltip: {
          ...tooltipPluginOptions(tokens),
          callbacks: {
            label: (item: TooltipItem<'doughnut'>) => {
              const value = item.parsed;
              const percent =
                total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
              return ` ${item.label}: ${formatValue(value)}${suffix} (${percent}%)`;
            },
          },
        },
        ...(spec.centerText
          ? {
              sunsetCenterText: {
                text: spec.centerText,
                subText: spec.centerSubText,
                color: tokens.foreground,
                subColor: tokens.muted,
                half: spec.half === true,
              },
            }
          : {}),
      },
    },
    plugins: [centerTextPlugin],
  };
}

function buildConfig(
  spec: CartesianChartSpec | DonutChartSpec,
  tokens: SkinTokens,
  animate: boolean,
): ChartConfiguration<'bar' | 'line'> | ChartConfiguration<'doughnut'> {
  return spec.kind === 'donut'
    ? buildDonutConfig(spec, tokens, animate)
    : buildCartesianConfig(spec, tokens, animate);
}

/** 스크린리더용 요약: 시리즈/슬라이스 이름과 값을 한 문장으로. */
function chartAriaLabel(spec: ChartSpec): string {
  if (spec.kind === 'empty') {
    return spec.message;
  }
  if (spec.kind === 'donut') {
    const suffix = spec.valueSuffix ?? '';
    const parts = spec.slices.map(
      (s) => `${s.name} ${formatValue(s.value)}${suffix}`,
    );
    return parts.length > 0 ? `도넛 차트: ${parts.join(', ')}` : '도넛 차트';
  }
  const names = spec.series
    .map((s) => s.name)
    .filter((n): n is string => n != null && n.length > 0);
  const kindLabel = spec.kind === 'line' ? '선 차트' : '막대 차트';
  return names.length > 0 ? `${kindLabel}: ${names.join(', ')}` : kindLabel;
}

type ChartPaneProps = Readonly<{
  spec: ChartSpec;
  className?: string;
  /** px height of chart area */
  heightPx?: number;
}>;

export function ChartPane(props: ChartPaneProps) {
  const { spec, className, heightPx = 280 } = props;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animatedRef = useRef(false);
  const [skinVersion, setSkinVersion] = useState(0);

  useEffect(() => {
    const mo = new MutationObserver(() => {
      setSkinVersion((v) => v + 1);
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-skin'],
    });
    return () => mo.disconnect();
  }, []);

  const isEmptyDonut =
    spec.kind === 'donut' &&
    spec.slices.reduce((acc, s) => acc + s.value, 0) <= 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas == null || spec.kind === 'empty' || isEmptyDonut) {
      return;
    }
    const chart = new Chart(
      canvas,
      buildConfig(
        spec,
        readSkinTokens(),
        !animatedRef.current,
      ) as ChartConfiguration,
    );
    animatedRef.current = true;
    return () => chart.destroy();
  }, [spec, skinVersion, isEmptyDonut]);

  if (spec.kind === 'empty' || isEmptyDonut) {
    return (
      <div
        className={className}
        style={{ width: '100%', height: heightPx }}
        role="img"
        aria-label={chartAriaLabel(spec)}
      >
        <div className="text-muted-foreground flex h-full items-center justify-center px-4 text-center text-[13px] font-medium">
          {spec.kind === 'empty' ? spec.message : '데이터가 없습니다.'}
        </div>
      </div>
    );
  }

  return (
    <div
      className={className}
      style={{ position: 'relative', width: '100%', height: heightPx }}
    >
      <canvas ref={canvasRef} role="img" aria-label={chartAriaLabel(spec)} />
    </div>
  );
}
