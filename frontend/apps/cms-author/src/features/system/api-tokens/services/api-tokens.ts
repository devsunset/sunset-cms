import type {
  ApiToken,
  ApiTokenApplyRequest,
  ApiTokenIssued,
  ApiTokenIssueRequest,
  ApiTokenRequest,
  ApiTokenUsage,
} from '@/features/system/api-tokens/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH = '/api/admin/system/api-tokens';

function postJson<T>(path: string, body: unknown): Promise<T> {
  return apiFetchJson<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then((response) => {
    if (response.data == null) throw new Error('처리 결과가 비어 있습니다.');
    return response.data;
  });
}

export async function fetchApiTokenRequests(status = 'ALL'): Promise<ApiTokenRequest[]> {
  const response = await apiFetchJson<ApiTokenRequest[]>(
    `${BASE_PATH}/requests?status=${encodeURIComponent(status)}`,
    { cache: 'no-store' },
  );
  return response.data ?? [];
}

export function approveApiTokenRequest(id: number): Promise<ApiTokenIssued> {
  return postJson<ApiTokenIssued>(`${BASE_PATH}/requests/${id}/approve`, {});
}

export function rejectApiTokenRequest(id: number, reason: string): Promise<ApiTokenRequest> {
  return postJson<ApiTokenRequest>(`${BASE_PATH}/requests/${id}/reject`, { reason });
}

export async function fetchApiTokens(status = 'ALL'): Promise<ApiToken[]> {
  const response = await apiFetchJson<ApiToken[]>(
    `${BASE_PATH}?status=${encodeURIComponent(status)}`,
    { cache: 'no-store' },
  );
  return response.data ?? [];
}

export function issueApiToken(body: ApiTokenIssueRequest): Promise<ApiTokenIssued> {
  return postJson<ApiTokenIssued>(BASE_PATH, body);
}

export function revokeApiToken(id: number, reason: string): Promise<ApiToken> {
  return postJson<ApiToken>(`${BASE_PATH}/${id}/revoke`, { reason });
}

export async function fetchApiTokenUsage(id: number): Promise<ApiTokenUsage> {
  const response = await apiFetchJson<ApiTokenUsage>(`${BASE_PATH}/${id}/usage?days=30`, {
    cache: 'no-store',
  });
  if (response.data == null) throw new Error('사용량 조회 결과가 비어 있습니다.');
  return response.data;
}

export async function applyApiToken(
  body: ApiTokenApplyRequest,
): Promise<{ requestId: number; status: string; message: string }> {
  const response = await apiFetchJson<{ requestId: number; status: string; message: string }>(
    '/api/public/api-token-requests',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  if (response.data == null) throw new Error('신청 접수 결과가 비어 있습니다.');
  return response.data;
}
