'use client';

import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardDailyCountRow } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function DailyTrendLineCharts(
  props: Readonly<{
    contentDaily: DashboardDailyCountRow[] | undefined;
    assetsDaily: DashboardDailyCountRow[] | undefined;
    showContent: boolean;
    showAssets: boolean;
    contentLoading: boolean;
    assetsLoading: boolean;
  }>,
) {
  const fallbackLabels = useMemo(() => {
    const today = new Date();
    const labels: string[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      labels.push(format(subDays(today, i), 'yyyy-MM-dd'));
    }
    return labels;
  }, []);

  const option = useMemo((): EChartsOption => {
    const content = props.contentDaily ?? [];
    const assets = props.assetsDaily ?? [];
    let labels: string[] = fallbackLabels;
    if (content.length > 0) {
      labels = content.map((r) => r.statDate);
    } else if (assets.length > 0) {
      labels = assets.map((r) => r.statDate);
    }
    const series: NonNullable<EChartsOption['series']> = [];
    if (props.showContent && content.length > 0) {
      series.push({
        name: '콘텐츠 생성',
        type: 'line',
        smooth: 0.35,
        showSymbol: true,
        areaStyle: { opacity: 0.12 },
        lineStyle: { width: 3, color: chartColorAt(0) },
        itemStyle: { color: chartColorAt(0) },
        data: content.map((r) => r.count),
      });
    }
    if (props.showContent && content.length === 0) {
      series.push({
        name: '콘텐츠 생성',
        type: 'line',
        smooth: 0.35,
        showSymbol: true,
        areaStyle: { opacity: 0.12 },
        lineStyle: { width: 3, color: chartColorAt(0) },
        itemStyle: { color: chartColorAt(0) },
        data: labels.map(() => 0),
      });
    }
    if (props.showAssets && assets.length > 0) {
      series.push({
        name: '자산 등록',
        type: 'line',
        smooth: 0.35,
        showSymbol: true,
        areaStyle: { opacity: 0.12 },
        lineStyle: { width: 3, color: chartColorAt(2) },
        itemStyle: { color: chartColorAt(2) },
        data: assets.map((r) => r.count),
      });
    }
    if (props.showAssets && assets.length === 0) {
      series.push({
        name: '자산 등록',
        type: 'line',
        smooth: 0.35,
        showSymbol: true,
        areaStyle: { opacity: 0.12 },
        lineStyle: { width: 3, color: chartColorAt(2) },
        itemStyle: { color: chartColorAt(2) },
        data: labels.map(() => 0),
      });
    }
    return {
      tooltip: {
        trigger: 'axis',
        confine: true,
        extraCssText: 'max-width: 220px; white-space: normal;',
        formatter: (params) => {
          const rows = Array.isArray(params) ? params : [params];
          const firstRow = rows[0] as { axisValue?: string | number } | undefined;
          const dateLabel =
            firstRow?.axisValue === undefined || firstRow.axisValue === null ? '' : String(firstRow.axisValue);
          const lines = rows
            .map((row) => {
              const marker = typeof row.marker === 'string' ? row.marker : '';
              return `${marker}${row.seriesName}: ${Number(row.data ?? 0).toLocaleString()}건`;
            })
            .join('<br/>');
          return `${dateLabel}<br/>${lines}`;
        },
      },
      legend: { top: 0, right: 8, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 28, bottom: 32 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: labels,
        axisLabel: {
          rotate: 0,
          hideOverlap: true,
          interval: 'auto',
          margin: 10,
          fontSize: 10,
          color: '#71717A',
        },
        axisLine: { lineStyle: { color: '#D4D4D8' } },
      },
      yAxis: {
        type: 'value',
        axisPointer: { label: { show: false } },
        splitLine: { lineStyle: { type: 'dashed', color: '#E4E4E7' } },
        axisLabel: { fontSize: 10, color: '#71717A' },
      },
      series,
    };
  }, [props.contentDaily, props.assetsDaily, props.showContent, props.showAssets, fallbackLabels]);

  const loading =
    (props.showContent && props.contentLoading && props.contentDaily == null) ||
    (props.showAssets && props.assetsLoading && props.assetsDaily == null);

  if (!props.showContent && !props.showAssets) {
    return null;
  }

  if (loading) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
      <EchartsPane option={option} heightPx={240} />
    </div>
  );
}
