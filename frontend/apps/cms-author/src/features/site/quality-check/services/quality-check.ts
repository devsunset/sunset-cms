import type {
  QualityCheckRun,
  QualityCheckType,
} from '@/features/site/quality-check/types';

import { apiFetchJson } from '@sunset/api-common';

const BASE_PATH: Record<QualityCheckType, string> = {
  LINK: '/api/admin/site/quality-checks/link-checks',
  ACCESSIBILITY: '/api/admin/site/quality-checks/accessibility',
};

/** 마지막 완료 실행 결과. 아직 실행한 적이 없으면 null. */
export async function fetchLatestQualityCheck(
  checkType: QualityCheckType,
): Promise<QualityCheckRun | null> {
  const response = await apiFetchJson<QualityCheckRun | null>(
    // eslint-disable-next-line security/detect-object-injection -- checkType은 고정 유니온 타입이다.
    `${BASE_PATH[checkType]}/latest`,
    { cache: 'no-store' },
  );
  return response.data ?? null;
}

export async function runQualityCheck(
  checkType: QualityCheckType,
  includeExternalLinks: boolean,
): Promise<QualityCheckRun> {
  const response = await apiFetchJson<QualityCheckRun>(
    // eslint-disable-next-line security/detect-object-injection -- checkType은 고정 유니온 타입이다.
    `${BASE_PATH[checkType]}/run`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ includeExternalLinks }),
    },
  );
  if (response.data == null) {
    throw new Error('점검 실행 결과가 비어 있습니다. 다시 실행하세요.');
  }
  return response.data;
}
