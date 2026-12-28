'use client';

import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';

import { EchartsPane } from '@/features/dashboard/components/charts/EchartsPane';
import { StatsFilterPanel } from '@/features/stats/content-usage/components/StatsFilterPanel';
import { StatsMetricCard } from '@/features/stats/content-usage/components/StatsMetricCard';
import { useContentUsageStatsData } from '@/features/stats/content-usage/hooks/use-content-usage-stats-data';
import { useStatsFilters } from '@/features/stats/content-usage/hooks/useStatsFilters';
import type {
  ContentUsageStatsFilterState,
  ContentUsageStatsOverview,
} from '@/features/stats/content-usage/types';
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

const REFERRER_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#0ea5e9',
  '#14b8a6',
  '#22c55e',
  '#f59e0b',
  '#f97316',
];
const DEVICE_COLORS = [
  '#8b5cf6',
  '#ec4899',
  '#f97316',
  '#14b8a6',
  '#3b82f6',
  '#84cc16',
  '#ef4444',
];
const MOBILE_COLORS = ['#06b6d4', '#4f46e5', '#94a3b8'];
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

export function ContentUsageStatsPage() {
  const filter = useStatsFilters<ContentUsageStatsFilterState>({
    initial: INITIAL,
  });
  const { query, canRead, sessionLoading } = useContentUsageStatsData(
    filter.applied,
    filter.searchSeq,
  );
  const data = query.data;

  const trendOption = useMemo<EChartsOption>(() => {
    const labels = data?.viewsDaily.map((row) => row.statDate) ?? [];
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 28, right: 14, top: 22, bottom: 26, containLabel: true },
      xAxis: { type: 'category', data: labels },
      yAxis: { type: 'value' },
      series: [
        {
          name: '일별 조회수',
          type: 'line',
          smooth: true,
          data: data?.viewsDaily.map((row) => row.count) ?? [],
          lineStyle: { color: '#7c3aed', width: 2 },
          itemStyle: { color: '#7c3aed' },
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
          color: REFERRER_COLORS,
          data: (data?.referrerDistribution ?? []).map((row) => ({
            name: row.label,
            value: row.value,
          })),
          label: { show: false },
        },
      ],
    };
  }, [data]);

  const deviceOption = useMemo<EChartsOption>(() => {
    const rows = data?.deviceDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption('디바이스 조회 데이터가 없습니다.');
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
          type: 'pie',
          radius: ['42%', '60%'],
          center: ['40%', '52%'],
          color: DEVICE_COLORS,
          data: rows.map((row) => ({ name: row.label, value: row.value })),
          label: {
            show: true,
            formatter: '{b}\n{c}건',
          },
        },
      ],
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

  const mobileOption = useMemo<EChartsOption>(() => {
    const rows = mobileRows;
    if (rows.length === 0) {
      return buildNoDataChartOption('모바일/PC 구분 데이터가 없습니다.');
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
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['33%', '52%'],
          color: MOBILE_COLORS,
          data: rows.map((row) => ({ name: row.label, value: row.value })),
          label: {
            show: true,
            formatter: '{b}\n{c}건',
          },
        },
      ],
    };
  }, [mobileRows]);

  const templateOption = useMemo<EChartsOption>(() => {
    const rows = data?.templateViewDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption('템플릿별 조회 데이터가 없습니다.');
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
          label: { show: true, position: 'right', formatter: '{c}건' },
        },
      ],
    };
  }, [data]);

  const taxonomyGroupOption = useMemo<EChartsOption>(() => {
    const rows = data?.taxonomyGroupViewDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption('콘텐츠 분류 그룹 조회 데이터가 없습니다.');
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
          label: { show: true, position: 'top', formatter: '{c}건' },
        },
      ],
    };
  }, [data]);

  const taxonomyPathOption = useMemo<EChartsOption>(() => {
    const rows = data?.taxonomyPathViewDistribution ?? [];
    if (rows.length === 0) {
      return buildNoDataChartOption('콘텐츠 분류 경로 조회 데이터가 없습니다.');
    }
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 24, right: 20, top: 20, bottom: 24, containLabel: true },
      xAxis: { type: 'value' },
      yAxis: {
        type: 'category',
        data: rows.map((row) => row.label),
        axisLabel: {
          formatter: (value: string) => ellipsisLabel(String(value), 16),
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((row) => row.value),
          barWidth: 14,
          itemStyle: { color: '#0ea5e9', borderRadius: [0, 6, 6, 0] },
          label: { show: true, position: 'right', formatter: '{c}건' },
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

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 조회 추이
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            선택 기간의 일별 콘텐츠 조회수
          </p>
          <EchartsPane option={trendOption} className="mt-3" heightPx={260} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            유입 경로 분포
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            조회수 기준 상위 유입 경로 비중
          </p>
          <EchartsPane option={donutOption} className="mt-3" heightPx={260} />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm xl:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            접속 디바이스 분포
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            브라우저 분포와 모바일/PC 비중을 함께 제공합니다.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div>
              <p className="mb-1 text-xs text-slate-500">브라우저별 비중</p>
              <EchartsPane option={deviceOption} heightPx={240} />
            </div>
            <div>
              <p className="mb-1 text-xs text-slate-500">모바일/PC 비중</p>
              <EchartsPane option={mobileOption} heightPx={240} />
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            템플릿별 조회수
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            선택 기간 템플릿별 누적 조회수
          </p>
          <EchartsPane
            option={templateOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 분류 그룹별 조회수
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            콘텐츠 분류 그룹 단위 조회수 비교
          </p>
          <EchartsPane
            option={taxonomyGroupOption}
            className="mt-3"
            heightPx={260}
          />
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm xl:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">
            콘텐츠 분류 경로별 조회수 Top 12
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            그룹 &gt; 1뎁스 &gt; 2뎁스 경로 기준 조회수 비교
          </p>
          <EchartsPane
            option={taxonomyPathOption}
            className="mt-3"
            heightPx={320}
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            조회수 상위 콘텐츠
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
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
