'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { SERVICE_STATUS_LABELS, WORKFLOW_STATUS_LABELS } from '@/features/content/content/lib/content-status';
import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardContentBundle } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

const SERVICE_KEYS = ['UNPUBLISHED', 'PUBLISHED', 'ARCHIVED'] as const;
const WORKFLOW_KEYS = ['DRAFT', 'EDITING_IN_PROGRESS', 'APPLIED'] as const;

function serviceLabel(key: (typeof SERVICE_KEYS)[number]): string {
  switch (key) {
    case 'UNPUBLISHED':
      return SERVICE_STATUS_LABELS.UNPUBLISHED;
    case 'PUBLISHED':
      return SERVICE_STATUS_LABELS.PUBLISHED;
    case 'ARCHIVED':
      return SERVICE_STATUS_LABELS.ARCHIVED;
    default:
      return key;
  }
}

function workflowLabel(key: (typeof WORKFLOW_KEYS)[number]): string {
  switch (key) {
    case 'DRAFT':
      return WORKFLOW_STATUS_LABELS.DRAFT;
    case 'EDITING_IN_PROGRESS':
      return WORKFLOW_STATUS_LABELS.EDITING_IN_PROGRESS;
    case 'APPLIED':
      return WORKFLOW_STATUS_LABELS.APPLIED;
    default:
      return key;
  }
}

export function ContentStatusCharts(
  props: Readonly<{
    data: DashboardContentBundle | undefined;
    isLoading: boolean;
  }>,
) {
  const serviceOption = useMemo((): EChartsOption => {
    const counts = props.data?.serviceStatusCounts;
    const rows = SERVICE_KEYS.map((k, i) => {
      let value = 0;
      if (counts !== undefined && k === 'UNPUBLISHED') {
        value = counts.UNPUBLISHED;
      } else if (counts !== undefined && k === 'PUBLISHED') {
        value = counts.PUBLISHED;
      } else if (counts !== undefined) {
        value = counts.ARCHIVED;
      }
      return { name: serviceLabel(k), value, color: chartColorAt(i) };
    });
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>{c}건' },
      grid: { left: 24, right: 12, top: 18, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.name),
        axisLabel: { fontSize: 10, color: '#475569' },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { type: 'dashed', color: '#e2e8f0' } },
        axisLabel: { fontSize: 10, color: '#64748b' },
      },
      series: [
        {
        type: 'bar',
          barMaxWidth: 36,
          data: rows.map((r) => ({ value: r.value, itemStyle: { color: r.color, borderRadius: [6, 6, 0, 0] } })),
          label: { show: true, position: 'top', fontSize: 10, color: '#334155', formatter: '{c}건' },
        },
      ],
    };
  }, [props.data?.serviceStatusCounts]);

  const workflowOption = useMemo((): EChartsOption => {
    const counts = props.data?.workflowStatusCounts;
    const rows = WORKFLOW_KEYS.map((k, i) => {
      let value = 0;
      if (counts !== undefined) {
        if (k === 'DRAFT') value = counts.DRAFT;
        else if (k === 'EDITING_IN_PROGRESS') value = counts.EDITING_IN_PROGRESS;
        else value = counts.APPLIED;
      }
      return { name: workflowLabel(k), value, color: chartColorAt(i + 3) };
    });
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b}<br/>{c}건' },
      grid: { left: 24, right: 12, top: 18, bottom: 28, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.name),
        axisLabel: { fontSize: 10, color: '#475569' },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { type: 'dashed', color: '#e2e8f0' } },
        axisLabel: { fontSize: 10, color: '#64748b' },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 36,
          data: rows.map((r) => ({ value: r.value, itemStyle: { color: r.color, borderRadius: [6, 6, 0, 0] } })),
          label: { show: true, position: 'top', fontSize: 10, color: '#334155', formatter: '{c}건' },
        },
      ],
    };
  }, [props.data?.workflowStatusCounts]);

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
        <p className="pb-1 pt-1 text-center text-sm font-semibold text-slate-800">발행 현황</p>
        <EchartsPane option={serviceOption} heightPx={180} />
        <div className="mt-1.5 flex items-center justify-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(0) }} />
            <span>미발행</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(1) }} />
            <span>발행</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(2) }} />
            <span>보관</span>
          </span>
        </div>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
        <p className="pb-1 pt-1 text-center text-sm font-semibold text-slate-800">워크플로우 현황</p>
        <EchartsPane option={workflowOption} heightPx={180} />
        <div className="mt-1.5 flex items-center justify-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(3) }} />
            <span>초안</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(4) }} />
            <span>수정중</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: chartColorAt(5) }} />
            <span>반영완료</span>
          </span>
        </div>
      </div>
    </div>
  );
}
