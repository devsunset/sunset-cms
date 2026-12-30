'use client';

/**
 * 저장소 트리(그룹·연·월·일·건수) 집계. `getAssetFolders()` 호출 — 화면에서 그룹 선택 시 노드 필터링은 `AssetsPage` 등에서 처리.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAssetFolders } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAssetFolders() {
  return useQuery({
    queryKey: assetsKeys.folders(),
    queryFn: () => getAssetFolders(),
    staleTime: 0,
  });
}

