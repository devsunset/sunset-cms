'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { DashboardOverviewMiniCards } from '@/features/dashboard/components/DashboardOverviewMiniCards';
import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardContentTemplateOverview } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function ContentTemplateOverviewCharts(
  props: Readonly<{
    data: DashboardContentTemplateOverview | undefined;
    isLoading: boolean;
  }>,
) {
  const total = props.data?.totalTemplates ?? 0;
  const active = props.data?.activeTemplates ?? 0;
  const draft = props.data?.draftTemplates ?? 0;
  const other = Math.max(0, total - active - draft);
  const chartOption = useMemo((): EChartsOption => {
    const rows = [
      { name: '활성', value: active, color: chartColorAt(3) },
      { name: '초안', value: draft, color: chartColorAt(2) },
      { name: '기타 상태', value: other, color: chartColorAt(9) },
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
  }, [active, draft, other]);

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
          { label: '총 템플릿', value: props.data?.totalTemplates },
          { label: '활성 템플릿', value: props.data?.activeTemplates },
          { label: '초안 템플릿', value: props.data?.draftTemplates },
          { label: '템플릿 적용 콘텐츠', value: props.data?.templatedContents },
        ]}
      />
    </div>
  );
}
