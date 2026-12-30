'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import { DashboardOverviewMiniCards } from '@/features/home/dashboard/components/DashboardOverviewMiniCards';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardContentTaxonomyOverview } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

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
  const rows = useMemo(
    () => [
      { name: '총 분류 그룹', value: totalGroups, color: chartColorAt(0) },
      { name: '활성 분류 그룹', value: enabled, color: chartColorAt(2) },
      { name: '총 분류 노드', value: totalNodes, color: chartColorAt(1) },
      {
        name: '분류 연결 콘텐츠',
        value: mappedContents,
        color: chartColorAt(4),
      },
    ],
    [totalGroups, enabled, totalNodes, mappedContents],
  );
  const chartSpec = useMemo((): ChartSpec => {
    const visibleTotal = rows.reduce((acc, r) => acc + r.value, 0);
    return {
      kind: 'donut',
      half: true,
      legend: 'bottom',
      legendValues: true,
      valueSuffix: '건',
      centerText: `${visibleTotal.toLocaleString('ko-KR')}건`,
      slices:
        visibleTotal > 0
          ? rows
          : [{ name: '데이터 없음', value: 1, color: '#E4E4E7' }],
    };
  }, [rows]);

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
    <div className="space-y-3">
      <ChartPane spec={chartSpec} heightPx={180} />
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
