'use client';

/** 소프트 삭제(휴지통). 목록·폴더 집계 갱신 — 휴지통 화면은 별도 쿼리로 열 때 새로고침됨. */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { deleteAsset } from '@/features/assets/asset/services/assets';

import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useDeleteAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteAsset(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
    },
  });
}

