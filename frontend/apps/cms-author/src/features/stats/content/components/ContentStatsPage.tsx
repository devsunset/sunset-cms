'use client';

import { useMemo } from 'react';

import { ChartPane } from '@/features/home/dashboard/components/charts/ChartPane';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import {
  type ChartSpec,
  emptyChart,
} from '@/features/home/dashboard/lib/chart-spec';
import { useContentStatsData } from '@/features/stats/content/hooks/use-content-stats-data';
import { useStatsFilters } from '@/features/stats/content/hooks/useStatsFilters';
import type {
  ContentStatsFilterState,
  ContentStatsOverview,
} from '@/features/stats/content/types';
import { StatsFilterPanel } from '@/features/stats/shared/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/shared/components/StatsMetricCard';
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
// 상태 도넛은 뉴트럴 스케일 + 앰버 1색으로 통일한다(파스텔·다색 금지).
const SERVICE_STATUS_COLORS = ['#18181B', '#D97706', '#A1A1AA', '#52525B'];
const WORKFLOW_STATUS_COLORS = ['#52525B', '#D97706', '#18181B', '#A1A1AA'];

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

  const lineSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'line',
      labels: data?.createdDaily.map((row) => row.statDate) ?? [],
      legend: 'top',
      valueSuffix: '건',
      series: [
        {
          name: '생성',
          values: data?.createdDaily.map((row) => row.count) ?? [],
          color: chartColorAt(0),
          area: true,
        },
        {
          name: '발행',
          values: data?.publishedDaily.map((row) => row.count) ?? [],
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
      slices: (data?.statusDistribution ?? []).map((row, i) => ({
        name: row.label,
        value: row.value,
        color: SERVICE_STATUS_COLORS[i % SERVICE_STATUS_COLORS.length],
      })),
    }),
    [data],
  );

  const workflowDonutSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'donut',
      legend: 'right',
      legendValues: true,
      valueSuffix: '건',
      slices: (data?.workflowStatusDistribution ?? []).map((row, i) => ({
        name: row.label,
        value: row.value,
        color: WORKFLOW_STATUS_COLORS[i % WORKFLOW_STATUS_COLORS.length],
      })),
    }),
    [data?.workflowStatusDistribution],
  );

  const dailyGapSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'bar',
      labels: dailyGapRows.map((row) => row.statDate),
      valueSuffix: '건',
      series: [
        {
          name: '미발행 잔량(생성-발행)',
          values: dailyGapRows.map((row) => row.gap),
          // 양수(잔량 누적)는 앰버, 음수는 뉴트럴로 구분한다.
          pointColors: dailyGapRows.map((row) =>
            row.gap > 0 ? chartColorAt(1) : chartColorAt(3),
          ),
        },
      ],
    }),
    [dailyGapRows],
  );

  const typeStackSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'bar',
      labels: typeRowsTop.map((row) => row.templateLabel),
      categoryLabelMax: 10,
      legend: 'top',
      valueSuffix: '건',
      series: [
        {
          name: '생성',
          values: typeRowsTop.map((row) => row.createdCount),
          color: chartColorAt(0),
        },
        {
          name: '발행',
          values: typeRowsTop.map((row) => row.publishedCount),
          color: chartColorAt(2),
        },
        {
          name: '승인 대기',
          values: typeRowsTop.map((row) => row.pendingCount),
          color: chartColorAt(1),
        },
      ],
    }),
    [typeRowsTop],
  );

  const taxonomyGroupSpec = useMemo<ChartSpec>(() => {
    if (taxonomyGroupRows.length === 0) {
      return emptyChart(
        '분류 매핑 데이터가 없어 그룹 비중을 표시할 수 없습니다.',
      );
    }
    return {
      kind: 'donut',
      legend: 'right',
      legendValues: true,
      valueSuffix: '건',
      slices: taxonomyGroupRows.map((row, i) => ({
        name: row.groupName,
        value: row.createdCount,
        color: chartColorAt(i),
      })),
    };
  }, [taxonomyGroupRows]);

  const taxonomyPathSpec = useMemo<ChartSpec>(() => {
    if (taxonomyTopRows.length === 0) {
      return emptyChart(
        '분류 매핑 데이터가 없어 경로별 차트를 표시할 수 없습니다.',
      );
    }
    return {
      kind: 'bar',
      horizontal: true,
      labels: taxonomyTopRows.map((row) => row.taxonomyPath),
      categoryLabelMax: 14,
      legend: 'top',
      valueSuffix: '건',
      series: [
        {
          name: '생성',
          values: taxonomyTopRows.map((row) => row.createdCount),
          color: chartColorAt(4),
        },
        {
          name: '발행',
          values: taxonomyTopRows.map((row) => row.publishedCount),
          color: chartColorAt(1),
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
      <PermissionDenied resource="STATS" message="통계 조회 권한이 없습니다." />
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
              className="border-border bg-card rounded-lg border p-4"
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

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 추이
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            일자별 생성/발행 건수
          </p>
          <ChartPane spec={lineSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            상태 분포
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            발행 상태와 워크플로우 상태를 함께 비교합니다.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <p className="text-muted-foreground mb-1 text-xs font-medium">
                발행 상태
              </p>
              <ChartPane spec={donutSpec} heightPx={240} />
            </div>
            <div>
              <p className="text-muted-foreground mb-1 text-xs font-medium">
                워크플로우 상태
              </p>
              <ChartPane spec={workflowDonutSpec} heightPx={240} />
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            미발행 잔량 추이
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            일자별 생성 - 발행 차이
          </p>
          <ChartPane spec={dailyGapSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            템플릿별 생성/발행/승인대기
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            콘텐츠 템플릿별 운영 상태 비교
          </p>
          <ChartPane spec={typeStackSpec} className="mt-3" heightPx={260} />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            분류 그룹별 콘텐츠 비중
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            택소노미 그룹 단위 생성 건수 비중
          </p>
          <ChartPane spec={taxonomyGroupSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            분류 경로 상위 건수 비교
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            분류 경로별 생성/발행 Top 8
          </p>
          <ChartPane spec={taxonomyPathSpec} className="mt-3" heightPx={260} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 템플릿별 현황
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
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
          <h2 className="text-foreground text-[13px] font-semibold">
            분류 계층별 현황
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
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
