'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { DashboardOverviewMiniCards } from '@/features/dashboard/components/DashboardOverviewMiniCards';
import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardContentTaxonomyOverview } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function ContentTaxonomyOverviewCharts(
  props: Readonly<{
    data: DashboardContentTaxonomyOverview | undefined;
    isLoading: boolean;
  }>,
) {
  const totalGroups = props.data?.totalGroups ?? 0;
  const enabled = props.data?.enabledGroups ?? 0;
  const totalNodes = props.data?.totalNodes ?? 0;
  const mappedContents = props.data?.mappedContents ?? 0;
  const chartOption = useMemo((): EChartsOption => {
    const rows = [
      { name: '총 분류 그룹', value: totalGroups, color: chartColorAt(7) },
      { name: '활성 분류 그룹', value: enabled, color: chartColorAt(3) },
      { name: '총 분류 노드', value: totalNodes, color: chartColorAt(2) },
      { name: '분류 연결 콘텐츠', value: mappedContents, color: chartColorAt(5) },
    ];
    const visibleTotal = rows.reduce((acc, r) => acc + r.value, 0);
    const halfBase = Math.max(visibleTotal, 1);
    const halfRows =
      visibleTotal > 0
        ? rows
        : [{ name: '데이터 없음', value: 1, color: '#E4E4E7' }];
    return {
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          const name = (params as { name?: string }).name ?? '';
          if (name === '__placeholder__') {
            return '';
          }
          const value = Number((params as { value?: number }).value ?? 0);
          const percent = Number((params as { percent?: number }).percent ?? 0);
          return `${name}<br/>${value}건 (${percent}%)`;
        },
      },
      legend: {
        bottom: 2,
        left: 'center',
        textStyle: { fontSize: 11, color: '#71717A' },
        data: halfRows.map((r) => r.name),
      },
      graphic: [
        {
          type: 'text',
          left: 'center',
          top: '54%',
          style: { text: `${visibleTotal}건`, fill: '#18181B', font: '600 16px sans-serif' },
        },
      ],
      series: [
        {
          type: 'pie',
          radius: ['54%', '76%'],
          center: ['50%', '66%'],
          startAngle: 180,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderWidth: 2, borderColor: '#fff' },
          data: [
            ...halfRows.map((r) => ({
              name: r.name,
              value: r.value,
              itemStyle: { color: r.color },
            })),
            {
              name: '__placeholder__',
              value: halfBase,
              itemStyle: { color: 'rgba(0,0,0,0)' },
              emphasis: { disabled: true },
              label: { show: false },
            },
          ],
        },
      ],
    };
  }, [totalGroups, enabled, totalNodes, mappedContents]);

  if (props.isLoading && props.data == null) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
        <EchartsPane option={chartOption} heightPx={180} />
      </div>
      <DashboardOverviewMiniCards
        isLoading={props.isLoading}
        cards={[
          { label: '총 분류 그룹', value: props.data?.totalGroups },
          { label: '활성 분류 그룹', value: props.data?.enabledGroups },
          { label: '총 분류 노드', value: props.data?.totalNodes },
          { label: '분류 연결 콘텐츠', value: props.data?.mappedContents },
        ]}
      />
    </div>
  );
}
