'use client';

import { useMemo } from 'react';

import { ChartPane } from '@/features/home/dashboard/components/charts/ChartPane';
import { chartColorAt } from '@/features/home/dashboard/lib/chart-palette';
import {
  type ChartSpec,
  emptyChart,
} from '@/features/home/dashboard/lib/chart-spec';
import { useContentUsageStatsData } from '@/features/stats/content-usage/hooks/use-content-usage-stats-data';
import { useStatsFilters } from '@/features/stats/content-usage/hooks/useStatsFilters';
import type {
  ContentUsageStatsFilterState,
  ContentUsageStatsOverview,
} from '@/features/stats/content-usage/types';
import { StatsFilterPanel } from '@/features/stats/shared/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/shared/components/StatsMetricCard';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { type SystemColumnDef } from '@/shared/lib/system-table';

import { ErrorState, Skeleton, TableSkeleton } from '@sunset/ui';

const INITIAL: ContentUsageStatsFilterState = {
  preset: 'last7d',
  from: '',
  to: '',
  pathScope: 'ALL',
};

export function ContentUsageStatsPage() {
  const filter = useStatsFilters<ContentUsageStatsFilterState>({
    initial: INITIAL,
  });
  const { query, canRead, sessionLoading } = useContentUsageStatsData(
    filter.applied,
    filter.searchSeq,
  );
  const data = query.data;

  const trendSpec = useMemo<ChartSpec>(
    () => ({
      kind: 'line',
      labels: data?.viewsDaily.map((row) => row.statDate) ?? [],
      valueSuffix: '건',
      series: [
        {
          name: '일별 조회수',
          values: data?.viewsDaily.map((row) => row.count) ?? [],
          color: chartColorAt(0),
          area: true,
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
      slices: (data?.referrerDistribution ?? []).map((row, i) => ({
        name: row.label,
        value: row.value,
        color: chartColorAt(i),
      })),
    }),
    [data],
  );

  const deviceSpec = useMemo<ChartSpec>(() => {
    const rows = data?.deviceDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('디바이스 조회 데이터가 없습니다.');
    }
    return {
      kind: 'donut',
      legend: 'right',
      legendValues: true,
      valueSuffix: '건',
      slices: rows.map((row, i) => ({
        name: row.label,
        value: row.value,
        color: chartColorAt(i + 2),
      })),
    };
  }, [data]);

  const mobileRows = useMemo(() => {
    const explicit = data?.mobileDistribution ?? [];
    if (explicit.length > 0) {
      return explicit;
    }
    const fallback = new Map<
      string,
      { key: string; label: string; value: number }
    >();
    for (const row of data?.deviceDistribution ?? []) {
      const source = `${row.key} ${row.label}`.toLowerCase();
      const bucketKey =
        source.includes('android') ||
        source.includes('iphone') ||
        source.includes('ipad') ||
        source.includes('mobile')
          ? 'MOBILE'
          : 'PC';
      const bucketLabel = bucketKey === 'MOBILE' ? '모바일' : 'PC';
      const current = fallback.get(bucketKey);
      fallback.set(bucketKey, {
        key: bucketKey,
        label: bucketLabel,
        value: (current?.value ?? 0) + row.value,
      });
    }
    return Array.from(fallback.values()).sort((a, b) => b.value - a.value);
  }, [data?.deviceDistribution, data?.mobileDistribution]);

  const mobileSpec = useMemo<ChartSpec>(() => {
    const rows = mobileRows;
    if (rows.length === 0) {
      return emptyChart('모바일/PC 구분 데이터가 없습니다.');
    }
    return {
      kind: 'donut',
      legend: 'right',
      legendValues: true,
      valueSuffix: '건',
      slices: rows.map((row, i) => ({
        name: row.label,
        value: row.value,
        color: chartColorAt(i),
      })),
    };
  }, [mobileRows]);

  const templateSpec = useMemo<ChartSpec>(() => {
    const rows = data?.templateViewDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('템플릿별 조회 데이터가 없습니다.');
    }
    return {
      kind: 'bar',
      horizontal: true,
      labels: rows.map((row) => row.label),
      categoryLabelMax: 14,
      valueSuffix: '건',
      showValues: true,
      maxBarThickness: 16,
      series: [{ values: rows.map((row) => row.value), colorByCategory: true }],
    };
  }, [data]);

  const taxonomyGroupSpec = useMemo<ChartSpec>(() => {
    const rows = data?.taxonomyGroupViewDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('콘텐츠 분류 그룹 조회 데이터가 없습니다.');
    }
    return {
      kind: 'bar',
      labels: rows.map((row) => row.label),
      categoryLabelMax: 10,
      valueSuffix: '건',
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

  const taxonomyPathSpec = useMemo<ChartSpec>(() => {
    const rows = data?.taxonomyPathViewDistribution ?? [];
    if (rows.length === 0) {
      return emptyChart('콘텐츠 분류 경로 조회 데이터가 없습니다.');
    }
    return {
      kind: 'bar',
      horizontal: true,
      labels: rows.map((row) => row.label),
      categoryLabelMax: 16,
      valueSuffix: '건',
      showValues: true,
      maxBarThickness: 14,
      series: [
        {
          values: rows.map((row) => row.value),
          colorByCategory: true,
          colorOffset: 4,
        },
      ],
    };
  }, [data]);

  const columns: SystemColumnDef<
    ContentUsageStatsOverview['topContentRows'][number],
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
        accessorKey: 'contentTitle',
        header: '콘텐츠',
        cell: (ctx) => String(ctx.getValue()),
      },
      {
        accessorKey: 'totalViews',
        header: '총 조회수',
        meta: { align: 'right' },
        cell: (ctx) => Number(ctx.getValue()).toLocaleString('ko-KR'),
      },
      {
        accessorKey: 'averageViewsPerDay',
        header: '일 평균',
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
          title="콘텐츠 이용 통계를 불러오지 못했습니다."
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
          filter.setField('preset', v as ContentUsageStatsFilterState['preset'])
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
            콘텐츠 조회 추이
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            선택 기간의 일별 콘텐츠 조회수
          </p>
          <ChartPane spec={trendSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            유입 경로 분포
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            조회수 기준 상위 유입 경로 비중
          </p>
          <ChartPane spec={donutSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4 xl:col-span-2">
          <h2 className="text-foreground text-[13px] font-semibold">
            접속 디바이스 분포
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            브라우저 분포와 모바일/PC 비중을 함께 제공합니다.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <p className="text-muted-foreground mb-1 text-xs font-medium">
                브라우저별 비중
              </p>
              <ChartPane spec={deviceSpec} heightPx={240} />
            </div>
            <div>
              <p className="text-muted-foreground mb-1 text-xs font-medium">
                모바일/PC 비중
              </p>
              <ChartPane spec={mobileSpec} heightPx={240} />
            </div>
          </div>
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            템플릿별 조회수
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            선택 기간 템플릿별 누적 조회수
          </p>
          <ChartPane spec={templateSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4">
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 분류 그룹별 조회수
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            콘텐츠 분류 그룹 단위 조회수 비교
          </p>
          <ChartPane spec={taxonomyGroupSpec} className="mt-3" heightPx={260} />
        </div>
        <div className="border-border bg-card rounded-lg border p-4 xl:col-span-2">
          <h2 className="text-foreground text-[13px] font-semibold">
            콘텐츠 분류 경로별 조회수 Top 12
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            그룹 &gt; 1뎁스 &gt; 2뎁스 경로 기준 조회수 비교
          </p>
          <ChartPane spec={taxonomyPathSpec} className="mt-3" heightPx={320} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-foreground text-[13px] font-semibold">
            조회수 상위 콘텐츠
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs">
            선택 기간 총 조회수 기준 순위
          </p>
        </div>
        <SystemDataTable
          data={data?.topContentRows ?? []}
          columns={columns}
          emptyLabel="조건에 맞는 콘텐츠 이용 데이터가 없습니다."
        />
      </section>
    </div>
  );
}
