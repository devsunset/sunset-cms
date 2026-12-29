import type { BannerItem, BannerStatsItem, BannerWriteRequest } from '@/features/site/banners/types';

import { apiFetchJson } from '@sunset/api-common';

type BannerListFilter = Readonly<Record<string, string>>;

export async function fetchBanners(filters?: BannerListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = value.trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/site/banners?${query}` : '/api/admin/site/banners';
  return apiFetchJson<readonly BannerItem[]>(url);
}

export async function fetchBannerStats() {
  return apiFetchJson<readonly BannerStatsItem[]>('/api/admin/site/banners/stats');
}

export async function createBanner(body: BannerWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/site/banners', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateBanner(id: string, body: BannerWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/site/banners/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deleteBanner(id: string) {
  return apiFetchJson<boolean>(`/api/admin/site/banners/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
