'use client';

/**
 * 접근 가능한 저장소 그룹 목록. 저장소 드롭다운·트리 범위 제한에 사용.
 * `staleTime: 60_000`(60초) — 권한이 자주 바뀌지 않는다고 가정해 짧은 캐시 허용.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAccessibleAssetGroups } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAccessibleAssetGroups() {
  return useQuery({
    queryKey: assetsKeys.accessibleGroups(),
    queryFn: () => getAccessibleAssetGroups(),
    staleTime: 60_000,
  });
}
