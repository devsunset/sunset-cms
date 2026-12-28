'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';

import { EchartsPane } from '@/features/dashboard/components/charts/EchartsPane';
import { StatsFilterPanel } from '@/features/stats/assets/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/assets/components/StatsMetricCard';
import { useAssetsStatsData } from '@/features/stats/assets/hooks/use-assets-stats-data';
import { useStatsFilters } from '@/features/stats/assets/hooks/useStatsFilters';
import type {
  AssetsStatsFilterState,
  AssetsStatsOverview,
} from '@/features/stats/assets/types';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { ErrorState, Skeleton, TableSkeleton } from '@sunset/ui';


const INITIAL: AssetsStatsFilterState = {
  preset: 'last7d',
  from: '',
  to: '',
  mime: 'ALL',
};
const CHART_LABEL_MAX = 18;

function buildNoDataChartOption(message: string): EChartsOption {
  return {
    xAxis: { type: 'category', show: false, data: [] },
    yAxis: { type: 'value', show: false },
    series: [],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: 'middle',
        style: {
          text: message,
          fill: '#64748b',
          fontSize: 13,
          fontWeight: 500,
        },
      },
    ],
  };
}

function ellipsisLabel(value: string, max = CHART_LABEL_MAX): string {
  return value.length > max ? `${value.slice(0, max)}...` : value;
}

function toMegabytes(bytes: number): string {
  return (bytes / 1024 / 1024).toLocaleString('ko-KR', {
    maximumFractionDigits: 1,
  });
}

