'use client';

import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import type { ChartSpec } from '@/features/home/dashboard/lib/chart-spec';
import type { DashboardAssetBundle } from '@/features/home/dashboard/services/dashboard';

import { ChartPane } from './ChartPane';

function facetSpec(
  rows: readonly { value: string; label: string; count: number }[],
  totalAssets: number,
  colorOffset: number,
): ChartSpec {
  const visible =
    rows.length > 0 || totalAssets === 0
      ? rows
      : [{ value: 'OTHER', label: '기타', count: totalAssets }];
  return {
    kind: 'donut',
    legend: 'bottom',
    legendValues: true,
    valueSuffix: '건',
    slices: visible.map((r, i) => ({
      name: r.label || r.value,
      value: r.count,
      color: chartColorAt(i + colorOffset),
    })),
  };
}

export function AssetFacetCharts(
  props: Readonly<{
    data: DashboardAssetBundle | undefined;
    isLoading: boolean;
  }>,
) {
  const totalAssets = props.data?.totalAssets ?? 0;

  const fileTypeSpec = useMemo(
    () => facetSpec(props.data?.facets.fileType ?? [], totalAssets, 2),
    [props.data, totalAssets],
  );
  const extensionSpec = useMemo(
    () => facetSpec(props.data?.facets.fileExtensionTopN ?? [], totalAssets, 7),
    [props.data, totalAssets],
  );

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
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          파일 유형별 등록 현황
        </p>
        <ChartPane spec={fileTypeSpec} heightPx={112} />
      </div>
      <div className="border-border bg-card rounded-lg border p-3">
        <p className="text-foreground px-1 text-[13px] font-semibold">
          파일 확장자별 등록 현황
        </p>
        <ChartPane spec={extensionSpec} heightPx={112} />
      </div>
    </div>
  );
}
