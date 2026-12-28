import type {
  AssetCategoryItem,
  AssetCategoryListFilter,
  AssetCategoryWriteRequest,
} from '@/features/assets/categories/types';

import { apiFetchJson } from '@sunset/api-common';

export async function fetchAssetCategories(filters?: AssetCategoryListFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters ?? {})) {
    const trimmed = String(value ?? '').trim();
    if (trimmed.length > 0) params.set(key, trimmed);
  }
  const query = params.toString();
  const url = query.length > 0 ? `/api/admin/assets/categories?${query}` : '/api/admin/assets/categories';
  return apiFetchJson<readonly AssetCategoryItem[]>(url);
}

export async function createAssetCategory(body: AssetCategoryWriteRequest) {
  return apiFetchJson<boolean>('/api/admin/assets/categories', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function updateAssetCategory(id: number, body: AssetCategoryWriteRequest) {
  return apiFetchJson<boolean>(`/api/admin/assets/categories/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function deleteAssetCategory(id: number) {
  return apiFetchJson<boolean>(`/api/admin/assets/categories/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
  });
}
