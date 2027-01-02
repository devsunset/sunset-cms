'use client';

import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type {
  CartesianSeries,
  ChartSpec,
} from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardDailyCountResponse } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

export function DailyTrendLineCharts(
  props: Readonly<{
    contentDaily: DashboardDailyCountResponse[] | undefined;
    assetsDaily: DashboardDailyCountResponse[] | undefined;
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

  const spec = useMemo((): ChartSpec => {
    const content = props.contentDaily ?? [];
    const assets = props.assetsDaily ?? [];
    let labels: string[] = fallbackLabels;
    if (content.length > 0) {
      labels = content.map((r) => r.statDate);
    } else if (assets.length > 0) {
      labels = assets.map((r) => r.statDate);
    }
    const series: CartesianSeries[] = [];
    if (props.showContent) {
      series.push({
        name: '콘텐츠 생성',
        values:
          content.length > 0
            ? content.map((r) => r.count)
            : labels.map(() => 0),
        color: chartColorAt(0),
        area: true,
      });
    }
    if (props.showAssets) {
      series.push({
        name: '자산 등록',
        values:
          assets.length > 0 ? assets.map((r) => r.count) : labels.map(() => 0),
        color: chartColorAt(1),
        area: true,
      });
    }
    return {
      kind: 'line',
      labels,
      legend: 'top',
      valueSuffix: '건',
      series,
    };
  }, [
    props.contentDaily,
    props.assetsDaily,
    props.showContent,
    props.showAssets,
    fallbackLabels,
  ]);

  const loading =
    (props.showContent && props.contentLoading && props.contentDaily == null) ||
    (props.showAssets && props.assetsLoading && props.assetsDaily == null);

  if (!props.showContent && !props.showAssets) {
    return null;
  }

  if (loading) {
    return (
      <div className="border-border bg-card flex min-h-[220px] items-center justify-center rounded-lg border p-6">
        <Loader2
          className="text-muted-foreground h-6 w-6 animate-spin"
          aria-hidden
        />
      </div>
    );
  }

  return <ChartPane spec={spec} heightPx={104} />;
}
