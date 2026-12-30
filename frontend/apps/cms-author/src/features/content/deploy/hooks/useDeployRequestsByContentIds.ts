'use client';

import { latestDeployRequestsByContentIds } from '@/features/content/deploy/services/deploy';
import type { DeployLatestRequestByContentResponse } from '@/features/content/deploy/types';

import { useQuery } from '@tanstack/react-query';

export function useDeployRequestsByContentIds(
  contentIds: readonly number[],
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['deploy-request-by-content', contentIds],
    queryFn: async () => {
      const res = await latestDeployRequestsByContentIds(contentIds);
      if (!res.success) {
        throw new Error(res.message ?? '발행요청 상태를 불러오지 못했습니다.');
      }
      return (res.data ?? []) as DeployLatestRequestByContentResponse[];
    },
    enabled: enabled && contentIds.length > 0,
    // 결재 진행 중에는 승인 완료가 화면 상태(저장/삭제/발행신청 버튼)에 바로 반영되도록 주기 조회한다.
    refetchInterval: (query) => {
      const rows = query.state.data ?? [];
      const inProgress = rows.some((r) =>
        ['SUBMITTED', 'IN_REVIEW', 'PROCESSING'].includes(
          (r.status ?? '').trim().toUpperCase(),
        ),
      );
      return inProgress ? 5_000 : false;
    },
  });
}
