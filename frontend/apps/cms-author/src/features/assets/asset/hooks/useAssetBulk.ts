'use client';

/**
 * 일괄 삭제·태그 추가/제거. 성공 시 목록·폴더 집계·휴지통·Facet 캐시를 `invalidateQueries`로 갱신한다.
 * `queryKey` 접두어(`author-assets` 등)는 이 feature 전역과 맞출 것.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import {
  bulkAddAssetTags,
  bulkDeleteAssets,
  bulkRemoveAssetTags,
} from '@/features/assets/asset/services/assets';

import { useMutation, useQueryClient } from '@tanstack/react-query';

export function useBulkDeleteAssets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => bulkDeleteAssets(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
      qc.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    },
  });
}

export function useBulkAddAssetTags() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { ids: number[]; tags: string[] }) =>
      bulkAddAssetTags(args.ids, args.tags),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
      qc.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    },
  });
}

export function useBulkRemoveAssetTags() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { ids: number[]; tags: string[] }) =>
      bulkRemoveAssetTags(args.ids, args.tags),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
      qc.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    },
  });
}

