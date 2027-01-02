import type {
  IdentityConfig,
  IdentityConfigUpdateRequest,
  ScimTokenIssue,
} from '@/features/system/identity/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH = '/api/admin/system/identity';

export async function fetchIdentityConfig(): Promise<IdentityConfig> {
  const response = await apiFetchJson<IdentityConfig>(BASE_PATH, { cache: 'no-store' });
  if (response.data == null) {
    throw new Error('SSO·SCIM 설정을 불러오지 못했습니다.');
  }
  return response.data;
}

export async function updateIdentityConfig(
  body: IdentityConfigUpdateRequest,
): Promise<IdentityConfig> {
  const response = await apiFetchJson<IdentityConfig>(BASE_PATH, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.data == null) {
    throw new Error('SSO·SCIM 설정 저장 결과가 비어 있습니다.');
  }
  return response.data;
}

export async function issueScimToken(): Promise<ScimTokenIssue> {
  const response = await apiFetchJson<ScimTokenIssue>(`${BASE_PATH}/scim-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (response.data == null) {
    throw new Error('SCIM 토큰 발급 결과가 비어 있습니다.');
  }
  return response.data;
}
