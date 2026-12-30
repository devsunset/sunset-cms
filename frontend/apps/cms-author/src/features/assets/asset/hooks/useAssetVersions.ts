'use client';

/**
 * 자산 버전 목록. `assetId`가 없으면 `enabled: false`로 요청하지 않는다.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAssetVersions } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAssetVersions(assetId: number | null) {
  return useQuery({
    queryKey: assetsKeys.versions(assetId ?? 0),
    queryFn: () => getAssetVersions(assetId ?? 0),
    enabled: assetId != null && assetId > 0,
    staleTime: 0,
  });
}

