'use client';

import { fetchContentUsageStatsOverview } from '@/features/stats/content-usage/services/stats-content-usage';
import type { ContentUsageStatsFilterState } from '@/features/stats/content-usage/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { useQuery } from '@tanstack/react-query';

const QUERY_ROOT = 'admin-stats-content-usage' as const;

export function useContentUsageStatsData(
  filter: ContentUsageStatsFilterState,
  searchSeq: number,
) {
  const { session, loading: sessionLoading } = useRbacSession();
  // 통계 메뉴 시드 기준(RBAC_ADMIN:READ). 대시보드 권한만으로는 열리지 않는다.
  const canRead = canPermission(session, 'RBAC_ADMIN', 'READ');
  const enabled = !sessionLoading && session != null && canRead;
  const query = useQuery({
    queryKey: [QUERY_ROOT, filter, searchSeq],
    queryFn: () => fetchContentUsageStatsOverview(filter),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useToastQueryError(query.error, {
    title: '콘텐츠 이용 통계를 불러오지 못했습니다',
    enabled,
  });
  return { sessionLoading, canRead, query } as const;
}
