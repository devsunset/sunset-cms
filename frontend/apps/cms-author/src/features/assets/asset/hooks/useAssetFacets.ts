'use client';

/**
 * Facet(필터 옵션별 건수 집계). **목록과 같은 스코프**의 `params`를 넘겨야 옵션·목록이 일치한다.
 * 상세는 `getAssetFacets`(`services/assets.ts`).
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAssetFacets } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAssetFacets(params: {
  groupCode?: string;
  deptCode?: string;
  year?: string;
  month?: string;
  day?: string;
  q?: string;
  mimeType?: string;
  fileType?: 'IMAGES' | 'VIDEOS' | 'DOCUMENTS' | 'OTHER';
  approvalStatus?: 'APPROVED' | 'REJECTED' | 'SUBMITTED' | 'NO_STATUS';
  uploadedBy?: number;
  uploadedDateFrom?: string;
  uploadedDateTo?: string;
  createdAtFrom?: string;
  createdAtTo?: string;
  modifiedAtFrom?: string;
  modifiedAtTo?: string;
  categoryId?: number;
}) {
  return useQuery({
    queryKey: assetsKeys.facets(params),
    queryFn: () => getAssetFacets(params),
    staleTime: 0,
  });
}

