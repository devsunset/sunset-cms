'use client';

/** 상세 메타 수정(`PATCH`). 목록·폴더 집계 갱신. */
import { assetsKeys } from '@/features/assets/lib/query-keys';
import { updateAsset } from '@/features/assets/services/assets';
import type { AssetUpdateRequest } from '@/features/assets/types/asset';

import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useUpdateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; body: AssetUpdateRequest }) =>
      updateAsset(args.id, args.body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
    },
  });
}

