'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import { DashboardOverviewMiniCards } from '@/features/home/dashboard/components/DashboardOverviewMiniCards';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardContentTemplateOverview } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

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
  const rows = useMemo(
    () => [
      { name: '활성', value: active, color: chartColorAt(2) },
      { name: '초안', value: draft, color: chartColorAt(1) },
      { name: '기타 상태', value: other, color: chartColorAt(9) },
    ],
    [active, draft, other],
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
          { label: '총 템플릿', value: props.data?.totalTemplates },
          { label: '활성 템플릿', value: props.data?.activeTemplates },
          { label: '초안 템플릿', value: props.data?.draftTemplates },
          { label: '템플릿 적용 콘텐츠', value: props.data?.templatedContents },
        ]}
      />
    </div>
  );
}
