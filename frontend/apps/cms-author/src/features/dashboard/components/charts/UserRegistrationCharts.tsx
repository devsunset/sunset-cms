'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardUserBreakdown } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function UserRegistrationCharts(
  props: Readonly<{
    data: DashboardUserBreakdown | undefined;
    isLoading: boolean;
  }>,
) {
  const accountOption = useMemo((): EChartsOption => {
    const rows = props.data?.byAccountStatus ?? [];
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 12, right: 24, top: 14, bottom: 20, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { type: 'dashed', color: '#E4E4E7' } },
        axisLabel: { fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: rows.map((r) => r.label),
        axisLabel: { fontSize: 10, color: '#71717A' },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((r, i) => ({
            value: r.value,
            itemStyle: { color: chartColorAt(i), borderRadius: [0, 6, 6, 0] },
          })),
          barWidth: 18,
          label: { show: true, position: 'right', fontSize: 10, color: '#3F3F46' },
        },
      ],
    };
  }, [props.data?.byAccountStatus]);

  const roleOption = useMemo((): EChartsOption => {
    const rows = (props.data?.byRoleName ?? []).filter((r) => r.value > 0);
    if (rows.length === 0) {
      return {
        series: [
          {
            type: 'pie',
            radius: ['42%', '64%'],
            center: ['50%', '44%'],
            silent: true,
            label: { show: false },
            data: [{ name: '데이터 없음', value: 1, itemStyle: { color: '#E4E4E7' } }],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'middle',
          style: { text: '데이터 없음', fill: '#A1A1AA', fontSize: 12, fontWeight: 600 },
        },
      };
    }
    return {
      tooltip: { trigger: 'item', formatter: '{b}<br/>{c}명 ({d}%)' },
      series: [
        {
          type: 'pie',
          radius: ['42%', '64%'],
          center: ['50%', '44%'],
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          avoidLabelOverlap: true,
          label: {
            show: true,
            position: 'outside',
            formatter: '{b}\n{c}명',
            fontSize: 11,
            fontWeight: 600,
            color: '#3F3F46',
          },
          emphasis: { scale: true, scaleSize: 6 },
          labelLine: { show: true, length: 10, length2: 8, lineStyle: { color: '#A1A1AA' } },
          data: rows.map((r, i) => ({
            name: r.label,
            value: r.value,
            itemStyle: { color: chartColorAt(i + 4) },
          })),
        },
      ],
    };
  }, [props.data?.byRoleName]);

  if (props.isLoading && props.data == null) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
        <p className="pb-1 pt-1 text-center text-sm font-semibold text-slate-800">역할</p>
        <EchartsPane option={roleOption} heightPx={210} />
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
        <p className="pb-1 pt-1 text-center text-sm font-semibold text-slate-800">계정 상태</p>
        <EchartsPane option={accountOption} heightPx={210} />
      </div>
    </div>
  );
}
