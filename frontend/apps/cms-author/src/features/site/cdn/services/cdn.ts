import type {
  CdnPurgeLog,
  CdnTarget,
  CdnTargetUpsertRequest,
} from '@/features/site/cdn/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH = '/api/admin/site/cdn';

export async function fetchCdnTargets(): Promise<CdnTarget[]> {
  const response = await apiFetchJson<CdnTarget[]>(`${BASE_PATH}/targets`, { cache: 'no-store' });
  return response.data ?? [];
}

export async function createCdnTarget(body: CdnTargetUpsertRequest): Promise<CdnTarget> {
  const response = await apiFetchJson<CdnTarget>(`${BASE_PATH}/targets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.data == null) throw new Error('CDN 대상 등록 결과가 비어 있습니다.');
  return response.data;
}

export async function updateCdnTarget(id: number, body: CdnTargetUpsertRequest): Promise<CdnTarget> {
  const response = await apiFetchJson<CdnTarget>(`${BASE_PATH}/targets/${id}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.data == null) throw new Error('CDN 대상 수정 결과가 비어 있습니다.');
  return response.data;
}

export async function deleteCdnTarget(id: number): Promise<void> {
  await apiFetchJson<null>(`${BASE_PATH}/targets/${id}`, { method: 'DELETE' });
}

export async function sendCdnTest(id: number): Promise<CdnPurgeLog> {
  const response = await apiFetchJson<CdnPurgeLog>(`${BASE_PATH}/targets/${id}/test`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (response.data == null) throw new Error('테스트 발송 결과가 비어 있습니다.');
  return response.data;
}

export async function purgeCdnManually(paths: readonly string[]): Promise<CdnPurgeLog[]> {
  const response = await apiFetchJson<CdnPurgeLog[]>(`${BASE_PATH}/purge`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ paths, slug: null }),
  });
  return response.data ?? [];
}

export async function fetchCdnLogs(limit = 50): Promise<CdnPurgeLog[]> {
  const response = await apiFetchJson<CdnPurgeLog[]>(`${BASE_PATH}/logs?limit=${limit}`, {
    cache: 'no-store',
  });
  return response.data ?? [];
}

export async function resendCdnLog(id: number): Promise<CdnPurgeLog> {
  const response = await apiFetchJson<CdnPurgeLog>(`${BASE_PATH}/logs/${id}/resend`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (response.data == null) throw new Error('재발송 결과가 비어 있습니다.');
  return response.data;
}
