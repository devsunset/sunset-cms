'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardUserBreakdown } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

export function UserRegistrationCharts(
  props: Readonly<{
    data: DashboardUserBreakdown | undefined;
    isLoading: boolean;
  }>,
) {
  const accountSpec = useMemo((): ChartSpec => {
    const rows = props.data?.byAccountStatus ?? [];
    return {
      kind: 'bar',
      horizontal: true,
      labels: rows.map((r) => r.label),
      valueSuffix: '명',
      showValues: true,
      maxBarThickness: 18,
      series: [
        {
          values: rows.map((r) => r.value),
          pointColors: rows.map((_, i) => chartColorAt(i)),
        },
      ],
    };
  }, [props.data?.byAccountStatus]);

  const roleSpec = useMemo((): ChartSpec => {
    const rows = (props.data?.byRoleName ?? []).filter((r) => r.value > 0);
    if (rows.length === 0) {
      return {
        kind: 'donut',
        centerText: '데이터 없음',
        slices: [{ name: '데이터 없음', value: 1, color: '#E4E4E7' }],
      };
    }
    return {
      kind: 'donut',
      legend: 'bottom',
      legendValues: true,
      valueSuffix: '명',
      slices: rows.map((r, i) => ({
        name: r.label,
        value: r.value,
        color: chartColorAt(i + 4),
      })),
    };
  }, [props.data?.byRoleName]);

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
        <p className="text-foreground px-1 text-[13px] font-semibold">역할</p>
        <ChartPane spec={roleSpec} heightPx={112} />
      </div>
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          계정 상태
        </p>
        <ChartPane spec={accountSpec} heightPx={112} />
      </div>
    </div>
  );
}
