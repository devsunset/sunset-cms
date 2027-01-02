'use client';

import { useMemo } from 'react';

import { ChartPane } from '@/features/home/dashboard/components/charts/ChartPane';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import {
  type ChartSpec,
  emptyChart,
} from '@/features/home/dashboard/lib/chart-spec';
import { useAssetsStatsData } from '@/features/stats/assets/hooks/use-assets-stats-data';
import { useStatsFilters } from '@/features/stats/assets/hooks/useStatsFilters';
import type {
  AssetsStatsFilterState,
  AssetsStatsOverview,
} from '@/features/stats/assets/types';
import { StatsFilterPanel } from '@/features/stats/shared/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/shared/components/StatsMetricCard';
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

  const trendSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'line',
      labels: data?.uploadedDaily.map((row) => row.statDate) ?? [],
      legend: 'top',
      valueSuffix: '건',
      series: [
        {
          name: '업로드',
          values: data?.uploadedDaily.map((row) => row.count) ?? [],
          color: chartColorAt(0),
          area: true,
        },
        {
          name: '휴지통 이동',
          values: data?.trashedDaily.map((row) => row.count) ?? [],
          color: chartColorAt(1),
        },
      ],
    }),
    [data],
  );

  const donutSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'donut',
      legend: 'right',
      legendValues: true,
      valueSuffix: '건',
      slices: (data?.mimeDistribution ?? []).map((row, i) => ({
        name: row.label,
        value: row.value,
        color: chartColorAt(i),
      })),
    }),
    [data],
  );

  const templateUsageSpec = useMemo<ChartSpec>(() => {
    const rows = data?.contentTemplateUsageDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('템플릿별 자산 사용 조회 데이터가 없습니다.');
    }
    return {
      kind: 'bar',
      horizontal: true,
      labels: rows.map((row) => row.label),
      categoryLabelMax: 14,
      valueSuffix: '뷰',
      showValues: true,
      maxBarThickness: 16,
      series: [{ values: rows.map((row) => row.value), colorByCategory: true }],
    };
  }, [data]);

  const taxonomyUsageSpec = useMemo<ChartSpec>(() => {
    const rows = data?.contentTaxonomyGroupUsageDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('콘텐츠 분류 그룹별 자산 사용 조회 데이터가 없습니다.');
    }
    return {
      kind: 'bar',
      labels: rows.map((row) => row.label),
      categoryLabelMax: 10,
      valueSuffix: '뷰',
      showValues: true,
      maxBarThickness: 22,
      series: [
        {
          values: rows.map((row) => row.value),
          colorByCategory: true,
          colorOffset: 2,
        },
      ],
    };
  }, [data]);

  const columns: SystemColumnDef<
    AssetsStatsOverview['mimeRows'][number],
    unknown
  >[] = useMemo(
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
      <PermissionDenied resource="STATS" message="통계 조회 권한이 없습니다." />
    );
  }

  if (query.isLoading && data == null) {
    return (
      <div
        className="flex w-full flex-col gap-3 pb-4"
        role="status"
        aria-busy
        aria-label="통계를 불러오는 중"
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="border-border bg-card rounded-lg border p-3"
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-2 h-6 w-20" />
            </div>
          ))}
        </div>
        <div className="border-border bg-card overflow-hidden rounded-lg border">
          <TableSkeleton rows={6} columns={5} />
        </div>
      </div>
    );
  }

  if (query.error && data == null) {
    return (
      <div className="border-border bg-card rounded-lg border">
        <ErrorState
          title="자산 통계를 불러오지 못했습니다."
          description="기간 조건을 확인한 뒤 다시 시도해 주세요."
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 pb-4">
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

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="border-border bg-card rounded-lg border p-3">
          <h2 className="text-foreground text-[13px] font-semibold">
            자산 추이
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            업로드 / 휴지통 이동
          </p>
          <ChartPane spec={trendSpec} className="mt-3" heightPx={152} />
        </div>
        <div className="border-border bg-card rounded-lg border p-3">
          <h2 className="text-foreground text-[13px] font-semibold">
            MIME 분포
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            기간 내 업로드 기준
          </p>
          <ChartPane spec={donutSpec} className="mt-3" heightPx={152} />
        </div>
        <div className="border-border bg-card rounded-lg border p-3">
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 템플릿별 자산 사용 조회수
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            metadata 자산 참조 콘텐츠의 기간 조회수 합계
          </p>
          <ChartPane spec={templateUsageSpec} className="mt-3" heightPx={152} />
        </div>
        <div className="border-border bg-card rounded-lg border p-3">
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 분류 그룹별 자산 사용 조회수
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            자산 참조 콘텐츠 기준 분류 그룹별 조회수
          </p>
          <ChartPane spec={taxonomyUsageSpec} className="mt-3" heightPx={152} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-foreground text-[13px] font-semibold">
            MIME별 요약
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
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
