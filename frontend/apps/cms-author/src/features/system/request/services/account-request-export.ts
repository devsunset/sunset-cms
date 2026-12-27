import type { AccountRequestFilterState } from '@/features/system/request/types';
import { toIsoQueryParam } from '@/shared/lib/date-time';

type ExportMode = 'PAGE' | 'FILTERED_ALL';

function appendTrimIfNonEmpty(body: Record<string, unknown>, key: string, value: string): void {
  const t = value.trim();
  if (t.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is fixed from call sites
    body[key] = t;
  }
}

function appendIsoIfNonEmpty(body: Record<string, unknown>, key: string, raw: string): void {
  const v = toIsoQueryParam(raw);
  if (v.length > 0) {
    // eslint-disable-next-line security/detect-object-injection -- key is fixed from call sites
    body[key] = v;
  }
}

/**
 * 계정 신청 목록 내보내기 POST 바디 (Jackson → AccountRequestListExportRequest).
 */
export function buildAccountRequestExportBody(
  mode: ExportMode,
  reason: string,
  page: number,
  pageSize: number,
  f: AccountRequestFilterState,
): Record<string, unknown> {
  const body: Record<string, unknown> = { reason, mode };
  if (mode === 'PAGE') {
    body.page = page;
    body.pageSize = pageSize;
  }

  appendTrimIfNonEmpty(body, 'status', f.status);
  appendTrimIfNonEmpty(body, 'requestedUserid', f.requestedUserid);
  appendTrimIfNonEmpty(body, 'username', f.username);
  appendTrimIfNonEmpty(body, 'email', f.email);
  appendIsoIfNonEmpty(body, 'createdFrom', f.createdFrom);
  appendIsoIfNonEmpty(body, 'createdTo', f.createdTo);

  return body;
}

