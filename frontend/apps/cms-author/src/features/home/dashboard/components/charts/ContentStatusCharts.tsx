'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import {
  SERVICE_STATUS_LABELS,
  WORKFLOW_STATUS_LABELS,
} from '@/features/content/content/lib/content-status';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardContentBundle } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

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

type ServiceCounts = DashboardContentBundle['serviceStatusCounts'];
type WorkflowCounts = DashboardContentBundle['workflowStatusCounts'];

function serviceValue(
  counts: ServiceCounts | undefined,
  key: (typeof SERVICE_KEYS)[number],
): number {
  if (counts == null) return 0;
  switch (key) {
    case 'UNPUBLISHED':
      return counts.UNPUBLISHED;
    case 'PUBLISHED':
      return counts.PUBLISHED;
    case 'ARCHIVED':
      return counts.ARCHIVED;
    default:
      return 0;
  }
}

function workflowValue(
  counts: WorkflowCounts | undefined,
  key: (typeof WORKFLOW_KEYS)[number],
): number {
  if (counts == null) return 0;
  switch (key) {
    case 'DRAFT':
      return counts.DRAFT;
    case 'EDITING_IN_PROGRESS':
      return counts.EDITING_IN_PROGRESS;
    case 'APPLIED':
      return counts.APPLIED;
    default:
      return 0;
  }
}

function barSpec(
  rows: readonly { name: string; value: number; color: string }[],
): ChartSpec {
  return {
    kind: 'bar',
    labels: rows.map((r) => r.name),
    valueSuffix: '건',
    showValues: true,
    maxBarThickness: 36,
    series: [
      {
        values: rows.map((r) => r.value),
        pointColors: rows.map((r) => r.color),
      },
    ],
  };
}

export function ContentStatusCharts(
  props: Readonly<{
    data: DashboardContentBundle | undefined;
    isLoading: boolean;
  }>,
) {
  const serviceSpec = useMemo((): ChartSpec => {
    const counts = props.data?.serviceStatusCounts;
    return barSpec(
      SERVICE_KEYS.map((k, i) => ({
        name: serviceLabel(k),
        value: serviceValue(counts, k),
        color: chartColorAt(i),
      })),
    );
  }, [props.data?.serviceStatusCounts]);

  const workflowSpec = useMemo((): ChartSpec => {
    const counts = props.data?.workflowStatusCounts;
    return barSpec(
      WORKFLOW_KEYS.map((k, i) => ({
        name: workflowLabel(k),
        value: workflowValue(counts, k),
        color: chartColorAt(i + 3),
      })),
    );
  }, [props.data?.workflowStatusCounts]);

  if (props.isLoading && props.data == null) {
    return (
      <div className="border-border bg-card flex min-h-[220px] items-center justify-center rounded-lg border p-6">
        <Loader2
          className="text-muted-foreground h-6 w-6 animate-spin"
          aria-hidden
        />
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          발행 현황
        </p>
        <ChartPane spec={serviceSpec} heightPx={180} />
      </div>
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          워크플로우 현황
        </p>
        <ChartPane spec={workflowSpec} heightPx={180} />
      </div>
    </div>
  );
}
