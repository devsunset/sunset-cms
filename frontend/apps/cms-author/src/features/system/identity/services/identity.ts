import type {
  IdentityConfig,
  IdentityConfigUpdateRequest,
  IdentityConnectionTestResult,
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

/**
 * SSO 연결 테스트. issuer를 비우면 저장된 설정을, 입력하면 저장 전 입력값을 테스트한다.
 * 비밀값은 보내지 않는다.
 */
export async function testIdentityConnection(
  issuer: string,
): Promise<IdentityConnectionTestResult> {
  const response = await apiFetchJson<IdentityConnectionTestResult>(
    `${BASE_PATH}/connection-test`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ issuer }),
    },
  );
  if (response.data == null) {
    throw new Error('연결 테스트 결과가 비어 있습니다.');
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
