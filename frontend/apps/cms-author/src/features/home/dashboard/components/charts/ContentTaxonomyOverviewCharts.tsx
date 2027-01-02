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
  // 범례 이름이 길면 두 줄로 접혀 가운데 총합 라벨과 겹치고 잘린다.
  // 전체 이름은 아래 미니 카드에 그대로 있으므로 범례는 짧게 쓴다.
  const rows = useMemo(
    () => [
      { name: '총 그룹', value: totalGroups, color: chartColorAt(0) },
      { name: '활성 그룹', value: enabled, color: chartColorAt(2) },
      { name: '총 노드', value: totalNodes, color: chartColorAt(1) },
      {
        name: '연결 콘텐츠',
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
      // 값은 바로 아래 미니 카드에 같은 항목으로 표시되므로 범례에서는
      // 이름만 보여 한 줄에 들어가게 한다(값까지 붙이면 두 줄로 접혀 겹친다).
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
    <div className="space-y-2">
      <ChartPane spec={chartSpec} heightPx={70} />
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