export function AssetsStatsPage() {
  const filter = useStatsFilters<AssetsStatsFilterState>({ initial: INITIAL });
  const { query, canRead, sessionLoading } = useAssetsStatsData(
    filter.applied,
    filter.searchSeq,
  );
  const data = query.data;

  const trendOption = useMemo<EChartsOption>(() => {
    const labels = data?.uploadedDaily.map((row) => row.statDate) ?? [];
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 28, right: 14, top: 22, bottom: 26, containLabel: true },
      legend: { type: 'scroll', top: 0, right: 0, left: 24 },
      xAxis: { type: 'category', data: labels },
      yAxis: { type: 'value' },
      series: [
        {
          name: '업로드',
          type: 'line',
          smooth: true,
          data: data?.uploadedDaily.map((row) => row.count) ?? [],
          lineStyle: { color: '#2563eb', width: 2 },
          itemStyle: { color: '#2563eb' },
        },
        {
          name: '휴지통 이동',
          type: 'line',
          smooth: true,
          data: data?.trashedDaily.map((row) => row.count) ?? [],
          lineStyle: { color: '#ef4444', width: 2 },
          itemStyle: { color: '#ef4444' },
        },
      ],
    };
  }, [data]);

  const donutOption = useMemo<EChartsOption>(() => {
    return {
      tooltip: { trigger: 'item' },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 8,
        top: 'middle',
        bottom: 8,
        formatter: (name) => ellipsisLabel(String(name), 16),
      },
      series: [
        {
          type: 'pie',
          radius: ['52%', '72%'],
          center: ['33%', '52%'],
          data: (data?.mimeDistribution ?? []).map((row) => ({
            name: row.label,
            value: row.value,
          })),
          label: { show: false },
        },
      ],
    };
  }, [data]);

  const templateUsageOption = useMemo<EChartsOption>(() => {
    const rows = data?.contentTemplateUsageDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption(
        '템플릿별 자산 사용 조회 데이터가 없습니다.',
      );
    }
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 24, right: 16, top: 20, bottom: 24, containLabel: true },
      xAxis: { type: 'value' },
      yAxis: {
        type: 'category',
        data: rows.map((row) => row.label),
        axisLabel: {
          formatter: (value: string) => ellipsisLabel(String(value), 14),
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((row) => row.value),
          barWidth: 16,
          itemStyle: { color: '#2563eb', borderRadius: [0, 6, 6, 0] },
          label: { show: true, position: 'right', formatter: '{c}뷰' },
        },
      ],
    };
  }, [data]);

  const taxonomyUsageOption = useMemo<EChartsOption>(() => {
    const rows = data?.contentTaxonomyGroupUsageDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption(
        '콘텐츠 분류 그룹별 자산 사용 조회 데이터가 없습니다.',
      );
    }
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 24, right: 16, top: 20, bottom: 36, containLabel: true },
      xAxis: {
        type: 'category',
        data: rows.map((row) => row.label),
        axisLabel: {
          formatter: (value: string) => ellipsisLabel(String(value), 10),
        },
      },
      yAxis: { type: 'value' },
      series: [
        {
          type: 'bar',
          data: rows.map((row) => row.value),
          barWidth: 22,
          itemStyle: { color: '#7c3aed', borderRadius: [6, 6, 0, 0] },
          label: { show: true, position: 'top', formatter: '{c}뷰' },
        },
      ],
    };
  }, [data]);

  const columns: SystemColumnDef<AssetsStatsOverview['mimeRows'][number], unknown>[] =
    useMemo(
      () => [
        {
          id: 'no',
          header: 'No',
          size: 72,
          meta: { align: 'center' },
          cell: (ctx) => ctx.row.index + 1,
        },
        {
          accessorKey: 'mimeType',
          header: 'MIME',
          cell: (ctx) => String(ctx.getValue()),
        },
        {
          accessorKey: 'uploadCount',
          header: '업로드',
          meta: { align: 'right' },
          cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
        },
        {
          accessorKey: 'totalSizeBytes',
          header: '용량(MB)',
          meta: { align: 'right' },
          cell: (ctx) => toMegabytes(Number(ctx.getValue())),
        },
        {
          accessorKey: 'trashCount',
          header: '휴지통 이동',
          meta: { align: 'right' },
          cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
        },
      ],
      [],
    );

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }

  if (!canRead) {
    return (
      <PermissionDenied resource="RBAC_ADMIN" message="통계 조회 권한이 없습니다." />
    );
  }

  if (query.isLoading && data == null) {
    return (
      <div
        className="flex w-full flex-col gap-4 pb-6"
        role="status"
        aria-busy
        aria-label="통계를 불러오는 중"
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm"
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-2 h-6 w-20" />
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow">
          <TableSkeleton rows={6} columns={5} />
        </div>
      </div>
    );
  }

  if (query.error && data == null) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <ErrorState
          title="자산 통계를 불러오지 못했습니다."
          description="기간 조건을 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 pb-6">
      <StatsFilterPanel
        presetOptions={filter.presetOptions}
        preset={filter.draft.preset}
        from={filter.draft.from}
        to={filter.draft.to}
        onChangePreset={(v) =>
          filter.setField('preset', v as AssetsStatsFilterState['preset'])
        }
        onChangeFrom={(v) => filter.setField('from', v)}
        onChangeTo={(v) => filter.setField('to', v)}
        onSearch={filter.onSearch}
        onReset={filter.onReset}
      />

      <section className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {(data?.kpis ?? []).map((card) => (
          <StatsMetricCard key={card.title} card={card} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">자산 추이</h2>
          <p className="mt-0.5 text-xs text-slate-500">업로드 / 휴지통 이동</p>
          <EchartsPane option={trendOption} className="mt-3" heightPx={260} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">MIME 분포</h2>
          <p className="mt-0.5 text-xs text-slate-500">기간 내 업로드 기준</p>
          <EchartsPane option={donutOption} className="mt-3" heightPx={260} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 템플릿별 자산 사용 조회수
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            metadata 자산 참조 콘텐츠의 기간 조회수 합계
          </p>
          <EchartsPane
            option={templateUsageOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 분류 그룹별 자산 사용 조회수
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            자산 참조 콘텐츠 기준 분류 그룹별 조회수
          </p>
          <EchartsPane
            option={taxonomyUsageOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            MIME별 요약
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            업로드 수, 용량, 휴지통 이동 수
          </p>
        </div>
        <SystemDataTable
          data={data?.mimeRows ?? []}
          columns={columns}
          emptyLabel="조건에 맞는 데이터가 없습니다."
        />
      </section>

    </div>
  );
}
