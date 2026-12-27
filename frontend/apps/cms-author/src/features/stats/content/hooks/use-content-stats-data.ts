'use client';

import { fetchContentStatsOverview } from '@/features/stats/content/services/stats-content';
import type { ContentStatsFilterState } from '@/features/stats/content/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';

import { useQuery } from '@tanstack/react-query';

const QUERY_ROOT = 'admin-stats-content' as const;

export function useContentStatsData(filter: ContentStatsFilterState, searchSeq: number) {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'DASHBOARD', 'READ');
  const enabled = !sessionLoading && session != null && canRead;
  const query = useQuery({
    queryKey: [QUERY_ROOT, filter, searchSeq],
    queryFn: () => fetchContentStatsOverview(filter),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useToastQueryError(query.error, { title: 'Failed to load content stats.', enabled });
  return { sessionLoading, canRead, query } as const;
}

