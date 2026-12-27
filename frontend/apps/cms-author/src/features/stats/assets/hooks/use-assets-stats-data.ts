'use client';

import { fetchAssetsStatsOverview } from '@/features/stats/assets/services/stats-assets';
import type { AssetsStatsFilterState } from '@/features/stats/assets/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { useQuery } from '@tanstack/react-query';

const QUERY_ROOT = 'admin-stats-assets' as const;

export function useAssetsStatsData(filter: AssetsStatsFilterState, searchSeq: number) {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'DASHBOARD', 'READ');
  const enabled = !sessionLoading && session != null && canRead;
  const query = useQuery({
    queryKey: [QUERY_ROOT, filter, searchSeq],
    queryFn: () => fetchAssetsStatsOverview(filter),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useToastQueryError(query.error, { title: 'Failed to load asset stats.', enabled });
  return { sessionLoading, canRead, query } as const;
}

