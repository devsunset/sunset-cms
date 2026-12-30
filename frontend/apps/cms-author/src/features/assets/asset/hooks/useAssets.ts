'use client';

/**
 * 자산 **목록** 조회용 React Query 래퍼.
 *
 * - `queryKey`에 페이지·필터·정렬이 모두 들어가므로, 값이 바뀌면 **새 요청**이 나간다.
 * - `staleTime: 0` → 캐시를 오래 신뢰하지 않음(목록은 자주 바뀌는 데이터로 가정).
 * - 서버 호출·쿼리 파라미터 의미는 `getAssetsList`(`services/assets.ts`) 참고.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { getAssetsList } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAssets(params: {
  page: number;
  size: number;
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
  sortBy?: 'UPLOADED_DATE' | 'CREATED_AT' | 'MODIFIED_AT' | 'NAME' | 'FILE_SIZE';
  sortDir?: 'ASC' | 'DESC';
}) {
  return useQuery({
    queryKey: assetsKeys.list(params),
    queryFn: () => getAssetsList(params),
    staleTime: 0,
  });
}

