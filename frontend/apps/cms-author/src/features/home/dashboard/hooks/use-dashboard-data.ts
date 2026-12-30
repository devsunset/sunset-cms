'use client';

import type {
  DashboardOverviewBundle,
} from '@/features/home/dashboard/services/dashboard';
import {
  fetchDashboardOverview,
} from '@/features/home/dashboard/services/dashboard';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { useQuery, type UseQueryResult } from '@tanstack/react-query';

const DASHBOARD_QUERY_ROOT = 'author-dashboard' as const;
const DASH_QUERY_OPTIONS = {
  // Keep no polling, but refetch on (re)mount so recent admin actions are reflected.
  staleTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

function useDashboardQuery<T>(
  key: string,
  queryFn: () => Promise<T>,
  enabled: boolean,
): UseQueryResult<T> {
  return useQuery({
    queryKey: [DASHBOARD_QUERY_ROOT, key],
    queryFn,
    enabled,
    ...DASH_QUERY_OPTIONS,
  });
}

export function useDashboardData(): Readonly<{
  sessionLoading: boolean;
  /** 대시보드 화면·API 일괄 허용 (`DASHBOARD:READ`). */
  canDashboard: boolean;
  overviewQuery: UseQueryResult<DashboardOverviewBundle>;
}> {
  const { session, loading: sessionLoading } = useRbacSession();

  const canDashboard = canPermission(session, 'DASHBOARD', 'READ');

  const rbacReady = !sessionLoading && session != null;
  const enabled = rbacReady && canDashboard;

  const overviewQuery = useDashboardQuery('overview', fetchDashboardOverview, enabled);

  useToastQueryError(overviewQuery.error, { title: '대시보드 통합 데이터를 불러오지 못했습니다', enabled });

  return {
    sessionLoading,
    canDashboard,
    overviewQuery,
  };
}
