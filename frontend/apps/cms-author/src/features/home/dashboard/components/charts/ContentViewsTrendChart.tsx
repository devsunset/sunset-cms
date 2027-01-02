'use client';

import { useMemo } from 'react';
import { format, subDays } from 'date-fns';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardDailyCountResponse } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

export function ContentViewsTrendChart(
  props: Readonly<{
    daily: DashboardDailyCountResponse[] | undefined;
    isLoading: boolean;
  }>,
) {
  const rows = useMemo(() => {
    if ((props.daily?.length ?? 0) > 0) {
      return props.daily ?? [];
    }
    // Always render a 7-day zero trend when no source data exists.
    const today = new Date();
    const fallback: DashboardDailyCountResponse[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      fallback.push({
        statDate: format(subDays(today, i), 'yyyy-MM-dd'),
        count: 0,
      });
    }
    return fallback;
  }, [props.daily]);

  const spec = useMemo(
    (): ChartSpec => ({
      kind: 'line',
      labels: rows.map((r) => r.statDate),
      legend: 'top',
      series: [
        {
          name: '조회건수',
          values: rows.map((r) => r.count),
          color: chartColorAt(1),
          area: true,
        },
      ],
    }),
    [rows],
  );

  if (props.isLoading && props.daily == null) {
    return (
      <div className="border-border bg-card flex min-h-[220px] items-center justify-center rounded-lg border p-6">
        <Loader2
          className="text-muted-foreground h-6 w-6 animate-spin"
          aria-hidden
        />
      </div>
    );
  }

  return <ChartPane spec={spec} heightPx={124} />;
}
