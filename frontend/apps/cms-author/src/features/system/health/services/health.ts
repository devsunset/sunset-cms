import type { SiteHealthRun } from '@/features/system/health/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH = '/api/admin/system/health';

export async function fetchLatestHealth(): Promise<SiteHealthRun | null> {
  const response = await apiFetchJson<SiteHealthRun | null>(`${BASE_PATH}/latest`, {
    cache: 'no-store',
  });
  return response.data ?? null;
}

export async function fetchHealthHistory(limit = 20): Promise<SiteHealthRun[]> {
  const response = await apiFetchJson<SiteHealthRun[]>(`${BASE_PATH}/history?limit=${limit}`, {
    cache: 'no-store',
  });
  return response.data ?? [];
}

export async function runHealthCheck(): Promise<SiteHealthRun> {
  const response = await apiFetchJson<SiteHealthRun>(`${BASE_PATH}/run`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (response.data == null) throw new Error('상태 점검 결과가 비어 있습니다.');
  return response.data;
}
