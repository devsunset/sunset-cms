'use client';

/**
 * 휴지통 목록 조회 + 단건/일괄 복구·영구 삭제. 성공 시 일반 목록·폴더·Facet 등 연관 캐시 무효화.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { bulkPurgeAssets, bulkRestoreAssets, getTrashAssetsList, purgeAsset, restoreAsset } from '@/features/assets/asset/services/assets';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type TrashListRequest = {
  page: number;
  size: number;
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  uploadedBy?: number;
  sortBy?: 'UPLOADED_DATE' | 'CREATED_AT';
  sortDir?: 'ASC' | 'DESC';
};

export function useAssetTrash(params: TrashListRequest, enabled = true) {
  return useQuery({
    queryKey: assetsKeys.trash(params),
    queryFn: () => getTrashAssetsList(params),
    enabled,
    staleTime: 0,
  });
}

export function useRestoreAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => restoreAsset(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
    },
  });
}

export function usePurgeAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => purgeAsset(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
    },
  });
}

export function useBulkRestoreAssets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => bulkRestoreAssets(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
      qc.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    },
  });
}

export function useBulkPurgeAssets() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => bulkPurgeAssets(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetsKeys.root() });
      qc.invalidateQueries({ queryKey: assetsKeys.folders() });
      qc.invalidateQueries({ queryKey: assetsKeys.trashRoot() });
      qc.invalidateQueries({ queryKey: assetsKeys.facetsRoot() });
    },
  });
}
