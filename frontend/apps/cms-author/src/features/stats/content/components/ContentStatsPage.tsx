'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';

import { EchartsPane } from '@/features/dashboard/components/charts/EchartsPane';
import { StatsFilterPanel } from '@/features/stats/content/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/content/components/StatsMetricCard';
import { useContentStatsData } from '@/features/stats/content/hooks/use-content-stats-data';
import { useStatsFilters } from '@/features/stats/content/hooks/useStatsFilters';
import type {
  ContentStatsFilterState,
  ContentStatsOverview,
} from '@/features/stats/content/types';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { ErrorState, Skeleton, TableSkeleton } from '@sunset/ui';


const INITIAL: ContentStatsFilterState = {
  preset: 'last7d',
  from: '',
  to: '',
  status: 'ALL',
};
const CHART_LABEL_MAX = 18;
// 좌측(발행 상태) 도넛은 블루/퍼플 계열 중심으로 구성해 워크플로우(그린 계열)와 시각적으로 분리한다.
const SERVICE_STATUS_COLORS = ['#3b82f6', '#6366f1', '#f59e0b', '#8b5cf6'];
const WORKFLOW_STATUS_COLORS = ['#22c55e', '#f59e0b', '#ef4444', '#94a3b8'];

function buildNoDataChartOption(message: string): EChartsOption {
  return {
    xAxis: { show: false, type: 'value' },
    yAxis: { show: false, type: 'value' },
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

export function ContentStatsPage() {
  const filter = useStatsFilters<ContentStatsFilterState>({ initial: INITIAL });
  const { query, canRead, sessionLoading } = useContentStatsData(
    filter.applied,
    filter.searchSeq,
  );
  const data = query.data;
  const trendRows = useMemo(() => {
    const created = data?.createdDaily ?? [];
    const published = data?.publishedDaily ?? [];
    const createdMap = new Map(
      created.map((row) => [row.statDate, row.count] as const),
    );
    const publishedMap = new Map(
      published.map((row) => [row.statDate, row.count] as const),
    );
    const labelSet = new Set<string>([
      ...createdMap.keys(),
      ...publishedMap.keys(),
    ]);
    const labels = Array.from(labelSet).sort((a, b) => a.localeCompare(b));
    return labels.map((label) => ({
      statDate: label,
      createdCount: createdMap.get(label) ?? 0,
      publishedCount: publishedMap.get(label) ?? 0,
    }));
  }, [data?.createdDaily, data?.publishedDaily]);

  const dailyGapRows = useMemo(
    () =>
      trendRows.map((row) => ({
        statDate: row.statDate,
        gap: row.createdCount - row.publishedCount,
      })),
    [trendRows],
  );

  const typeRowsTop = useMemo(
    () => (data?.typeRows ?? []).slice(0, 8),
    [data?.typeRows],
  );

  const taxonomyGroupRows = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of data?.taxonomyHierarchyRows ?? []) {
      map.set(row.groupName, (map.get(row.groupName) ?? 0) + row.createdCount);
    }
    return Array.from(map.entries())
      .map(([groupName, createdCount]) => ({ groupName, createdCount }))
      .sort((a, b) => b.createdCount - a.createdCount);
  }, [data?.taxonomyHierarchyRows]);

  const taxonomyTopRows = useMemo(
    () =>
      (data?.taxonomyHierarchyRows ?? [])
        .slice()
        .sort(
          (a, b) =>
            b.createdCount - a.createdCount ||
            b.publishedCount - a.publishedCount,
        )
        .slice(0, 8),
    [data?.taxonomyHierarchyRows],
  );

  const lineOption = useMemo<EChartsOption>(() => {
    const labels = data?.createdDaily.map((row) => row.statDate) ?? [];
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 28, right: 14, top: 22, bottom: 26, containLabel: true },
      legend: { type: 'scroll', top: 0, right: 0, left: 24 },
      xAxis: { type: 'category', data: labels },
      yAxis: { type: 'value' },
      series: [
        {
          name: '생성',
          type: 'line',
          smooth: true,
          data: data?.createdDaily.map((row) => row.count) ?? [],
          lineStyle: { color: '#2563eb', width: 2 },
          itemStyle: { color: '#2563eb' },
        },
        {
          name: '발행',
          type: 'line',
          smooth: true,
          data: data?.publishedDaily.map((row) => row.count) ?? [],
          lineStyle: { color: '#059669', width: 2 },
          itemStyle: { color: '#059669' },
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
          name: '발행 상태',
          type: 'pie',
          radius: ['44%', '62%'],
          center: ['40%', '52%'],
          color: SERVICE_STATUS_COLORS,
          data: (data?.statusDistribution ?? []).map((row) => ({
            name: row.label,
            value: row.value,
          })),
          label: {
            show: true,
            formatter: ({ name, value }) => {
              let parsed = Number(value);
              if (typeof value === 'number') {
                parsed = value;
              } else if (
                Array.isArray(value) &&
                value.length > 0 &&
                typeof value[0] === 'number'
              ) {
                parsed = value[0];
              }
              const safeValue = Number.isFinite(parsed) ? parsed : 0;
              return `${name}\n${safeValue.toLocaleString('ko-KR')}건`;
            },
            fontSize: 11,
          },
        },
      ],
    };
  }, [data]);

  const workflowDonutOption = useMemo<EChartsOption>(() => {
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
          name: '워크플로우 상태',
          type: 'pie',
          radius: ['44%', '62%'],
          center: ['40%', '52%'],
          color: WORKFLOW_STATUS_COLORS,
          data: (data?.workflowStatusDistribution ?? []).map((row) => ({
            name: row.label,
            value: row.value,
          })),
          label: {
            show: true,
            formatter: ({ name, value }) => {
              const safeValue =
                typeof value === 'number' && Number.isFinite(value)
                  ? value
                  : Number(value ?? 0);
              return `${name}\n${safeValue.toLocaleString('ko-KR')}건`;
            },
            fontSize: 11,
          },
        },
      ],
    };
  }, [data?.workflowStatusDistribution]);

  const dailyGapOption = useMemo<EChartsOption>(() => {
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 28, right: 14, top: 22, bottom: 26, containLabel: true },
      xAxis: {
        type: 'category',
        data: dailyGapRows.map((row) => row.statDate),
      },
      yAxis: { type: 'value' },
      series: [
        {
          name: '미발행 잔량(생성-발행)',
          type: 'bar',
          data: dailyGapRows.map((row) => row.gap),
          itemStyle: { color: '#0ea5e9' },
        },
      ],
    };
  }, [dailyGapRows]);

  const typeStackOption = useMemo<EChartsOption>(() => {
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 28, right: 14, top: 22, bottom: 36, containLabel: true },
      legend: { type: 'scroll', top: 0, right: 0, left: 24 },
      xAxis: {
        type: 'category',
        data: typeRowsTop.map((row) => row.templateLabel),
        axisLabel: {
          formatter: (value: string) => ellipsisLabel(String(value), 10),
        },
      },
      yAxis: { type: 'value' },
      series: [
        {
          name: '생성',
          type: 'bar',
          data: typeRowsTop.map((row) => row.createdCount),
          itemStyle: { color: '#2563eb' },
        },
        {
          name: '발행',
          type: 'bar',
          data: typeRowsTop.map((row) => row.publishedCount),
          itemStyle: { color: '#16a34a' },
        },
        {
          name: '승인 대기',
          type: 'bar',
          data: typeRowsTop.map((row) => row.pendingCount),
          itemStyle: { color: '#f59e0b' },
        },
      ],
    };
  }, [typeRowsTop]);

  const taxonomyGroupOption = useMemo<EChartsOption>(() => {
    if (taxonomyGroupRows.length === 0) {
      return buildNoDataChartOption(
        '분류 매핑 데이터가 없어 그룹 비중을 표시할 수 없습니다.',
      );
    }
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
          name: '그룹별 비중',
          type: 'pie',
          radius: ['50%', '72%'],
          center: ['33%', '52%'],
          data: taxonomyGroupRows.map((row) => ({
            name: row.groupName,
            value: row.createdCount,
          })),
          label: { show: false },
        },
      ],
    };
  }, [taxonomyGroupRows]);

  const taxonomyPathOption = useMemo<EChartsOption>(() => {
    if (taxonomyTopRows.length === 0) {
      return buildNoDataChartOption(
        '분류 매핑 데이터가 없어 경로별 차트를 표시할 수 없습니다.',
      );
    }
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 110, right: 14, top: 22, bottom: 26, containLabel: true },
      legend: { type: 'scroll', top: 0, right: 0, left: 24 },
      xAxis: { type: 'value' },
      yAxis: {
        type: 'category',
        data: taxonomyTopRows.map((row) => row.taxonomyPath),
        axisLabel: {
          formatter: (value: string) => ellipsisLabel(String(value), 14),
        },
      },
      series: [
        {
          name: '생성',
          type: 'bar',
          data: taxonomyTopRows.map((row) => row.createdCount),
          itemStyle: { color: '#7c3aed' },
        },
        {
          name: '발행',
          type: 'bar',
          data: taxonomyTopRows.map((row) => row.publishedCount),
          itemStyle: { color: '#16a34a' },
        },
      ],
    };
  }, [taxonomyTopRows]);

  const columns: SystemColumnDef<
    ContentStatsOverview['typeRows'][number],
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
        accessorKey: 'templateLabel',
        header: '콘텐츠 템플릿',
        cell: (ctx) => String(ctx.getValue()),
      },
      {
        accessorKey: 'createdCount',
        header: '생성',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'publishedCount',
        header: '발행',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'pendingCount',
        header: '승인 대기',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
    ],
    [],
  );

  const taxonomyColumns: SystemColumnDef<
    ContentStatsOverview['taxonomyHierarchyRows'][number],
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
        accessorKey: 'groupName',
        header: '그룹',
        cell: (ctx) => String(ctx.getValue()),
      },
      {
        accessorKey: 'taxonomyPath',
        header: '분류 경로',
        cell: (ctx) => String(ctx.getValue()),
      },
      {
        accessorKey: 'createdCount',
        header: '생성',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'publishedCount',
        header: '발행',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'pendingCount',
        header: '승인 대기',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'publishRate',
        header: '발행률',
        meta: { align: 'right' },
        cell: (ctx) => `${Number(ctx.getValue()).toLocaleString('ko-KR')}%`,
      },
      {
        accessorKey: 'pendingRate',
        header: '승인대기율',
        meta: { align: 'right' },
        cell: (ctx) => `${Number(ctx.getValue()).toLocaleString('ko-KR')}%`,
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
          title="콘텐츠 통계를 불러오지 못했습니다."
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
          filter.setField('preset', v as ContentStatsFilterState['preset'])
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
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 추이
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">일자별 생성/발행 건수</p>
          <EchartsPane option={lineOption} className="mt-3" heightPx={260} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">상태 분포</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            발행 상태와 워크플로우 상태를 함께 비교합니다.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-slate-500">발행 상태</p>
              <EchartsPane option={donutOption} heightPx={240} />
            </div>
            <div>
              <p className="mb-1 text-xs text-slate-500">워크플로우 상태</p>
              <EchartsPane option={workflowDonutOption} heightPx={240} />
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            미발행 잔량 추이
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            일자별 생성 - 발행 차이
          </p>
          <EchartsPane
            option={dailyGapOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            템플릿별 생성/발행/승인대기
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            콘텐츠 템플릿별 운영 상태 비교
          </p>
          <EchartsPane
            option={typeStackOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            분류 그룹별 콘텐츠 비중
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            텍사노미 그룹 단위 생성 건수 비중
          </p>
          <EchartsPane
            option={taxonomyGroupOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            분류 경로 상위 건수 비교
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            분류 경로별 생성/발행 Top 8
          </p>
          <EchartsPane
            option={taxonomyPathOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 템플릿별 현황
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            생성, 발행, 승인 대기 건수
          </p>
        </div>
        <SystemDataTable
          data={data?.typeRows ?? []}
          columns={columns}
          emptyLabel="조건에 맞는 데이터가 없습니다."
        />
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            분류 계층별 현황
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            그룹 &gt; 하위 경로 기준 생성/발행/승인대기 건수 및 비율
          </p>
        </div>
        <SystemDataTable
          data={data?.taxonomyHierarchyRows ?? []}
          columns={taxonomyColumns}
          emptyLabel="조건에 맞는 분류 계층 데이터가 없습니다."
        />
      </section>

    </div>
  );
}
