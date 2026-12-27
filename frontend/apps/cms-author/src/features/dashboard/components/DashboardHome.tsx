'use client';

import { useEffect } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import { AssetFacetCharts } from '@/features/dashboard/components/charts/AssetFacetCharts';
import { ContentStatusCharts } from '@/features/dashboard/components/charts/ContentStatusCharts';
import { ContentTaxonomyOverviewCharts } from '@/features/dashboard/components/charts/ContentTaxonomyOverviewCharts';
import { ContentTemplateOverviewCharts } from '@/features/dashboard/components/charts/ContentTemplateOverviewCharts';
import { ContentViewsTrendChart } from '@/features/dashboard/components/charts/ContentViewsTrendChart';
import { DailyTrendLineCharts } from '@/features/dashboard/components/charts/DailyTrendLineCharts';
import { DeployQueueChart } from '@/features/dashboard/components/charts/DeployQueueChart';
import { UserRegistrationCharts } from '@/features/dashboard/components/charts/UserRegistrationCharts';
import { DashboardKpiStrip } from '@/features/dashboard/components/DashboardKpiStrip';
import { useDashboardData } from '@/features/dashboard/hooks/use-dashboard-data';

function SectionHeader(
  props: Readonly<{
    title: string;
    criteria: string;
  }>,
) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
      <h2 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">{props.title}</h2>
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
        {props.criteria}
      </span>
    </div>
  );
}

export default function DashboardHome() {
  const dash = useDashboardData();
  const overview = dash.overviewQuery.data;
  const canRefresh = dash.canDashboard;
  const fetching = dash.overviewQuery.isFetching;
  const loading = dash.overviewQuery.isLoading;
  const { refetch } = dash.overviewQuery;
  const refreshing = fetching && !loading;
  const setHeaderActions = useSystemAdminHeaderSetActions();

  useEffect(() => {
    setHeaderActions(
      <button
        type="button"
        onClick={() => {
          void refetch();
        }}
        disabled={!canRefresh || fetching}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        aria-label="대시보드 새로고침"
        title="대시보드 데이터 새로고침"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
        <span>새로고침</span>
      </button>,
    );
    return () => {
      setHeaderActions(null);
    };
  }, [canRefresh, fetching, refetch, refreshing, setHeaderActions]);

  if (dash.sessionLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center rounded-lg border border-slate-200 bg-white p-10">
        <Loader2 className="h-9 w-9 animate-spin text-slate-400" aria-hidden />
        <span className="sr-only">대시보드 로딩 중</span>
      </div>
    );
  }

  const contentData = overview?.content;
  const assetData = overview?.assets;

  return (
    <div className="space-y-5 pb-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <SectionHeader title="핵심 지표" criteria="전체 누적 기준" />
        <DashboardKpiStrip
          totalContents={contentData?.totalContents}
          totalAssets={assetData?.totalAssets}
          publishedContents={contentData?.serviceStatusCounts.PUBLISHED}
          totalUsers={overview?.users.totalUsers}
          canDashboard={dash.canDashboard}
          contentLoading={dash.overviewQuery.isLoading}
          assetsLoading={dash.overviewQuery.isLoading}
          usersLoading={dash.overviewQuery.isLoading}
        />
      </section>

      {dash.canDashboard ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <SectionHeader title="일별 현황" criteria="최근 7일 기준" />
          <div className="grid gap-3 xl:grid-cols-2">
            <div>
              <p className="pb-1 text-sm font-semibold text-slate-800">콘텐츠 * 자산 일별 등록 현황</p>
              <DailyTrendLineCharts
                contentDaily={overview?.contentCreatedDaily}
                assetsDaily={overview?.assetsRegisteredDaily}
                showContent
                showAssets
                contentLoading={dash.overviewQuery.isLoading}
                assetsLoading={dash.overviewQuery.isLoading}
              />
            </div>
            <div>
              <p className="pb-1 text-sm font-semibold text-slate-800">콘텐츠 조회 현황</p>
              <ContentViewsTrendChart
                daily={overview?.contentViewsDaily}
                isLoading={dash.overviewQuery.isLoading}
              />
            </div>
          </div>
        </section>
      ) : null}

      {dash.canDashboard ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="콘텐츠 등록 현황" criteria="전체 콘텐츠 기준" />
            <ContentStatusCharts data={contentData} isLoading={dash.overviewQuery.isLoading} />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="자산 등록 현황" criteria="전체 자산 기준" />
            <AssetFacetCharts data={assetData} isLoading={dash.overviewQuery.isLoading} />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="콘텐츠 발행/취소 현황" criteria="현재 요청 상태 기준" />
            <DeployQueueChart data={overview?.deploySummary} isLoading={dash.overviewQuery.isLoading} />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="사용자 등록 현황" criteria="전체 사용자 기준" />
            <UserRegistrationCharts data={overview?.users} isLoading={dash.overviewQuery.isLoading} />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="콘텐츠 분류 등록 현황" criteria="전체 분류 기준" />
            <ContentTaxonomyOverviewCharts
              data={overview?.contentTaxonomyOverview}
              isLoading={dash.overviewQuery.isLoading}
            />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionHeader title="콘텐츠 템플릿 등록 현황" criteria="전체 템플릿 기준" />
            <ContentTemplateOverviewCharts
              data={overview?.contentTemplateOverview}
              isLoading={dash.overviewQuery.isLoading}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
