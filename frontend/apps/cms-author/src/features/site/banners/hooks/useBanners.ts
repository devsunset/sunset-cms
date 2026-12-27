import { useMemo } from 'react';

import { BANNER_TARGET_WINDOW_OPTIONS } from '@/features/site/banners/lib/banner-form-constants';
import { createBanner, deleteBanner, fetchBanners, updateBanner } from '@/features/site/banners/services/banners';
import type { BannerWriteRequest } from '@/features/site/banners/types';
import type { CrudField } from '@/shared/types/crud-field';

const bannerFields: readonly CrudField[] = [
  { key: 'title', label: '제목', required: true },
  { key: 'placementCode', label: '노출 슬롯 코드', required: true },
  { key: 'imageUrl', label: '이미지 URL' },
  { key: 'bodyHtml', label: 'HTML 본문' },
  { key: 'linkUrl', label: '링크 URL' },
  { key: 'targetWindow', label: '링크 열기 방식', required: true, type: 'select', options: BANNER_TARGET_WINDOW_OPTIONS },
  { key: 'sortOrder', label: '정렬순서', type: 'number' },
  { key: 'active', label: '사용 여부', type: 'checkbox' },
];

export function useBanners() {
  const fields = useMemo(() => bannerFields, []);
  const api = useMemo(
    () => ({
      list: fetchBanners,
      create: (body: BannerWriteRequest) => createBanner(body),
      update: (id: string, body: BannerWriteRequest) => updateBanner(id, body),
      remove: (id: string) => deleteBanner(id),
    }),
    [],
  );
  return { fields, api };
}
