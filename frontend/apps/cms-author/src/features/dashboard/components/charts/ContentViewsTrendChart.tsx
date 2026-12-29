'use client';

import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardDailyCountRow } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function ContentViewsTrendChart(
  props: Readonly<{
    daily: DashboardDailyCountRow[] | undefined;
    isLoading: boolean;
  }>,
) {
  const rows = useMemo(() => {
    if ((props.daily?.length ?? 0) > 0) {
      return props.daily ?? [];
    }
    // Always render a 7-day zero trend when no source data exists.
    const today = new Date();
    const fallback: DashboardDailyCountRow[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      fallback.push({
        statDate: format(subDays(today, i), 'yyyy-MM-dd'),
        count: 0,
      });
    }
    return fallback;
  }, [props.daily]);

  const option = useMemo((): EChartsOption => {
    return {
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (params) => {
          const list = Array.isArray(params) ? params : [params];
          const axisValue = (list[0] as { axisValue?: string | number } | undefined)?.axisValue;
          const dateLabel = axisValue == null ? '' : String(axisValue);
          const value = Number(list[0]?.data ?? 0).toLocaleString();
          return `${dateLabel}<br/>조회건수: ${value}`;
        },
      },
      legend: { top: 0, right: 8, data: ['조회건수'], textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 28, bottom: 32 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: rows.map((r) => r.statDate),
        axisLabel: { rotate: 0, hideOverlap: true, interval: 'auto', margin: 10, fontSize: 10, color: '#71717A' },
        axisLine: { lineStyle: { color: '#D4D4D8' } },
      },
      yAxis: {
        type: 'value',
        axisPointer: { label: { show: false } },
        splitLine: { lineStyle: { type: 'dashed', color: '#E4E4E7' } },
        axisLabel: { fontSize: 10, color: '#71717A' },
      },
      series: [
        {
          name: '조회건수',
          type: 'line',
          smooth: 0.35,
          showSymbol: true,
          areaStyle: { opacity: 0.12 },
          lineStyle: { width: 3, color: chartColorAt(4) },
          itemStyle: { color: chartColorAt(4) },
          data: rows.map((r) => r.count),
        },
      ],
    };
  }, [rows]);

  if (props.isLoading && props.daily == null) {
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
