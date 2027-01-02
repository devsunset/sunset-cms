'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import {
  type ChartSpec,
  emptyChart,
} from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardUserBreakdown } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

export function UserRegistrationCharts(
  props: Readonly<{
    data: DashboardUserBreakdown | undefined;
    isLoading: boolean;
  }>,
) {
  // 0인 항목까지 그리면 좁은 높이에 라벨·값이 겹쳐 쌓인다.
  // 역할·계정 상태 모두 값이 있는 항목만 표시한다.
  const accountRows = useMemo(
    () => (props.data?.byAccountStatus ?? []).filter((r) => r.value > 0),
    [props.data?.byAccountStatus],
  );
  const roleRows = useMemo(
    () => (props.data?.byRoleName ?? []).filter((r) => r.value > 0),
    [props.data?.byRoleName],
  );
  // 항목이 많으면 고정 높이(92px)에서 라벨이 겹치거나 범례가 잘리므로
  // 항목 수만큼 높이를 늘린다. 두 카드는 같은 높이를 써서 정렬을 맞춘다.
  const heightPx = Math.max(
    92,
    accountRows.length * 22 + 26,
    64 + Math.ceil(roleRows.length / 2) * 18,
  );

  const accountSpec = useMemo((): ChartSpec => {
    const rows = accountRows;
    if (rows.length === 0) {
      return emptyChart('데이터 없음');
    }
    return {
      kind: 'bar',
      horizontal: true,
      // '활성 (ACTIVE)'처럼 코드까지 붙으면 좁은 카드에서 왼쪽이 잘린다.
      labels: rows.map((r) => r.label.replace(/\s*\([^)]*\)\s*$/, '')),
      categoryLabelMax: 14,
      categoryAutoSkip: false,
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
  }, [accountRows]);

  const roleSpec = useMemo((): ChartSpec => {
    const rows = roleRows;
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
  }, [roleRows]);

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
        <ChartPane spec={roleSpec} heightPx={heightPx} />
      </div>
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          계정 상태
        </p>
        <ChartPane spec={accountSpec} heightPx={heightPx} />
      </div>
    </div>
  );
}
