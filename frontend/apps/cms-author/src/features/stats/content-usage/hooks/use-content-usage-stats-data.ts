'use client';

import { fetchContentUsageStatsOverview } from '@/features/stats/content-usage/services/stats-content-usage';
import type { ContentUsageStatsFilterState } from '@/features/stats/content-usage/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { useQuery } from '@tanstack/react-query';

const QUERY_ROOT = 'admin-stats-content-usage' as const;

export function useContentUsageStatsData(filter: ContentUsageStatsFilterState, searchSeq: number) {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'DASHBOARD', 'READ');
  const enabled = !sessionLoading && session != null && canRead;
  const query = useQuery({
    queryKey: [QUERY_ROOT, filter, searchSeq],
    queryFn: () => fetchContentUsageStatsOverview(filter),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useToastQueryError(query.error, { title: 'Failed to load content usage stats.', enabled });
  return { sessionLoading, canRead, query } as const;
}

