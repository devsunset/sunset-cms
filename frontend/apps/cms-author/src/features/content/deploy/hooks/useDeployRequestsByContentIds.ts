'use client';

import { latestDeployRequestsByContentIds } from '@/features/content/deploy/services/deploy';
import type { DeployLatestRequestByContentRow } from '@/features/content/deploy/types';

import { useQuery } from '@tanstack/react-query';

export function useDeployRequestsByContentIds(contentIds: readonly number[], enabled: boolean) {
  return useQuery({
    queryKey: ['deploy-request-by-content', contentIds],
    queryFn: async () => {
      const res = await latestDeployRequestsByContentIds(contentIds);
      if (!res.success) {
        throw new Error(res.message ?? '발행요청 상태를 불러오지 못했습니다.');
      }
      return (res.data ?? []) as DeployLatestRequestByContentRow[];
    },
    enabled: enabled && contentIds.length > 0,
  });
}

