'use client';

/**
 * MIME 기준 동적 메타데이터 폼 스키마. 상세 패널에서 필드 구성이 달라질 때 사용.
 */
import { assetsKeys } from '@/features/assets/asset/lib/query-keys';
import { resolveAssetMetadataSchema } from '@/features/assets/asset/services/assets';

import { useQuery } from '@tanstack/react-query';

export function useAssetMetadataSchema(params: { mimeType?: string; enabled?: boolean }) {
  return useQuery({
    queryKey: assetsKeys.metadataSchema(params.mimeType ?? ''),
    queryFn: () => resolveAssetMetadataSchema({ mimeType: params.mimeType }),
    enabled: params.enabled ?? true,
    staleTime: 0,
  });
}

