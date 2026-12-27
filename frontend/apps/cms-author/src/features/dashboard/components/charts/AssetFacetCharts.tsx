'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { Loader2 } from 'lucide-react';

import { chartColorAt } from '@/features/dashboard/lib/chart-palette';
import type { DashboardAssetBundle } from '@/features/dashboard/services/dashboard';

import { EchartsPane } from './EchartsPane';

export function AssetFacetCharts(
  props: Readonly<{
    data: DashboardAssetBundle | undefined;
    isLoading: boolean;
  }>,
) {
  const totalAssets = props.data?.totalAssets ?? 0;

  const fileTypeOption = useMemo((): EChartsOption => {
    const fileTypeRows = props.data?.facets.fileType ?? [];
    const rows =
      fileTypeRows.length > 0 || totalAssets === 0
        ? fileTypeRows
        : [{ value: 'OTHER', label: '기타', count: totalAssets }];
    return {
      title: { text: '파일 유형별 등록 현황', left: 'center', top: 8, textStyle: { fontSize: 13, fontWeight: 600, color: '#0f172a' } },
      tooltip: { trigger: 'item', formatter: '{b}<br/>{c}건 ({d}%)' },
      series: [
        {
          type: 'pie',
          radius: ['36%', '64%'],
          roseType: 'radius',
          center: ['50%', '54%'],
          itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
          label: { formatter: '{b}\n{c}', fontSize: 10 },
          data: rows.map((r, i) => ({ name: r.label || r.value, value: r.count, itemStyle: { color: chartColorAt(i + 2) } })),
        },
      ],
    };
  }, [props.data, totalAssets]);

  const extensionOption = useMemo((): EChartsOption => {
    const extensionRows = props.data?.facets.fileExtensionTopN ?? [];
    const rows =
      extensionRows.length > 0 || totalAssets === 0
        ? extensionRows
        : [{ value: 'OTHER', label: '기타', count: totalAssets }];
    return {
      title: { text: '파일 확장자별 등록 현황', left: 'center', top: 8, textStyle: { fontSize: 13, fontWeight: 600, color: '#0f172a' } },
      tooltip: { trigger: 'item', formatter: '{b}<br/>{c}건 ({d}%)' },
      series: [
        {
          type: 'pie',
          radius: ['36%', '64%'],
          roseType: 'radius',
          center: ['50%', '54%'],
          itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
          label: { formatter: '{b}\n{c}', fontSize: 10 },
          data: rows.map((r, i) => ({ name: r.label || r.value, value: r.count, itemStyle: { color: chartColorAt(i + 7) } })),
        },
      ],
    };
  }, [props.data, totalAssets]);

  if (props.isLoading && props.data == null) {
    return (
      <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  return (
    <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-2 shadow-sm lg:grid-cols-2">
      <EchartsPane option={fileTypeOption} heightPx={220} />
      <EchartsPane option={extensionOption} heightPx={220} />
    </div>
  );
}
