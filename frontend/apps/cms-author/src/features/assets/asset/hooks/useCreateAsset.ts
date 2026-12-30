'use client';

/** 업로드 완료 후 메타 등록(`POST /api/admin/assets`). 목록·폴더 집계 갱신. */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { createAsset } from '@/features/assets/asset/services/assets';
import type { AssetCreateRequest } from '@/features/assets/asset/types/asset';

import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useCreateAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AssetCreateRequest) => createAsset(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
    },
  });
}

